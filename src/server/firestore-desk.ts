import { createHash } from "node:crypto";
import type { BackupBundle, Mark } from "../types";
import type { DeskDelta, DeskFile } from "./desk-store";
import {
  ALLOWED_STORES,
  ALLOWED_STORE_SET,
  CONTENT_STORE_SET,
  FILE_ID_RE,
  MIME_RE,
  PERSONAL_STORE_SET,
  isValidStoreRecord,
  type StoreKey,
} from "./desk-validate";
import { adminDb } from "./firebase-admin";
import { isUnmodifiedStarterRecord, loadServerStarterLibrary } from "./starter-server";

const SHARED_COL = "sharedContent";
const PERSONAL_COL = "deskRecords";
const SHARED_CHUNKS_COL = "sharedFileChunks";

const CHUNK_CHARS = 450_000;
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_CHUNKS = 19;
const MAX_DOC_BYTES = 900_000;
const MAX_BATCH_BYTES = 7_000_000;
const MAX_RECORDS_PER_REQUEST = 20000;

function keyFieldFor(store: string): string {
  if (store === "meta" || store === "attempts") return "key";
  if (store === "reviews" || store === "stats" || store === "marks" || store === "topicReviews") return "itemId";
  return "id";
}

function assertValidFileId(id: string): string {
  if (!id || id.length > 128 || id === "." || id === ".." || !FILE_ID_RE.test(id)) {
    throw new Error("Invalid file id.");
  }
  return id;
}

function safeMimeType(mime: string): string {
  const clean = (mime || "application/octet-stream").trim().slice(0, 128);
  return MIME_RE.test(clean) ? clean : "application/octet-stream";
}

function sha256Hex(value: string, length: number): string {
  return createHash("sha256").update(value).digest("hex").slice(0, length);
}

function personalDocId(uid: string, store: string, recordKey: string): string {
  return `${uid}_${store}_${sha256Hex(recordKey, 40)}`;
}

function sharedDocId(store: string, recordKey: string): string {
  return `${store}_${sha256Hex(recordKey, 40)}`;
}

function sharedChunkId(fileId: string, index: number): string {
  return `${sha256Hex(fileId, 24)}_${index}`;
}

function stripUndefined(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {})) as Record<string, unknown>;
}

function normalizeSharedPayload(store: string, row: Record<string, unknown>): Record<string, unknown> {
  if (store === "files") {
    return {
      id: row.id,
      name: String(row.name ?? row.id).slice(0, 256),
      mime: safeMimeType(String(row.mime ?? "")),
      size: typeof row.size === "number" ? Math.max(0, Math.floor(row.size)) : 0,
      external: true,
      data: "",
    };
  }
  const clean = stripUndefined(row);
  if (store === "items") {
    // Keep completion personal via each user's private marks store.
    clean.done = false;
  }
  return clean;
}

async function commitOpsInChunks(
  ops: Array<
    | { kind: "set"; ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; ref: FirebaseFirestore.DocumentReference; bytes: number }
  >,
): Promise<void> {
  let batch = adminDb.batch();
  let count = 0;
  let bytes = 0;
  for (const op of ops) {
    if (count > 0 && (count >= 400 || bytes + op.bytes > MAX_BATCH_BYTES)) {
      await batch.commit();
      batch = adminDb.batch();
      count = 0;
      bytes = 0;
    }
    if (op.kind === "set") batch.set(op.ref, op.data);
    else batch.delete(op.ref);
    count += 1;
    bytes += op.bytes;
  }
  if (count > 0) await batch.commit();
}

function emptyBundle(): BackupBundle {
  return {
    version: 4,
    exportedAt: Date.now(),
    subjects: [],
    chapters: [],
    items: [],
    reviews: [],
    sessions: [],
    plan: [],
    stats: [],
    meta: [],
    files: [],
    marks: [],
    mistakes: [],
    topicReviews: [],
    ducks: [],
    examHistory: [],
    snippets: [],
    attempts: [],
    reviewLogs: [],
  };
}

