import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_SUBJECTS, type BackupBundle, type Chapter, type Item, type ItemPayload, type ItemType, type Subject } from "../types";

export type DeskFile = {
  revision: number;
  updatedAt: number;
  bundle: BackupBundle;
};

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "desk.json");

function emptyBundle(): BackupBundle {
  return {
    version: 3,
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
      bundle: { ...emptyBundle(), ...parsed.bundle, version: 3 },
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
    bundle: { ...emptyBundle(), ...bundle, version: 3, exportedAt: Date.now() },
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

export async function readDesk(): Promise<DeskFile> {
  return readDeskUnlocked();
}

export async function writeDesk(bundle: BackupBundle, revision?: number): Promise<DeskFile> {
  return withDeskLock(() => writeDeskUnlocked(bundle, revision));
}

export async function updateDesk(mutator: (bundle: BackupBundle) => void | Promise<void>): Promise<DeskFile> {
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
    return { ok: true, desk: await writeDeskUnlocked(bundle) };
  });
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
    bundle.reviews.push({ itemId: item.id, due: now, interval: 0, ease: 2.5, reps: 0 });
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
