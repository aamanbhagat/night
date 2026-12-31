import { addReviewLog, getMeta, listChapters, listItems, listSubjects, saveExamHistory, setMeta } from "./db";
import { getLang } from "./i18n";
import type { ActiveExam, ExamHistory, Item, ProblemPayload, QuizPayload } from "./types";
import { uid } from "./util";

export async function getActiveExam(): Promise<ActiveExam | null> {
  return getMeta<ActiveExam | null>("activeExam", null);
}

export async function saveActiveExam(exam: ActiveExam | null): Promise<void> {
  await setMeta("activeExam", exam);
}

export async function createExamSession(opts: {
  scope: string;
  label: string;
  chapterIds: string[];
  subjectIds?: string[];
  questionLimit?: number;
  limitMinutes?: number;
  shuffle?: boolean;
  includeProblems?: boolean;
}): Promise<ActiveExam | null> {
  const lang = getLang();
  const chaptersSet = new Set(opts.chapterIds);
  const allItems = await listItems();
  let pool = allItems.filter(
    (item) =>
      chaptersSet.has(item.chapterId) &&
      (!item.lang || item.lang === lang) &&
      (item.type === "quiz" || (opts.includeProblems !== false && item.type === "problem")),
  );
  if (opts.shuffle) {
    pool = [...pool].sort(() => Math.random() - 0.5);
  }
  if (opts.questionLimit && opts.questionLimit > 0) {
    pool = pool.slice(0, opts.questionLimit);
  }
  if (!pool.length) return null;

  const limitSec = (opts.limitMinutes && opts.limitMinutes > 0 ? opts.limitMinutes : Math.max(8, pool.length * 2)) * 60;
  const exam: ActiveExam = {
    id: uid(),
    scope: opts.scope,
    label: opts.label,
    subjectIds: opts.subjectIds ?? [],
    chapterIds: opts.chapterIds,
    questionIds: pool.map((i) => i.id),
    index: 0,
    right: 0,
    wrong: 0,
    answers: [],
    startedAt: Date.now(),
    limitSec,
  };
  await saveActiveExam(exam);
  return exam;
}

export async function ensureChapterExam(chapterId: string): Promise<ActiveExam | null> {
  const current = await getActiveExam();
  if (current && current.scope === chapterId && current.index < current.questionIds.length) {
    return current;
  }
  const chapters = await listChapters();
  const chapter = chapters.find((c) => c.id === chapterId);
  return createExamSession({
    scope: chapterId,
    label: chapter?.name ?? "Chapter exam",
    chapterIds: [chapterId],
    subjectIds: chapter ? [chapter.subjectId] : [],
    shuffle: false,
    includeProblems: true,
  });
}

export async function buildMockExam(opts: {
  subjectIds: string[];
  chapterIds: string[];
  count: number;
  minutes: number;
  includeProblems: boolean;
}): Promise<ActiveExam | null> {
  const subjects = await listSubjects();
  const chapters = await listChapters();
  let chosenChapters = opts.chapterIds.length
    ? opts.chapterIds
    : opts.subjectIds.length
      ? chapters.filter((c) => opts.subjectIds.includes(c.subjectId)).map((c) => c.id)
      : chapters.map((c) => c.id);
  const label = opts.subjectIds.length
    ? `Mock · ${subjects.filter((s) => opts.subjectIds.includes(s.id)).map((s) => s.name).join(", ")}`.slice(0, 60)
    : opts.chapterIds.length
      ? `Mock · ${opts.chapterIds.length} chapter${opts.chapterIds.length === 1 ? "" : "s"}`
      : "Mock · All subjects";
  return createExamSession({
    scope: "mock",
    label,
    subjectIds: opts.subjectIds,
    chapterIds: chosenChapters,
    questionLimit: opts.count,
    limitMinutes: opts.minutes,
    shuffle: true,
    includeProblems: opts.includeProblems,
  });
}

export async function answerActiveExam(
  item: Item,
  given: string,
  expected: string,
  correct: boolean,
): Promise<{ exam: ActiveExam; finished?: ExamHistory } | null> {
  const exam = await getActiveExam();
  if (!exam) return null;
  exam.answers.push({
    itemId: item.id,
    title: item.title,
    given,
    expected,
    correct,
  });
  if (correct) exam.right += 1;
  else exam.wrong += 1;
  exam.index += 1;

  await addReviewLog({
    id: uid(),
    itemId: item.id,
    kind: "exam",
    grade: correct ? "good" : "again",
    at: Date.now(),
    correct,
  });

  if (exam.index >= exam.questionIds.length) {
    const finished = await finalizeExam(exam);
    return { exam, finished };
  }
  await saveActiveExam(exam);
  return { exam };
}

export async function finalizeExam(exam: ActiveExam): Promise<ExamHistory> {
  const total = exam.questionIds.length || exam.answers.length;
  const weak = exam.answers.filter((a) => !a.correct);
  const durationSec = Math.max(1, Math.round((Date.now() - exam.startedAt) / 1000));
  const record: ExamHistory = {
    id: uid(),
    scope: exam.scope,
    label: exam.label,
    right: exam.right,
    total,
    accuracy: total ? Math.round((exam.right / total) * 100) : 0,
    durationSec,
    completedAt: Date.now(),
    weakItemIds: weak.map((w) => w.itemId),
    weakTopics: [...new Set(weak.map((w) => w.title))],
  };
  await saveExamHistory(record);
  await saveActiveExam(null);
  return record;
}

export function extractQuestion(item: Item): { prompt: string; answer: string; choices: string[] } {
  if (item.type === "quiz") {
    const p = item.payload as QuizPayload;
    return { prompt: p.prompt || item.title, answer: p.answer || "", choices: p.choices ?? [] };
  }
  if (item.type === "problem") {
    const p = item.payload as ProblemPayload;
    return { prompt: p.prompt || item.title, answer: p.solution || "", choices: [] };
  }
  return { prompt: item.title, answer: "", choices: [] };
}
