import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { dumpAll, getMeta, getRecordByKey, replaceAll, setDbChangeListener, setDbDirtyListener, setMeta, type StoreName } from "./db";
import {
  OperationType,
  db,
  deskRecordDocId,
  getCurrentUser,
  handleFirestoreError,
  onAuthChange,
  sharedChunkDocId,
  sharedContentDocId,
} from "./firebase";
import { CONTENT_STORES, CONTENT_STORE_SET, PERSONAL_STORES, PERSONAL_STORE_SET } from "./server/desk-validate";
import type { BackupBundle, FileRecord, Mark } from "./types";
import { base64ToBlob, blobToBase64 } from "./util";

export type ConflictInfo = {
  at: number;
  count: number;
  remoteBundle: BackupBundle;
  remoteRevision: number;
};

export type SyncStatus = {
  signedIn: boolean;
  email: string;
  displayName: string;
  syncing: boolean;
  error: string;
  pending: boolean;
};

const ALL_STORES: StoreName[] = [...CONTENT_STORES, ...PERSONAL_STORES];
const CHUNK_CHARS = 450_000;
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_CHUNKS = 19;
const MAX_DOC_BYTES = 900_000;
const MAX_BATCH_BYTES = 7_000_000;
const MIME_RE = /^[a-zA-Z0-9.+_-]+\/[a-zA-Z0-9.+_-]+(; *[a-zA-Z0-9.+_-]+=[a-zA-Z0-9.+_-]+)*$/;
const FILE_ID_RE = /^[a-zA-Z0-9._-]+$/;
const OWNER_META_KEY = "deskOwnerUid";
const PERSONAL_REV_KEY = "personalRevision";
const SHARED_REV_KEY = "sharedRevision";

let applying = false;
let pushing = false;
let pushAgain = false;
let pushTimer: number | null = null;
let started = false;
let sharedSynced = false;
let personalSynced = false;
let sharedHasDocs = false;
let seedingShared = false;
let sessionEpoch = 0;
let unsubShared: Unsubscribe | null = null;
let unsubPersonal: Unsubscribe | null = null;
let unsubAuth: (() => void) | null = null;
let activeUid = "";
let syncError = "";
let remoteChangeCb: (() => void) | null = null;
let lastConflict: ConflictInfo | null = null;

const dirtyPuts = new Map<StoreName, Set<string>>();
const dirtyDeletes = new Map<StoreName, Set<string>>();
const pendingFileOps = new Map<string, "put" | "del">();

export function getSyncConflict(): ConflictInfo | null {
  return lastConflict;
}

export function clearSyncConflict(): void {
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
}

export function getSyncStatus(): SyncStatus {
  const user = getCurrentUser();
  const hasDirty = dirtyPuts.size > 0 || dirtyDeletes.size > 0 || pendingFileOps.size > 0;
  return {
    signedIn: Boolean(user),
    email: user?.email ?? "",
    displayName: user?.displayName ?? user?.email?.split("@")[0] ?? "",
    syncing: pushing,
    error: syncError,
    pending: hasDirty,
  };
}

function notifyAuthUi(): void {
  window.dispatchEvent(new Event("night:auth"));
}

function isStalePersonal(epoch: number, uid: string): boolean {
  return epoch !== sessionEpoch || activeUid !== uid;
}

function recordDirty(store: StoreName, op: "put" | "del", key: string): void {
  if (applying) return;
  if (store === "meta" && (key === "deskRevision" || key === OWNER_META_KEY || key === PERSONAL_REV_KEY || key === SHARED_REV_KEY)) return;
  if (store === "files") pendingFileOps.set(key, op);
  const target = op === "put" ? dirtyPuts : dirtyDeletes;
  const other = op === "put" ? dirtyDeletes : dirtyPuts;
  other.get(store)?.delete(key);
  let set = target.get(store);
  if (!set) {
    set = new Set();
    target.set(store, set);
  }
  set.add(key);
}

function clearDirty(): void {
  dirtyPuts.clear();
  dirtyDeletes.clear();
  pendingFileOps.clear();
}

function clearPersonalDirty(): void {
  for (const s of PERSONAL_STORES) {
    dirtyPuts.delete(s);
    dirtyDeletes.delete(s);
  }
}