export async function readSharedContent(): Promise<{
  revision: number;
  subjects: BackupBundle["subjects"];
  chapters: BackupBundle["chapters"];
  items: BackupBundle["items"];
  files: BackupBundle["files"];
}> {
  const [starter, snap] = await Promise.all([
    loadServerStarterLibrary(),
    adminDb.collection(SHARED_COL).limit(MAX_RECORDS_PER_REQUEST).get(),
  ]);
  const subjectsById = new Map(starter.subjects.map((s) => [s.id, s]));
  const chaptersById = new Map(starter.chapters.map((c) => [c.id, c]));
  const itemsById = new Map(starter.items.map((it) => [it.id, it]));
  const filesById = new Map<string, BackupBundle["files"][number]>();

  let maxUpdatedAt = 0;
  for (const doc of snap.docs) {
    const data = doc.data() as { store?: string; payload?: Record<string, unknown>; updatedAt?: number };
    if (!data.store || !CONTENT_STORE_SET.has(data.store) || !data.payload) continue;
    const id = String(data.payload.id ?? "");
    if (!id) continue;
    if (data.store === "subjects") subjectsById.set(id, data.payload as unknown as BackupBundle["subjects"][number]);
    else if (data.store === "chapters") chaptersById.set(id, data.payload as unknown as BackupBundle["chapters"][number]);
    else if (data.store === "items") itemsById.set(id, data.payload as unknown as BackupBundle["items"][number]);
    else if (data.store === "files") filesById.set(id, data.payload as unknown as BackupBundle["files"][number]);
    if (typeof data.updatedAt === "number" && data.updatedAt > maxUpdatedAt) maxUpdatedAt = data.updatedAt;
  }
  return {
    revision: maxUpdatedAt,
    subjects: [...subjectsById.values()],
    chapters: [...chaptersById.values()],
    items: [...itemsById.values()],
    files: [...filesById.values()],
  };
}

export async function readUserDesk(uid: string): Promise<DeskFile> {
  const [shared, personalSnap] = await Promise.all([
    readSharedContent(),
    adminDb.collection(PERSONAL_COL).where("ownerId", "==", uid).limit(MAX_RECORDS_PER_REQUEST).get(),
  ]);

  const bundle = emptyBundle() as unknown as Record<string, unknown[]>;
  bundle.subjects = shared.subjects;
  bundle.chapters = shared.chapters;
  bundle.files = shared.files;

  let maxUpdatedAt = shared.revision;
  for (const doc of personalSnap.docs) {
    const data = doc.data() as { store?: string; payload?: Record<string, unknown>; updatedAt?: number };
    if (!data.store || !PERSONAL_STORE_SET.has(data.store) || !data.payload) continue;
    bundle[data.store].push(data.payload);
    if (typeof data.updatedAt === "number" && data.updatedAt > maxUpdatedAt) maxUpdatedAt = data.updatedAt;
  }

  // Hydrate personal completion status onto shared items from this user's private marks.
  const solidIds = new Set(
    (bundle.marks as Mark[]).filter((m) => m.confidence === "solid").map((m) => m.itemId),
  );
  bundle.items = shared.items.map((item) => ({ ...item, done: solidIds.has(item.id) }));

  return {
    revision: maxUpdatedAt,
    updatedAt: maxUpdatedAt,
    bundle: bundle as unknown as BackupBundle,
  };
}

export async function readUserDeskRevision(uid: string): Promise<{ revision: number; updatedAt: number }> {
  const [sharedSnap, personalSnap] = await Promise.all([
    adminDb.collection(SHARED_COL).select("updatedAt").limit(MAX_RECORDS_PER_REQUEST).get(),
    adminDb.collection(PERSONAL_COL).where("ownerId", "==", uid).select("updatedAt").limit(MAX_RECORDS_PER_REQUEST).get(),
  ]);
  let maxUpdatedAt = 0;
  for (const doc of sharedSnap.docs) {
    const t = doc.get("updatedAt");
    if (typeof t === "number" && t > maxUpdatedAt) maxUpdatedAt = t;
  }
  for (const doc of personalSnap.docs) {
    const t = doc.get("updatedAt");
    if (typeof t === "number" && t > maxUpdatedAt) maxUpdatedAt = t;
  }
  return { revision: maxUpdatedAt, updatedAt: maxUpdatedAt };
}

