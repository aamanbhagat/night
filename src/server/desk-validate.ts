export const ALLOWED_STORES = [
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
] as const;

export const CONTENT_STORES = ["subjects", "chapters", "items", "files"] as const;
export const PERSONAL_STORES = [
  "reviews",
  "sessions",
  "plan",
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
] as const;

export type StoreKey = (typeof ALLOWED_STORES)[number];
export const ALLOWED_STORE_SET = new Set<string>(ALLOWED_STORES);
export const CONTENT_STORE_SET = new Set<string>(CONTENT_STORES);
export const PERSONAL_STORE_SET = new Set<string>(PERSONAL_STORES);
export const MIME_RE = /^[a-zA-Z0-9.+_-]+\/[a-zA-Z0-9.+_-]+(; *[a-zA-Z0-9.+_-]+=[a-zA-Z0-9.+_-]+)*$/;
export const FILE_ID_RE = /^[a-zA-Z0-9._-]+$/;

const MAX_NUM = 100_000_000_000_000;
const MIN_NUM = -1_000_000_000;
const MAX_FILE_SIZE = 6 * 1024 * 1024;

function isObj(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= MIN_NUM && v <= MAX_NUM;
}

function isNonNegInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 1_000_000_000_000;
}

function isStr(m: Record<string, unknown>, key: string, maxLen: number): boolean {
  return typeof m[key] === "string" && (m[key] as string).length <= maxLen;
}

function isOptStr(m: Record<string, unknown>, key: string, maxLen: number): boolean {
  return !(key in m) || m[key] === null || m[key] === undefined || isStr(m, key, maxLen);
}

function isOptNum(m: Record<string, unknown>, key: string): boolean {
  return !(key in m) || m[key] === null || m[key] === undefined || isNum(m[key]);
}

function isOptNonNegInt(m: Record<string, unknown>, key: string): boolean {
  return !(key in m) || m[key] === null || m[key] === undefined || isNonNegInt(m[key]);
}

function isOptBool(m: Record<string, unknown>, key: string): boolean {
  return !(key in m) || m[key] === null || m[key] === undefined || typeof m[key] === "boolean";
}

function hasOnly(m: Record<string, unknown>, keys: string[]): boolean {
  const allow = new Set(keys);
  return Object.keys(m).every((k) => allow.has(k));
}

function hasAll(m: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((k) => k in m);
}