function keyFieldFor(store: StoreName | string): string {
  if (store === "meta" || store === "attempts") return "key";
  if (store === "reviews" || store === "stats" || store === "marks" || store === "topicReviews") return "itemId";
  return "id";
}

function isValidFileId(id: string): boolean {
  return Boolean(id) && id.length <= 128 && id !== "." && id !== ".." && FILE_ID_RE.test(id);
}

function safeMimeType(mime: string): string {
  const clean = (mime || "application/octet-stream").trim().slice(0, 128);
  return MIME_RE.test(clean) ? clean : "application/octet-stream";
}

function formatSharedPayload(store: StoreName, row: Record<string, unknown>): Record<string, unknown> {
  if (store === "files") {
    const id = String(row.id ?? "");
    return {
      id,
      name: String(row.name ?? id).slice(0, 256) || id,
      mime: safeMimeType(String(row.mime ?? "")),
      size: typeof row.size === "number" && Number.isFinite(row.size) ? Math.max(0, Math.floor(row.size)) : 0,
      external: true,
      data: "",
    };
  }
  const clean = stripUndefined(row);
  if (store === "items") {
    // Keep completion state strictly personal via each user's private marks store.
    clean.done = false;
  }
  return clean;
}

function stripUndefined(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {})) as Record<string, unknown>;
}

function recordStamp(row: Record<string, unknown>): number {
  const value = row.updatedAt ?? row.lastAt ?? row.lastReview ?? row.completedAt ?? row.at ?? row.createdAt ?? 0;
  return typeof value === "number" ? value : 0;
}

function approxSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

export async function remoteSharedHasContent(): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(db, "sharedContent"), limit(1)));
    return !snap.empty;
  } catch {
    return false;
  }
}

