import { listChapters, listItems, listMarks, listSubjects } from "./db";
import type { Chapter, Item, Subject } from "./types";
import { pct } from "./util";

export type Progress = { done: number; total: number; percent: number };

function topicRows(items: Item[]): Item[] {
  const topics = items.filter((item) => item.type === "topic" && !item.lang);
  return topics.length ? topics : items.filter((item) => !item.lang);
}

export function progressOf(items: Item[], solidIds = new Set<string>()): Progress {
  const rows = topicRows(items);
  const total = rows.length;
  const done = rows.filter((item) => item.done || solidIds.has(item.id)).length;
  return { done, total, percent: pct(done, total) };
}

async function solidSet(): Promise<Set<string>> {
  return new Set((await listMarks()).filter((mark) => mark.confidence === "solid").map((mark) => mark.itemId));
}

export async function chapterProgress(chapterId: string): Promise<Progress> {
  return progressOf(await listItems(chapterId), await solidSet());
}

export async function subjectProgress(subjectId: string): Promise<Progress> {
  const chapters = await listChapters(subjectId);
  const chapterIds = new Set(chapters.map((chapter) => chapter.id));
  const items = (await listItems()).filter((item) => chapterIds.has(item.chapterId));
  return progressOf(items, await solidSet());
}

export async function progressMaps(): Promise<{
  byChapter: Map<string, Progress>;
  bySubject: Map<string, Progress>;
  overall: Progress;
}> {
  const chapters = await listChapters();
  const items = await listItems();
  const solidIds = await solidSet();
  const chapterSubject = new Map(chapters.map((chapter) => [chapter.id, chapter.subjectId]));
  const chapterItems = new Map<string, Item[]>();
  const subjectItems = new Map<string, Item[]>();
  for (const item of items) {
    const chapterList = chapterItems.get(item.chapterId) ?? [];
    chapterList.push(item);
    chapterItems.set(item.chapterId, chapterList);
    const subjectId = chapterSubject.get(item.chapterId);
    if (!subjectId) continue;
    const subjectList = subjectItems.get(subjectId) ?? [];
    subjectList.push(item);
    subjectItems.set(subjectId, subjectList);
  }
  return {
    byChapter: new Map([...chapterItems.entries()].map(([id, rows]) => [id, progressOf(rows, solidIds)])),
    bySubject: new Map([...subjectItems.entries()].map(([id, rows]) => [id, progressOf(rows, solidIds)])),
    overall: progressOf(items, solidIds),
  };
}

export async function overallProgress(): Promise<Progress> {
  return progressOf(await listItems(), await solidSet());
}

export async function subjectTree(): Promise<
  Array<{ subject: Subject; chapters: Array<{ chapter: Chapter; progress: Progress }> ; progress: Progress }>
> {
  const subjects = await listSubjects();
  const solidIds = await solidSet();
  const tree = [];
  for (const subject of subjects) {
    const chapters = await listChapters(subject.id);
    const chapterRows = [];
    const items: Item[] = [];
    for (const chapter of chapters) {
      const chapterItems = await listItems(chapter.id);
      items.push(...chapterItems);
      chapterRows.push({ chapter, progress: progressOf(chapterItems, solidIds) });
    }
    tree.push({ subject, chapters: chapterRows, progress: progressOf(items, solidIds) });
  }
  return tree;
}

export function barHtml(progress: Progress, big = false): string {
  return `<span class="pbar${big ? " big" : ""}" aria-hidden="true"><i style="width:${progress.percent}%"></i></span>`;
}