export async function commitUserDesk(
  uid: string,
  bundle: BackupBundle,
  baseRevision?: number,
): Promise<{ ok: true; desk: DeskFile } | { ok: false; desk: DeskFile; error: string }> {
  const current = await readUserDesk(uid);
  if (typeof baseRevision === "number" && current.revision > 0 && baseRevision < current.revision) {
    return { ok: false, desk: current, error: "Desk changed elsewhere." };
  }
  const currentItems = current.bundle.items.length;
  const nextItems = Array.isArray(bundle.items) ? bundle.items.length : 0;
  if (currentItems >= 100 && nextItems < currentItems * 0.8) {
    return { ok: false, desk: current, error: "Refusing to replace shared desk with a much smaller copy." };
  }

  const now = Math.max(Date.now(), current.revision + 1);
  const desiredShared = new Set<string>();
  const desiredPersonal = new Set<string>();
  const ops: Array<
    | { kind: "set"; ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; ref: FirebaseFirestore.DocumentReference; bytes: number }
  > = [];

  let recordCount = 0;
  const source = bundle as unknown as Record<string, unknown>;
  for (const store of ALLOWED_STORES) {
    const rows = Array.isArray(source[store]) ? (source[store] as Array<Record<string, unknown>>) : [];
    const keyField = keyFieldFor(store);
    const isShared = CONTENT_STORE_SET.has(store);
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      recordCount += 1;
      if (recordCount > MAX_RECORDS_PER_REQUEST) throw new Error("Too many records in desk payload.");
      const recordKey = String(row[keyField] ?? "");
      if (!recordKey || (store === "meta" && (recordKey === "deskRevision" || recordKey === "deskOwnerUid"))) continue;
      if (recordKey.length > 256) throw new Error(`Record key too long in ${store}.`);
      const payload = isShared ? normalizeSharedPayload(store, row) : stripUndefined(row);
      if (isShared && (await isUnmodifiedStarterRecord(store, payload))) {
        continue;
      }
      if (!isValidStoreRecord(store, recordKey, payload)) {
        throw new Error(`Invalid record schema for ${store}/${recordKey}.`);
      }
      const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
      if (bytes > MAX_DOC_BYTES) {
        throw new Error(`Record ${store}/${recordKey} exceeds maximum size.`);
      }
      if (isShared) {
        const docId = sharedDocId(store, recordKey);
        desiredShared.add(docId);
        ops.push({
          kind: "set",
          ref: adminDb.collection(SHARED_COL).doc(docId),
          data: { store, recordKey, payload, updatedBy: uid, updatedAt: now },
          bytes: bytes + 256,
        });
      } else {
        const docId = personalDocId(uid, store, recordKey);
        desiredPersonal.add(docId);
        ops.push({
          kind: "set",
          ref: adminDb.collection(PERSONAL_COL).doc(docId),
          data: { ownerId: uid, store, recordKey, payload, updatedAt: now },
          bytes: bytes + 256,
        });
      }
    }
  }

  const [existingSharedSnap, existingPersonalSnap] = await Promise.all([
    adminDb.collection(SHARED_COL).select().limit(MAX_RECORDS_PER_REQUEST).get(),
    adminDb.collection(PERSONAL_COL).where("ownerId", "==", uid).select().limit(MAX_RECORDS_PER_REQUEST).get(),
  ]);
  for (const doc of existingSharedSnap.docs) {
    if (!desiredShared.has(doc.id)) ops.push({ kind: "del", ref: doc.ref, bytes: 256 });
  }
  for (const doc of existingPersonalSnap.docs) {
    if (!desiredPersonal.has(doc.id)) ops.push({ kind: "del", ref: doc.ref, bytes: 256 });
  }

  await commitOpsInChunks(ops);

  return {
    ok: true,
    desk: {
      revision: now,
      updatedAt: now,
      bundle: { ...emptyBundle(), ...bundle, version: 4, exportedAt: now },
    },
  };
}

