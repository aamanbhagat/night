import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_SUBJECTS, type BackupBundle, type Chapter, type Item, type ItemPayload, type ItemType, type Subject } from "../types";

export type DeskFile = {
  revision: number;
  updatedAt: number;
  bundle: BackupBundle;
};

export type DeskDelta = {
  baseRevision?: number;
  puts?: Record<string, Array<Record<string, unknown>>>;
  deletes?: Record<string, string[]>;
};

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "desk.json");
const FILES_DIR = path.join(DATA_DIR, "files");

function safeFileId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!clean || clean === "." || clean === "..") throw new Error("Invalid file id.");
  return clean;
}

function keyFieldFor(store: string): string {
  if (store === "meta" || store === "attempts") return "key";
  if (store === "reviews" || store === "stats" || store === "marks" || store === "topicReviews") return "itemId";
  return "id";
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

function uid(): string {
  return crypto.randomUUID();
}

export function deskPath(): string {
  return DATA_FILE;
}

async function readDeskUnlocked(): Promise<DeskFile> {
  try {
    const raw = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as DeskFile;
    return {
      revision: parsed.revision ?? 0,
      updatedAt: parsed.updatedAt ?? 0,
      bundle: { ...emptyBundle(), ...parsed.bundle, version: 4 },
    };
  } catch {
    return { revision: 0, updatedAt: 0, bundle: emptyBundle() };
  }
}

async function writeDeskUnlocked(bundle: BackupBundle, revision?: number): Promise<DeskFile> {
  await mkdir(DATA_DIR, { recursive: true });
  const current = await readDeskUnlocked();
  const next: DeskFile = {
    revision: revision ?? current.revision + 1,
    updatedAt: Date.now(),
    bundle: { ...emptyBundle(), ...bundle, version: 4, exportedAt: Date.now() },
  };
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(next));
  await rename(tmp, DATA_FILE);
  return next;
}

