import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import { dumpAll, getMeta, getRecordByKey, replaceAll, seedIfNeeded, setDbChangeListener, setDbDirtyListener, setMeta, type StoreName } from "./db";
import {
  OperationType,
  db,
  deskChunkDocId,
  deskRecordDocId,
  getCurrentUser,
  handleFirestoreError,
  onAuthChange,
} from "./firebase";
import type { BackupBundle, FileRecord } from "./types";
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

const ALL_STORES: StoreName[] = [
  "subjects",
  "chapters",
  "items",
  "reviews",
  "sessions",
  "plan",
  "files",
  "stats",
  "meta",
  "marks",
  "mistakes",
  "topicReviews",
  "ducks",
  "examHistory",
  "snippets",
  "attempts",
  "reviewLogs",
];

const ALLOWED_SET = new Set<string>(ALL_STORES);
const CHUNK_CHARS = 450_000;
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const MAX_CHUNKS = 19;
const MAX_DOC_BYTES = 900_000;
const MAX_BATCH_BYTES = 7_000_000;
const MIME_RE = /^[a-zA-Z0-9.+_-]+\/[a-zA-Z0-9.+_-]+(; *[a-zA-Z0-9.+_-]+=[a-zA-Z0-9.+_-]+)*$/;
const FILE_ID_RE = /^[a-zA-Z0-9._-]+$/;
const OWNER_META_KEY = "deskOwnerUid";

let applying = false;
let pushing = false;
let pushAgain = false;
let pushTimer: number | null = null;
let started = false;
let initialSynced = false;
let sessionEpoch = 0;
let unsubSnapshot: Unsubscribe | null = null;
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

function isStale(epoch: number, uid: string): boolean {
  return epoch !== sessionEpoch || activeUid !== uid;
}

