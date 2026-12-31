import { dumpAll, getMeta, getRecordByKey, replaceAll, setDbChangeListener, setDbDirtyListener, setMeta, type StoreName } from "./db";
import type { BackupBundle, FileRecord } from "./types";
import { base64ToBlob, blobToBase64 } from "./util";

export type ConflictInfo = {
  at: number;
  count: number;
  remoteBundle: BackupBundle;
  remoteRevision: number;
};

let applying = false;
let pushing = false;
let pushAgain = false;
let pushTimer: number | null = null;
let started = false;
let lastPushed = "";
let pulling = false;
let pullAgain = false;
let sseConnected = false;
let pollTimer: number | null = null;
let lastConflict: ConflictInfo | null = null;

const dirtyPuts = new Map<StoreName, Set<string>>();
const dirtyDeletes = new Map<StoreName, Set<string>>();

export function getSyncConflict(): ConflictInfo | null {
  return lastConflict;
}

export function clearSyncConflict(): void {
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
}

function recordDirty(store: StoreName, op: "put" | "del", key: string): void {
  if (applying) return;
  if (store === "files") {
    // Queue binary file upload/delete separately
    if (op === "put") {
      void getRecordByKey("files", key).then((rec) => {
        const file = rec as FileRecord | undefined;
        if (!file) return;
        void fetch(`/api/desk/files/${encodeURIComponent(file.id)}`, {
          method: "PUT",
          headers: {
            "Content-Type": file.mime || "application/octet-stream",
            "x-file-name": encodeURIComponent(file.name),
          },
          body: file.blob,
        }).catch(() => undefined);
      });
    } else {
      void fetch(`/api/desk/files/${encodeURIComponent(key)}`, { method: "DELETE" }).catch(() => undefined);
    }
  }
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
}

function keyFieldFor(store: StoreName | string): string {
  if (store === "meta" || store === "attempts") return "key";
  if (store === "reviews" || store === "stats" || store === "marks" || store === "topicReviews") return "itemId";
  return "id";
}

function recordStamp(row: Record<string, unknown>): number {
  const value = row.updatedAt ?? row.lastAt ?? row.lastReview ?? row.completedAt ?? row.at ?? row.createdAt ?? 0;
  return typeof value === "number" ? value : 0;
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
    meta: dump.meta.filter((row) => row.key !== "deskRevision"),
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
    try {
      const resp = await fetch(`/api/desk/files/${encodeURIComponent(row.id)}`, { cache: "no-store" });
      if (resp.ok) {
        const blob = await resp.blob();
        files.push({ id: row.id, name: row.name, mime: row.mime || blob.type, size: blob.size, blob });
      }
    } catch {
      // File may arrive later when server is reachable.
    }
  }
  return files;
}

export function mergeBundles(
  local: BackupBundle,
  remote: BackupBundle,
): { merged: BackupBundle; conflicts: number } {
  const stores = [
    "subjects",
    "chapters",
    "items",
    "reviews",
    "sessions",
    "plan",
    "stats",
    "meta",
    "files",
    "marks",
    "mistakes",
    "topicReviews",
    "ducks",
    "examHistory",
    "snippets",
    "attempts",
    "reviewLogs",
  ] as const;

  let conflicts = 0;
  const merged = { ...remote, version: 4 as const, exportedAt: Date.now() } as Record<string, unknown>;
  const localMap = local as unknown as Record<string, unknown>;
  const remoteMap = remote as unknown as Record<string, unknown>;

  for (const store of stores) {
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
      if (store === "meta" && k === "deskRevision") continue;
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

async function applyBundle(bundle: BackupBundle, revision: number): Promise<void> {
  applying = true;
  try {
    const files = await hydrateFiles(bundle.files);
    await replaceAll({
      subjects: bundle.subjects ?? [],
      chapters: bundle.chapters ?? [],
      items: bundle.items ?? [],
      reviews: bundle.reviews ?? [],
      sessions: bundle.sessions ?? [],
      plan: bundle.plan ?? [],
      stats: bundle.stats ?? [],
      meta: [...(bundle.meta ?? []).filter((row) => row.key !== "deskRevision"), { key: "deskRevision", value: revision }],
      files,
      marks: bundle.marks ?? [],
      mistakes: bundle.mistakes ?? [],
      topicReviews: bundle.topicReviews ?? [],
      ducks: bundle.ducks ?? [],
      examHistory: bundle.examHistory ?? [],
      snippets: bundle.snippets ?? [],
      attempts: bundle.attempts ?? [],
      reviewLogs: bundle.reviewLogs ?? [],
    });
    await setMeta("deskRevision", revision);
    clearDirty();
  } finally {
    applying = false;
  }
}

export async function keepLocalOnConflict(): Promise<void> {
  const conflict = lastConflict;
  if (!conflict) return;
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
  const bundle = await toBundle(false);
  const response = await fetch("/api/desk", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ baseRevision: conflict.remoteRevision, bundle }),
  });
  if (response.ok) {
    const data = (await response.json()) as { revision: number };
    await setMeta("deskRevision", data.revision);
    lastPushed = JSON.stringify(bundle);
  }
}

