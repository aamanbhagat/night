import { listChapters, listItems, listSubjects } from "./db";
import type { Chapter, Item, Subject } from "./types";

export type MissingPair = {
  subject: Subject;
  chapter: Chapter;
  topic: Item;
  englishNote?: Item;
};

export type HinglishCoverage = {
  totalTopics: number;
  covered: number;
  percent: number;
  missing: MissingPair[];
};

function norm(s: string): string {
  return s.trim().toLowerCase();
}

export async function computeHinglishCoverage(limit = 60): Promise<HinglishCoverage> {
  const [subjects, chapters, items] = await Promise.all([listSubjects(), listChapters(), listItems()]);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));

  const itemsByChapter = new Map<string, Item[]>();
  for (const item of items) {
    const arr = itemsByChapter.get(item.chapterId) ?? [];
    arr.push(item);
    itemsByChapter.set(item.chapterId, arr);
  }

  let totalTopics = 0;
  let covered = 0;
  const missing: MissingPair[] = [];

  for (const item of items) {
    if (item.type !== "topic" || item.lang) continue;
    const chapter = chapterById.get(item.chapterId);
    const subject = chapter ? subjectById.get(chapter.subjectId) : undefined;
    if (!chapter || !subject) continue;

    totalTopics += 1;
    const peers = itemsByChapter.get(item.chapterId) ?? [];
    const titleNorm = norm(item.title);
    const hasHi = peers.some(
      (p) =>
        p.lang === "hi" &&
        (norm(p.title) === titleNorm ||
          norm(p.title).startsWith(`${titleNorm} `) ||
          titleNorm.startsWith(norm(p.title)) ||
          (item.pairKey && p.pairKey === item.pairKey)),
    );
    if (hasHi) {
      covered += 1;
    } else if (missing.length < limit) {
      const englishNote = peers.find(
        (p) => p.type === "note" && p.lang !== "hi" && (norm(p.title) === titleNorm || norm(p.title).startsWith(titleNorm)),
      );
      missing.push({ subject, chapter, topic: item, englishNote });
    }
  }

  return {
    totalTopics,
    covered,
    percent: totalTopics ? Math.round((covered / totalTopics) * 100) : 0,
    missing,
  };
}
