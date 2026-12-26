import { getChapter, getSubject, getTopicReview, listItems, listTopicReviews, saveTopicReview } from "./db";
import type { Confidence, Item, TopicReview } from "./types";

export type DueRevision = {
  item: Item;
  review: TopicReview;
  subjectName: string;
  chapterName: string;
};

export function scheduleFromConfidence(itemId: string, confidence: Confidence, prev?: TopicReview, now = Date.now()): TopicReview {
  if (confidence === "guessed") {
    return { itemId, due: now, interval: 0, reps: 0 };
  }
  if (confidence === "shaky") {
    return { itemId, due: now, interval: 1, reps: Math.max(1, prev?.reps ?? 0) };
  }
  const reps = (prev?.reps ?? 0) + 1;
  const interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round((prev?.interval || 3) * 2);
  return { itemId, due: now + interval * 24 * 60 * 60 * 1000, interval, reps };
}

export function gradeTopicReview(review: TopicReview, grade: "again" | "hard" | "good" | "easy", now = Date.now()): TopicReview {
  if (grade === "again") return { ...review, reps: 0, interval: 0, due: now + 12 * 60 * 60 * 1000 };
  const reps = review.reps + 1;
  let interval = review.interval || 1;
  if (grade === "hard") interval = Math.max(1, Math.round(interval * 1.2));
  if (grade === "good") interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(interval * 2);
  if (grade === "easy") interval = reps === 1 ? 2 : Math.round(interval * 2.5);
  return { itemId: review.itemId, reps, interval, due: now + interval * 24 * 60 * 60 * 1000 };
}

export async function rememberRating(itemId: string, confidence: Confidence): Promise<void> {
  const prev = await getTopicReview(itemId);
  await saveTopicReview(scheduleFromConfidence(itemId, confidence, prev));
}

export async function upcomingRevisions(): Promise<DueRevision[]> {
  return hydrate(await listTopicReviews());
}

async function hydrate(reviews: TopicReview[]): Promise<DueRevision[]> {
  const items = await listItems();
  const byId = new Map(items.map((item) => [item.id, item]));
  const rows: DueRevision[] = [];
  for (const review of reviews) {
    const item = byId.get(review.itemId);
    if (!item) continue;
    const chapter = await getChapter(item.chapterId);
    const subject = chapter ? await getSubject(chapter.subjectId) : undefined;
    rows.push({
      item,
      review,
      subjectName: subject?.name ?? "",
      chapterName: chapter?.name ?? "",
    });
  }
  return rows.sort((a, b) => a.review.due - b.review.due);
}

export async function dueRevisions(now = Date.now()): Promise<DueRevision[]> {
  const reviews = (await listTopicReviews()).filter((review) => review.due <= now);
  return hydrate(reviews);
}
