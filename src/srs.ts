import type { Review } from "./types";

export type Grade = "again" | "hard" | "good" | "easy";

export function gradeReview(review: Review, grade: Grade, now = Date.now()): Review {
  const next = { ...review };
  if (grade === "again") {
    next.reps = 0;
    next.interval = 0;
    next.ease = Math.max(1.3, next.ease - 0.2);
    next.due = now + 10 * 60 * 1000;
    return next;
  }

  next.reps += 1;
  if (grade === "hard") {
    next.ease = Math.max(1.3, next.ease - 0.15);
    next.interval = Math.max(1, Math.round((next.interval || 1) * 1.2));
  } else if (grade === "good") {
    next.interval = next.reps === 1 ? 1 : next.reps === 2 ? 3 : Math.round(next.interval * next.ease);
  } else {
    next.ease += 0.15;
    next.interval = next.reps === 1 ? 2 : Math.round((next.interval || 1) * next.ease * 1.3);
  }
  next.due = now + next.interval * 24 * 60 * 60 * 1000;
  return next;
}

export function isDue(review: Review | undefined, now = Date.now()): boolean {
  if (!review) return true;
  return review.due <= now;
}
