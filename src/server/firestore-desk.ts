import { createHash } from "node:crypto";
import type { BackupBundle } from "../types";
import type { DeskDelta, DeskFile } from "./desk-store";
import { ALLOWED_STORES, ALLOWED_STORE_SET, FILE_ID_RE, MIME_RE, isValidStoreRecord, type StoreKey } from "./desk-validate";
import { adminDb } from "./firebase-admin";

const CHUNK_CHARS = 450_000;
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_CHUNKS = 19;
const MAX_DOC_BYTES = 900_000;
const MAX_BATCH_BYTES = 7_000_000;
const MAX_RECORDS_PER_REQUEST = 5000;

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

function recordDocId(uid: string, store: string, recordKey: string): string {
  return `${uid}_${store}_${sha256Hex(recordKey, 40)}`;
}

function chunkDocId(uid: string, fileId: string, index: number): string {
  return `${uid}_${sha256Hex(fileId, 24)}_${index}`;
}

function stripUndefined(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {})) as Record<string, unknown>;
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

export async function readUserDesk(uid: string): Promise<DeskFile> {
  const snap = await adminDb.collection("deskRecords").where("ownerId", "==", uid).limit(MAX_RECORDS_PER_REQUEST).get();
  const bundle = emptyBundle() as unknown as Record<string, unknown[]>;
  let maxUpdatedAt = 0;

  for (const doc of snap.docs) {
    const data = doc.data() as {
      store?: string;
      payload?: Record<string, unknown>;
      updatedAt?: number;
    };
    if (!data.store || !ALLOWED_STORE_SET.has(data.store) || !data.payload) continue;
    bundle[data.store].push(data.payload);
    if (typeof data.updatedAt === "number" && data.updatedAt > maxUpdatedAt) {
      maxUpdatedAt = data.updatedAt;
    }
  }

  return {
    revision: maxUpdatedAt,
    updatedAt: maxUpdatedAt,
    bundle: bundle as unknown as BackupBundle,
  };
}

export async function readUserDeskRevision(uid: string): Promise<{ revision: number; updatedAt: number }> {
  const snap = await adminDb.collection("deskRecords").where("ownerId", "==", uid).select("updatedAt").limit(MAX_RECORDS_PER_REQUEST).get();
  let maxUpdatedAt = 0;
  for (const doc of snap.docs) {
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
  const nextItems = bundle.items?.length ?? 0;
  if (currentItems >= 1000 && nextItems < currentItems * 0.8) {
    return { ok: false, desk: current, error: "Refusing to replace the desk with a much smaller copy." };
  }

  const now = Math.max(Date.now(), current.revision + 1);
  const desired = new Set<string>();
  const ops: Array<
    | { kind: "set"; ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; ref: FirebaseFirestore.DocumentReference; bytes: number }
  > = [];

  let recordCount = 0;
  const source = bundle as unknown as Record<string, unknown>;
  for (const store of ALLOWED_STORES) {
    const rows = Array.isArray(source[store]) ? (source[store] as Array<Record<string, unknown>>) : [];
    const keyField = keyFieldFor(store);
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      recordCount += 1;
      if (recordCount > MAX_RECORDS_PER_REQUEST) throw new Error("Too many records in desk payload.");
      const recordKey = String(row[keyField] ?? "");
      if (!recordKey || (store === "meta" && recordKey === "deskRevision")) continue;
      if (recordKey.length > 256) throw new Error(`Record key too long in ${store}.`);
      const payload =
        store === "files"
          ? {
              id: row.id,
              name: String(row.name ?? row.id).slice(0, 256),
              mime: safeMimeType(String(row.mime ?? "")),
              size: typeof row.size === "number" ? Math.max(0, Math.floor(row.size)) : 0,
              external: true,
              data: "",
            }
          : stripUndefined(row);
      if (!isValidStoreRecord(store, recordKey, payload)) {
        throw new Error(`Invalid record schema for ${store}/${recordKey}.`);
      }
      const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
      if (bytes > MAX_DOC_BYTES) {
        throw new Error(`Record ${store}/${recordKey} exceeds maximum size.`);
      }
      const docId = recordDocId(uid, store, recordKey);
      desired.add(docId);
      ops.push({
        kind: "set",
        ref: adminDb.collection("deskRecords").doc(docId),
        data: { ownerId: uid, store, recordKey, payload, updatedAt: now },
        bytes: bytes + 256,
      });
    }
  }

  const existingSnap = await adminDb.collection("deskRecords").where("ownerId", "==", uid).select().limit(MAX_RECORDS_PER_REQUEST).get();
  for (const doc of existingSnap.docs) {
    if (!desired.has(doc.id)) {
      ops.push({ kind: "del", ref: doc.ref, bytes: 256 });
    }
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
    for (const key of keys) {
      if (ops.length >= MAX_RECORDS_PER_REQUEST) throw new Error("Delta exceeds maximum operations.");
      const recordKey = String(key ?? "");
      if (!recordKey || recordKey.length > 256) continue;
      ops.push({ kind: "del", ref: adminDb.collection("deskRecords").doc(recordDocId(uid, store, recordKey)), bytes: 256 });
    }
  }

  for (const [store, rows] of Object.entries(delta.puts ?? {})) {
    if (!ALLOWED_STORE_SET.has(store) || !Array.isArray(rows)) continue;
    const keyField = keyFieldFor(store);
    for (const row of rows) {
      if (ops.length >= MAX_RECORDS_PER_REQUEST) throw new Error("Delta exceeds maximum operations.");
      if (!row || typeof row !== "object") continue;
      const recordKey = String(row[keyField] ?? "");
      if (!recordKey || (store === "meta" && recordKey === "deskRevision")) continue;
      if (recordKey.length > 256) throw new Error(`Record key too long in ${store}.`);
      const payload =
        store === "files"
          ? {
              id: row.id,
              name: String(row.name ?? row.id).slice(0, 256),
              mime: safeMimeType(String(row.mime ?? "")),
              size: typeof row.size === "number" ? Math.max(0, Math.floor(row.size)) : 0,
              external: true,
              data: "",
            }
          : stripUndefined(row);
      if (!isValidStoreRecord(store, recordKey, payload)) {
        throw new Error(`Invalid record schema for ${store}/${recordKey}.`);
      }
      const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
      if (bytes > MAX_DOC_BYTES) {
        throw new Error(`Record ${store}/${recordKey} exceeds maximum size.`);
      }
      ops.push({
        kind: "set",
        ref: adminDb.collection("deskRecords").doc(recordDocId(uid, store as StoreKey, recordKey)),
        data: { ownerId: uid, store, recordKey, payload, updatedAt: now },
        bytes: bytes + 256,
      });
    }
  }

  await commitOpsInChunks(ops);

  return { ok: true, desk: { revision: now, updatedAt: now, bundle: emptyBundle() } };
}