export async function applyUserDeskDelta(
  uid: string,
  delta: DeskDelta,
): Promise<{ ok: true; desk: DeskFile } | { ok: false; desk: DeskFile; error: string }> {
  const rev = await readUserDeskRevision(uid);
  if (typeof delta.baseRevision === "number" && rev.revision > 0 && delta.baseRevision < rev.revision) {
    const current = await readUserDesk(uid);
    return { ok: false, desk: current, error: "Desk changed elsewhere." };
  }

  const now = Math.max(Date.now(), rev.revision + 1);
  const ops: Array<
    | { kind: "set"; ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; ref: FirebaseFirestore.DocumentReference; bytes: number }
  > = [];

  for (const [store, keys] of Object.entries(delta.deletes ?? {})) {
    if (!ALLOWED_STORE_SET.has(store) || !Array.isArray(keys)) continue;
    const isShared = CONTENT_STORE_SET.has(store);
    for (const key of keys) {
      if (ops.length >= MAX_RECORDS_PER_REQUEST) throw new Error("Delta exceeds maximum operations.");
      const recordKey = String(key ?? "");
      if (!recordKey || recordKey.length > 256) continue;
      if (isShared) {
        ops.push({ kind: "del", ref: adminDb.collection(SHARED_COL).doc(sharedDocId(store, recordKey)), bytes: 256 });
      } else {
        ops.push({ kind: "del", ref: adminDb.collection(PERSONAL_COL).doc(personalDocId(uid, store, recordKey)), bytes: 256 });
      }
    }
  }

  for (const [store, rows] of Object.entries(delta.puts ?? {})) {
    if (!ALLOWED_STORE_SET.has(store) || !Array.isArray(rows)) continue;
    const keyField = keyFieldFor(store);
    const isShared = CONTENT_STORE_SET.has(store);
    for (const row of rows) {
      if (ops.length >= MAX_RECORDS_PER_REQUEST) throw new Error("Delta exceeds maximum operations.");
      if (!row || typeof row !== "object") continue;
      const recordKey = String(row[keyField] ?? "");
      if (!recordKey || (store === "meta" && (recordKey === "deskRevision" || recordKey === "deskOwnerUid"))) continue;
      if (recordKey.length > 256) throw new Error(`Record key too long in ${store}.`);
      const payload = isShared ? normalizeSharedPayload(store, row) : stripUndefined(row);
      if (isShared && (await isUnmodifiedStarterRecord(store, payload))) {
        continue;
      }
      if (!isValidStoreRecord(store, recordKey, payload)) {
        throw new Error(`Invalid record schema for ${store}/${recordKey}.`);
      }
      const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
      if (bytes > MAX_DOC_BYTES) {
        throw new Error(`Record ${store}/${recordKey} exceeds maximum size.`);
      }
      if (isShared) {
        ops.push({
          kind: "set",
          ref: adminDb.collection(SHARED_COL).doc(sharedDocId(store as StoreKey, recordKey)),
          data: { store, recordKey, payload, updatedBy: uid, updatedAt: now },
          bytes: bytes + 256,
        });
      } else {
        ops.push({
          kind: "set",
          ref: adminDb.collection(PERSONAL_COL).doc(personalDocId(uid, store as StoreKey, recordKey)),
          data: { ownerId: uid, store, recordKey, payload, updatedAt: now },
          bytes: bytes + 256,
        });
      }
    }
  }

  await commitOpsInChunks(ops);

  return { ok: true, desk: { revision: now, updatedAt: now, bundle: emptyBundle() } };
}

export async function writeSharedDeskFile(
  uid: string,
  id: string,
  bytes: Uint8Array,
  mime: string,
  name: string,
): Promise<void> {
  const safe = assertValidFileId(id);
  if (bytes.byteLength > MAX_FILE_BYTES) {
    throw new Error("File exceeds 6 MB cloud attachment limit.");
  }
  const b64 = Buffer.from(bytes).toString("base64");
  const total = Math.max(1, Math.ceil(b64.length / CHUNK_CHARS));
  if (total > MAX_CHUNKS) throw new Error("File exceeds maximum chunk count.");

  const firstOld = await adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, 0)).get();
  const prevTotal = firstOld.exists ? Math.min(MAX_CHUNKS, Math.max(0, Number(firstOld.get("total") ?? 0))) : 0;

  const now = Date.now();
  const safeName = (name || safe).slice(0, 256);
  const safeMime = safeMimeType(mime);

  for (let start = 0; start < total; start += 10) {
    const batch = adminDb.batch();
    const end = Math.min(total, start + 10);
    for (let i = start; i < end; i += 1) {
      batch.set(adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, i)), {
        updatedBy: uid,
        fileId: safe,
        index: i,
        total,
        name: safeName,
        mime: safeMime,
        size: bytes.byteLength,
        data: b64.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS),
        updatedAt: now,
      });
    }
    await batch.commit();
  }

  if (prevTotal > total) {
    const batch = adminDb.batch();
    for (let i = total; i < prevTotal; i += 1) {
      batch.delete(adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, i)));
    }
    await batch.commit();
  }
}

export async function readSharedDeskFile(
  id: string,
): Promise<{ bytes: Buffer; mime: string; name: string } | null> {
  const safe = assertValidFileId(id);
  const first = await adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, 0)).get();
  if (!first.exists) return null;
  const firstData = first.data() as {
    total?: number;
    mime?: string;
    name?: string;
    data?: string;
  };
  const total = Math.min(MAX_CHUNKS, Math.max(1, Number(firstData.total ?? 1)));
  const parts = [String(firstData.data ?? "")];
  for (let i = 1; i < total; i += 1) {
    const snap = await adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, i)).get();
    if (!snap.exists) return null;
    parts.push(String(snap.get("data") ?? ""));
  }
  return {
    bytes: Buffer.from(parts.join(""), "base64"),
    mime: firstData.mime || "application/octet-stream",
    name: firstData.name || safe,
  };
}