async function deleteSharedFileChunks(fileId: string): Promise<void> {
  if (!isValidFileId(fileId)) return;
  const firstId = await sharedChunkDocId(fileId, 0);
  try {
    const first = await getDoc(doc(db, "sharedFileChunks", firstId));
    if (!first.exists()) return;
    const total = Math.min(MAX_CHUNKS, Math.max(1, Number(first.data().total ?? 1)));
    const batch = writeBatch(db);
    for (let i = 0; i < total; i += 1) {
      const cid = await sharedChunkDocId(fileId, i);
      batch.delete(doc(db, "sharedFileChunks", cid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sharedFileChunks/${firstId}`);
  }
}

async function uploadSharedFileChunks(uid: string, file: FileRecord): Promise<boolean> {
  if (!isValidFileId(file.id)) return false;
  if (file.blob.size > MAX_FILE_BYTES) {
    syncError = `Skipped cloud upload for "${file.name}" (over 6 MB limit).`;
    notifyAuthUi();
    return false;
  }
  const b64 = await blobToBase64(file.blob);
  const total = Math.max(1, Math.ceil(b64.length / CHUNK_CHARS));
  if (total > MAX_CHUNKS) return false;

  const firstId = await sharedChunkDocId(file.id, 0);
  const oldFirst = await getDoc(doc(db, "sharedFileChunks", firstId)).catch(() => null);
  const prevTotal = oldFirst?.exists() ? Math.min(MAX_CHUNKS, Math.max(0, Number(oldFirst.data().total ?? 0))) : 0;

  const now = Date.now();
  const safeName = (file.name || file.id).slice(0, 256);
  const safeMime = safeMimeType(file.mime || "application/octet-stream");

  for (let start = 0; start < total; start += 10) {
    const batch = writeBatch(db);
    const end = Math.min(total, start + 10);
    for (let i = start; i < end; i += 1) {
      const cid = await sharedChunkDocId(file.id, i);
      batch.set(doc(db, "sharedFileChunks", cid), {
        updatedBy: uid,
        fileId: file.id,
        index: i,
        total,
        name: safeName,
        mime: safeMime,
        size: file.blob.size,
        data: b64.slice(i * CHUNK_CHARS, (i + 1) * CHUNK_CHARS),
        updatedAt: now,
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `sharedFileChunks/${file.id}`);
    }
  }

  if (prevTotal > total) {
    const batch = writeBatch(db);
    for (let i = total; i < prevTotal; i += 1) {
      const cid = await sharedChunkDocId(file.id, i);
      batch.delete(doc(db, "sharedFileChunks", cid));
    }
    await batch.commit().catch(() => undefined);
  }
  return true;
}

async function downloadSharedFileChunks(fileId: string): Promise<FileRecord | null> {
  if (!isValidFileId(fileId)) return null;
  const firstId = await sharedChunkDocId(fileId, 0);
  try {
    const first = await getDoc(doc(db, "sharedFileChunks", firstId));
    if (!first.exists()) return null;
    const head = first.data();
    const total = Math.min(MAX_CHUNKS, Math.max(1, Number(head.total ?? 1)));
    const parts = [String(head.data ?? "")];
    for (let i = 1; i < total; i += 1) {
      const cid = await sharedChunkDocId(fileId, i);
      const snap = await getDoc(doc(db, "sharedFileChunks", cid));
      if (!snap.exists()) return null;
      parts.push(String(snap.data().data ?? ""));
    }
    const mime = String(head.mime || "application/octet-stream");
    const blob = base64ToBlob(parts.join(""), mime);
    return {
      id: fileId,
      name: String(head.name || fileId),
      mime,
      size: blob.size,
      blob,
    };
  } catch {
    return null;
  }
}

async function hydrateFiles(bundleFiles: BackupBundle["files"]): Promise<FileRecord[]> {
  const existing = await dumpAll().then((d) => new Map(d.files.map((f) => [f.id, f])));
  const files: FileRecord[] = [];
  for (const row of bundleFiles ?? []) {
    if (row.data) {
      files.push({
        id: row.id,
        name: row.name,
        mime: row.mime,
        size: row.size,
        blob: base64ToBlob(row.data, row.mime),
      });
      continue;
    }
    const local = existing.get(row.id);
    if (local) {
      files.push(local);
      continue;
    }
    const downloaded = await downloadSharedFileChunks(row.id);
    if (downloaded) files.push(downloaded);
  }
  return files;
}

async function commitBatchedOps(
  colName: string,
  ops: Array<
    | { kind: "set"; docId: string; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; docId: string; bytes: number }
  >,
): Promise<void> {
  let batch = writeBatch(db);
  let count = 0;
  let bytes = 0;
  const commit = async () => {
    if (!count) return;
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colName);
    }
    batch = writeBatch(db);
    count = 0;
    bytes = 0;
  };
  for (const op of ops) {
    if (count > 0 && (count >= 400 || bytes + op.bytes > MAX_BATCH_BYTES)) {
      await commit();
    }
    const ref = doc(db, colName, op.docId);
    if (op.kind === "set") batch.set(ref, op.data);
    else batch.delete(ref);
    count += 1;
    bytes += op.bytes;
  }
  await commit();
}

async function writeSharedRecords(
  uid: string,
  puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }>,
  deletes: Array<{ store: StoreName; recordKey: string }>,
): Promise<{ rev: number; skippedOversized: boolean }> {
  const now = Date.now();
  let skippedOversized = false;
  const ops: Array<
    | { kind: "set"; docId: string; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; docId: string; bytes: number }
  > = [];

  for (const item of puts) {
    if (!CONTENT_STORE_SET.has(item.store)) continue;
    if (!item.recordKey || item.recordKey.length > 256) {
      skippedOversized = true;
      continue;
    }
    const payload = formatSharedPayload(item.store, item.payload);
    const bytes = approxSize(payload);
    if (bytes > MAX_DOC_BYTES) {
      skippedOversized = true;
      syncError = `Skipped cloud sync for oversized shared record (${item.store}).`;
      notifyAuthUi();
      continue;
    }
    const docId = await sharedContentDocId(item.store, item.recordKey);
    ops.push({
      kind: "set",
      docId,
      data: { store: item.store, recordKey: item.recordKey, payload, updatedBy: uid, updatedAt: now },
      bytes: bytes + 256,
    });
  }

  for (const item of deletes) {
    if (!CONTENT_STORE_SET.has(item.store) || !item.recordKey || item.recordKey.length > 256) continue;
    const docId = await sharedContentDocId(item.store, item.recordKey);
    ops.push({ kind: "del", docId, bytes: 256 });
  }

  await commitBatchedOps("sharedContent", ops);
  return { rev: now, skippedOversized };
}

async function writePersonalRecords(
  ownerId: string,
  puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }>,
  deletes: Array<{ store: StoreName; recordKey: string }>,
  epoch: number,
): Promise<{ rev: number; skippedOversized: boolean }> {
  const now = Date.now();
  let skippedOversized = false;
  const ops: Array<
    | { kind: "set"; docId: string; data: Record<string, unknown>; bytes: number }
    | { kind: "del"; docId: string; bytes: number }
  > = [];

  for (const item of puts) {
    if (isStalePersonal(epoch, ownerId)) return { rev: 0, skippedOversized };
    if (!PERSONAL_STORE_SET.has(item.store)) continue;
    if (item.store === "meta" && (item.recordKey === "deskRevision" || item.recordKey === OWNER_META_KEY || item.recordKey === PERSONAL_REV_KEY || item.recordKey === SHARED_REV_KEY)) continue;
    if (!item.recordKey || item.recordKey.length > 256) {
      skippedOversized = true;
      continue;
    }
    const payload = stripUndefined(item.payload);
    const bytes = approxSize(payload);
    if (bytes > MAX_DOC_BYTES) {
      skippedOversized = true;
      syncError = `Skipped cloud sync for oversized record (${item.store}).`;
      notifyAuthUi();
      continue;
    }
    const docId = await deskRecordDocId(ownerId, item.store, item.recordKey);
    ops.push({
      kind: "set",
      docId,
      data: { ownerId, store: item.store, recordKey: item.recordKey, payload, updatedAt: now },
      bytes: bytes + 256,
    });
  }

  for (const item of deletes) {
    if (isStalePersonal(epoch, ownerId)) return { rev: 0, skippedOversized };
    if (!PERSONAL_STORE_SET.has(item.store) || !item.recordKey || item.recordKey.length > 256) continue;
    const docId = await deskRecordDocId(ownerId, item.store, item.recordKey);
    ops.push({ kind: "del", docId, bytes: 256 });
  }

  await commitBatchedOps("deskRecords", ops);
  return { rev: now, skippedOversized };
}

async function flushPendingFiles(uid: string): Promise<void> {
  if (!pendingFileOps.size) return;
  const entries = [...pendingFileOps.entries()];
  pendingFileOps.clear();
  for (const [id, op] of entries) {
    if (op === "del") {
      await deleteSharedFileChunks(id);
    } else {
      const rec = (await getRecordByKey("files", id)) as FileRecord | undefined;
      if (rec) await uploadSharedFileChunks(uid, rec);
    }
  }
}

async function applySharedContent(
  shared: {
    subjects: BackupBundle["subjects"];
    chapters: BackupBundle["chapters"];
    items: BackupBundle["items"];
    files: BackupBundle["files"];
  },
  revision: number,
  preserveDirty = true,
): Promise<void> {
  const dump = await dumpAll();
  const solidIds = new Set(dump.marks.filter((m) => m.confidence === "solid").map((m) => m.itemId));
  const files = await hydrateFiles(shared.files);

  const nextShared: Record<string, Array<Record<string, unknown>>> = {
    subjects: structuredClone(shared.subjects) as unknown as Array<Record<string, unknown>>,
    chapters: structuredClone(shared.chapters) as unknown as Array<Record<string, unknown>>,
    items: shared.items.map((it) => ({ ...it, done: solidIds.has(it.id) })) as unknown as Array<Record<string, unknown>>,
    files: structuredClone(shared.files) as unknown as Array<Record<string, unknown>>,
  };

  if (preserveDirty) {
    for (const store of CONTENT_STORES) {
      const kf = keyFieldFor(store);
      const puts = dirtyPuts.get(store);
      if (puts?.size) {
        const byKey = new Map(nextShared[store].map((r) => [String(r[kf] ?? ""), r]));
        for (const k of puts) {
          const rec = await getRecordByKey(store, k);
          if (rec && typeof rec === "object" && store !== "files") byKey.set(k, rec as Record<string, unknown>);
        }
        nextShared[store] = [...byKey.values()];
      }
      const dels = dirtyDeletes.get(store);
      if (dels?.size) {
        nextShared[store] = nextShared[store].filter((r) => !dels.has(String(r[kf] ?? "")));
      }
    }
  }

  applying = true;
  try {
    await replaceAll({
      subjects: nextShared.subjects as unknown as BackupBundle["subjects"],
      chapters: nextShared.chapters as unknown as BackupBundle["chapters"],
      items: nextShared.items as unknown as BackupBundle["items"],
      files,
      reviews: dump.reviews,
      sessions: dump.sessions,
      plan: dump.plan,
      stats: dump.stats,
      meta: [
        ...dump.meta.filter((r) => r.key !== SHARED_REV_KEY),
        { key: SHARED_REV_KEY, value: revision },
      ],
      marks: dump.marks,
      mistakes: dump.mistakes,
      topicReviews: dump.topicReviews,
      ducks: dump.ducks,
      examHistory: dump.examHistory,
      snippets: dump.snippets,
      attempts: dump.attempts,
      reviewLogs: dump.reviewLogs,
    });
  } finally {
    applying = false;
  }
}

async function applyPersonalState(
  personal: Record<string, Array<Record<string, unknown>>>,
  revision: number,
  ownerId: string,
  epoch: number,
  preserveDirty = false,
): Promise<void> {
  if (isStalePersonal(epoch, ownerId)) return;
  const dump = await dumpAll();
  if (isStalePersonal(epoch, ownerId)) return;

  const nextPersonal = structuredClone(personal);
  if (preserveDirty) {
    for (const store of PERSONAL_STORES) {
      const kf = keyFieldFor(store);
      const puts = dirtyPuts.get(store);
      if (puts?.size) {
        const byKey = new Map((nextPersonal[store] ?? []).map((r) => [String(r[kf] ?? ""), r]));
        for (const k of puts) {
          const rec = await getRecordByKey(store, k);
          if (rec && typeof rec === "object") byKey.set(k, rec as Record<string, unknown>);
        }
        nextPersonal[store] = [...byKey.values()];
      }
      const dels = dirtyDeletes.get(store);
      if (dels?.size) {
        nextPersonal[store] = (nextPersonal[store] ?? []).filter((r) => !dels.has(String(r[kf] ?? "")));
      }
    }
  }

  const marks = (nextPersonal.marks ?? []) as unknown as Mark[];
  const solidIds = new Set(marks.filter((m) => m.confidence === "solid").map((m) => m.itemId));
  const hydratedItems = dump.items.map((it) => ({ ...it, done: solidIds.has(it.id) }));

  applying = true;
  try {
    await replaceAll({
      subjects: dump.subjects,
      chapters: dump.chapters,
      items: hydratedItems,
      files: dump.files,
      reviews: (nextPersonal.reviews ?? []) as unknown as BackupBundle["reviews"],
      sessions: (nextPersonal.sessions ?? []) as unknown as BackupBundle["sessions"],
      plan: (nextPersonal.plan ?? []) as unknown as BackupBundle["plan"],
      stats: (nextPersonal.stats ?? []) as unknown as BackupBundle["stats"],
      meta: [
        ...((nextPersonal.meta ?? []) as unknown as BackupBundle["meta"]).filter(
          (row) => row.key !== "deskRevision" && row.key !== OWNER_META_KEY && row.key !== PERSONAL_REV_KEY && row.key !== SHARED_REV_KEY,
        ),
        { key: PERSONAL_REV_KEY, value: revision },
        { key: SHARED_REV_KEY, value: dump.meta.find((m) => m.key === SHARED_REV_KEY)?.value ?? 0 },
        { key: OWNER_META_KEY, value: ownerId },
      ],
      marks,
      mistakes: (nextPersonal.mistakes ?? []) as unknown as NonNullable<BackupBundle["mistakes"]>,
      topicReviews: (nextPersonal.topicReviews ?? []) as unknown as NonNullable<BackupBundle["topicReviews"]>,
      ducks: (nextPersonal.ducks ?? []) as unknown as NonNullable<BackupBundle["ducks"]>,
      examHistory: (nextPersonal.examHistory ?? []) as unknown as NonNullable<BackupBundle["examHistory"]>,
      snippets: (nextPersonal.snippets ?? []) as unknown as NonNullable<BackupBundle["snippets"]>,
      attempts: (nextPersonal.attempts ?? []) as unknown as NonNullable<BackupBundle["attempts"]>,
      reviewLogs: (nextPersonal.reviewLogs ?? []) as unknown as NonNullable<BackupBundle["reviewLogs"]>,
    });
    if (!preserveDirty) clearPersonalDirty();
  } finally {
    applying = false;
  }
}

async function clearLocalPersonalState(): Promise<void> {
  const dump = await dumpAll();
  applying = true;
  try {
    await replaceAll({
      subjects: dump.subjects,
      chapters: dump.chapters,
      items: dump.items.map((it) => ({ ...it, done: false })),
      files: dump.files,
      reviews: [],
      sessions: [],
      plan: [],
      stats: [],
      meta: dump.meta.filter((m) => m.key === SHARED_REV_KEY),
      marks: [],
      mistakes: [],
      topicReviews: [],
      ducks: [],
      examHistory: [],
      snippets: [],
      attempts: [],
      reviewLogs: [],
    });
    clearPersonalDirty();
  } finally {
    applying = false;
  }
}

async function seedEmptySharedFromLocal(uid: string): Promise<void> {
  if (seedingShared || sharedHasDocs) return;
  seedingShared = true;
  try {
    const dump = await dumpAll();
    if (!dump.subjects.length && !dump.items.length) return;
    const puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
    for (const s of dump.subjects) puts.push({ store: "subjects", recordKey: s.id, payload: s as unknown as Record<string, unknown> });
    for (const c of dump.chapters) puts.push({ store: "chapters", recordKey: c.id, payload: c as unknown as Record<string, unknown> });
    for (const it of dump.items) puts.push({ store: "items", recordKey: it.id, payload: it as unknown as Record<string, unknown> });
    for (const f of dump.files) {
      if (f.blob.size > MAX_FILE_BYTES) continue;
      const uploaded = await uploadSharedFileChunks(uid, f);
      if (!uploaded) continue;
      puts.push({ store: "files", recordKey: f.id, payload: { id: f.id, name: f.name, mime: f.mime, size: f.blob.size } });
    }
    if (puts.length) {
      const { rev } = await writeSharedRecords(uid, puts, []);
      if (rev) {
        sharedHasDocs = true;
        await setMeta(SHARED_REV_KEY, rev);
      }
    }
  } finally {
    seedingShared = false;
  }
}

export async function keepLocalOnConflict(): Promise<void> {
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
  await pushDesk();
}

export async function acceptRemoteOnConflict(): Promise<void> {
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
  window.dispatchEvent(new Event("night:desk"));
}

export async function pushDesk(): Promise<void> {
  if (applying) return;
  const user = getCurrentUser();
  if (!user || !sharedSynced) {
    notifyAuthUi();
    return;
  }
  if (pushing) {
    pushAgain = true;
    return;
  }
  const uid = user.uid;
  const epoch = sessionEpoch;
  pushing = true;
  syncError = "";
  notifyAuthUi();
  try {
    await flushPendingFiles(uid);

    const sharedPuts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
    const sharedDels: Array<{ store: StoreName; recordKey: string }> = [];
    const personalPuts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
    const personalDels: Array<{ store: StoreName; recordKey: string }> = [];

    for (const [store, keys] of dirtyPuts.entries()) {
      for (const key of keys) {
        const rec = await getRecordByKey(store, key);
        if (!rec || typeof rec !== "object") continue;
        if (CONTENT_STORE_SET.has(store)) {
          if (store === "files") {
            const f = rec as FileRecord;
            if (f.blob.size > MAX_FILE_BYTES) continue;
            sharedPuts.push({ store, recordKey: key, payload: { id: f.id, name: f.name, mime: f.mime, size: f.blob.size } });
          } else {
            sharedPuts.push({ store, recordKey: key, payload: rec as Record<string, unknown> });
          }
        } else {
          personalPuts.push({ store, recordKey: key, payload: rec as Record<string, unknown> });
        }
      }
    }
    for (const [store, keys] of dirtyDeletes.entries()) {
      for (const key of keys) {
        if (CONTENT_STORE_SET.has(store)) sharedDels.push({ store, recordKey: key });
        else personalDels.push({ store, recordKey: key });
      }
    }

    if (!sharedPuts.length && !sharedDels.length && !personalPuts.length && !personalDels.length) return;

    const snapPuts = new Map([...dirtyPuts.entries()].map(([k, v]) => [k, new Set(v)]));
    const snapDels = new Map([...dirtyDeletes.entries()].map(([k, v]) => [k, new Set(v)]));
    dirtyPuts.clear();
    dirtyDeletes.clear();

    try {
      if (sharedPuts.length || sharedDels.length) {
        const { rev } = await writeSharedRecords(uid, sharedPuts, sharedDels);
        if (rev) await setMeta(SHARED_REV_KEY, rev);
      }
      if (personalSynced && (personalPuts.length || personalDels.length)) {
        const { rev } = await writePersonalRecords(uid, personalPuts, personalDels, epoch);
        if (rev && !isStalePersonal(epoch, uid)) await setMeta(PERSONAL_REV_KEY, rev);
      }
    } catch {
      for (const [k, v] of snapPuts) for (const id of v) dirtyPuts.set(k, (dirtyPuts.get(k) ?? new Set()).add(id));
      for (const [k, v] of snapDels) for (const id of v) dirtyDeletes.set(k, (dirtyDeletes.get(k) ?? new Set()).add(id));
      syncError = "Cloud sync failed. Check your connection and try again.";
    }
  } finally {
    if (epoch === sessionEpoch) {
      pushing = false;
      notifyAuthUi();
      if (pushAgain) {
        pushAgain = false;
        schedulePush();
      }
    }
  }
}

export async function pullDeskIfNewer(): Promise<boolean> {
  return false;
}

function schedulePush(): void {
  if (applying) return;
  if (!getCurrentUser()) {
    notifyAuthUi();
    return;
  }
  if (pushTimer) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    pushTimer = null;
    void pushDesk();
  }, 400);
}

function startSharedListener(): void {
  unsubShared?.();
  unsubShared = onSnapshot(
    collection(db, "sharedContent"),
    (snap) => {
      if (snap.metadata.hasPendingWrites && sharedSynced) return;
      void (async () => {
        try {
          if (snap.empty) {
            sharedHasDocs = false;
            sharedSynced = true;
            const user = getCurrentUser();
            if (user) await seedEmptySharedFromLocal(user.uid);
            notifyAuthUi();
            return;
          }
          sharedHasDocs = true;
          const shared = {
            subjects: [] as BackupBundle["subjects"],
            chapters: [] as BackupBundle["chapters"],
            items: [] as BackupBundle["items"],
            files: [] as BackupBundle["files"],
          };
          let maxUpdated = 0;
          for (const d of snap.docs) {
            const data = d.data() as { store?: string; payload?: Record<string, unknown>; updatedAt?: number };
            if (!data.store || !CONTENT_STORE_SET.has(data.store) || !data.payload) continue;
            (shared[data.store as keyof typeof shared] as unknown[]).push(data.payload);
            if (typeof data.updatedAt === "number" && data.updatedAt > maxUpdated) maxUpdated = data.updatedAt;
          }
          await applySharedContent(shared, maxUpdated, true);
          sharedSynced = true;
          notifyAuthUi();
          remoteChangeCb?.();
        } catch {
          syncError = "Could not sync shared study content. Please retry.";
          notifyAuthUi();
        }
      })();
    },
    (error) => {
      syncError = "Could not load shared study content.";
      notifyAuthUi();
      try {
        handleFirestoreError(error, OperationType.LIST, "sharedContent");
      } catch {
        // logged
      }
    },
  );
}

function stopPersonalListener(clearQueuedState = false): void {
  sessionEpoch += 1;
  unsubPersonal?.();
  unsubPersonal = null;
  activeUid = "";
  personalSynced = false;
  if (pushTimer) {
    window.clearTimeout(pushTimer);
    pushTimer = null;
  }
  if (clearQueuedState) {
    clearPersonalDirty();
    lastConflict = null;
    pushing = false;
    pushAgain = false;
    window.dispatchEvent(new Event("night:conflict"));
  }
}

function startPersonalListener(uid: string): void {
  stopPersonalListener(true);
  activeUid = uid;
  const epoch = sessionEpoch;
  syncError = "";
  notifyAuthUi();

  const q = query(collection(db, "deskRecords"), where("ownerId", "==", uid));
  unsubPersonal = onSnapshot(
    q,
    (snap) => {
      if (isStalePersonal(epoch, uid)) return;
      if (snap.metadata.hasPendingWrites && personalSynced) return;
      void (async () => {
        try {
          const remote: Record<string, Array<Record<string, unknown>>> = {};
          for (const s of PERSONAL_STORES) remote[s] = [];
          let maxUpdated = 0;
          for (const d of snap.docs) {
            const data = d.data() as { store?: string; payload?: Record<string, unknown>; updatedAt?: number };
            if (!data.store || !PERSONAL_STORE_SET.has(data.store) || !data.payload) continue;
            remote[data.store].push(data.payload);
            if (typeof data.updatedAt === "number" && data.updatedAt > maxUpdated) maxUpdated = data.updatedAt;
          }

          if (!personalSynced) {
            const storedOwner = await getMeta<string>(OWNER_META_KEY, "");
            if (isStalePersonal(epoch, uid)) return;
            if (storedOwner && storedOwner !== uid) {
              await clearLocalPersonalState();
            }
            if (sharedSynced && !sharedHasDocs) {
              await seedEmptySharedFromLocal(uid);
            }
            if (snap.empty) {
              const dump = await dumpAll();
              const puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
              const dumpMap = dump as unknown as Record<string, Array<Record<string, unknown>>>;
              for (const store of PERSONAL_STORES) {
                const kf = keyFieldFor(store);
                for (const row of dumpMap[store] ?? []) {
                  const k = String(row[kf] ?? "");
                  if (!k || (store === "meta" && (k === "deskRevision" || k === OWNER_META_KEY || k === PERSONAL_REV_KEY || k === SHARED_REV_KEY))) continue;
                  puts.push({ store, recordKey: k, payload: row });
                }
              }
              const { rev } = await writePersonalRecords(uid, puts, [], epoch);
              if (!isStalePersonal(epoch, uid)) {
                await setMeta(OWNER_META_KEY, uid);
                await setMeta(PERSONAL_REV_KEY, rev);
                personalSynced = true;
                notifyAuthUi();
              }
              return;
            }
            await applyPersonalState(remote, maxUpdated, uid, epoch, false);
            personalSynced = true;
            notifyAuthUi();
            remoteChangeCb?.();
            return;
          }

          const localRev = await getMeta(PERSONAL_REV_KEY, 0);
          if (isStalePersonal(epoch, uid)) return;
          if (maxUpdated > localRev || snap.docChanges().some((c) => c.type === "removed")) {
            await applyPersonalState(remote, maxUpdated, uid, epoch, true);
            remoteChangeCb?.();
          }
        } catch {
          if (!isStalePersonal(epoch, uid)) {
            syncError = "Could not sync your personal progress. Please retry.";
            notifyAuthUi();
          }
        }
      })();
    },
    (error) => {
      if (isStalePersonal(epoch, uid)) return;
      syncError = "Personal sync needs permission or a moment to reconnect.";
      notifyAuthUi();
      try {
        handleFirestoreError(error, OperationType.LIST, "deskRecords");
      } catch {
        // logged
      }
    },
  );
}

export function startDeskSync(onRemoteChange: () => void): void {
  remoteChangeCb = onRemoteChange;
  if (started) return;
  started = true;
  setDbDirtyListener(recordDirty);
  setDbChangeListener(schedulePush);
  startSharedListener();
  unsubAuth = onAuthChange((user) => {
    if (!user) {
      const hadUser = activeUid !== "";
      stopPersonalListener(true);
      syncError = "";
      if (hadUser) {
        void clearLocalPersonalState().then(() => {
          remoteChangeCb?.();
          notifyAuthUi();
        });
      } else {
        notifyAuthUi();
      }
      return;
    }
    if (activeUid !== user.uid) {
      startPersonalListener(user.uid);
    }
  });
}

export function stopDeskSync(): void {
  unsubShared?.();
  unsubShared = null;
  stopPersonalListener(true);
  unsubAuth?.();
  unsubAuth = null;
}

export { ALL_STORES, clearDirty, recordStamp };