export async function acceptRemoteOnConflict(): Promise<void> {
  const conflict = lastConflict;
  if (!conflict) return;
  lastConflict = null;
  window.dispatchEvent(new Event("night:conflict"));
  await applyBundle(conflict.remoteBundle, conflict.remoteRevision);
  lastPushed = JSON.stringify(await toBundle(false));
  window.dispatchEvent(new Event("night:desk"));
}

async function handleConflict(remoteBundle: BackupBundle, remoteRevision: number): Promise<void> {
  const local = await toBundle(false);
  const { merged, conflicts } = mergeBundles(local, remoteBundle);
  await applyBundle(merged, remoteRevision);
  if (conflicts > 0) {
    lastConflict = { at: Date.now(), count: conflicts, remoteBundle, remoteRevision };
    window.dispatchEvent(new Event("night:conflict"));
  }
  const retry = await fetch("/api/desk", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ baseRevision: remoteRevision, bundle: merged }),
  });
  if (retry.ok) {
    const saved = (await retry.json()) as { revision: number };
    await setMeta("deskRevision", saved.revision);
    lastPushed = JSON.stringify(merged);
  }
  window.dispatchEvent(new Event("night:desk"));
}

async function tryDeltaPush(baseRevision: number): Promise<"ok" | "conflict" | "skip"> {
  if (baseRevision <= 0) return "skip";
  let changeCount = 0;
  for (const s of dirtyPuts.values()) changeCount += s.size;
  for (const s of dirtyDeletes.values()) changeCount += s.size;
  if (changeCount === 0 || changeCount > 80) return "skip";

  const puts: Record<string, Array<Record<string, unknown>>> = {};
  const deletes: Record<string, string[]> = {};
  for (const [store, keys] of dirtyPuts.entries()) {
    if (!keys.size) continue;
    const rows: Array<Record<string, unknown>> = [];
    for (const key of keys) {
      const rec = await getRecordByKey(store, key);
      if (!rec || typeof rec !== "object") continue;
      if (store === "files") {
        const f = rec as FileRecord;
        rows.push({ id: f.id, name: f.name, mime: f.mime, size: f.blob.size, external: true, data: "" });
      } else {
        rows.push(rec as Record<string, unknown>);
      }
    }
    if (rows.length) puts[store] = rows;
  }
  for (const [store, keys] of dirtyDeletes.entries()) {
    if (keys.size) deletes[store] = [...keys];
  }
  const snapshotPuts = new Map([...dirtyPuts.entries()].map(([k, v]) => [k, new Set(v)]));
  const snapshotDels = new Map([...dirtyDeletes.entries()].map(([k, v]) => [k, new Set(v)]));
  clearDirty();

  const response = await fetch("/api/desk", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ baseRevision, puts, deletes }),
  });
  if (response.status === 409) {
    const data = (await response.json()) as { revision: number; bundle: BackupBundle };
    await handleConflict(data.bundle, data.revision);
    return "conflict";
  }
  if (!response.ok) {
    // Restore dirty flags for retry
    for (const [k, v] of snapshotPuts) for (const id of v) dirtyPuts.set(k, (dirtyPuts.get(k) ?? new Set()).add(id));
    for (const [k, v] of snapshotDels) for (const id of v) dirtyDeletes.set(k, (dirtyDeletes.get(k) ?? new Set()).add(id));
    return "skip";
  }
  const data = (await response.json()) as { revision: number };
  await setMeta("deskRevision", data.revision);
  return "ok";
}