export async function deleteSharedDeskFile(id: string): Promise<void> {
  const safe = assertValidFileId(id);
  const first = await adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, 0)).get();
  if (!first.exists) return;
  const total = Math.min(MAX_CHUNKS, Math.max(1, Number(first.get("total") ?? 1)));
  const batch = adminDb.batch();
  for (let i = 0; i < total; i += 1) {
    batch.delete(adminDb.collection(SHARED_CHUNKS_COL).doc(sharedChunkId(safe, i)));
  }
  await batch.commit();
}

export function firestoreDeskBackend(uid: string) {
  return {
    uid,
    read: () => readUserDesk(uid),
    write: async (bundle: BackupBundle, _revision?: number) => {
      const res = await commitUserDesk(uid, bundle);
      if (!res.ok) throw new Error(res.error);
      return res.desk;
    },
    update: async (mutator: (bundle: BackupBundle) => void | Promise<void>) => {
      const current = await readUserDesk(uid);
      const next = structuredClone(current.bundle);
      await mutator(next);

      const puts: Record<string, Array<Record<string, unknown>>> = {};
      const deletes: Record<string, string[]> = {};
      const prevMap = current.bundle as unknown as Record<string, unknown>;
      const nextMap = next as unknown as Record<string, unknown>;

      for (const store of ALLOWED_STORES) {
        const kf = keyFieldFor(store);
        const prevRows = Array.isArray(prevMap[store]) ? (prevMap[store] as Array<Record<string, unknown>>) : [];
        const nextRows = Array.isArray(nextMap[store]) ? (nextMap[store] as Array<Record<string, unknown>>) : [];
        const prevByKey = new Map<string, string>();
        for (const r of prevRows) {
          const k = String(r[kf] ?? "");
          if (k) prevByKey.set(k, JSON.stringify(r));
        }
        const seen = new Set<string>();
        for (const r of nextRows) {
          const k = String(r[kf] ?? "");
          if (!k || (store === "meta" && (k === "deskRevision" || k === "deskOwnerUid"))) continue;
          seen.add(k);
          if (prevByKey.get(k) !== JSON.stringify(r)) {
            (puts[store] ??= []).push(r);
          }
        }
        for (const k of prevByKey.keys()) {
          if (!seen.has(k) && !(store === "meta" && (k === "deskRevision" || k === "deskOwnerUid"))) {
            (deletes[store] ??= []).push(k);
          }
        }
      }

      if (Object.keys(puts).length === 0 && Object.keys(deletes).length === 0) {
        return current;
      }

      // Sync item.done toggles made by MCP tools into this user's private marks store
      // without writing sharedContent if only `done` changed.
      if (puts.items) {
        const markRows = (puts.marks ??= []);
        const markKeys = new Set(markRows.map((m) => String(m.itemId ?? "")));
        const prevItemsById = new Map(current.bundle.items.map((it) => [it.id, it]));
        const sharedItemChanges: Array<Record<string, unknown>> = [];
        for (const row of puts.items) {
          const id = String(row.id ?? "");
          const prev = id ? prevItemsById.get(id) : undefined;
          const nextDone = Boolean(row.done);
          if (id && nextDone !== Boolean(prev?.done)) {
            if (nextDone && !markKeys.has(id)) {
              markRows.push({ itemId: id, confidence: "solid", at: Date.now() });
            } else if (!nextDone) {
              (deletes.marks ??= []).push(id);
            }
          }
          if (!prev) {
            sharedItemChanges.push(row);
          } else {
            const prevNorm = JSON.stringify({ ...prev, done: false });
            const nextNorm = JSON.stringify({ ...row, done: false });
            if (prevNorm !== nextNorm) sharedItemChanges.push(row);
          }
        }
        if (sharedItemChanges.length) puts.items = sharedItemChanges;
        else delete puts.items;
        if (!markRows.length) delete puts.marks;
      }

      const saved = await applyUserDeskDelta(uid, { puts, deletes });
      if (!saved.ok) throw new Error(saved.error);
      return {
        revision: saved.desk.revision,
        updatedAt: saved.desk.updatedAt,
        bundle: { ...emptyBundle(), ...next, version: 4 as const, exportedAt: saved.desk.updatedAt },
      };
    },
  };
}
