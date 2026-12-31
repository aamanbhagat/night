import type { Review, ReviewState, TopicReview } from "./types";

export type Grade = "again" | "hard" | "good" | "easy";

/**
 * FSRS-4.5 default parameters (17 weights) and helpers.
 * Compatible with legacy SM-2 records: missing stability/difficulty fields
 * are inferred from existing interval/ease/reps on first access.
 */
const W = [
  0.40255, 1.18385, 3.173, 15.69105,
  7.1949, 0.5345, 1.4604, 0.0046,
  1.54575, 0.1192, 1.01925, 1.9395,
  0.11, 0.29605, 2.2698, 0.2315,
  2.9898,
];

const FACTOR = 19 / 81;
const DECAY = -0.5;
const DAY_MS = 24 * 60 * 60 * 1000;
const REQUEST_RETENTION = 0.9;

export const LEECH_THRESHOLD = 4;
export const DEFAULT_CARD_CAP = 50;
export const DEFAULT_TOPIC_CAP = 30;

function clampD(d: number): number {
  return Math.min(10, Math.max(1, d));
}

function clampS(s: number): number {
  return Math.max(0.1, Math.min(3650, s));
}

function gradeValue(grade: Grade): 1 | 2 | 3 | 4 {
  if (grade === "again") return 1;
  if (grade === "hard") return 2;
  if (grade === "good") return 3;
  return 4;
}

function initialStability(g: 1 | 2 | 3 | 4): number {
  return clampS(W[g - 1]);
}

function initialDifficulty(g: 1 | 2 | 3 | 4): number {
  return clampD(W[4] - W[5] * (g - 3));
}

function nextDifficulty(d: number, g: 1 | 2 | 3 | 4): number {
  const delta = -W[6] * (g - 3);
  const next = d + delta;
  const meanRevert = W[7] * initialDifficulty(3) + (1 - W[7]) * next;
  return clampD(meanRevert);
}

export function retrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0) return 0;
  if (elapsedDays <= 0) return 1;
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

function nextIntervalDays(stability: number, targetRetention = REQUEST_RETENTION): number {
  const raw = (stability / FACTOR) * (Math.pow(targetRetention, 1 / DECAY) - 1);
  return Math.max(1, Math.round(raw));
}

function nextRecallStability(d: number, s: number, r: number, g: 2 | 3 | 4): number {
  const hardPenalty = g === 2 ? W[15] : 1;
  const easyBonus = g === 4 ? W[16] : 1;
  return clampS(
    s *
      (Math.exp(W[8]) *
        (11 - d) *
        Math.pow(s, -W[9]) *
        (Math.exp((1 - r) * W[10]) - 1) *
        hardPenalty *
        easyBonus +
        1),
  );
}

function nextForgetStability(d: number, s: number, r: number): number {
  return clampS(
    W[11] *
      Math.pow(d, -W[12]) *
      (Math.pow(s + 1, W[13]) - 1) *
      Math.exp((1 - r) * W[14]),
  );
}

export type FsrsCard = {
  due: number;
  interval: number;
  reps: number;
  stability: number;
  difficulty: number;
  lapses: number;
  state: ReviewState;
  lastReview: number;
};

export function hydrateFsrs(
  input: {
    due: number;
    interval: number;
    reps: number;
    ease?: number;
    stability?: number;
    difficulty?: number;
    lapses?: number;
    state?: ReviewState;
    lastReview?: number;
  },
  now = Date.now(),
): FsrsCard {
  const hasFsrs = typeof input.stability === "number" && typeof input.difficulty === "number";
  if (hasFsrs) {
    return {
      due: input.due,
      interval: input.interval,
      reps: input.reps,
      stability: clampS(input.stability!),
      difficulty: clampD(input.difficulty!),
      lapses: input.lapses ?? 0,
      state: input.state ?? (input.reps > 0 ? "review" : "new"),
      lastReview: input.lastReview ?? (input.interval > 0 ? input.due - input.interval * DAY_MS : now),
    };
  }
  const inferredDifficulty =
    typeof input.ease === "number" ? clampD(10 - (input.ease - 1.3) * 3.5) : 5.5;
  const inferredStability = input.interval > 0 ? clampS(input.interval) : 0;
  return {
    due: input.due,
    interval: input.interval,
    reps: input.reps,
    stability: inferredStability,
    difficulty: inferredDifficulty,
    lapses: input.lapses ?? 0,
    state: input.state ?? (input.reps > 0 ? "review" : "new"),
    lastReview: input.lastReview ?? (input.interval > 0 ? input.due - input.interval * DAY_MS : now),
  };
}