export async function pushDesk(): Promise<void> {
  if (applying) return;
  if (pushing) {
    pushAgain = true;
    return;
  }
  pushing = true;
  try {
    const baseRevision = await getMeta("deskRevision", 0);
    const deltaResult = await tryDeltaPush(baseRevision);
    if (deltaResult === "ok" || deltaResult === "conflict") return;

    const bundle = await toBundle(false);
    const stamp = JSON.stringify(bundle);
    if (stamp === lastPushed) return;
    const response = await fetch("/api/desk", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ baseRevision, bundle }),
    });
    if (response.status === 409) {
      const data = (await response.json()) as { revision: number; bundle: BackupBundle };
      await handleConflict(data.bundle, data.revision);
      return;
    }
    if (!response.ok) return;
    const data = (await response.json()) as { revision: number };
    await setMeta("deskRevision", data.revision);
    lastPushed = stamp;
    clearDirty();
  } finally {
    pushing = false;
    if (pushAgain) {
      pushAgain = false;
      schedulePush();
    }
  }
}

export async function pullDeskIfNewer(): Promise<boolean> {
  if (pulling) {
    pullAgain = true;
    return false;
  }
  pulling = true;
  try {
    const local = await getMeta("deskRevision", 0);
    const head = await fetch("/api/desk/revision", { cache: "no-store" });
    if (!head.ok) return false;
    const status = (await head.json()) as { revision: number };
    if (status.revision === 0) {
      await pushDesk();
      return false;
    }
    if (status.revision <= local) return false;
    const response = await fetch("/api/desk", { cache: "no-store" });
    if (!response.ok) return false;
    const data = (await response.json()) as { revision: number; empty: boolean; bundle: BackupBundle };
    if (data.empty || data.revision <= local) return false;
    await applyBundle(data.bundle, data.revision);
    lastPushed = JSON.stringify(await toBundle(false));
    return true;
  } finally {
    pulling = false;
    if (pullAgain) {
      pullAgain = false;
      void pullDeskIfNewer().then((changed) => {
        if (changed) window.dispatchEvent(new Event("night:desk"));
      });
    }
  }
}

function schedulePush(): void {
  if (applying) return;
  if (pushTimer) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    void pushDesk();
  }, 400);
}

function resetPoll(pull: () => void): void {
  if (pollTimer) window.clearInterval(pollTimer);
  // Back off polling while SSE is connected; faster fallback when disconnected
  pollTimer = window.setInterval(pull, sseConnected ? 30000 : 2500);
}

function watchDesk(onRemoteChange: () => void): void {
  const pull = () => {
    void pullDeskIfNewer().then((changed) => {
      if (changed) onRemoteChange();
    });
  };
  try {
    const source = new EventSource("/api/desk/events");
    source.onopen = () => {
      sseConnected = true;
      resetPoll(pull);
    };
    source.onmessage = () => pull();
    source.onerror = () => {
      sseConnected = false;
      source.close();
      resetPoll(pull);
      window.setTimeout(() => watchDesk(onRemoteChange), 2000);
    };
  } catch {
    sseConnected = false;
  }
  resetPoll(pull);
  window.addEventListener("focus", pull);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") pull();
  });
}

export function startDeskSync(onRemoteChange: () => void): void {
  if (started) return;
  started = true;
  setDbDirtyListener(recordDirty);
  setDbChangeListener(schedulePush);
  watchDesk(onRemoteChange);
}
