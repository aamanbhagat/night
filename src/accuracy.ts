import { listChapters, listItems, listMarks, listMistakes, listStats, listSubjects } from "./db";
import type { Chapter, Item, Subject } from "./types";

export type NextTopic = {
  subject: Subject;
  chapter: Chapter;
  item: Item;
};

export async function nextOpenTopic(): Promise<NextTopic | null> {
  const subjects = await listSubjects();
  const chapters = await listChapters();
  const items = await listItems();
  const marks = new Map((await listMarks()).map((mark) => [mark.itemId, mark]));
  const chaptersBySubject = new Map<string, typeof chapters>();
  for (const chapter of chapters) {
    const list = chaptersBySubject.get(chapter.subjectId) ?? [];
    list.push(chapter);
    chaptersBySubject.set(chapter.subjectId, list);
  }
  const itemsByChapter = new Map<string, typeof items>();
  for (const item of items) {
    const list = itemsByChapter.get(item.chapterId) ?? [];
    list.push(item);
    itemsByChapter.set(item.chapterId, list);
  }
  for (const subject of subjects) {
    for (const chapter of chaptersBySubject.get(subject.id) ?? []) {
      const item = (itemsByChapter.get(chapter.id) ?? []).find((row) => {
        if (row.type !== "topic" || row.lang) return false;
        const mark = marks.get(row.id);
        return !row.done || mark?.confidence !== "solid";
      });
      if (item) return { subject, chapter, item };
    }
  }
  return null;
}

export async function accuracySummary(): Promise<{
  solid: number;
  shaky: number;
  guessed: number;
  marked: number;
  quizRight: number;
  quizWrong: number;
  openMistakes: number;
  accuracy: number;
}> {
  const marks = await listMarks();
  const stats = await listStats();
  const mistakes = await listMistakes();
  const solid = marks.filter((mark) => mark.confidence === "solid").length;
  const shaky = marks.filter((mark) => mark.confidence === "shaky").length;
  const guessed = marks.filter((mark) => mark.confidence === "guessed").length;
  const quizRight = stats.reduce((sum, stat) => sum + stat.right, 0);
  const quizWrong = stats.reduce((sum, stat) => sum + stat.wrong, 0);
  const attempts = quizRight + quizWrong;
  return {
    solid,
    shaky,
    guessed,
    marked: marks.length,
    quizRight,
    quizWrong,
    openMistakes: mistakes.filter((mistake) => !mistake.resolved).length,
    accuracy: attempts ? Math.round((quizRight / attempts) * 100) : 0,
  };
}

export async function shakyTopics(limit = 12): Promise<Array<NextTopic & { confidence: string }>> {
  const marks = (await listMarks()).filter((mark) => mark.confidence !== "solid");
  const items = new Map((await listItems()).map((item) => [item.id, item]));
  const chapters = new Map((await listChapters()).map((chapter) => [chapter.id, chapter]));
  const subjects = new Map((await listSubjects()).map((subject) => [subject.id, subject]));
  const rows = [];
  for (const mark of marks.slice(0, limit)) {
    const item = items.get(mark.itemId);
    if (!item) continue;
    const chapter = chapters.get(item.chapterId);
    const subject = chapter ? subjects.get(chapter.subjectId) : undefined;
    if (!chapter || !subject) continue;
    rows.push({ subject, chapter, item, confidence: mark.confidence });
  }
  return rows;
}