export async function writeUserDeskFile(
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

  const firstOld = await adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, 0)).get();
  const prevTotal = firstOld.exists ? Math.min(MAX_CHUNKS, Math.max(0, Number(firstOld.get("total") ?? 0))) : 0;

  const now = Date.now();
  const safeName = (name || safe).slice(0, 256);
  const safeMime = safeMimeType(mime);

  for (let start = 0; start < total; start += 10) {
    const batch = adminDb.batch();
    const end = Math.min(total, start + 10);
    for (let i = start; i < end; i += 1) {
      batch.set(adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, i)), {
        ownerId: uid,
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

  // Delete only trailing chunks after the new upload succeeds atomically.
  if (prevTotal > total) {
    const batch = adminDb.batch();
    for (let i = total; i < prevTotal; i += 1) {
      batch.delete(adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, i)));
    }
    await batch.commit();
  }
}

export async function readUserDeskFile(
  uid: string,
  id: string,
): Promise<{ bytes: Buffer; mime: string; name: string } | null> {
  const safe = assertValidFileId(id);
  const first = await adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, 0)).get();
  if (!first.exists) return null;
  const firstData = first.data() as {
    ownerId?: string;
    total?: number;
    mime?: string;
    name?: string;
    data?: string;
  };
  if (firstData.ownerId !== uid) return null;
  const total = Math.min(MAX_CHUNKS, Math.max(1, Number(firstData.total ?? 1)));
  const parts = [String(firstData.data ?? "")];
  for (let i = 1; i < total; i += 1) {
    const snap = await adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, i)).get();
    if (!snap.exists || snap.get("ownerId") !== uid) return null;
    parts.push(String(snap.get("data") ?? ""));
  }
  return {
    bytes: Buffer.from(parts.join(""), "base64"),
    mime: firstData.mime || "application/octet-stream",
    name: firstData.name || safe,
  };
}

export async function deleteUserDeskFile(uid: string, id: string): Promise<void> {
  const safe = assertValidFileId(id);
  const first = await adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, 0)).get();
  if (!first.exists || first.get("ownerId") !== uid) return;
  const total = Math.min(MAX_CHUNKS, Math.max(1, Number(first.get("total") ?? 1)));
  const batch = adminDb.batch();
  for (let i = 0; i < total; i += 1) {
    batch.delete(adminDb.collection("deskFileChunks").doc(chunkDocId(uid, safe, i)));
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