export function stepFsrs(card: FsrsCard, grade: Grade, now = Date.now()): FsrsCard {
  const g = gradeValue(grade);
  const elapsedDays = Math.max(0, (now - card.lastReview) / DAY_MS);

  if (card.state === "new" || card.reps === 0 && card.stability <= 0) {
    const s = initialStability(g);
    const d = initialDifficulty(g);
    if (g === 1) {
      return {
        due: now + 10 * 60 * 1000,
        interval: 0,
        reps: 0,
        stability: s,
        difficulty: d,
        lapses: card.lapses + 1,
        state: "learning",
        lastReview: now,
      };
    }
    const interval = g === 2 ? 1 : g === 3 ? nextIntervalDays(s) : Math.max(2, nextIntervalDays(s));
    return {
      due: now + interval * DAY_MS,
      interval,
      reps: 1,
      stability: s,
      difficulty: d,
      lapses: card.lapses,
      state: g === 2 ? "learning" : "review",
      lastReview: now,
    };
  }

  const r = retrievability(elapsedDays, card.stability);
  const d = nextDifficulty(card.difficulty, g);

  if (g === 1) {
    const s = nextForgetStability(d, card.stability, r);
    return {
      due: now + 10 * 60 * 1000,
      interval: 0,
      reps: card.reps,
      stability: s,
      difficulty: d,
      lapses: card.lapses + 1,
      state: "relearning",
      lastReview: now,
    };
  }

  const s = nextRecallStability(d, card.stability, r, g);
  let interval = nextIntervalDays(s);
  if (g === 2) interval = Math.max(1, Math.min(interval, Math.max(1, Math.round((card.interval || 1) * 1.2))));
  if (g === 3) interval = Math.max(card.interval >= 1 ? card.interval + 1 : 1, interval);
  if (g === 4) interval = Math.max(card.interval + 2, interval);

  return {
    due: now + interval * DAY_MS,
    interval,
    reps: card.reps + 1,
    stability: s,
    difficulty: d,
    lapses: card.lapses,
    state: "review",
    lastReview: now,
  };
}

export function gradeReview(review: Review, grade: Grade, now = Date.now()): Review {
  const prev = hydrateFsrs(review, now);
  const next = stepFsrs(prev, grade, now);
  const easeDelta = grade === "again" ? -0.2 : grade === "hard" ? -0.15 : grade === "easy" ? 0.15 : 0;
  return {
    itemId: review.itemId,
    due: next.due,
    interval: next.interval,
    ease: Math.max(1.3, Math.round((review.ease + easeDelta) * 100) / 100),
    reps: next.reps,
    stability: Math.round(next.stability * 100) / 100,
    difficulty: Math.round(next.difficulty * 100) / 100,
    lapses: next.lapses,
    state: next.state,
    lastReview: next.lastReview,
    updatedAt: now,
  };
}

export function cardRetrievability(review: Review | TopicReview, now = Date.now()): number {
  const card = hydrateFsrs(review, now);
  if (card.stability <= 0 || card.reps === 0) return 0;
  const elapsed = Math.max(0, (now - card.lastReview) / DAY_MS);
  return Math.round(retrievability(elapsed, card.stability) * 100);
}

export function isLeech(review: Review | TopicReview | undefined): boolean {
  return Boolean(review && (review.lapses ?? 0) >= LEECH_THRESHOLD);
}

export function isDue(review: Review | undefined, now = Date.now()): boolean {
  if (!review) return true;
  return review.due <= now;
}

export function previewIntervals(review: Review | TopicReview | undefined, now = Date.now()): Record<Grade, string> {
  const base = review
    ? hydrateFsrs(review, now)
    : hydrateFsrs({ due: now, interval: 0, reps: 0 }, now);
  const fmt = (next: FsrsCard): string => {
    const diffMin = Math.round((next.due - now) / (60 * 1000));
    if (diffMin < 60) return `${Math.max(1, diffMin)}m`;
    if (diffMin < 24 * 60) return `${Math.round(diffMin / 60)}h`;
    const days = Math.round(diffMin / (24 * 60));
    if (days >= 30) return `${(days / 30).toFixed(1)}mo`;
    return `${days}d`;
  };
  return {
    again: fmt(stepFsrs(base, "again", now)),
    hard: fmt(stepFsrs(base, "hard", now)),
    good: fmt(stepFsrs(base, "good", now)),
    easy: fmt(stepFsrs(base, "easy", now)),
  };
}

export function forecastLoad(
  records: Array<{ due: number }>,
  days = 30,
  now = Date.now(),
): Array<{ date: string; label: string; count: number }> {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const buckets = new Map<string, number>();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start.getTime() + i * DAY_MS);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    buckets.set(key, 0);
  }
  for (const row of records) {
    const target = row.due <= start.getTime() ? start : new Date(row.due);
    const key = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}`;
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()].map(([date, count]) => ({
    date,
    label: date.slice(5),
    count,
  }));
}
