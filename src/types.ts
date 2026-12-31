export type ItemType = "note" | "formula" | "link" | "flash" | "quiz" | "problem" | "file" | "topic";

export type Subject = {
  id: string;
  name: string;
  order: number;
  createdAt: number;
};

export type Chapter = {
  id: string;
  subjectId: string;
  name: string;
  order: number;
  createdAt: number;
};

export type NotePayload = { markdown: string };
export type FormulaPayload = { expression: string; meaning: string };
export type LinkPayload = { url: string; note: string };
export type FlashPayload = { front: string; back: string };
export type QuizPayload = {
  kind: "mcq" | "short";
  prompt: string;
  choices: string[];
  answer: string;
};
export type ProblemPayload = { prompt: string; solution: string };
export type FilePayload = { fileId: string; filename: string; mime: string; size: number };
export type TopicPayload = { detail: string };
export type Confidence = "solid" | "shaky" | "guessed";
export type Mark = { itemId: string; confidence: Confidence; at: number };
export type Mistake = {
  id: string;
  itemId: string;
  title: string;
  given: string;
  expected: string;
  note: string;
  createdAt: number;
  resolved: boolean;
};

export type ItemPayload =
  | NotePayload
  | FormulaPayload
  | LinkPayload
  | FlashPayload
  | QuizPayload
  | ProblemPayload
  | FilePayload
  | TopicPayload;

export type Item = {
  id: string;
  chapterId: string;
  type: ItemType;
  title: string;
  order: number;
  done: boolean;
  createdAt: number;
  updatedAt: number;
  payload: ItemPayload;
  lang?: "en" | "hi";
  pairKey?: string;
};

export type ReviewState = "new" | "learning" | "review" | "relearning";

export type Review = {
  itemId: string;
  due: number;
  interval: number;
  ease: number;
  reps: number;
  stability?: number;
  difficulty?: number;
  lapses?: number;
  state?: ReviewState;
  lastReview?: number;
  updatedAt?: number;
};

export type Session = {
  id: string;
  startedAt: number;
  minutes: number;
  kind: "focus" | "break";
  subjectId?: string;
  chapterId?: string;
  itemId?: string;
};

export type PlanBlock = {
  id: string;
  day: number;
  start: string;
  end: string;
  title: string;
  subjectId: string;
  chapterId?: string;
  itemId?: string;
  kind?: "study" | "revision" | "duck";
  doneDate?: string;
  updatedAt?: number;
};

export type TopicReview = {
  itemId: string;
  due: number;
  interval: number;
  reps: number;
  stability?: number;
  difficulty?: number;
  lapses?: number;
  state?: ReviewState;
  lastReview?: number;
  updatedAt?: number;
};

export type DuckCheck = {
  score: number;
  verdict: string;
  errors: string[];
  missed: string[];
  problems: string[];
  strengths: string[];
  next: string;
  followUp?: string;
};

export type DuckMessage = {
  role: "user" | "assistant";
  text: string;
  createdAt: number;
  result?: DuckCheck | null;
};

export type DuckSession = {
  id: string;
  itemId: string;
  topic: string;
  answer: string;
  createdAt: number;
  result: DuckCheck | null;
  raw: string;
  mode?: string;
  messages?: DuckMessage[];
};

export type ExamAnswer = {
  itemId: string;
  title: string;
  given: string;
  expected: string;
  correct: boolean;
};

export type ActiveExam = {
  id: string;
  scope: string;
  label: string;
  subjectIds: string[];
  chapterIds: string[];
  questionIds: string[];
  index: number;
  right: number;
  wrong: number;
  answers: ExamAnswer[];
  startedAt: number;
  limitSec: number;
};

export type ExamHistory = {
  id: string;
  scope: string;
  label: string;
  right: number;
  total: number;
  accuracy: number;
  durationSec: number;
  completedAt: number;
  weakItemIds: string[];
  weakTopics: string[];
};

export type SavedSnippet = {
  id: string;
  lang: "js" | "py" | "rs";
  title: string;
  code: string;
  chapterId?: string;
  itemId?: string;
  updatedAt: number;
};

export type ProblemAttempt = {
  key: string;
  itemId: string;
  problemIndex: number;
  text: string;
  status?: "open" | "got" | "missed";
  feedback?: DuckCheck | null;
  updatedAt: number;
};

export type ReviewLog = {
  id: string;
  itemId: string;
  kind: "flash" | "topic" | "cloze" | "quiz" | "exam";
  grade: "again" | "hard" | "good" | "easy";
  at: number;
  subjectId?: string;
  correct?: boolean;
};

export type FileRecord = {
  id: string;
  name: string;
  mime: string;
  blob: Blob;
  size?: number;
};

export type QuizStat = {
  itemId: string;
  right: number;
  wrong: number;
  lastAt: number;
  lastWrong: boolean;
};

export type Meta = {
  key: string;
  value: unknown;
};

export type BackupFile = {
  id: string;
  name: string;
  mime: string;
  data: string;
  size?: number;
  external?: boolean;
};

export type BackupBundle = {
  version: 1 | 2 | 3 | 4;
  exportedAt: number;
  subjects: Subject[];
  chapters: Chapter[];
  items: Item[];
  reviews: Review[];
  sessions: Session[];
  plan: PlanBlock[];
  stats: QuizStat[];
  meta: Meta[];
  files: BackupFile[];
  marks?: Mark[];
  mistakes?: Mistake[];
  topicReviews?: TopicReview[];
  ducks?: DuckSession[];
  examHistory?: ExamHistory[];
  snippets?: SavedSnippet[];
  attempts?: ProblemAttempt[];
  reviewLogs?: ReviewLog[];
};

export const ITEM_TYPES: ItemType[] = [
  "note",
  "formula",
  "link",
  "flash",
  "quiz",
  "problem",
  "file",
  "topic",
];

export const ITEM_LABEL: Record<ItemType, string> = {
  note: "note",
  formula: "formula",
  link: "link",
  flash: "flashcard",
  quiz: "quiz",
  problem: "problem",
  file: "file",
  topic: "topic",
};

export const DEFAULT_SUBJECTS = [
  "maths",
  "physics",
  "chemistry",
  "bio",
  "python",
  "rust",
  "machine learning",
  "programming",
];

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
