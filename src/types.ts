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

export type Review = {
  itemId: string;
  due: number;
  interval: number;
  ease: number;
  reps: number;
};

export type Session = {
  id: string;
  startedAt: number;
  minutes: number;
  kind: "focus" | "break";
};

export type PlanBlock = {
  id: string;
  day: number;
  start: string;
  end: string;
  title: string;
  subjectId: string;
  chapterId?: string;
  kind?: "study" | "revision" | "duck";
};

export type TopicReview = {
  itemId: string;
  due: number;
  interval: number;
  reps: number;
};

export type DuckCheck = {
  score: number;
  verdict: string;
  errors: string[];
  missed: string[];
  problems: string[];
  strengths: string[];
  next: string;
};

export type DuckSession = {
  id: string;
  itemId: string;
  topic: string;
  answer: string;
  createdAt: number;
  result: DuckCheck | null;
  raw: string;
};

export type FileRecord = {
  id: string;
  name: string;
  mime: string;
  blob: Blob;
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
};

export type BackupBundle = {
  version: 1 | 2 | 3;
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