function isValidUrlOrEmpty(v: unknown): boolean {
  return typeof v === "string" && v.length <= 2048 && (v === "" || /^https?:\/\//.test(v));
}

function isValidMime(v: unknown): boolean {
  return typeof v === "string" && v.length >= 3 && v.length <= 128 && MIME_RE.test(v);
}

function isOptDuckCheck(m: Record<string, unknown>, key: string): boolean {
  if (!(key in m) || m[key] === null || m[key] === undefined) return true;
  const c = m[key];
  if (!isObj(c)) return false;
  return (
    hasAll(c, ["score", "verdict", "errors", "missed", "problems", "strengths", "next"]) &&
    hasOnly(c, ["score", "verdict", "errors", "missed", "problems", "strengths", "next", "followUp"]) &&
    isNum(c.score) &&
    isStr(c, "verdict", 4000) &&
    Array.isArray(c.errors) && c.errors.length <= 50 &&
    Array.isArray(c.missed) && c.missed.length <= 50 &&
    Array.isArray(c.problems) && c.problems.length <= 50 &&
    Array.isArray(c.strengths) && c.strengths.length <= 50 &&
    isStr(c, "next", 4000) &&
    isOptStr(c, "followUp", 4000)
  );
}

function isValidItemPayload(type: unknown, p: unknown): boolean {
  if (!isObj(p)) return false;
  switch (type) {
    case "note":
      return hasAll(p, ["markdown"]) && hasOnly(p, ["markdown"]) && isStr(p, "markdown", 250_000);
    case "formula":
      return hasAll(p, ["expression", "meaning"]) && hasOnly(p, ["expression", "meaning"]) && isStr(p, "expression", 4000) && isStr(p, "meaning", 8000);
    case "link":
      return hasAll(p, ["url", "note"]) && hasOnly(p, ["url", "note"]) && isValidUrlOrEmpty(p.url) && isStr(p, "note", 4000);
    case "flash":
      return hasAll(p, ["front", "back"]) && hasOnly(p, ["front", "back"]) && isStr(p, "front", 8000) && isStr(p, "back", 20_000);
    case "quiz":
      return (
        hasAll(p, ["kind", "prompt", "choices", "answer"]) &&
        hasOnly(p, ["kind", "prompt", "choices", "answer"]) &&
        (p.kind === "mcq" || p.kind === "short") &&
        isStr(p, "prompt", 20_000) &&
        Array.isArray(p.choices) && p.choices.length <= 20 &&
        isStr(p, "answer", 8000)
      );
    case "problem":
      return hasAll(p, ["prompt", "solution"]) && hasOnly(p, ["prompt", "solution"]) && isStr(p, "prompt", 20_000) && isStr(p, "solution", 40_000);
    case "file":
      return (
        hasAll(p, ["fileId", "filename", "mime", "size"]) &&
        hasOnly(p, ["fileId", "filename", "mime", "size"]) &&
        isStr(p, "fileId", 128) &&
        (p.fileId === "" || (p.fileId !== "." && p.fileId !== ".." && FILE_ID_RE.test(p.fileId as string))) &&
        isStr(p, "filename", 256) &&
        (p.mime === "" || isValidMime(p.mime)) &&
        isNonNegInt(p.size) && (p.size as number) <= MAX_FILE_SIZE
      );
    case "topic":
      return hasAll(p, ["detail"]) && hasOnly(p, ["detail"]) && isStr(p, "detail", 250_000);
    default:
      return false;
  }
}

export function isValidStoreRecord(store: string, key: string, p: unknown): boolean {
  if (!key || key.length > 256 || !isObj(p)) return false;
  switch (store) {
    case "subjects":
      return hasAll(p, ["id", "name", "order", "createdAt"]) && hasOnly(p, ["id", "name", "order", "createdAt", "updatedAt"]) && p.id === key && isStr(p, "name", 200) && isNum(p.order) && isNum(p.createdAt) && isOptNum(p, "updatedAt");
    case "chapters":
      return hasAll(p, ["id", "subjectId", "name", "order", "createdAt"]) && hasOnly(p, ["id", "subjectId", "name", "order", "createdAt", "updatedAt"]) && p.id === key && isStr(p, "subjectId", 128) && isStr(p, "name", 300) && isNum(p.order) && isNum(p.createdAt) && isOptNum(p, "updatedAt");
    case "items":
      return (
        hasAll(p, ["id", "chapterId", "type", "title", "order", "done", "createdAt", "updatedAt", "payload"]) &&
        hasOnly(p, ["id", "chapterId", "type", "title", "order", "done", "createdAt", "updatedAt", "payload", "lang", "pairKey"]) &&
        p.id === key &&
        isStr(p, "chapterId", 128) && isStr(p, "title", 2000) && isNum(p.order) &&
        typeof p.done === "boolean" && isNum(p.createdAt) && isNum(p.updatedAt) &&
        isValidItemPayload(p.type, p.payload) &&
        (!("lang" in p) || p.lang === null || p.lang === "en" || p.lang === "hi") &&
        isOptStr(p, "pairKey", 2200)
      );
    case "reviews":
    case "topicReviews":
      return (
        hasAll(p, ["itemId", "due", "interval", "reps"]) &&
        hasOnly(p, store === "reviews" ? ["itemId", "due", "interval", "ease", "reps", "stability", "difficulty", "lapses", "state", "lastReview", "updatedAt"] : ["itemId", "due", "interval", "reps", "stability", "difficulty", "lapses", "state", "lastReview", "updatedAt"]) &&
        p.itemId === key && isNum(p.due) && isNum(p.interval) && isNonNegInt(p.reps) &&
        (store !== "reviews" || isNum(p.ease)) &&
        isOptNum(p, "stability") && isOptNum(p, "difficulty") && isOptNonNegInt(p, "lapses") &&
        (!("state" in p) || p.state === null || ["new", "learning", "review", "relearning"].includes(String(p.state))) &&
        isOptNum(p, "lastReview") && isOptNum(p, "updatedAt")
      );
    case "sessions":
      return hasAll(p, ["id", "startedAt", "minutes", "kind"]) && hasOnly(p, ["id", "startedAt", "minutes", "kind", "subjectId", "chapterId", "itemId"]) && p.id === key && isNum(p.startedAt) && isNum(p.minutes) && (p.kind === "focus" || p.kind === "break") && isOptStr(p, "subjectId", 128) && isOptStr(p, "chapterId", 128) && isOptStr(p, "itemId", 128);
    case "plan":
      return (
        hasAll(p, ["id", "day", "start", "end", "title", "subjectId"]) &&
        hasOnly(p, ["id", "day", "start", "end", "title", "subjectId", "chapterId", "itemId", "kind", "doneDate", "updatedAt"]) &&
        p.id === key && Number.isInteger(p.day) && (p.day as number) >= 0 && (p.day as number) <= 6 &&
        isStr(p, "start", 16) && isStr(p, "end", 16) && isStr(p, "title", 200) && isStr(p, "subjectId", 128) &&
        isOptStr(p, "chapterId", 128) && isOptStr(p, "itemId", 128) &&
        (!("kind" in p) || p.kind === null || ["study", "revision", "duck"].includes(String(p.kind))) &&
        isOptStr(p, "doneDate", 20) && isOptNum(p, "updatedAt")
      );
    case "files":
      return hasAll(p, ["id", "name", "mime"]) && hasOnly(p, ["id", "name", "mime", "size", "external", "data"]) && p.id === key && isStr(p, "name", 256) && isValidMime(p.mime) && isOptNonNegInt(p, "size") && isOptBool(p, "external") && isOptStr(p, "data", 200);
    case "stats":
      return hasAll(p, ["itemId", "right", "wrong", "lastAt", "lastWrong"]) && hasOnly(p, ["itemId", "right", "wrong", "lastAt", "lastWrong"]) && p.itemId === key && isNonNegInt(p.right) && isNonNegInt(p.wrong) && isNum(p.lastAt) && typeof p.lastWrong === "boolean";
    case "meta":
      return hasAll(p, ["key", "value"]) && hasOnly(p, ["key", "value"]) && p.key === key && p.key !== "deskRevision" && (p.value === null || (typeof p.value === "string" && p.value.length <= 20_000) || isNum(p.value) || typeof p.value === "boolean" || (Array.isArray(p.value) && p.value.length <= 1000) || (isObj(p.value) && Object.keys(p.value).length <= 20));
    case "marks":
      return hasAll(p, ["itemId", "confidence", "at"]) && hasOnly(p, ["itemId", "confidence", "at"]) && p.itemId === key && ["solid", "shaky", "guessed"].includes(String(p.confidence)) && isNum(p.at);
    case "mistakes":
      return hasAll(p, ["id", "itemId", "title", "given", "expected", "note", "createdAt", "resolved"]) && hasOnly(p, ["id", "itemId", "title", "given", "expected", "note", "createdAt", "resolved"]) && p.id === key && isStr(p, "itemId", 128) && isStr(p, "title", 2000) && isStr(p, "given", 4000) && isStr(p, "expected", 4000) && isStr(p, "note", 4000) && isNum(p.createdAt) && typeof p.resolved === "boolean";
    case "ducks":
      return hasAll(p, ["id", "itemId", "topic", "answer", "createdAt", "result", "raw"]) && hasOnly(p, ["id", "itemId", "topic", "answer", "createdAt", "result", "raw", "mode", "messages"]) && p.id === key && isStr(p, "itemId", 128) && isStr(p, "topic", 2000) && isStr(p, "answer", 30_000) && isNum(p.createdAt) && isOptDuckCheck(p, "result") && isStr(p, "raw", 40_000) && isOptStr(p, "mode", 24) && (!("messages" in p) || p.messages === null || (Array.isArray(p.messages) && p.messages.length <= 100));
    case "examHistory":
      return hasAll(p, ["id", "scope", "label", "right", "total", "accuracy", "durationSec", "completedAt", "weakItemIds", "weakTopics"]) && hasOnly(p, ["id", "scope", "label", "right", "total", "accuracy", "durationSec", "completedAt", "weakItemIds", "weakTopics"]) && p.id === key && isStr(p, "scope", 128) && isStr(p, "label", 200) && isNonNegInt(p.right) && isNonNegInt(p.total) && isNum(p.accuracy) && isNum(p.durationSec) && isNum(p.completedAt) && Array.isArray(p.weakItemIds) && p.weakItemIds.length <= 200 && Array.isArray(p.weakTopics) && p.weakTopics.length <= 200;
    case "snippets":
      return hasAll(p, ["id", "lang", "title", "code", "updatedAt"]) && hasOnly(p, ["id", "lang", "title", "code", "chapterId", "itemId", "updatedAt"]) && p.id === key && ["js", "py", "rs"].includes(String(p.lang)) && isStr(p, "title", 200) && isStr(p, "code", 50_000) && isOptStr(p, "chapterId", 128) && isOptStr(p, "itemId", 128) && isNum(p.updatedAt);
    case "attempts":
      return hasAll(p, ["key", "itemId", "problemIndex", "text", "updatedAt"]) && hasOnly(p, ["key", "itemId", "problemIndex", "text", "status", "feedback", "updatedAt"]) && p.key === key && isStr(p, "itemId", 128) && isNonNegInt(p.problemIndex) && isStr(p, "text", 50_000) && (!("status" in p) || p.status === null || ["open", "got", "missed"].includes(String(p.status))) && isOptDuckCheck(p, "feedback") && isNum(p.updatedAt);
    case "reviewLogs":
      return hasAll(p, ["id", "itemId", "kind", "grade", "at"]) && hasOnly(p, ["id", "itemId", "kind", "grade", "at", "subjectId", "correct"]) && p.id === key && isStr(p, "itemId", 128) && ["flash", "topic", "cloze", "quiz", "exam"].includes(String(p.kind)) && ["again", "hard", "good", "easy"].includes(String(p.grade)) && isNum(p.at) && isOptStr(p, "subjectId", 128) && isOptBool(p, "correct");
    default:
      return false;
  }
}

export async function readBodyCapped(request: Request, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error("Payload exceeds size limit.");
  }
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error("Payload exceeds size limit.");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}