function recordDirty(store: StoreName, op: "put" | "del", key: string): void {
  if (applying) return;
  if (store === "meta" && (key === "deskRevision" || key === OWNER_META_KEY)) return;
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

function formatFileMeta(row: Record<string, unknown>): Record<string, unknown> {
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

async function clearLocalDeskForAccountSwitch(): Promise<void> {
  applying = true;
  try {
    await replaceAll({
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
    });
    await seedIfNeeded();
    clearDirty();
  } finally {
    applying = false;
  }
}

async function toBundle(includeBlobs = false): Promise<BackupBundle> {
  const dump = await dumpAll();
  const files = [];
  for (const file of dump.files) {
    files.push({
      id: file.id,
      name: file.name,
      mime: file.mime,
      size: file.blob.size,
      external: !includeBlobs,
      data: includeBlobs ? await blobToBase64(file.blob) : "",
    });
  }
  return {
    version: 4,
    exportedAt: Date.now(),
    subjects: dump.subjects,
    chapters: dump.chapters,
    items: dump.items,
    reviews: dump.reviews,
    sessions: dump.sessions,
    plan: dump.plan,
    stats: dump.stats,
    meta: dump.meta.filter((row) => row.key !== "deskRevision" && row.key !== OWNER_META_KEY),
    files,
    marks: dump.marks,
    mistakes: dump.mistakes,
    topicReviews: dump.topicReviews,
    ducks: dump.ducks,
    examHistory: dump.examHistory,
    snippets: dump.snippets,
    attempts: dump.attempts,
    reviewLogs: dump.reviewLogs,
  };
}

async function deleteFileChunks(ownerId: string, fileId: string, epoch: number): Promise<void> {
  if (!isValidFileId(fileId) || isStale(epoch, ownerId)) return;
  const firstId = await deskChunkDocId(ownerId, fileId, 0);
  const firstRef = doc(db, "deskFileChunks", firstId);
  try {
    const first = await getDoc(firstRef);
    if (!first.exists() || isStale(epoch, ownerId)) return;
    const total = Math.min(MAX_CHUNKS, Math.max(1, Number(first.data().total ?? 1)));
    const batch = writeBatch(db);
    for (let i = 0; i < total; i += 1) {
      const cid = await deskChunkDocId(ownerId, fileId, i);
      batch.delete(doc(db, "deskFileChunks", cid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `deskFileChunks/${firstId}`);
  }
}

async function uploadFileChunks(ownerId: string, file: FileRecord, epoch: number): Promise<boolean> {
  if (!isValidFileId(file.id) || isStale(epoch, ownerId)) return false;
  if (file.blob.size > MAX_FILE_BYTES) {
    syncError = `Skipped cloud upload for "${file.name}" (over 6 MB limit).`;
    notifyAuthUi();
    return false;
  }
  const b64 = await blobToBase64(file.blob);
  const total = Math.max(1, Math.ceil(b64.length / CHUNK_CHARS));
  if (total > MAX_CHUNKS || isStale(epoch, ownerId)) return false;

  const firstId = await deskChunkDocId(ownerId, file.id, 0);
  const oldFirst = await getDoc(doc(db, "deskFileChunks", firstId)).catch(() => null);
  const prevTotal = oldFirst?.exists() ? Math.min(MAX_CHUNKS, Math.max(0, Number(oldFirst.data().total ?? 0))) : 0;

  const now = Date.now();
  const safeName = (file.name || file.id).slice(0, 256);
  const safeMime = safeMimeType(file.mime || "application/octet-stream");

  for (let start = 0; start < total; start += 10) {
    if (isStale(epoch, ownerId)) return false;
    const batch = writeBatch(db);
    const end = Math.min(total, start + 10);
    for (let i = start; i < end; i += 1) {
      const cid = await deskChunkDocId(ownerId, file.id, i);
      batch.set(doc(db, "deskFileChunks", cid), {
        ownerId,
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
      handleFirestoreError(error, OperationType.WRITE, `deskFileChunks/${file.id}`);
    }
  }

  // Delete trailing old chunks only after new chunks succeed.
  if (prevTotal > total && !isStale(epoch, ownerId)) {
    const batch = writeBatch(db);
    for (let i = total; i < prevTotal; i += 1) {
      const cid = await deskChunkDocId(ownerId, file.id, i);
      batch.delete(doc(db, "deskFileChunks", cid));
    }
    await batch.commit().catch(() => undefined);
  }
  return true;
}

async function downloadFileChunks(ownerId: string, fileId: string, epoch: number): Promise<FileRecord | null> {
  if (!isValidFileId(fileId) || isStale(epoch, ownerId)) return null;
  const firstId = await deskChunkDocId(ownerId, fileId, 0);
  try {
    const first = await getDoc(doc(db, "deskFileChunks", firstId));
    if (!first.exists() || isStale(epoch, ownerId)) return null;
    const head = first.data();
    const total = Math.min(MAX_CHUNKS, Math.max(1, Number(head.total ?? 1)));
    const parts = [String(head.data ?? "")];
    for (let i = 1; i < total; i += 1) {
      if (isStale(epoch, ownerId)) return null;
      const cid = await deskChunkDocId(ownerId, fileId, i);
      const snap = await getDoc(doc(db, "deskFileChunks", cid));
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

async function hydrateFiles(bundleFiles: BackupBundle["files"], ownerId: string, epoch: number): Promise<FileRecord[]> {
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
    if (ownerId && !isStale(epoch, ownerId)) {
      const downloaded = await downloadFileChunks(ownerId, row.id, epoch);
      if (downloaded) files.push(downloaded);
    }
  }
  return files;
}

export function mergeBundles(
  local: BackupBundle,
  remote: BackupBundle,
): { merged: BackupBundle; conflicts: number } {
  let conflicts = 0;
  const merged = { ...remote, version: 4 as const, exportedAt: Date.now() } as Record<string, unknown>;
  const localMap = local as unknown as Record<string, unknown>;
  const remoteMap = remote as unknown as Record<string, unknown>;

  for (const store of ALL_STORES) {
    const keyField = keyFieldFor(store);
    const localRows = Array.isArray(localMap[store]) ? (localMap[store] as Array<Record<string, unknown>>) : [];
    const remoteRows = Array.isArray(remoteMap[store]) ? (remoteMap[store] as Array<Record<string, unknown>>) : [];
    const out = new Map<string, Record<string, unknown>>();
    for (const r of remoteRows) {
      const k = String(r[keyField] ?? "");
      if (k) out.set(k, r);
    }
    for (const l of localRows) {
      const k = String(l[keyField] ?? "");
      if (!k) continue;
      if (store === "meta" && (k === "deskRevision" || k === OWNER_META_KEY)) continue;
      const r = out.get(k);
      if (!r) {
        out.set(k, l);
        continue;
      }
      if (JSON.stringify(l) === JSON.stringify(r)) continue;
      const ls = recordStamp(l);
      const rs = recordStamp(r);
      if (ls > rs) {
        out.set(k, l);
      } else if (ls === rs && store === "items") {
        conflicts += 1;
        out.set(k, r);
      } else {
        out.set(k, r);
      }
    }
    merged[store] = [...out.values()];
  }
  return { merged: merged as unknown as BackupBundle, conflicts };
}

async function applyBundle(
  bundle: BackupBundle,
  revision: number,
  ownerId: string,
  epoch: number,
  preserveDirty = false,
): Promise<void> {
  if (isStale(epoch, ownerId)) return;
  const files = await hydrateFiles(bundle.files, ownerId, epoch);
  if (isStale(epoch, ownerId)) return;

  // Overlay any unpushed local edits so incoming remote snapshots don't drop them during debounce.
  const nextBundle = structuredClone(bundle) as unknown as Record<string, Array<Record<string, unknown>>>;
  if (preserveDirty) {
    for (const [store, keys] of dirtyPuts.entries()) {
      const kf = keyFieldFor(store);
      const map = new Map((nextBundle[store] ?? []).map((r) => [String(r[kf] ?? ""), r]));
      for (const k of keys) {
        const rec = await getRecordByKey(store, k);
        if (rec && typeof rec === "object" && store !== "files") map.set(k, rec as Record<string, unknown>);
      }
      nextBundle[store] = [...map.values()];
    }
    for (const [store, keys] of dirtyDeletes.entries()) {
      const kf = keyFieldFor(store);
      nextBundle[store] = (nextBundle[store] ?? []).filter((r) => !keys.has(String(r[kf] ?? "")));
    }
  }

  applying = true;
  try {
    await replaceAll({
      subjects: (nextBundle.subjects ?? []) as BackupBundle["subjects"],
      chapters: (nextBundle.chapters ?? []) as BackupBundle["chapters"],
      items: (nextBundle.items ?? []) as BackupBundle["items"],
      reviews: (nextBundle.reviews ?? []) as BackupBundle["reviews"],
      sessions: (nextBundle.sessions ?? []) as BackupBundle["sessions"],
      plan: (nextBundle.plan ?? []) as BackupBundle["plan"],
      stats: (nextBundle.stats ?? []) as BackupBundle["stats"],
      meta: [
        ...((nextBundle.meta ?? []) as BackupBundle["meta"]).filter((row) => row.key !== "deskRevision" && row.key !== OWNER_META_KEY),
        { key: "deskRevision", value: revision },
        { key: OWNER_META_KEY, value: ownerId },
      ],
      files,
      marks: (nextBundle.marks ?? []) as NonNullable<BackupBundle["marks"]>,
      mistakes: (nextBundle.mistakes ?? []) as NonNullable<BackupBundle["mistakes"]>,
      topicReviews: (nextBundle.topicReviews ?? []) as NonNullable<BackupBundle["topicReviews"]>,
      ducks: (nextBundle.ducks ?? []) as NonNullable<BackupBundle["ducks"]>,
      examHistory: (nextBundle.examHistory ?? []) as NonNullable<BackupBundle["examHistory"]>,
      snippets: (nextBundle.snippets ?? []) as NonNullable<BackupBundle["snippets"]>,
      attempts: (nextBundle.attempts ?? []) as NonNullable<BackupBundle["attempts"]>,
      reviewLogs: (nextBundle.reviewLogs ?? []) as NonNullable<BackupBundle["reviewLogs"]>,
    });
    if (!preserveDirty) clearDirty();
  } finally {
    applying = false;
  }
}

async function writeRecordsBatch(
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
    if (isStale(epoch, ownerId)) return { rev: 0, skippedOversized };
    if (item.store === "meta" && (item.recordKey === "deskRevision" || item.recordKey === OWNER_META_KEY)) continue;
    if (!item.recordKey || item.recordKey.length > 256) {
      skippedOversized = true;
      continue;
    }
    const payload = item.store === "files" ? formatFileMeta(item.payload) : stripUndefined(item.payload);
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
    if (isStale(epoch, ownerId)) return { rev: 0, skippedOversized };
    if (!item.recordKey || item.recordKey.length > 256) continue;
    const docId = await deskRecordDocId(ownerId, item.store, item.recordKey);
    ops.push({ kind: "del", docId, bytes: 256 });
  }

  let batch = writeBatch(db);
  let count = 0;
  let bytes = 0;
  const commit = async () => {
    if (!count || isStale(epoch, ownerId)) return;
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, "deskRecords");
    }
    batch = writeBatch(db);
    count = 0;
    bytes = 0;
  };

  for (const op of ops) {
    if (count > 0 && (count >= 400 || bytes + op.bytes > MAX_BATCH_BYTES)) {
      await commit();
    }
    const ref = doc(db, "deskRecords", op.docId);
    if (op.kind === "set") batch.set(ref, op.data);
    else batch.delete(ref);
    count += 1;
    bytes += op.bytes;
  }
  await commit();
  return { rev: now, skippedOversized };
}

async function flushPendingFiles(ownerId: string, epoch: number): Promise<void> {
  if (!pendingFileOps.size) return;
  const entries = [...pendingFileOps.entries()];
  pendingFileOps.clear();
  for (const [id, op] of entries) {
    if (isStale(epoch, ownerId)) return;
    if (op === "del") {
      await deleteFileChunks(ownerId, id, epoch);
    } else {
      const rec = (await getRecordByKey("files", id)) as FileRecord | undefined;
      if (rec) await uploadFileChunks(ownerId, rec, epoch);
    }
  }
}

async function pushBundleFull(ownerId: string, bundle: BackupBundle, epoch: number): Promise<number> {
  const puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
  const src = bundle as unknown as Record<string, unknown>;
  for (const store of ALL_STORES) {
    const rows = Array.isArray(src[store]) ? (src[store] as Array<Record<string, unknown>>) : [];
    const keyField = keyFieldFor(store);
    for (const row of rows) {
      const k = String(row[keyField] ?? "");
      if (!k || (store === "meta" && (k === "deskRevision" || k === OWNER_META_KEY))) continue;
      if (store === "files") {
        const size = typeof row.size === "number" ? row.size : 0;
        if (size > MAX_FILE_BYTES) continue;
      }
      puts.push({ store, recordKey: k, payload: store === "files" ? formatFileMeta(row) : row });
    }
  }
  const res = await writeRecordsBatch(ownerId, puts, [], epoch);
  return res.rev;
}

export async function keepLocalOnConflict(): Promise<void> {
  const conflict = lastConflict;
  const user = getCurrentUser();
  if (!conflict || !user) return;
  const epoch = sessionEpoch;
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
  const bundle = await toBundle(false);
  const rev = await pushBundleFull(user.uid, bundle, epoch);
  if (rev && !isStale(epoch, user.uid)) await setMeta("deskRevision", rev);
}

export async function acceptRemoteOnConflict(): Promise<void> {
  const conflict = lastConflict;
  const user = getCurrentUser();
  if (!conflict || !user) return;
  const epoch = sessionEpoch;
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
  await applyBundle(conflict.remoteBundle, conflict.remoteRevision, user.uid, epoch, false);
  window.dispatchEvent(new Event("night:desk"));
}

export async function pushDesk(): Promise<void> {
  if (applying) return;
  const user = getCurrentUser();
  if (!user || !initialSynced) {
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
    await flushPendingFiles(uid, epoch);
    if (isStale(epoch, uid)) return;
    const hasDirty = dirtyPuts.size > 0 || dirtyDeletes.size > 0;
    if (!hasDirty) return;

    const puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
    const deletes: Array<{ store: StoreName; recordKey: string }> = [];
    for (const [store, keys] of dirtyPuts.entries()) {
      for (const key of keys) {
        const rec = await getRecordByKey(store, key);
        if (!rec || typeof rec !== "object") continue;
        if (store === "files") {
          const f = rec as FileRecord;
          if (f.blob.size > MAX_FILE_BYTES) continue;
          puts.push({
            store,
            recordKey: key,
            payload: formatFileMeta({ id: f.id, name: f.name, mime: f.mime, size: f.blob.size }),
          });
        } else {
          puts.push({ store, recordKey: key, payload: rec as Record<string, unknown> });
        }
      }
    }
    for (const [store, keys] of dirtyDeletes.entries()) {
      for (const key of keys) deletes.push({ store, recordKey: key });
    }
    const snapPuts = new Map([...dirtyPuts.entries()].map(([k, v]) => [k, new Set(v)]));
    const snapDels = new Map([...dirtyDeletes.entries()].map(([k, v]) => [k, new Set(v)]));
    dirtyPuts.clear();
    dirtyDeletes.clear();

    try {
      const { rev, skippedOversized } = await writeRecordsBatch(uid, puts, deletes, epoch);
      if (!isStale(epoch, uid) && rev && !skippedOversized) {
        await setMeta("deskRevision", rev);
      }
    } catch {
      if (!isStale(epoch, uid)) {
        for (const [k, v] of snapPuts) for (const id of v) dirtyPuts.set(k, (dirtyPuts.get(k) ?? new Set()).add(id));
        for (const [k, v] of snapDels) for (const id of v) dirtyDeletes.set(k, (dirtyDeletes.get(k) ?? new Set()).add(id));
        syncError = "Cloud sync failed. Check your connection and try again.";
      }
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
  if (!getCurrentUser() || !initialSynced) {
    notifyAuthUi();
    return;
  }
  if (pushTimer) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    pushTimer = null;
    void pushDesk();
  }, 400);
}

function stopListener(clearQueuedState = false): void {
  sessionEpoch += 1;
  unsubSnapshot?.();
  unsubSnapshot = null;
  activeUid = "";
  initialSynced = false;
  if (pushTimer) {
    window.clearTimeout(pushTimer);
    pushTimer = null;
  }
  if (clearQueuedState) {
    clearDirty();
    lastConflict = null;
    pushing = false;
    pushAgain = false;
    window.dispatchEvent(new Event("night:conflict"));
  }
}

function startListener(uid: string): void {
  stopListener(true);
  activeUid = uid;
  const epoch = sessionEpoch;
  syncError = "";
  notifyAuthUi();

  const q = query(collection(db, "deskRecords"), where("ownerId", "==", uid));
  unsubSnapshot = onSnapshot(
    q,
    (snap) => {
      if (isStale(epoch, uid)) return;
      if (snap.metadata.hasPendingWrites && initialSynced) return;
      void (async () => {
        try {
          const remote: Record<string, unknown[]> = {};
          for (const s of ALL_STORES) remote[s] = [];
          let maxUpdated = 0;
          for (const d of snap.docs) {
            const data = d.data() as { store?: string; payload?: Record<string, unknown>; updatedAt?: number };
            if (!data.store || !ALLOWED_SET.has(data.store) || !data.payload) continue;
            remote[data.store].push(data.payload);
            if (typeof data.updatedAt === "number" && data.updatedAt > maxUpdated) maxUpdated = data.updatedAt;
          }
          const remoteBundle = { ...remote, version: 4 as const, exportedAt: maxUpdated } as unknown as BackupBundle;

          if (!initialSynced) {
            const storedOwner = await getMeta<string>(OWNER_META_KEY, "");
            if (isStale(epoch, uid)) return;
            if (storedOwner && storedOwner !== uid) {
              // Prevent cross-account contamination if a different user signed in before sign-out cleared IndexedDB.
              await clearLocalDeskForAccountSwitch();
            }
            const local = await toBundle(false);
            if (isStale(epoch, uid)) return;

            const isBlankPlaceholder =
              !storedOwner &&
              local.items.length === 0 &&
              local.chapters.length === 0 &&
              local.mistakes?.length === 0 &&
              local.plan.length === 0;

            if (snap.empty) {
              const dump = await dumpAll();
              for (const file of dump.files) {
                if (isStale(epoch, uid)) return;
                await uploadFileChunks(uid, file, epoch);
              }
              const rev = await pushBundleFull(uid, local, epoch);
              if (isStale(epoch, uid)) return;
              await setMeta(OWNER_META_KEY, uid);
              await setMeta("deskRevision", rev);
              initialSynced = true;
              notifyAuthUi();
              return;
            }

            if (isBlankPlaceholder) {
              await applyBundle(remoteBundle, maxUpdated, uid, epoch, false);
              initialSynced = true;
              notifyAuthUi();
              remoteChangeCb?.();
              return;
            }

            const { merged, conflicts } = mergeBundles(local, remoteBundle);
            if (conflicts > 0) {
              lastConflict = { at: Date.now(), count: conflicts, remoteBundle, remoteRevision: maxUpdated };
              window.dispatchEvent(new Event("night:conflict"));
            }
            await applyBundle(merged, maxUpdated, uid, epoch, false);
            if (isStale(epoch, uid)) return;

            const dumpFiles = await dumpAll().then((d) => new Map(d.files.map((f) => [f.id, f])));
            const puts: Array<{ store: StoreName; recordKey: string; payload: Record<string, unknown> }> = [];
            const localMap = local as unknown as Record<string, Array<Record<string, unknown>>>;
            const remoteMap = remote as Record<string, Array<Record<string, unknown>>>;
            for (const store of ALL_STORES) {
              const kf = keyFieldFor(store);
              const rByKey = new Map(remoteMap[store].map((r) => [String(r[kf] ?? ""), r]));
              for (const l of localMap[store] ?? []) {
                const k = String(l[kf] ?? "");
                if (!k || (store === "meta" && (k === "deskRevision" || k === OWNER_META_KEY))) continue;
                const r = rByKey.get(k);
                if (!r || recordStamp(l) > recordStamp(r)) {
                  if (store === "files") {
                    const rec = dumpFiles.get(k);
                    if (rec) {
                      const uploaded = await uploadFileChunks(uid, rec, epoch);
                      if (!uploaded) continue;
                    }
                    puts.push({ store, recordKey: k, payload: formatFileMeta(l) });
                  } else {
                    puts.push({ store, recordKey: k, payload: l });
                  }
                }
              }
            }
            if (isStale(epoch, uid)) return;
            if (puts.length) {
              const { rev } = await writeRecordsBatch(uid, puts, [], epoch);
              if (rev && !isStale(epoch, uid)) await setMeta("deskRevision", rev);
            }
            initialSynced = true;
            notifyAuthUi();
            remoteChangeCb?.();
            return;
          }

          const localRev = await getMeta("deskRevision", 0);
          if (isStale(epoch, uid)) return;
          if (maxUpdated > localRev || snap.docChanges().some((c) => c.type === "removed")) {
            await applyBundle(remoteBundle, maxUpdated, uid, epoch, true);
            remoteChangeCb?.();
          }
        } catch {
          if (!isStale(epoch, uid)) {
            syncError = "Could not sync your study desk. Please retry.";
            notifyAuthUi();
          }
        }
      })();
    },
    (error) => {
      if (isStale(epoch, uid)) return;
      syncError = "Cloud sync needs permission or a moment to reconnect.";
      notifyAuthUi();
      try {
        handleFirestoreError(error, OperationType.LIST, "deskRecords");
      } catch {
        // Logged via handleFirestoreError.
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
  unsubAuth = onAuthChange((user) => {
    if (!user) {
      const hadUser = activeUid !== "";
      stopListener(true);
      syncError = "";
      if (hadUser) {
        void clearLocalDeskForAccountSwitch().then(() => {
          remoteChangeCb?.();
          notifyAuthUi();
        });
      } else {
        notifyAuthUi();
      }
      return;
    }
    if (activeUid !== user.uid) {
      startListener(user.uid);
    }
  });
}

export async function removeRemoteDoc(store: StoreName, key: string): Promise<void> {
  const user = getCurrentUser();
  if (!user || !key || key.length > 256) return;
  const docId = await deskRecordDocId(user.uid, store, key);
  try {
    await deleteDoc(doc(db, "deskRecords", docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `deskRecords/${docId}`);
  }
}

export function stopDeskSync(): void {
  stopListener(true);
  unsubAuth?.();
  unsubAuth = null;
}