async function withDeskLock<T>(fn: () => Promise<T>): Promise<T> {
  await mkdir(DATA_DIR, { recursive: true });
  const lock = `${DATA_FILE}.lock`;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const handle = await open(lock, "wx");
      try {
        return await fn();
      } finally {
        await handle.close();
        await unlink(lock).catch(() => undefined);
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      try {
        const info = await stat(lock);
        if (Date.now() - info.mtimeMs > 5000) await unlink(lock).catch(() => undefined);
      } catch {
        // Lock disappeared between attempts.
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
  throw new Error("The desk file is busy.");
}

import { currentDeskBackend } from "./desk-context";

export async function readDesk(): Promise<DeskFile> {
  const backend = currentDeskBackend();
  if (backend) return backend.read();
  return readDeskUnlocked();
}

export async function writeDesk(bundle: BackupBundle, revision?: number): Promise<DeskFile> {
  const backend = currentDeskBackend();
  if (backend) return backend.write(bundle, revision);
  return withDeskLock(() => writeDeskUnlocked(bundle, revision));
}

export async function updateDesk(mutator: (bundle: BackupBundle) => void | Promise<void>): Promise<DeskFile> {
  const backend = currentDeskBackend();
  if (backend) return backend.update(mutator);
  return withDeskLock(async () => {
    const current = await readDeskUnlocked();
    const bundle = structuredClone(current.bundle);
    await mutator(bundle);
    return writeDeskUnlocked(bundle);
  });
}

export async function commitDesk(
  bundle: BackupBundle,
  baseRevision?: number,
): Promise<{ ok: true; desk: DeskFile } | { ok: false; desk: DeskFile; error: string }> {
  return withDeskLock(async () => {
    const current = await readDeskUnlocked();
    if (typeof baseRevision === "number" && current.revision > 0 && baseRevision !== current.revision) {
      return { ok: false, desk: current, error: "Desk changed elsewhere." };
    }
    const currentItems = current.bundle.items.length;
    const nextItems = bundle.items?.length ?? 0;
    if (currentItems >= 1000 && nextItems < currentItems * 0.8) {
      return { ok: false, desk: current, error: "Refusing to replace the desk with a much smaller copy." };
    }
    // Keep external file metadata compact when blobs already live in data/files/
    const existingFiles = new Map((current.bundle.files ?? []).map((f) => [f.id, f]));
    const normalizedFiles = (bundle.files ?? []).map((file) => {
      if (file.external && !file.data) {
        const prev = existingFiles.get(file.id);
        return prev ? { ...prev, name: file.name, mime: file.mime, size: file.size ?? prev.size } : file;
      }
      return file;
    });
    return { ok: true, desk: await writeDeskUnlocked({ ...bundle, files: normalizedFiles }) };
  });
}

export async function applyDeskDelta(
  delta: DeskDelta,
): Promise<{ ok: true; desk: DeskFile } | { ok: false; desk: DeskFile; error: string }> {
  return withDeskLock(async () => {
    const current = await readDeskUnlocked();
    if (typeof delta.baseRevision === "number" && current.revision > 0 && delta.baseRevision !== current.revision) {
      return { ok: false, desk: current, error: "Desk changed elsewhere." };
    }
    const allowedStores = new Set([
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
    ]);
    const bundle = structuredClone(current.bundle) as Record<string, unknown>;
    for (const [store, keys] of Object.entries(delta.deletes ?? {})) {
      if (!allowedStores.has(store) || !Array.isArray(keys) || !keys.length) continue;
      const list = Array.isArray(bundle[store]) ? (bundle[store] as Array<Record<string, unknown>>) : [];
      const keyField = keyFieldFor(store);
      const drop = new Set(keys.map(String));
      bundle[store] = list.filter((row) => !drop.has(String(row[keyField] ?? "")));
    }
    for (const [store, rows] of Object.entries(delta.puts ?? {})) {
      if (!allowedStores.has(store) || !Array.isArray(rows) || !rows.length) continue;
      const list = Array.isArray(bundle[store]) ? (bundle[store] as Array<Record<string, unknown>>) : [];
      const keyField = keyFieldFor(store);
      const byKey = new Map<string, Record<string, unknown>>(list.map((row) => [String(row[keyField] ?? ""), row]));
      for (const row of rows) {
        const key = String(row[keyField] ?? "");
        if (!key) continue;
        byKey.set(key, row);
      }
      bundle[store] = [...byKey.values()];
    }
    return { ok: true, desk: await writeDeskUnlocked(bundle as unknown as BackupBundle) };
  });
}

export async function writeDeskFile(id: string, bytes: Uint8Array, mime: string, name: string): Promise<void> {
  const safe = safeFileId(id);
  await mkdir(FILES_DIR, { recursive: true });
  const target = path.join(FILES_DIR, safe);
  const metaTarget = `${target}.meta.json`;
  const tmp = `${target}.${process.pid}.tmp`;
  await writeFile(tmp, bytes);
  await rename(tmp, target);
  await writeFile(metaTarget, JSON.stringify({ id: safe, mime, name, size: bytes.byteLength, updatedAt: Date.now() }));
}

export async function readDeskFile(id: string): Promise<{ bytes: Buffer; mime: string; name: string } | null> {
  const safe = safeFileId(id);
  const target = path.join(FILES_DIR, safe);
  try {
    const bytes = await readFile(target);
    let mime = "application/octet-stream";
    let name = safe;
    try {
      const meta = JSON.parse(await readFile(`${target}.meta.json`, "utf8")) as { mime?: string; name?: string };
      mime = meta.mime || mime;
      name = meta.name || name;
    } catch {
      // Meta file optional
    }
    return { bytes, mime, name };
  } catch {
    // Fallback to inline base64 stored in desk.json
    const desk = await readDeskUnlocked();
    const row = (desk.bundle.files ?? []).find((f) => f.id === safe && f.data);
    if (!row) return null;
    return { bytes: Buffer.from(row.data, "base64"), mime: row.mime || "application/octet-stream", name: row.name || safe };
  }
}

export async function deleteDeskFile(id: string): Promise<void> {
  const safe = safeFileId(id);
  const target = path.join(FILES_DIR, safe);
  await unlink(target).catch(() => undefined);
  await unlink(`${target}.meta.json`).catch(() => undefined);
}

export async function ensureSubjects(bundle: BackupBundle): Promise<void> {
  if (bundle.subjects.length) return;
  const now = Date.now();
  bundle.subjects = DEFAULT_SUBJECTS.map((name, order) => ({
    id: uid(),
    name,
    order,
    createdAt: now,
  }));
}

export function findSubject(bundle: BackupBundle, subject: string): Subject | undefined {
  const needle = subject.trim().toLowerCase();
  return bundle.subjects.find((row) => row.id === subject || row.name.toLowerCase() === needle);
}

export function findChapter(bundle: BackupBundle, chapter: string, subjectId?: string): Chapter | undefined {
  const needle = chapter.trim().toLowerCase();
  return bundle.chapters.find(
    (row) => (row.id === chapter || row.name.toLowerCase() === needle) && (!subjectId || row.subjectId === subjectId),
  );
}

export function addSubjectRow(bundle: BackupBundle, name: string): Subject {
  const subject: Subject = {
    id: uid(),
    name: name.trim(),
    order: bundle.subjects.length,
    createdAt: Date.now(),
  };
  bundle.subjects.push(subject);
  return subject;
}

export function addChapterRow(bundle: BackupBundle, subjectId: string, name: string): Chapter {
  const order = bundle.chapters.filter((row) => row.subjectId === subjectId).length;
  const chapter: Chapter = {
    id: uid(),
    subjectId,
    name: name.trim(),
    order,
    createdAt: Date.now(),
  };
  bundle.chapters.push(chapter);
  return chapter;
}

export function addItemRow(bundle: BackupBundle, chapterId: string, type: ItemType, title: string, payload: ItemPayload): Item {
  const now = Date.now();
  const order = bundle.items.filter((row) => row.chapterId === chapterId).length;
  const item: Item = {
    id: uid(),
    chapterId,
    type,
    title: title.trim() || type,
    order,
    done: false,
    createdAt: now,
    updatedAt: now,
    payload,
  };
  bundle.items.push(item);
  if (type === "flash") {
    bundle.reviews.push({
      itemId: item.id,
      due: now,
      interval: 0,
      ease: 2.5,
      reps: 0,
      stability: 0,
      difficulty: 5.5,
      lapses: 0,
      state: "new",
      lastReview: now,
      updatedAt: now,
    });
  }
  return item;
}

export function overview(bundle: BackupBundle) {
  return {
    subjects: bundle.subjects.length,
    chapters: bundle.chapters.length,
    items: bundle.items.length,
    notes: bundle.items.filter((item) => item.type === "note").length,
    quizzes: bundle.items.filter((item) => item.type === "quiz").length,
    flashcards: bundle.items.filter((item) => item.type === "flash").length,
    openMistakes: (bundle.mistakes ?? []).filter((row) => !row.resolved).length,
    planBlocks: bundle.plan.length,
    dueCards: bundle.reviews.filter((review) => review.due <= Date.now()).length,
  };
}
