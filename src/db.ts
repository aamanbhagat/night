import {
  DEFAULT_SUBJECTS,
  type Chapter,
  type ExamHistory,
  type FileRecord,
  type Item,
  type ItemPayload,
  type ItemType,
  type DuckSession,
  type Mark,
  type Meta,
  type Mistake,
  type TopicReview,
  type PlanBlock,
  type ProblemAttempt,
  type QuizStat,
  type Review,
  type ReviewLog,
  type SavedSnippet,
  type Session,
  type Subject,
} from "./types";
import { uid } from "./util";

const DB_NAME = "night-study";
const DB_VERSION = 5;

export type StoreName =
  | "subjects"
  | "chapters"
  | "items"
  | "reviews"
  | "sessions"
  | "plan"
  | "files"
  | "stats"
  | "meta"
  | "marks"
  | "mistakes"
  | "topicReviews"
  | "ducks"
  | "examHistory"
  | "snippets"
  | "attempts"
  | "reviewLogs";

const STORE_NAMES: StoreName[] = [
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

let dbPromise: Promise<IDBDatabase> | null = null;
const cache = new Map<StoreName, unknown[]>();
let changeListener: (() => void) | null = null;
let dirtyListener: ((store: StoreName, op: "put" | "del", key: string) => void) | null = null;

export function setDbChangeListener(listener: (() => void) | null): void {
  changeListener = listener;
}

export function setDbDirtyListener(listener: ((store: StoreName, op: "put" | "del", key: string) => void) | null): void {
  dirtyListener = listener;
}

function forget(store?: StoreName, notify = true): void {
  if (store) cache.delete(store);
  else cache.clear();
  if (notify) changeListener?.();
}

function createStores(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains("subjects")) db.createObjectStore("subjects", { keyPath: "id" });
  if (!db.objectStoreNames.contains("chapters")) {
    const chapters = db.createObjectStore("chapters", { keyPath: "id" });
    chapters.createIndex("subjectId", "subjectId");
  }
  if (!db.objectStoreNames.contains("items")) {
    const items = db.createObjectStore("items", { keyPath: "id" });
    items.createIndex("chapterId", "chapterId");
  }
  if (!db.objectStoreNames.contains("reviews")) db.createObjectStore("reviews", { keyPath: "itemId" });
  if (!db.objectStoreNames.contains("sessions")) db.createObjectStore("sessions", { keyPath: "id" });
  if (!db.objectStoreNames.contains("plan")) db.createObjectStore("plan", { keyPath: "id" });
  if (!db.objectStoreNames.contains("files")) db.createObjectStore("files", { keyPath: "id" });
  if (!db.objectStoreNames.contains("stats")) db.createObjectStore("stats", { keyPath: "itemId" });
  if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
  if (!db.objectStoreNames.contains("marks")) db.createObjectStore("marks", { keyPath: "itemId" });
  if (!db.objectStoreNames.contains("mistakes")) db.createObjectStore("mistakes", { keyPath: "id" });
  if (!db.objectStoreNames.contains("topicReviews")) db.createObjectStore("topicReviews", { keyPath: "itemId" });
  if (!db.objectStoreNames.contains("ducks")) db.createObjectStore("ducks", { keyPath: "id" });
  if (!db.objectStoreNames.contains("examHistory")) db.createObjectStore("examHistory", { keyPath: "id" });
  if (!db.objectStoreNames.contains("snippets")) db.createObjectStore("snippets", { keyPath: "id" });
  if (!db.objectStoreNames.contains("attempts")) db.createObjectStore("attempts", { keyPath: "key" });
  if (!db.objectStoreNames.contains("reviewLogs")) db.createObjectStore("reviewLogs", { keyPath: "id" });
}

function openAt(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
    req.onupgradeneeded = () => createStores(req.result);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => {
      reject(new Error("night is open in another tab. Close the other tab and reload."));
    };
  });
}

function missingStores(db: IDBDatabase): boolean {
  return STORE_NAMES.some((name) => !db.objectStoreNames.contains(name));
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = (async () => {
    let db = await openAt();
    if (missingStores(db) || db.version < DB_VERSION) {
      const next = Math.max(DB_VERSION, db.version + 1);
      db.close();
      db = await openAt(next);
    }
    if (missingStores(db)) {
      db.close();
      throw new Error("The desk database is missing a store after repair. Reload once more.");
    }
    return db;
  })().catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function getAll<T>(store: StoreName): Promise<T[]> {
  const cached = cache.get(store);
  if (cached) return cached as T[];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, "readonly").objectStore(store).getAll();
    req.onsuccess = () => {
      const rows = req.result as T[];
      cache.set(store, rows);
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

async function getOne<T>(store: StoreName, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, "readonly").objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function recordKey(store: StoreName, value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const rec = value as Record<string, unknown>;
  if (store === "meta" || store === "attempts") return String(rec.key ?? "");
  if (store === "reviews" || store === "stats" || store === "marks" || store === "topicReviews") {
    return String(rec.itemId ?? "");
  }
  return String(rec.id ?? "");
}

async function putOne<T>(store: StoreName, value: T, notify = true): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, "readwrite");
  tx.objectStore(store).put(value);
  await txDone(tx);
  if (notify) {
    const k = recordKey(store, value);
    if (k && !(store === "meta" && k === "deskRevision")) dirtyListener?.(store, "put", k);
  }
  forget(store, notify);
}

