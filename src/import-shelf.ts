import { addChapter, addItem, listChapters, listItems, listSubjects, saveItem } from "./db";
import type { Item, ItemPayload, ItemType } from "./types";

type Flash = { front: string; back: string };
type Version = {
  note?: string;
  topicBody?: string;
  formula?: string | { expression?: string; meaning?: string };
  flashes?: Flash[];
  quiz?: {
    prompt?: string;
    question?: string;
    choices?: string[];
    options?: string[];
    answer?: string;
    answerIndex?: number;
  };
  problem?: { prompt?: string; question?: string; solution?: string };
};

function formulaPayload(formula: Version["formula"]): ItemPayload {
  if (!formula) return { expression: "", meaning: "" };
  if (typeof formula === "string") return { expression: formula, meaning: formula };
  return { expression: formula.expression ?? "", meaning: formula.meaning ?? formula.expression ?? "" };
}

function quizPayload(quiz: Version["quiz"]): ItemPayload {
  const choices = quiz?.choices ?? quiz?.options ?? [];
  const answer = quiz?.answer ?? (typeof quiz?.answerIndex === "number" ? choices[quiz.answerIndex] ?? "" : "");
  return { kind: "mcq", prompt: quiz?.prompt ?? quiz?.question ?? "", choices, answer };
}

async function ensureChapter(subjectName: string, chapterName: string) {
  const subjects = await listSubjects();
  const subject = subjects.find((row) => row.name.toLowerCase() === subjectName.trim().toLowerCase());
  if (!subject) throw new Error(`No subject named ${subjectName}.`);
  const chapters = await listChapters(subject.id);
  const found = chapters.find((row) => row.name === chapterName.trim());
  if (found) return { subject, chapter: found };
  const chapter = await addChapter(subject.id, chapterName.trim());
  return { subject, chapter };
}

async function putShelfItem(chapterId: string, topic: string, lang: "en" | "hi", type: ItemType, title: string, payload: ItemPayload, suffix: string) {
  const pairKey = `${chapterId}:${topic}:${suffix}`;
  const existing = (await listItems(chapterId)).find((item) => item.pairKey === pairKey && item.lang === lang);
  if (existing) {
    existing.title = title;
    existing.payload = payload;
    existing.updatedAt = Date.now();
    await saveItem(existing);
    return existing;
  }
  const item = await addItem(chapterId, type, title, payload);
  item.lang = lang;
  item.pairKey = pairKey;
  await saveItem(item);
  return item;
}

async function writeVersion(chapterId: string, topic: string, lang: "en" | "hi", version: Version, lesson: string) {
  const body = lesson || version.topicBody || version.note || "";
  if (body) {
    await putShelfItem(chapterId, topic, lang, "note", topic, { markdown: body }, "note");
    await putShelfItem(chapterId, topic, lang, "topic", topic, { detail: body }, "topic");
  }
  if (version.formula) await putShelfItem(chapterId, topic, lang, "formula", `${topic} formula`, formulaPayload(version.formula), "formula");
  for (const [index, flash] of (version.flashes ?? []).entries()) {
    await putShelfItem(chapterId, topic, lang, "flash", `${topic} card`, { front: flash.front, back: flash.back }, `flash-${index}`);
  }
  if (version.quiz) await putShelfItem(chapterId, topic, lang, "quiz", `${topic} quiz`, quizPayload(version.quiz), "quiz");
  if (version.problem) {
    await putShelfItem(
      chapterId,
      topic,
      lang,
      "problem",
      `${topic} problem`,
      { prompt: version.problem.prompt ?? version.problem.question ?? "", solution: version.problem.solution ?? "" },
      "problem",
    );
  }
  if (lang === "en" && body) {
    const index = (await listItems(chapterId)).find((item) => item.type === "topic" && !item.lang && item.title === topic);
    if (index) {
      index.payload = { detail: body };
      index.updatedAt = Date.now();
      await saveItem(index);
      return index;
    }
  }
  return (await listItems(chapterId)).find((item) => item.type === "topic" && !item.lang && item.title === topic);
}

export async function importShelfText(text: string, filename: string, fallback: { subject: string; chapter: string; topic: string }): Promise<Item | undefined> {
  const trimmed = text.trim();
  if (filename.endsWith(".json") || trimmed.startsWith("{")) {
    const pack = JSON.parse(trimmed) as {
      subject?: string;
      section?: string;
      chapter?: string;
      topic?: string;
      versions?: { english?: Version; hinglish?: Version };
      note?: string;
    };
    const subject = pack.subject || fallback.subject;
    const chapterName = pack.section || pack.chapter || fallback.chapter;
    const topic = pack.topic || fallback.topic;
    if (!subject || !chapterName || !topic) throw new Error("Need a subject, chapter, and topic.");
    const { chapter } = await ensureChapter(subject, chapterName);
    let opened: Item | undefined;
    if (pack.versions?.english) opened = await writeVersion(chapter.id, topic, "en", pack.versions.english, pack.versions.english.topicBody || pack.versions.english.note || "");
    if (pack.versions?.hinglish) await writeVersion(chapter.id, topic, "hi", pack.versions.hinglish, pack.versions.hinglish.topicBody || pack.versions.hinglish.note || "");
    if (!pack.versions && pack.note) opened = await writeVersion(chapter.id, topic, "en", { note: pack.note }, pack.note);
    return opened ?? (await listItems(chapter.id)).find((item) => item.type === "topic" && !item.lang && item.title === topic);
  }

  const lang: "en" | "hi" = /hinglish/i.test(filename) ? "hi" : "en";
  if (!fallback.subject || !fallback.chapter || !fallback.topic) throw new Error("Name the subject, chapter, and topic for a markdown lesson.");
  const { chapter } = await ensureChapter(fallback.subject, fallback.chapter);
  return writeVersion(chapter.id, fallback.topic, lang, { note: text, topicBody: text }, text);
}
