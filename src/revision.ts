import {
  getChapter,
  getMeta,
  getSubject,
  getTopicReview,
  listItems,
  listReviewLogs,
  listTopicReviews,
  saveTopicReview,
} from "./db";
import { cardRetrievability, DEFAULT_TOPIC_CAP, hydrateFsrs, isLeech, stepFsrs, type Grade } from "./srs";
import type { Confidence, Item, TopicReview } from "./types";
import { todayKey } from "./util";

export type DueRevision = {
  item: Item;
  review: TopicReview;
  subjectName: string;
  chapterName: string;
  subjectId: string;
  retrievability: number;
  leech: boolean;
};

export function scheduleFromConfidence(
  itemId: string,
  confidence: Confidence,
  prev?: TopicReview,
  now = Date.now(),
): TopicReview {
  if (confidence === "guessed") {
    const base = hydrateFsrs(prev ?? { due: now, interval: 0, reps: 0 }, now);
    const next = stepFsrs(base, "again", now);
    return {
      itemId,
      due: now,
      interval: 0,
      reps: 0,
      stability: Math.round(next.stability * 100) / 100,
      difficulty: Math.round(next.difficulty * 100) / 100,
      lapses: (prev?.lapses ?? 0) + 1,
      state: "relearning",
      lastReview: now,
      updatedAt: now,
    };
  }
  if (confidence === "shaky") {
    const base = hydrateFsrs(prev ?? { due: now, interval: 1, reps: 1 }, now);
    const next = stepFsrs(base, "hard", now);
    return {
      itemId,
      due: now,
      interval: 1,
      reps: Math.max(1, prev?.reps ?? 0),
      stability: Math.round(next.stability * 100) / 100,
      difficulty: Math.round(next.difficulty * 100) / 100,
      lapses: prev?.lapses ?? 0,
      state: "learning",
      lastReview: now,
      updatedAt: now,
    };
  }
  const base = hydrateFsrs(prev ?? { due: now, interval: 0, reps: 0 }, now);
  const next = stepFsrs(base, "good", now);
  return {
    itemId,
    due: next.due,
    interval: next.interval,
    reps: next.reps,
    stability: Math.round(next.stability * 100) / 100,
    difficulty: Math.round(next.difficulty * 100) / 100,
    lapses: next.lapses,
    state: next.state,
    lastReview: next.lastReview,
    updatedAt: now,
  };
}

export function gradeTopicReview(review: TopicReview, grade: Grade, now = Date.now()): TopicReview {
  const prev = hydrateFsrs(review, now);
  const next = stepFsrs(prev, grade, now);
  return {
    itemId: review.itemId,
    reps: next.reps,
    interval: next.interval,
    due: grade === "again" ? now + 12 * 60 * 60 * 1000 : next.due,
    stability: Math.round(next.stability * 100) / 100,
    difficulty: Math.round(next.difficulty * 100) / 100,
    lapses: next.lapses,
    state: next.state,
    lastReview: next.lastReview,
    updatedAt: now,
  };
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
  const now = Date.now();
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
      subjectId: subject?.id ?? "",
      retrievability: cardRetrievability(review, now),
      leech: isLeech(review),
    });
  }
  return rows.sort((a, b) => a.review.due - b.review.due);
}

export async function dueRevisions(now = Date.now()): Promise<DueRevision[]> {
  const reviews = (await listTopicReviews()).filter((review) => review.due <= now);
  return hydrate(reviews);
}

export async function dailyCaps(): Promise<{ cards: number; topics: number }> {
  const saved = await getMeta<{ cards?: number; topics?: number }>("dailyCaps", {});
  return {
    cards: Math.max(5, Math.min(500, Number(saved.cards) || 50)),
    topics: Math.max(5, Math.min(500, Number(saved.topics) || DEFAULT_TOPIC_CAP)),
  };
}

export async function reviewedTodayCount(kind: "flash" | "topic"): Promise<number> {
  const today = todayKey();
  const logs = await listReviewLogs();
  return logs.filter((log) => log.kind === kind && todayKey(new Date(log.at)) === today).length;
}

export async function decayingTopics(threshold = 80, limit = 12): Promise<DueRevision[]> {
  const all = await hydrate(await listTopicReviews());
  return all
    .filter((row) => row.review.reps > 0 && row.retrievability > 0 && row.retrievability < threshold)
    .sort((a, b) => a.retrievability - b.retrievability)
    .slice(0, limit);
}

export async function leechTopics(): Promise<DueRevision[]> {
  const all = await hydrate(await listTopicReviews());
  return all.filter((row) => row.leech);
}