async function deleteOne(store: StoreName, key: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, "readwrite");
  tx.objectStore(store).delete(key);
  await txDone(tx);
  dirtyListener?.(store, "del", key);
  forget(store);
}

export async function putMany<T>(store: StoreName, rows: T[], notify = true): Promise<void> {
  if (!rows.length) return;
  const db = await openDb();
  const tx = db.transaction(store, "readwrite");
  const objectStore = tx.objectStore(store);
  for (const row of rows) objectStore.put(row);
  await txDone(tx);
  if (notify) {
    for (const row of rows) {
      const k = recordKey(store, row);
      if (k) dirtyListener?.(store, "put", k);
    }
  }
  forget(store, notify);
}

async function clearStore(store: StoreName): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, "readwrite");
  tx.objectStore(store).clear();
  await txDone(tx);
  forget(store);
}

export async function seedIfNeeded(): Promise<void> {
  const subjects = await getAll<Subject>("subjects");
  if (subjects.length) return;
  const now = Date.now();
  for (const [index, name] of DEFAULT_SUBJECTS.entries()) {
    await putOne<Subject>("subjects", {
      id: uid(),
      name,
      order: index,
      createdAt: now,
    });
  }
}

export async function listSubjects(): Promise<Subject[]> {
  const rows = await getAll<Subject>("subjects");
  return rows.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export async function getSubject(id: string): Promise<Subject | undefined> {
  return getOne<Subject>("subjects", id);
}

export async function saveSubject(subject: Subject): Promise<void> {
  await putOne("subjects", subject);
}

export async function addSubject(name: string): Promise<Subject> {
  const subjects = await listSubjects();
  const subject: Subject = {
    id: uid(),
    name: name.trim(),
    order: subjects.length,
    createdAt: Date.now(),
  };
  await saveSubject(subject);
  return subject;
}

export async function listChapters(subjectId?: string): Promise<Chapter[]> {
  const rows = await getAll<Chapter>("chapters");
  const filtered = subjectId ? rows.filter((row) => row.subjectId === subjectId) : rows;
  return filtered.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export async function getChapter(id: string): Promise<Chapter | undefined> {
  return getOne<Chapter>("chapters", id);
}

export async function saveChapter(chapter: Chapter): Promise<void> {
  await putOne("chapters", chapter);
}

export async function addChapter(subjectId: string, name: string): Promise<Chapter> {
  const chapters = await listChapters(subjectId);
  const chapter: Chapter = {
    id: uid(),
    subjectId,
    name: name.trim(),
    order: chapters.length,
    createdAt: Date.now(),
  };
  await saveChapter(chapter);
  return chapter;
}

export async function listItems(chapterId?: string): Promise<Item[]> {
  const rows = await getAll<Item>("items");
  const filtered = chapterId ? rows.filter((row) => row.chapterId === chapterId) : rows;
  return filtered.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export async function getItem(id: string): Promise<Item | undefined> {
  return getOne<Item>("items", id);
}

export async function saveItem(item: Item): Promise<void> {
  await putOne("items", item);
}

export async function saveItemLocalOnly(item: Item): Promise<void> {
  await putOne("items", item, false);
}

export async function addItem(
  chapterId: string,
  type: ItemType,
  title: string,
  payload: ItemPayload,
): Promise<Item> {
  const items = await listItems(chapterId);
  const now = Date.now();
  const item: Item = {
    id: uid(),
    chapterId,
    type,
    title: title.trim() || type,
    order: items.length,
    done: false,
    createdAt: now,
    updatedAt: now,
    payload,
  };
  await saveItem(item);
  if (type === "flash") {
    await saveReview({
      itemId: item.id,
      due: now,
      interval: 0,
      ease: 2.5,
      reps: 0,
    });
  }
  return item;
}

export async function deleteItem(id: string): Promise<void> {
  const item = await getItem(id);
  if (item?.type === "file") {
    const payload = item.payload as { fileId: string };
    await deleteOne("files", payload.fileId);
  }
  await deleteOne("items", id);
  await deleteOne("reviews", id);
  await deleteOne("stats", id);
}

export async function deleteChapter(id: string): Promise<void> {
  const items = await listItems(id);
  for (const item of items) await deleteItem(item.id);
  await deleteOne("chapters", id);
}

export async function deleteSubject(id: string): Promise<void> {
  const chapters = await listChapters(id);
  for (const chapter of chapters) await deleteChapter(chapter.id);
  await deleteOne("subjects", id);
}

export async function moveSubject(id: string, dir: -1 | 1): Promise<void> {
  const subjects = await listSubjects();
  const index = subjects.findIndex((row) => row.id === id);
  const swap = subjects[index + dir];
  if (index < 0 || !swap) return;
  const current = subjects[index];
  const order = current.order;
  current.order = swap.order;
  swap.order = order;
  await saveSubject(current);
  await saveSubject(swap);
}

export async function moveChapter(id: string, dir: -1 | 1): Promise<void> {
  const chapter = await getChapter(id);
  if (!chapter) return;
  const chapters = await listChapters(chapter.subjectId);
  const index = chapters.findIndex((row) => row.id === id);
  const swap = chapters[index + dir];
  if (index < 0 || !swap) return;
  const order = chapter.order;
  chapter.order = swap.order;
  swap.order = order;
  await saveChapter(chapter);
  await saveChapter(swap);
}

export async function listReviews(): Promise<Review[]> {
  return getAll<Review>("reviews");
}

export async function getReview(itemId: string): Promise<Review | undefined> {
  return getOne<Review>("reviews", itemId);
}

export async function saveReview(review: Review): Promise<void> {
  await putOne("reviews", review);
}

export async function listSessions(): Promise<Session[]> {
  const rows = await getAll<Session>("sessions");
  return rows.sort((a, b) => b.startedAt - a.startedAt);
}

export async function addSession(session: Session): Promise<void> {
  await putOne("sessions", session);
}

export async function listPlan(): Promise<PlanBlock[]> {
  const rows = await getAll<PlanBlock>("plan");
  return rows.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

export async function savePlanBlock(block: PlanBlock): Promise<void> {
  await putOne("plan", block);
}

export async function deletePlanBlock(id: string): Promise<void> {
  await deleteOne("plan", id);
}

export async function saveFile(file: FileRecord): Promise<void> {
  await putOne("files", file);
}

export async function getFile(id: string): Promise<FileRecord | undefined> {
  return getOne<FileRecord>("files", id);
}

export async function listFiles(): Promise<FileRecord[]> {
  return getAll<FileRecord>("files");
}

export async function getStat(itemId: string): Promise<QuizStat | undefined> {
  return getOne<QuizStat>("stats", itemId);
}

export async function listStats(): Promise<QuizStat[]> {
  return getAll<QuizStat>("stats");
}

export async function recordQuiz(itemId: string, correct: boolean): Promise<void> {
  const prev = (await getStat(itemId)) ?? {
    itemId,
    right: 0,
    wrong: 0,
    lastAt: 0,
    lastWrong: false,
  };
  prev.right += correct ? 1 : 0;
  prev.wrong += correct ? 0 : 1;
  prev.lastAt = Date.now();
  prev.lastWrong = !correct;
  await putOne("stats", prev);
}

export async function listMarks(): Promise<Mark[]> {
  return getAll<Mark>("marks");
}

export async function getMark(itemId: string): Promise<Mark | undefined> {
  return getOne<Mark>("marks", itemId);
}

export async function saveMark(mark: Mark): Promise<void> {
  await putOne("marks", mark);
}

export async function deleteMark(itemId: string): Promise<void> {
  await deleteOne("marks", itemId);
}

export async function listMistakes(): Promise<Mistake[]> {
  const rows = await getAll<Mistake>("mistakes");
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveMistake(mistake: Mistake): Promise<void> {
  await putOne("mistakes", mistake);
}

export async function deleteMistake(id: string): Promise<void> {
  await deleteOne("mistakes", id);
}

export async function listTopicReviews(): Promise<TopicReview[]> {
  return getAll<TopicReview>("topicReviews");
}

export async function getTopicReview(itemId: string): Promise<TopicReview | undefined> {
  return getOne<TopicReview>("topicReviews", itemId);
}

export async function saveTopicReview(review: TopicReview): Promise<void> {
  await putOne("topicReviews", review);
}

export async function deleteTopicReview(itemId: string): Promise<void> {
  await deleteOne("topicReviews", itemId);
}

export async function listDuckSessions(): Promise<DuckSession[]> {
  const rows = await getAll<DuckSession>("ducks");
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveDuckSession(session: DuckSession): Promise<void> {
  await putOne("ducks", session);
}

export async function getDuckSession(id: string): Promise<DuckSession | undefined> {
  return getOne<DuckSession>("ducks", id);
}

export async function deleteDuckSession(id: string): Promise<void> {
  await deleteOne("ducks", id);
}

export async function listExamHistory(): Promise<ExamHistory[]> {
  const rows = await getAll<ExamHistory>("examHistory");
  return rows.sort((a, b) => b.completedAt - a.completedAt);
}

export async function saveExamHistory(row: ExamHistory): Promise<void> {
  await putOne("examHistory", row);
}

export async function deleteExamHistory(id: string): Promise<void> {
  await deleteOne("examHistory", id);
}

export async function listSnippets(): Promise<SavedSnippet[]> {
  const rows = await getAll<SavedSnippet>("snippets");
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveSnippet(snippet: SavedSnippet): Promise<void> {
  await putOne("snippets", snippet);
}

export async function deleteSnippet(id: string): Promise<void> {
  await deleteOne("snippets", id);
}

export async function listAttempts(itemId?: string): Promise<ProblemAttempt[]> {
  const rows = await getAll<ProblemAttempt>("attempts");
  return itemId ? rows.filter((row) => row.itemId === itemId) : rows;
}

export async function getAttempt(key: string): Promise<ProblemAttempt | undefined> {
  return getOne<ProblemAttempt>("attempts", key);
}

export async function saveAttempt(attempt: ProblemAttempt): Promise<void> {
  await putOne("attempts", attempt);
}

export async function listReviewLogs(): Promise<ReviewLog[]> {
  const rows = await getAll<ReviewLog>("reviewLogs");
  return rows.sort((a, b) => b.at - a.at);
}

export async function addReviewLog(log: ReviewLog): Promise<void> {
  await putOne("reviewLogs", log);
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await getOne<Meta>("meta", key);
  return row ? (row.value as T) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await putOne<Meta>("meta", { key, value }, key !== "deskRevision");
}

export async function touchLastOpened(itemId: string): Promise<void> {
  await setMeta("lastOpened", { itemId, at: Date.now() });
}

export async function replaceAll(data: {
  subjects: Subject[];
  chapters: Chapter[];
  items: Item[];
  reviews: Review[];
  sessions: Session[];
  plan: PlanBlock[];
  stats: QuizStat[];
  meta: Meta[];
  files: FileRecord[];
  marks: Mark[];
  mistakes: Mistake[];
  topicReviews: TopicReview[];
  ducks: DuckSession[];
  examHistory?: ExamHistory[];
  snippets?: SavedSnippet[];
  attempts?: ProblemAttempt[];
  reviewLogs?: ReviewLog[];
}): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_NAMES, "readwrite");
  const write = <T,>(store: StoreName, rows: T[]) => {
    const objectStore = tx.objectStore(store);
    objectStore.clear();
    for (const row of rows) objectStore.put(row);
  };
  write("subjects", data.subjects);
  write("chapters", data.chapters);
  write("items", data.items);
  write("reviews", data.reviews);
  write("sessions", data.sessions);
  write("plan", data.plan);
  write("files", data.files);
  write("stats", data.stats);
  write("meta", data.meta);
  write("marks", data.marks);
  write("mistakes", data.mistakes);
  write("topicReviews", data.topicReviews);
  write("ducks", data.ducks);
  write("examHistory", data.examHistory ?? []);
  write("snippets", data.snippets ?? []);
  write("attempts", data.attempts ?? []);
  write("reviewLogs", data.reviewLogs ?? []);
  await txDone(tx);
  cache.clear();
}

export async function dumpAll(): Promise<{
  subjects: Subject[];
  chapters: Chapter[];
  items: Item[];
  reviews: Review[];
  sessions: Session[];
  plan: PlanBlock[];
  stats: QuizStat[];
  meta: Meta[];
  files: FileRecord[];
  marks: Mark[];
  mistakes: Mistake[];
  topicReviews: TopicReview[];
  ducks: DuckSession[];
  examHistory: ExamHistory[];
  snippets: SavedSnippet[];
  attempts: ProblemAttempt[];
  reviewLogs: ReviewLog[];
}> {
  return {
    subjects: await getAll("subjects"),
    chapters: await getAll("chapters"),
    items: await getAll("items"),
    reviews: await getAll("reviews"),
    sessions: await getAll("sessions"),
    plan: await getAll("plan"),
    stats: await getAll("stats"),
    meta: await getAll("meta"),
    files: await getAll("files"),
    marks: await getAll("marks"),
    mistakes: await getAll("mistakes"),
    topicReviews: await getAll("topicReviews"),
    ducks: await getAll("ducks"),
    examHistory: await getAll("examHistory"),
    snippets: await getAll("snippets"),
    attempts: await getAll("attempts"),
    reviewLogs: await getAll("reviewLogs"),
  };
}

export function getRecordByKey(store: StoreName, key: string): Promise<unknown> {
  return getOne(store, key);
}

