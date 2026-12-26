import {
  deleteChapter,
  deleteDuckSession,
  deleteMark,
  deleteMistake,
  deletePlanBlock,
  deleteTopicReview,
  getMeta,
  listChapters,
  listDuckSessions,
  listItems,
  listMarks,
  listMistakes,
  listPlan,
  listTopicReviews,
  setMeta,
} from "./db";

const DEMO_CHAPTER = "demo · hard shelf";

export async function purgeDemoIfPresent(): Promise<boolean> {
  const chapters = (await listChapters()).filter((chapter) => chapter.name === DEMO_CHAPTER);
  const items = await listItems();
  const demoIds = new Set(items.filter((item) => chapters.some((chapter) => chapter.id === item.chapterId)).map((item) => item.id));
  let changed = chapters.length > 0;

  for (const chapter of chapters) await deleteChapter(chapter.id);
  for (const itemId of demoIds) {
    await deleteMark(itemId);
    await deleteTopicReview(itemId);
  }

  for (const block of await listPlan()) {
    if (block.title.startsWith("demo ·")) {
      await deletePlanBlock(block.id);
      changed = true;
    }
  }

  for (const mistake of await listMistakes()) {
    if (demoIds.has(mistake.itemId) || mistake.note.startsWith("demo ·") || mistake.title === "rank from singular values") {
      await deleteMistake(mistake.id);
      changed = true;
    }
  }

  const leftoverMarks = (await listMarks()).filter((mark) => demoIds.has(mark.itemId));
  for (const mark of leftoverMarks) await deleteMark(mark.itemId);
  const leftoverReviews = (await listTopicReviews()).filter((review) => demoIds.has(review.itemId));
  for (const review of leftoverReviews) await deleteTopicReview(review.itemId);

  for (const session of await listDuckSessions()) {
    if (session.topic === "SVD and the spectral theorem" && session.answer.includes("Singular values can be negative")) {
      await deleteDuckSession(session.id);
      changed = true;
    }
  }

  if (await getMeta("demo-v1", false)) {
    await setMeta("demo-v1", false);
    await setMeta("demo-map", null);
    changed = true;
  }

  return changed;
}
