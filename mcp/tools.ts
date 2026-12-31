import { randomUUID } from "node:crypto";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { collectClozeCards } from "../src/cloze";
import { buildConceptGraph } from "../src/graph";
import { findChapter, findSubject, readDesk, updateDesk } from "../src/server/desk-store";
import {
  cardRetrievability,
  forecastLoad,
  gradeReview,
  hydrateFsrs,
  isLeech,
  previewIntervals,
  stepFsrs,
  type Grade,
} from "../src/srs";
import type {
  ActiveExam,
  BackupBundle,
  Confidence,
  DuckCheck,
  ExamHistory,
  FlashPayload,
  Item,
  ProblemAttempt,
  QuizPayload,
  TopicReview,
} from "../src/types";

function text(data: unknown) {
  return { content: [{ type: "text" as const, text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }] };
}

function todayStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function weekdayIdx(date = new Date()): number {
  return (date.getDay() + 6) % 7;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function fmtMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, total));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

function metaValue<T>(bundle: BackupBundle, key: string, fallback: T): T {
  const row = bundle.meta.find((m) => m.key === key);
  return row ? (row.value as T) : fallback;
}

function setMetaValue(bundle: BackupBundle, key: string, value: unknown): void {
  const idx = bundle.meta.findIndex((m) => m.key === key);
  if (idx >= 0) bundle.meta[idx] = { key, value };
  else bundle.meta.push({ key, value });
}

function scheduleTopicFromConfidence(itemId: string, confidence: Confidence, prev?: TopicReview, now = Date.now()): TopicReview {
  if (confidence === "guessed") {
    const next = stepFsrs(hydrateFsrs(prev ?? { due: now, interval: 0, reps: 0 }, now), "again", now);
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
    const next = stepFsrs(hydrateFsrs(prev ?? { due: now, interval: 1, reps: 1 }, now), "hard", now);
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
  const next = stepFsrs(hydrateFsrs(prev ?? { due: now, interval: 0, reps: 0 }, now), "good", now);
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

function gradeTopicFsrs(review: TopicReview, grade: Grade, now = Date.now()): TopicReview {
  const next = stepFsrs(hydrateFsrs(review, now), grade, now);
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

function ensureStudyDay(bundle: BackupBundle, dateKey = todayStr()): void {
  const days = [...metaValue<string[]>(bundle, "studyDays", [])];
  if (!days.includes(dateKey)) {
    days.push(dateKey);
    setMetaValue(bundle, "studyDays", days);
  }
}

function computeStreak(bundle: BackupBundle): number {
  const days = new Set(metaValue<string[]>(bundle, "studyDays", []));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(todayStr(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(todayStr(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

const duckCheckSchema = z.object({
  score: z.number().min(0).max(10),
  verdict: z.string(),
  errors: z.array(z.string()).default([]),
  missed: z.array(z.string()).default([]),
  problems: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  next: z.string(),
  followUp: z.string().optional(),
});

function resolveItem(bundle: BackupBundle, itemRef: string): Item | undefined {
  const needle = itemRef.trim().toLowerCase();
  return bundle.items.find((i) => i.id === itemRef) ?? bundle.items.find((i) => !i.lang && i.title.toLowerCase() === needle) ?? bundle.items.find((i) => i.title.toLowerCase() === needle);
}

function upsertTopicReview(bundle: BackupBundle, next: TopicReview): void {
  bundle.topicReviews = bundle.topicReviews ?? [];
  const idx = bundle.topicReviews.findIndex((r) => r.itemId === next.itemId);
  if (idx >= 0) bundle.topicReviews[idx] = next;
  else bundle.topicReviews.push(next);
}

function upsertMark(bundle: BackupBundle, itemId: string, confidence: Confidence, at = Date.now()): void {
  bundle.marks = bundle.marks ?? [];
  const idx = bundle.marks.findIndex((m) => m.itemId === itemId);
  if (idx >= 0) bundle.marks[idx] = { itemId, confidence, at };
  else bundle.marks.push({ itemId, confidence, at });
}

function pushReviewLog(
  bundle: BackupBundle,
  entry: { itemId: string; kind: "flash" | "topic" | "cloze" | "quiz" | "exam"; grade: Grade; correct?: boolean; subjectId?: string },
): void {
  bundle.reviewLogs = bundle.reviewLogs ?? [];
  bundle.reviewLogs.push({
    id: randomUUID(),
    itemId: entry.itemId,
    kind: entry.kind,
    grade: entry.grade,
    at: Date.now(),
    correct: entry.correct,
    subjectId: entry.subjectId,
  });
}

function finalizeExamInBundle(bundle: BackupBundle, exam: ActiveExam): ExamHistory {
  const total = exam.questionIds.length || exam.answers.length;
  const weak = exam.answers.filter((a) => !a.correct);
  const durationSec = Math.max(1, Math.round((Date.now() - exam.startedAt) / 1000));
  const record: ExamHistory = {
    id: randomUUID(),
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
  bundle.examHistory = bundle.examHistory ?? [];
  bundle.examHistory.push(record);
  setMetaValue(bundle, "activeExam", null);
  return record;
}

export function registerDeskControlTools(server: McpServer): void {
  // ── Subjects & Chapters Management ─────────────────────────────────────────
  server.registerTool("update_subject", {
    description: "Rename or reorder a subject.",
    inputSchema: { subject: z.string(), name: z.string().optional(), order: z.number().int().optional() },
  }, async ({ subject, name, order }) => {
    const saved = await updateDesk((bundle) => {
      const row = findSubject(bundle, subject);
      if (!row) throw new Error(`Subject not found: ${subject}`);
      if (name?.trim()) row.name = name.trim();
      if (typeof order === "number") row.order = order;
    });
    return text({ revision: saved.revision, subjects: saved.bundle.subjects });
  });

  server.registerTool("delete_subject", {
    description: "Delete a subject and all its chapters/items/reviews.",
    inputSchema: { subject: z.string() },
  }, async ({ subject }) => {
    const saved = await updateDesk((bundle) => {
      const row = findSubject(bundle, subject);
      if (!row) throw new Error(`Subject not found: ${subject}`);
      const chIds = new Set(bundle.chapters.filter((c) => c.subjectId === row.id).map((c) => c.id));
      const itemIds = new Set(bundle.items.filter((i) => chIds.has(i.chapterId)).map((i) => i.id));
      bundle.items = bundle.items.filter((i) => !itemIds.has(i.id));
      bundle.reviews = bundle.reviews.filter((r) => !itemIds.has(r.itemId));
      bundle.marks = (bundle.marks ?? []).filter((m) => !itemIds.has(m.itemId));
      bundle.topicReviews = (bundle.topicReviews ?? []).filter((r) => !itemIds.has(r.itemId));
      bundle.stats = bundle.stats.filter((s) => !itemIds.has(s.itemId));
      bundle.chapters = bundle.chapters.filter((c) => !chIds.has(c.id));
      bundle.subjects = bundle.subjects.filter((s) => s.id !== row.id);
    });
    return text({ revision: saved.revision, deleted: subject });
  });

  server.registerTool("update_chapter", {
    description: "Rename or reorder a chapter under a subject.",
    inputSchema: { subject: z.string().optional(), chapter: z.string(), name: z.string().optional(), order: z.number().int().optional() },
  }, async ({ subject, chapter, name, order }) => {
    const saved = await updateDesk((bundle) => {
      const sub = subject ? findSubject(bundle, subject) : undefined;
      const row = findChapter(bundle, chapter, sub?.id);
      if (!row) throw new Error(`Chapter not found: ${chapter}`);
      if (name?.trim()) row.name = name.trim();
      if (typeof order === "number") row.order = order;
    });
    return text({ revision: saved.revision });
  });

  // ── Marks, Confidence Ratings & FSRS Topic Revisions ───────────────────────
  server.registerTool("list_marks", {
    description: "List topic confidence marks (solid/shaky/guessed) with FSRS retrievability and due dates.",
    inputSchema: { subject: z.string().optional(), confidence: z.enum(["solid", "shaky", "guessed"]).optional() },
  }, async ({ subject, confidence }) => {
    const bundle = (await readDesk()).bundle;
    const subFilter = subject ? findSubject(bundle, subject) : undefined;
    const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
    const subById = new Map(bundle.subjects.map((s) => [s.id, s]));
    const itemById = new Map(bundle.items.map((i) => [i.id, i]));
    const revById = new Map((bundle.topicReviews ?? []).map((r) => [r.itemId, r]));
    const now = Date.now();
    const rows = (bundle.marks ?? [])
      .map((m) => {
        const item = itemById.get(m.itemId);
        const ch = item ? chById.get(item.chapterId) : undefined;
        const sub = ch ? subById.get(ch.subjectId) : undefined;
        const rev = revById.get(m.itemId);
        return {
          itemId: m.itemId,
          title: item?.title ?? "",
          subject: sub?.name ?? "",
          subjectId: sub?.id ?? "",
          chapter: ch?.name ?? "",
          confidence: m.confidence,
          at: m.at,
          due: rev?.due ?? null,
          intervalDays: rev?.interval ?? 0,
          lapses: rev?.lapses ?? 0,
          retrievability: rev ? cardRetrievability(rev, now) : 0,
          leech: isLeech(rev),
        };
      })
      .filter((r) => (!subFilter || r.subjectId === subFilter.id) && (!confidence || r.confidence === confidence));
    return text(rows);
  });

  server.registerTool("rate_topic", {
    description: "Set confidence rating (solid/shaky/guessed) on a topic or item, updating done state, FSRS schedule, review log, and optionally logging a mistake when shaky/guessed.",
    inputSchema: {
      item: z.string().describe("Item id or exact title"),
      confidence: z.enum(["solid", "shaky", "guessed"]),
      note: z.string().optional(),
      logMistake: z.boolean().optional(),
    },
  }, async ({ item: itemRef, confidence, note, logMistake }) => {
    let result: unknown;
    const saved = await updateDesk((bundle) => {
      const item = resolveItem(bundle, itemRef);
      if (!item) throw new Error(`Item not found: ${itemRef}`);
      const now = Date.now();
      item.done = confidence === "solid";
      item.updatedAt = now;
      upsertMark(bundle, item.id, confidence, now);
      const prev = (bundle.topicReviews ?? []).find((r) => r.itemId === item.id);
      const nextRev = scheduleTopicFromConfidence(item.id, confidence, prev, now);
      upsertTopicReview(bundle, nextRev);
      pushReviewLog(bundle, {
        itemId: item.id,
        kind: "topic",
        grade: confidence === "solid" ? "good" : confidence === "shaky" ? "hard" : "again",
      });
      if (confidence === "solid") ensureStudyDay(bundle);
      if (confidence !== "solid" && logMistake !== false) {
        bundle.mistakes = bundle.mistakes ?? [];
        bundle.mistakes.push({
          id: randomUUID(),
          itemId: item.id,
          title: item.title,
          given: confidence,
          expected: "solid",
          note: note ?? "",
          createdAt: now,
          resolved: false,
        });
      }
      result = { itemId: item.id, title: item.title, confidence, done: item.done, nextDue: nextRev.due, intervalDays: nextRev.interval };
    });
    return text({ revision: saved.revision, ...(result as object) });
  });

  server.registerTool("clear_mark", {
    description: "Remove a topic's confidence rating and optionally its FSRS revision entry.",
    inputSchema: { item: z.string(), clearRevision: z.boolean().optional() },
  }, async ({ item: itemRef, clearRevision }) => {
    const saved = await updateDesk((bundle) => {
      const item = resolveItem(bundle, itemRef);
      const id = item?.id ?? itemRef;
      bundle.marks = (bundle.marks ?? []).filter((m) => m.itemId !== id);
      if (clearRevision) bundle.topicReviews = (bundle.topicReviews ?? []).filter((r) => r.itemId !== id);
    });
    return text({ revision: saved.revision, cleared: itemRef });
  });

  server.registerTool("list_due_revisions", {
    description: "List topics currently due for FSRS spaced revision (plus decaying & leech alerts).",
    inputSchema: { includeUpcoming: z.boolean().optional(), limit: z.number().int().min(1).max(200).optional() },
  }, async ({ includeUpcoming, limit }) => {
    const bundle = (await readDesk()).bundle;
    const now = Date.now();
    const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
    const subById = new Map(bundle.subjects.map((s) => [s.id, s]));
    const itemById = new Map(bundle.items.map((i) => [i.id, i]));
    const rows = (bundle.topicReviews ?? [])
      .filter((r) => includeUpcoming || r.due <= now)
      .map((r) => {
        const item = itemById.get(r.itemId);
        const ch = item ? chById.get(item.chapterId) : undefined;
        const sub = ch ? subById.get(ch.subjectId) : undefined;
        return {
          itemId: r.itemId,
          title: item?.title ?? "",
          subject: sub?.name ?? "",
          chapter: ch?.name ?? "",
          due: r.due,
          dueAt: new Date(r.due).toISOString(),
          intervalDays: r.interval,
          lapses: r.lapses ?? 0,
          retrievability: cardRetrievability(r, now),
          leech: isLeech(r),
          previews: previewIntervals(r, now),
        };
      })
      .sort((a, b) => a.due - b.due)
      .slice(0, limit ?? 50);
    return text(rows);
  });

  server.registerTool("grade_revision", {
    description: "Grade a topic revision under FSRS (again/hard/good/easy) and log the review.",
    inputSchema: { item: z.string(), grade: z.enum(["again", "hard", "good", "easy"]) },
  }, async ({ item: itemRef, grade }) => {
    let next: TopicReview | undefined;
    const saved = await updateDesk((bundle) => {
      const item = resolveItem(bundle, itemRef);
      if (!item) throw new Error(`Item not found: ${itemRef}`);
      const prev = (bundle.topicReviews ?? []).find((r) => r.itemId === item.id) ?? {
        itemId: item.id,
        due: Date.now(),
        interval: 0,
        reps: 0,
      };
      next = gradeTopicFsrs(prev, grade);
      upsertTopicReview(bundle, next);
      pushReviewLog(bundle, { itemId: item.id, kind: "topic", grade });
      ensureStudyDay(bundle);
    });
    return text({ revision: saved.revision, topicReview: next });
  });

  // ── Flashcards (FSRS) ──────────────────────────────────────────────────────
  server.registerTool("list_due_cards", {
    description: "List due flashcards with front/back, FSRS interval previews, retrievability, and leech flag.",
    inputSchema: { subject: z.string().optional(), limit: z.number().int().min(1).max(200).optional() },
  }, async ({ subject, limit }) => {
    const bundle = (await readDesk()).bundle;
    const now = Date.now();
    const subFilter = subject ? findSubject(bundle, subject) : undefined;
    const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
    const revById = new Map(bundle.reviews.map((r) => [r.itemId, r]));
    const rows = bundle.items
      .filter((i) => i.type === "flash")
      .filter((i) => !subFilter || chById.get(i.chapterId)?.subjectId === subFilter.id)
      .filter((i) => {
        const r = revById.get(i.id);
        return !r || r.due <= now;
      })
      .slice(0, limit ?? 50)
      .map((i) => {
        const r = revById.get(i.id);
        const p = i.payload as FlashPayload;
        return {
          itemId: i.id,
          title: i.title,
          front: p.front,
          back: p.back,
          lapses: r?.lapses ?? 0,
          leech: isLeech(r),
          retrievability: r ? cardRetrievability(r, now) : 0,
          previews: previewIntervals(r, now),
        };
      });
    return text(rows);
  });

  server.registerTool("grade_flashcard", {
    description: "Grade a flashcard under FSRS (again/hard/good/easy) and log the review.",
    inputSchema: { itemId: z.string(), grade: z.enum(["again", "hard", "good", "easy"]) },
  }, async ({ itemId, grade }) => {
    let updated: unknown;
    const saved = await updateDesk((bundle) => {
      const idx = bundle.reviews.findIndex((r) => r.itemId === itemId);
      const prev = idx >= 0 ? bundle.reviews[idx] : { itemId, due: Date.now(), interval: 0, ease: 2.5, reps: 0 };
      const next = gradeReview(prev, grade);
      if (idx >= 0) bundle.reviews[idx] = next;
      else bundle.reviews.push(next);
      pushReviewLog(bundle, { itemId, kind: "flash", grade });
      ensureStudyDay(bundle);
      updated = next;
    });
    return text({ revision: saved.revision, review: updated });
  });

  // ── Quizzes & Quiz Corrections ─────────────────────────────────────────────
  server.registerTool("list_quiz_stats", {
    description: "List quiz attempt stats (right, wrong, accuracy, weak items).",
    inputSchema: { onlyWeak: z.boolean().optional() },
  }, async ({ onlyWeak }) => {
    const bundle = (await readDesk()).bundle;
    const itemById = new Map(bundle.items.map((i) => [i.id, i]));
    const rows = bundle.stats
      .filter((s) => !onlyWeak || s.lastWrong || s.wrong > s.right)
      .map((s) => ({
        ...s,
        title: itemById.get(s.itemId)?.title ?? "",
        accuracy: s.right + s.wrong ? Math.round((s.right / (s.right + s.wrong)) * 100) : 0,
      }));
    const right = bundle.stats.reduce((sum, s) => sum + s.right, 0);
    const wrong = bundle.stats.reduce((sum, s) => sum + s.wrong, 0);
    return text({ overallAccuracy: right + wrong ? Math.round((right / (right + wrong)) * 100) : 0, right, wrong, items: rows });
  });

  server.registerTool("record_quiz_answer", {
    description: "Grade a student's quiz answer (auto-checks against quiz answer unless overrideCorrect is supplied), updates stats & review log, and logs a mistake on wrong answers.",
    inputSchema: {
      itemId: z.string(),
      given: z.string(),
      overrideCorrect: z.boolean().optional(),
      correctionNote: z.string().optional(),
    },
  }, async ({ itemId, given, overrideCorrect, correctionNote }) => {
    let result: unknown;
    const saved = await updateDesk((bundle) => {
      const item = bundle.items.find((i) => i.id === itemId);
      if (!item || item.type !== "quiz") throw new Error("Quiz item not found.");
      const p = item.payload as QuizPayload;
      const correct = typeof overrideCorrect === "boolean" ? overrideCorrect : given.trim().toLowerCase() === p.answer.trim().toLowerCase();
      const idx = bundle.stats.findIndex((s) => s.itemId === itemId);
      const stat = idx >= 0 ? bundle.stats[idx] : { itemId, right: 0, wrong: 0, lastAt: 0, lastWrong: false };
      stat.right += correct ? 1 : 0;
      stat.wrong += correct ? 0 : 1;
      stat.lastAt = Date.now();
      stat.lastWrong = !correct;
      if (idx >= 0) bundle.stats[idx] = stat;
      else bundle.stats.push(stat);
      pushReviewLog(bundle, { itemId, kind: "quiz", grade: correct ? "good" : "again", correct });
      ensureStudyDay(bundle);
      if (!correct) {
        bundle.mistakes = bundle.mistakes ?? [];
        bundle.mistakes.push({
          id: randomUUID(),
          itemId,
          title: item.title,
          given,
          expected: p.answer,
          note: correctionNote ?? "",
          createdAt: Date.now(),
          resolved: false,
        });
      }
      result = { itemId, correct, expected: p.answer, stat };
    });
    return text({ revision: saved.revision, ...(result as object) });
  });

  server.registerTool("reset_quiz_stat", {
    description: "Clear/reset recorded quiz stats for an item (useful when correcting a grading mistake).",
    inputSchema: { itemId: z.string() },
  }, async ({ itemId }) => {
    const saved = await updateDesk((bundle) => {
      bundle.stats = bundle.stats.filter((s) => s.itemId !== itemId);
    });
    return text({ revision: saved.revision, reset: itemId });
  });

  // ── Mistakes / Error Log & Corrections ─────────────────────────────────────
  server.registerTool("update_mistake", {
    description: "Edit or resolve a mistake entry (fix given/expected answers, add correction explanation, toggle resolved).",
    inputSchema: {
      id: z.string(),
      title: z.string().optional(),
      given: z.string().optional(),
      expected: z.string().optional(),
      note: z.string().optional(),
      resolved: z.boolean().optional(),
    },
  }, async ({ id, title, given, expected, note, resolved }) => {
    let found: unknown;
    const saved = await updateDesk((bundle) => {
      const m = (bundle.mistakes ?? []).find((row) => row.id === id);
      if (!m) throw new Error(`Mistake not found: ${id}`);
      if (title !== undefined) m.title = title;
      if (given !== undefined) m.given = given;
      if (expected !== undefined) m.expected = expected;
      if (note !== undefined) m.note = note;
      if (typeof resolved === "boolean") m.resolved = resolved;
      found = m;
    });
    return text({ revision: saved.revision, mistake: found });
  });

  server.registerTool("resolve_mistake", {
    description: "Mark an open mistake resolved with an optional correction note.",
    inputSchema: { id: z.string(), note: z.string().optional() },
  }, async ({ id, note }) => {
    const saved = await updateDesk((bundle) => {
      const m = (bundle.mistakes ?? []).find((row) => row.id === id);
      if (!m) throw new Error(`Mistake not found: ${id}`);
      m.resolved = true;
      if (note) m.note = note;
    });
    return text({ revision: saved.revision, resolved: id });
  });

  server.registerTool("delete_mistake", {
    description: "Delete a mistake entry from the error log.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.mistakes = (bundle.mistakes ?? []).filter((m) => m.id !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  // ── Exams / Tests & Test Corrections ───────────────────────────────────────
  server.registerTool("create_exam", {
    description: "Create and persist a timed chapter or multi-subject mock exam on the desk.",
    inputSchema: {
      subjects: z.array(z.string()).optional(),
      chapters: z.array(z.string()).optional(),
      questionCount: z.number().int().min(1).max(60).optional(),
      minutes: z.number().int().min(2).max(180).optional(),
      includeProblems: z.boolean().optional(),
      shuffle: z.boolean().optional(),
      label: z.string().optional(),
    },
  }, async (args) => {
    let exam: ActiveExam | null = null;
    const saved = await updateDesk((bundle) => {
      const subjectIds = (args.subjects ?? []).map((s) => findSubject(bundle, s)?.id ?? s).filter(Boolean);
      const chapterIds = (args.chapters ?? []).length
        ? (args.chapters ?? []).map((c) => findChapter(bundle, c)?.id ?? c).filter(Boolean)
        : subjectIds.length
          ? bundle.chapters.filter((c) => subjectIds.includes(c.subjectId)).map((c) => c.id)
          : bundle.chapters.map((c) => c.id);
      const chSet = new Set(chapterIds);
      let pool = bundle.items.filter(
        (i) => chSet.has(i.chapterId) && (i.type === "quiz" || (args.includeProblems !== false && i.type === "problem")),
      );
      if (args.shuffle !== false) pool = [...pool].sort(() => Math.random() - 0.5);
      if (args.questionCount) pool = pool.slice(0, args.questionCount);
      if (!pool.length) throw new Error("No quiz or problem items found for that exam selection.");
      exam = {
        id: randomUUID(),
        scope: chapterIds.length === 1 ? chapterIds[0] : "mock",
        label: args.label || (chapterIds.length === 1 ? bundle.chapters.find((c) => c.id === chapterIds[0])?.name ?? "Chapter exam" : "Mock exam"),
        subjectIds,
        chapterIds,
        questionIds: pool.map((i) => i.id),
        index: 0,
        right: 0,
        wrong: 0,
        answers: [],
        startedAt: Date.now(),
        limitSec: (args.minutes ?? Math.max(8, pool.length * 2)) * 60,
      };
      setMetaValue(bundle, "activeExam", exam);
    });
    return text({ revision: saved.revision, activeExam: exam });
  });

  server.registerTool("get_active_exam", {
    description: "Inspect the currently active exam, progress, time left, and current question.",
  }, async () => {
    const bundle = (await readDesk()).bundle;
    const exam = metaValue<ActiveExam | null>(bundle, "activeExam", null);
    if (!exam) return text({ active: false });
    const currentId = exam.questionIds[exam.index];
    const currentItem = currentId ? bundle.items.find((i) => i.id === currentId) : undefined;
    const leftSec = Math.max(0, exam.limitSec - Math.floor((Date.now() - exam.startedAt) / 1000));
    return text({ active: true, exam, timeLeftSec: leftSec, currentItem: currentItem ?? null });
  });

  server.registerTool("answer_exam_question", {
    description: "Submit and grade an answer for the active exam question (supports AI correction override).",
    inputSchema: {
      given: z.string(),
      correct: z.boolean(),
      expected: z.string().optional(),
      correctionNote: z.string().optional(),
    },
  }, async ({ given, correct, expected, correctionNote }) => {
    let outcome: unknown;
    const saved = await updateDesk((bundle) => {
      const exam = metaValue<ActiveExam | null>(bundle, "activeExam", null);
      if (!exam) throw new Error("No active exam.");
      const currentId = exam.questionIds[exam.index];
      const item = bundle.items.find((i) => i.id === currentId);
      if (!item) throw new Error("Current exam question not found.");
      const fallbackExp =
        item.type === "quiz"
          ? (item.payload as QuizPayload).answer
          : item.type === "problem"
            ? (item.payload as { solution: string }).solution
            : "";
      const exp = expected ?? fallbackExp;
      exam.answers.push({ itemId: item.id, title: item.title, given, expected: exp, correct });
      if (correct) exam.right += 1;
      else exam.wrong += 1;
      exam.index += 1;
      pushReviewLog(bundle, { itemId: item.id, kind: "exam", grade: correct ? "good" : "again", correct });
      ensureStudyDay(bundle);
      if (!correct) {
        bundle.mistakes = bundle.mistakes ?? [];
        bundle.mistakes.push({
          id: randomUUID(),
          itemId: item.id,
          title: `${exam.label} · ${item.title}`,
          given,
          expected: exp.slice(0, 300),
          note: correctionNote ?? "",
          createdAt: Date.now(),
          resolved: false,
        });
      }
      if (exam.index >= exam.questionIds.length) {
        const finished = finalizeExamInBundle(bundle, exam);
        outcome = { finished: true, record: finished };
      } else {
        setMetaValue(bundle, "activeExam", exam);
        outcome = { finished: false, index: exam.index, total: exam.questionIds.length, right: exam.right, wrong: exam.wrong };
      }
    });
    return text({ revision: saved.revision, ...(outcome as object) });
  });

  server.registerTool("finish_exam", {
    description: "Finish the currently active exam early and persist its score/weak topics to examHistory.",
  }, async () => {
    let record: ExamHistory | undefined;
    const saved = await updateDesk((bundle) => {
      const exam = metaValue<ActiveExam | null>(bundle, "activeExam", null);
      if (!exam) throw new Error("No active exam.");
      record = finalizeExamInBundle(bundle, exam);
    });
    return text({ revision: saved.revision, record });
  });

  server.registerTool("abort_exam", {
    description: "Discard the currently active exam without saving to history.",
  }, async () => {
    const saved = await updateDesk((bundle) => setMetaValue(bundle, "activeExam", null));
    return text({ revision: saved.revision, aborted: true });
  });

  server.registerTool("list_exam_history", {
    description: "List past completed tests/exams with scores, accuracy, duration, and weak topics.",
    inputSchema: { limit: z.number().int().min(1).max(100).optional() },
  }, async ({ limit }) => {
    const bundle = (await readDesk()).bundle;
    const rows = [...(bundle.examHistory ?? [])].sort((a, b) => b.completedAt - a.completedAt).slice(0, limit ?? 30);
    return text(rows);
  });

  server.registerTool("record_exam_result", {
    description: "Log an external/offline or custom graded test directly into examHistory (and optionally add weak topics to the mistake log).",
    inputSchema: {
      label: z.string(),
      right: z.number().int().min(0),
      total: z.number().int().min(1),
      durationMinutes: z.number().min(1).optional(),
      weakTopics: z.array(z.string()).optional(),
      weakItemIds: z.array(z.string()).optional(),
      scope: z.string().optional(),
      logMistakes: z.boolean().optional(),
    },
  }, async (args) => {
    let record: ExamHistory | undefined;
    const saved = await updateDesk((bundle) => {
      const weakTopics = args.weakTopics ?? [];
      record = {
        id: randomUUID(),
        scope: args.scope ?? "external",
        label: args.label,
        right: args.right,
        total: args.total,
        accuracy: Math.round((args.right / args.total) * 100),
        durationSec: Math.round((args.durationMinutes ?? 30) * 60),
        completedAt: Date.now(),
        weakItemIds: args.weakItemIds ?? [],
        weakTopics,
      };
      bundle.examHistory = bundle.examHistory ?? [];
      bundle.examHistory.push(record);
      ensureStudyDay(bundle);
      if (args.logMistakes) {
        bundle.mistakes = bundle.mistakes ?? [];
        for (const topic of weakTopics) {
          bundle.mistakes.push({
            id: randomUUID(),
            itemId: "",
            title: `${args.label} · ${topic}`,
            given: "",
            expected: "",
            note: "Missed on test.",
            createdAt: Date.now(),
            resolved: false,
          });
        }
      }
    });
    return text({ revision: saved.revision, record });
  });

  server.registerTool("correct_exam_result", {
    description: "Correct/re-grade a past examHistory entry (adjust right/total, label, or weak topics).",
    inputSchema: {
      id: z.string(),
      label: z.string().optional(),
      right: z.number().int().min(0).optional(),
      total: z.number().int().min(1).optional(),
      weakTopics: z.array(z.string()).optional(),
      weakItemIds: z.array(z.string()).optional(),
    },
  }, async (args) => {
    let record: ExamHistory | undefined;
    const saved = await updateDesk((bundle) => {
      const hit = (bundle.examHistory ?? []).find((e) => e.id === args.id);
      if (!hit) throw new Error(`Exam history record not found: ${args.id}`);
      if (args.label !== undefined) hit.label = args.label;
      if (args.right !== undefined) hit.right = args.right;
      if (args.total !== undefined) hit.total = args.total;
      if (args.weakTopics !== undefined) hit.weakTopics = args.weakTopics;
      if (args.weakItemIds !== undefined) hit.weakItemIds = args.weakItemIds;
      hit.accuracy = hit.total ? Math.round((hit.right / hit.total) * 100) : 0;
      record = hit;
    });
    return text({ revision: saved.revision, record });
  });

  server.registerTool("delete_exam_history", {
    description: "Delete a past examHistory record.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.examHistory = (bundle.examHistory ?? []).filter((e) => e.id !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  // ── Lesson Problem Attempts & Grading/Corrections ──────────────────────────
  server.registerTool("list_problem_attempts", {
    description: "List saved worked attempts on lesson problems (optionally filtered by item id or title).",
    inputSchema: { item: z.string().optional() },
  }, async ({ item: itemRef }) => {
    const bundle = (await readDesk()).bundle;
    const item = itemRef ? resolveItem(bundle, itemRef) : undefined;
    const rows = (bundle.attempts ?? []).filter((a) => !itemRef || a.itemId === (item?.id ?? itemRef));
    return text(rows);
  });

  server.registerTool("grade_problem_attempt", {
    description: "Save or grade/correct a student's worked attempt on a lesson problem (sets status got/missed/open and structured feedback).",
    inputSchema: {
      item: z.string().describe("Topic/item id or title"),
      problemIndex: z.number().int().min(0),
      text: z.string().optional(),
      status: z.enum(["open", "got", "missed"]).optional(),
      feedback: duckCheckSchema.optional(),
      logMistakeOnMiss: z.boolean().optional(),
    },
  }, async ({ item: itemRef, problemIndex, text: attemptText, status, feedback, logMistakeOnMiss }) => {
    let savedAttempt: ProblemAttempt | undefined;
    const saved = await updateDesk((bundle) => {
      const item = resolveItem(bundle, itemRef);
      if (!item) throw new Error(`Item not found: ${itemRef}`);
      bundle.attempts = bundle.attempts ?? [];
      const key = `${item.id}:${problemIndex}`;
      const prev = bundle.attempts.find((a) => a.key === key);
      const nextStatus = status ?? (feedback ? (feedback.score >= 7 ? "got" : "missed") : prev?.status ?? "open");
      savedAttempt = {
        key,
        itemId: item.id,
        problemIndex,
        text: attemptText ?? prev?.text ?? "",
        status: nextStatus,
        feedback: feedback ?? prev?.feedback ?? null,
        updatedAt: Date.now(),
      };
      const idx = bundle.attempts.findIndex((a) => a.key === key);
      if (idx >= 0) bundle.attempts[idx] = savedAttempt;
      else bundle.attempts.push(savedAttempt);

      if (nextStatus === "missed" && logMistakeOnMiss !== false) {
        bundle.mistakes = bundle.mistakes ?? [];
        bundle.mistakes.push({
          id: randomUUID(),
          itemId: item.id,
          title: `${item.title} · Problem ${problemIndex + 1}`,
          given: savedAttempt.text.slice(0, 180),
          expected: feedback?.next ?? "",
          note: feedback?.errors[0] || feedback?.missed[0] || feedback?.verdict || "Missed lesson problem.",
          createdAt: Date.now(),
          resolved: false,
        });
      }
    });
    return text({ revision: saved.revision, attempt: savedAttempt });
  });

  // ── Duck / Feynman / Oral Exam Checks ──────────────────────────────────────
  server.registerTool("list_duck_sessions", {
    description: "List saved rubber-duck, Feynman, and oral exam check sessions.",
    inputSchema: { item: z.string().optional(), limit: z.number().int().min(1).max(50).optional() },
  }, async ({ item: itemRef, limit }) => {
    const bundle = (await readDesk()).bundle;
    const item = itemRef ? resolveItem(bundle, itemRef) : undefined;
    const rows = (bundle.ducks ?? [])
      .filter((d) => !itemRef || d.itemId === (item?.id ?? itemRef))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit ?? 20);
    return text(rows);
  });

  server.registerTool("save_duck_check", {
    description: "Save a graded duck/Feynman/oral-exam check onto the desk (also updates topic rating and logs mistake if score < 7).",
    inputSchema: {
      item: z.string().optional(),
      topic: z.string(),
      answer: z.string(),
      mode: z.enum(["duck", "feynman", "exam", "followup"]).optional(),
      result: duckCheckSchema,
    },
  }, async ({ item: itemRef, topic, answer, mode, result }) => {
    const id = randomUUID();
    const saved = await updateDesk((bundle) => {
      const item = itemRef ? resolveItem(bundle, itemRef) : undefined;
      const now = Date.now();
      bundle.ducks = bundle.ducks ?? [];
      bundle.ducks.push({
        id,
        itemId: item?.id ?? "",
        topic,
        answer,
        createdAt: now,
        result: result as DuckCheck,
        raw: JSON.stringify(result),
        mode: mode ?? "duck",
        messages: [
          { role: "user", text: answer, createdAt: now },
          { role: "assistant", text: result.verdict, createdAt: now, result: result as DuckCheck },
        ],
      });
      if (item) {
        const conf: Confidence = result.score >= 7 ? "solid" : result.score < 4 ? "guessed" : "shaky";
        upsertMark(bundle, item.id, conf, now);
        item.done = conf === "solid";
        const prev = (bundle.topicReviews ?? []).find((r) => r.itemId === item.id);
        upsertTopicReview(bundle, scheduleTopicFromConfidence(item.id, conf, prev, now));
        if (result.score < 7) {
          bundle.mistakes = bundle.mistakes ?? [];
          bundle.mistakes.push({
            id: randomUUID(),
            itemId: item.id,
            title: topic,
            given: answer.slice(0, 180),
            expected: result.next,
            note: result.errors[0] || result.missed[0] || result.verdict,
            createdAt: now,
            resolved: false,
          });
        }
      }
      ensureStudyDay(bundle);
    });
    return text({ revision: saved.revision, id, score: result.score });
  });

  server.registerTool("delete_duck_session", {
    description: "Delete a saved duck check session.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.ducks = (bundle.ducks ?? []).filter((d) => d.id !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  // ── Full Timetable Control ─────────────────────────────────────────────────
  server.registerTool("update_plan_block", {
    description: "Edit a timetable block (day 0=Mon..6=Sun, start/end HH:MM, title, subject, itemId, kind, doneDate).",
    inputSchema: {
      id: z.string(),
      day: z.number().int().min(0).max(6).optional(),
      start: z.string().optional(),
      end: z.string().optional(),
      title: z.string().optional(),
      subject: z.string().optional(),
      chapterId: z.string().optional(),
      itemId: z.string().optional(),
      kind: z.enum(["study", "revision", "duck"]).optional(),
      doneDate: z.string().nullable().optional(),
    },
  }, async (args) => {
    let block: unknown;
    const saved = await updateDesk((bundle) => {
      const target = bundle.plan.find((p) => p.id === args.id);
      if (!target) throw new Error(`Plan block not found: ${args.id}`);
      if (args.day !== undefined) target.day = args.day;
      if (args.start !== undefined) target.start = args.start;
      if (args.end !== undefined) target.end = args.end;
      if (args.title !== undefined) target.title = args.title.trim();
      if (args.subject !== undefined) target.subjectId = args.subject ? findSubject(bundle, args.subject)?.id ?? "" : "";
      if (args.chapterId !== undefined) target.chapterId = args.chapterId;
      if (args.itemId !== undefined) target.itemId = args.itemId;
      if (args.kind !== undefined) target.kind = args.kind;
      if (args.doneDate !== undefined) target.doneDate = args.doneDate ?? undefined;
      target.updatedAt = Date.now();
      block = target;
    });
    return text({ revision: saved.revision, block });
  });

  server.registerTool("delete_plan_block", {
    description: "Delete a timetable block by id.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.plan = bundle.plan.filter((p) => p.id !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  server.registerTool("mark_plan_block_done", {
    description: "Mark a timetable block done (today) or undone.",
    inputSchema: { id: z.string(), done: z.boolean() },
  }, async ({ id, done }) => {
    const saved = await updateDesk((bundle) => {
      const target = bundle.plan.find((p) => p.id === id);
      if (!target) throw new Error(`Plan block not found: ${id}`);
      target.doneDate = done ? todayStr() : undefined;
      target.updatedAt = Date.now();
    });
    return text({ revision: saved.revision, id, done });
  });

  server.registerTool("auto_schedule_revisions", {
    description: "Place due FSRS revision topics into free evening gaps on the timetable for a given day (defaults to today).",
    inputSchema: { day: z.number().int().min(0).max(6).optional(), maxBlocks: z.number().int().min(1).max(8).optional() },
  }, async ({ day, maxBlocks }) => {
    const placed: unknown[] = [];
    const saved = await updateDesk((bundle) => {
      const targetDay = day ?? weekdayIdx();
      const now = Date.now();
      const due = (bundle.topicReviews ?? []).filter((r) => r.due <= now).sort((a, b) => a.due - b.due).slice(0, maxBlocks ?? 4);
      const itemById = new Map(bundle.items.map((i) => [i.id, i]));
      const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
      const taken = bundle.plan
        .filter((b) => b.day === targetDay)
        .map((b) => ({ start: parseMinutes(b.start), end: parseMinutes(b.end) }));
      let cursor = 18 * 60;
      for (const rev of due) {
        const item = itemById.get(rev.itemId);
        if (!item) continue;
        while (cursor + 25 <= 22 * 60 && taken.some((s) => cursor < s.end && cursor + 25 > s.start)) cursor += 15;
        if (cursor + 25 > 22 * 60) break;
        const block = {
          id: randomUUID(),
          day: targetDay,
          start: fmtMinutes(cursor),
          end: fmtMinutes(cursor + 25),
          title: `revise · ${item.title}`.slice(0, 80),
          subjectId: chById.get(item.chapterId)?.subjectId ?? "",
          itemId: item.id,
          kind: "revision" as const,
          updatedAt: now,
        };
        bundle.plan.push(block);
        placed.push(block);
        taken.push({ start: cursor, end: cursor + 25 });
        cursor += 30;
      }
    });
    return text({ revision: saved.revision, placed });
  });

  server.registerTool("reschedule_missed_blocks", {
    description: "Move overdue unfinished study/revision timetable blocks into free evening slots today or tomorrow.",
  }, async () => {
    let moved = 0;
    const saved = await updateDesk((bundle) => {
      const today = weekdayIdx();
      const tStr = todayStr();
      const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
      const missed = bundle.plan.filter((b) => {
        if (b.doneDate === tStr) return false;
        if (b.kind !== "revision" && b.kind !== "study") return false;
        if (b.day < today) return true;
        return b.day === today && parseMinutes(b.end) < nowMin;
      });
      const targetDay = nowMin >= 21 * 60 ? (today + 1) % 7 : today;
      const occupied = bundle.plan
        .filter((b) => b.day === targetDay && !missed.includes(b))
        .map((b) => ({ start: parseMinutes(b.start), end: parseMinutes(b.end) }));
      let cursor = targetDay === today ? Math.ceil((nowMin + 15) / 15) * 15 : 18 * 60;
      for (const block of missed) {
        const dur = Math.max(20, Math.min(90, parseMinutes(block.end) - parseMinutes(block.start) || 30));
        while (cursor + dur <= 22 * 60 && occupied.some((s) => cursor < s.end && cursor + dur > s.start)) cursor += 15;
        if (cursor + dur > 22 * 60) break;
        block.day = targetDay;
        block.start = fmtMinutes(cursor);
        block.end = fmtMinutes(cursor + dur);
        block.updatedAt = Date.now();
        occupied.push({ start: cursor, end: cursor + dur });
        cursor += dur + 10;
        moved += 1;
      }
    });
    return text({ revision: saved.revision, moved });
  });

  server.registerTool("export_timetable_ics", {
    description: "Export the weekly timetable as an RFC 5545 .ics calendar string.",
  }, async () => {
    const bundle = (await readDesk()).bundle;
    const subById = new Map(bundle.subjects.map((s) => [s.id, s.name]));
    const now = new Date();
    const mon = new Date(now);
    mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    mon.setHours(0, 0, 0, 0);
    const fmt = (d: Date, hhmm: string) => {
      const [h, m] = hhmm.split(":").map(Number);
      const c = new Date(d);
      c.setHours(h || 0, m || 0, 0, 0);
      return `${c.getFullYear()}${String(c.getMonth() + 1).padStart(2, "0")}${String(c.getDate()).padStart(2, "0")}T${String(c.getHours()).padStart(2, "0")}${String(c.getMinutes()).padStart(2, "0")}00`;
    };
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//night-desk//timetable//EN"];
    for (const b of bundle.plan) {
      const d = new Date(mon);
      d.setDate(mon.getDate() + b.day);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${b.id}@night.local`,
        `DTSTART:${fmt(d, b.start)}`,
        `DTEND:${fmt(d, b.end)}`,
        `SUMMARY:${b.title.replace(/[,;\\]/g, " ")}`,
        `DESCRIPTION:${[b.kind || "study", subById.get(b.subjectId)].filter(Boolean).join(" · ")}`,
        "RRULE:FREQ=WEEKLY",
        "END:VEVENT",
      );
    }
    lines.push("END:VCALENDAR");
    return text(lines.join("\r\n"));
  });

  // ── Study Sessions / Timer Log ─────────────────────────────────────────────
  server.registerTool("log_study_session", {
    description: "Log a focus or break study block (updates minutes today, subject time stats, and streak).",
    inputSchema: {
      minutes: z.number().int().min(1).max(240),
      kind: z.enum(["focus", "break"]).optional(),
      subject: z.string().optional(),
      chapterId: z.string().optional(),
      itemId: z.string().optional(),
    },
  }, async ({ minutes, kind, subject, chapterId, itemId }) => {
    const id = randomUUID();
    const saved = await updateDesk((bundle) => {
      const subId = subject ? findSubject(bundle, subject)?.id : undefined;
      bundle.sessions.push({
        id,
        startedAt: Date.now() - minutes * 60_000,
        minutes,
        kind: kind ?? "focus",
        subjectId: subId,
        chapterId,
        itemId,
      });
      if ((kind ?? "focus") === "focus") ensureStudyDay(bundle);
    });
    return text({ revision: saved.revision, id, minutes, kind: kind ?? "focus" });
  });

  server.registerTool("list_study_sessions", {
    description: "List recent study timer sessions, today's total minutes, and current streak.",
    inputSchema: { limit: z.number().int().min(1).max(100).optional() },
  }, async ({ limit }) => {
    const bundle = (await readDesk()).bundle;
    const today = todayStr();
    const minutesToday = bundle.sessions
      .filter((s) => s.kind === "focus" && todayStr(new Date(s.startedAt)) === today)
      .reduce((sum, s) => sum + s.minutes, 0);
    const sessions = [...bundle.sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, limit ?? 20);
    return text({ streak: computeStreak(bundle), minutesToday, sessions });
  });

  server.registerTool("delete_study_session", {
    description: "Delete a logged study session by id.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.sessions = bundle.sessions.filter((s) => s.id !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  // ── Saved Code Snippets ────────────────────────────────────────────────────
  server.registerTool("list_snippets", {
    description: "List saved playground code snippets.",
  }, async () => text([...((await readDesk()).bundle.snippets ?? [])].sort((a, b) => b.updatedAt - a.updatedAt)));

  server.registerTool("save_snippet", {
    description: "Create or update a saved JS/Python/Rust code snippet.",
    inputSchema: {
      id: z.string().optional(),
      lang: z.enum(["js", "py", "rs"]),
      title: z.string(),
      code: z.string(),
      chapterId: z.string().optional(),
      itemId: z.string().optional(),
    },
  }, async (args) => {
    const id = args.id ?? randomUUID();
    const saved = await updateDesk((bundle) => {
      bundle.snippets = bundle.snippets ?? [];
      const row = { id, lang: args.lang, title: args.title, code: args.code, chapterId: args.chapterId, itemId: args.itemId, updatedAt: Date.now() };
      const idx = bundle.snippets.findIndex((s) => s.id === id);
      if (idx >= 0) bundle.snippets[idx] = row;
      else bundle.snippets.push(row);
    });
    return text({ revision: saved.revision, id });
  });

  server.registerTool("delete_snippet", {
    description: "Delete a saved code snippet by id.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.snippets = (bundle.snippets ?? []).filter((s) => s.id !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  // ── Settings, Analytics, Coverage, Graph, Cloze & Exports ──────────────────
  server.registerTool("get_settings", {
    description: "Read desk settings (dailyCaps, studyDays count, lastOpened).",
  }, async () => {
    const bundle = (await readDesk()).bundle;
    return text({
      dailyCaps: metaValue(bundle, "dailyCaps", { cards: 50, topics: 30 }),
      studyDaysCount: metaValue<string[]>(bundle, "studyDays", []).length,
      lastOpened: metaValue(bundle, "lastOpened", null),
    });
  });

  server.registerTool("update_settings", {
    description: "Update desk FSRS daily caps (cards/topics per day).",
    inputSchema: { cardsCap: z.number().int().min(5).max(500).optional(), topicsCap: z.number().int().min(5).max(500).optional() },
  }, async ({ cardsCap, topicsCap }) => {
    let caps = { cards: 50, topics: 30 };
    const saved = await updateDesk((bundle) => {
      const prev = metaValue<{ cards?: number; topics?: number }>(bundle, "dailyCaps", {});
      caps = {
        cards: cardsCap ?? prev.cards ?? 50,
        topics: topicsCap ?? prev.topics ?? 30,
      };
      setMetaValue(bundle, "dailyCaps", caps);
    });
    return text({ revision: saved.revision, dailyCaps: caps });
  });

  server.registerTool("desk_analytics", {
    description: "Get full study analytics: streak, focus time per subject, quiz accuracy, exam averages, due FSRS counts, decaying topics, leeches, 30-day load forecast, and Hinglish coverage.",
  }, async () => {
    const bundle = (await readDesk()).bundle;
    const now = Date.now();
    const today = todayStr();
    const subById = new Map(bundle.subjects.map((s) => [s.id, s.name]));
    const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
    const itemById = new Map(bundle.items.map((i) => [i.id, i]));

    const minutesBySubject: Record<string, number> = {};
    let totalFocusMin = 0;
    let minutesToday = 0;
    for (const s of bundle.sessions) {
      if (s.kind !== "focus") continue;
      totalFocusMin += s.minutes;
      if (todayStr(new Date(s.startedAt)) === today) minutesToday += s.minutes;
      const sid = s.subjectId || (s.chapterId ? chById.get(s.chapterId)?.subjectId : "") || "general";
      const name = subById.get(sid) ?? "general";
      minutesBySubject[name] = (minutesBySubject[name] ?? 0) + s.minutes;
    }

    const qRight = bundle.stats.reduce((sum, s) => sum + s.right, 0);
    const qWrong = bundle.stats.reduce((sum, s) => sum + s.wrong, 0);
    const exams = bundle.examHistory ?? [];
    const examAvg = exams.length ? Math.round(exams.reduce((s, e) => s + e.accuracy, 0) / exams.length) : 0;

    const topicRevs = bundle.topicReviews ?? [];
    const decaying = topicRevs
      .filter((r) => r.reps > 0)
      .map((r) => ({ itemId: r.itemId, title: itemById.get(r.itemId)?.title ?? "", retrievability: cardRetrievability(r, now) }))
      .filter((r) => r.retrievability > 0 && r.retrievability < 80)
      .sort((a, b) => a.retrievability - b.retrievability)
      .slice(0, 12);

    const leeches = [...bundle.reviews, ...topicRevs]
      .filter((r) => isLeech(r))
      .map((r) => ({ itemId: r.itemId, title: itemById.get(r.itemId)?.title ?? "", lapses: r.lapses ?? 0 }));

    // Hinglish coverage
    const indexTopics = bundle.items.filter((i) => i.type === "topic" && !i.lang);
    let hiCovered = 0;
    for (const t of indexTopics) {
      const tn = t.title.trim().toLowerCase();
      if (bundle.items.some((p) => p.chapterId === t.chapterId && p.lang === "hi" && (p.title.toLowerCase() === tn || p.title.toLowerCase().startsWith(`${tn} `) || (t.pairKey && p.pairKey === t.pairKey)))) {
        hiCovered += 1;
      }
    }

    return text({
      streak: computeStreak(bundle),
      minutesToday,
      totalFocusMin,
      minutesBySubject,
      quiz: { right: qRight, wrong: qWrong, accuracy: qRight + qWrong ? Math.round((qRight / (qRight + qWrong)) * 100) : 0 },
      exams: { count: exams.length, averageAccuracy: examAvg },
      marks: {
        solid: (bundle.marks ?? []).filter((m) => m.confidence === "solid").length,
        shaky: (bundle.marks ?? []).filter((m) => m.confidence === "shaky").length,
        guessed: (bundle.marks ?? []).filter((m) => m.confidence === "guessed").length,
      },
      openMistakes: (bundle.mistakes ?? []).filter((m) => !m.resolved).length,
      dueCards: bundle.reviews.filter((r) => r.due <= now).length,
      dueTopics: topicRevs.filter((r) => r.due <= now).length,
      decaying,
      leeches,
      hinglishCoverage: { covered: hiCovered, total: indexTopics.length, percent: indexTopics.length ? Math.round((hiCovered / indexTopics.length) * 100) : 0 },
      forecast30Days: forecastLoad([...bundle.reviews, ...topicRevs], 30, now),
    });
  });

  server.registerTool("hinglish_coverage", {
    description: "List topics missing a paired Hinglish (lang='hi') lesson.",
    inputSchema: { subject: z.string().optional(), limit: z.number().int().min(1).max(100).optional() },
  }, async ({ subject, limit }) => {
    const bundle = (await readDesk()).bundle;
    const subFilter = subject ? findSubject(bundle, subject) : undefined;
    const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
    const subById = new Map(bundle.subjects.map((s) => [s.id, s]));
    const indexTopics = bundle.items.filter((i) => i.type === "topic" && !i.lang && (!subFilter || chById.get(i.chapterId)?.subjectId === subFilter.id));
    let covered = 0;
    const missing: Array<{ subject: string; section: string; topic: string; topicId: string }> = [];
    for (const t of indexTopics) {
      const tn = t.title.trim().toLowerCase();
      const hasHi = bundle.items.some((p) => p.chapterId === t.chapterId && p.lang === "hi" && (p.title.toLowerCase() === tn || p.title.toLowerCase().startsWith(`${tn} `) || (t.pairKey && p.pairKey === t.pairKey)));
      if (hasHi) covered += 1;
      else if (missing.length < (limit ?? 30)) {
        const ch = chById.get(t.chapterId);
        missing.push({ subject: ch ? subById.get(ch.subjectId)?.name ?? "" : "", section: ch?.name ?? "", topic: t.title, topicId: t.id });
      }
    }
    return text({ total: indexTopics.length, covered, percent: indexTopics.length ? Math.round((covered / indexTopics.length) * 100) : 0, missing });
  });

  server.registerTool("list_cloze_cards", {
    description: "Extract cloze deletion blanks and formula masks across the desk.",
    inputSchema: { limit: z.number().int().min(1).max(100).optional() },
  }, async ({ limit }) => {
    const bundle = (await readDesk()).bundle;
    return text(collectClozeCards(bundle.items).slice(0, limit ?? 40));
  });

  server.registerTool("concept_graph", {
    description: "Inspect wikilink and prerequisite edges across the desk.",
  }, async () => {
    const bundle = (await readDesk()).bundle;
    const g = buildConceptGraph(bundle.subjects, bundle.chapters, bundle.items, bundle.marks ?? []);
    return text({
      nodes: g.nodes.filter((n) => n.outgoing.length || n.incoming.length).slice(0, 60).map((n) => ({ id: n.item.id, title: n.item.title, subject: n.subjectName, out: n.outgoing.length, in: n.incoming.length, confidence: n.confidence })),
      edges: g.edges.slice(0, 120),
    });
  });

  server.registerTool("export_flashcards", {
    description: "Export all flashcards as Anki TSV or CSV text.",
    inputSchema: { format: z.enum(["anki", "csv"]) },
  }, async ({ format }) => {
    const bundle = (await readDesk()).bundle;
    const chById = new Map(bundle.chapters.map((c) => [c.id, c]));
    const subById = new Map(bundle.subjects.map((s) => [s.id, s]));
    const flashes = bundle.items.filter((i) => i.type === "flash");
    if (format === "anki") {
      const lines = ["#separator:tab", "#html:false", "#tags column:3"];
      for (const f of flashes) {
        const p = f.payload as FlashPayload;
        const ch = chById.get(f.chapterId);
        const sub = ch ? subById.get(ch.subjectId) : undefined;
        const tag = [sub?.name, ch?.name].filter(Boolean).map((s) => s!.toLowerCase().replace(/[^a-z0-9]+/g, "_")).join(" ");
        lines.push(`${(p.front || f.title).replace(/[\t\r\n]+/g, " ")}\t${(p.back || "").replace(/[\t\r\n]+/g, " ")}\t${tag}`);
      }
      return text(lines.join("\n"));
    }
    const cell = (s: string) => `"${s.replaceAll('"', '""')}"`;
    const rows = [["Subject", "Chapter", "Title", "Front", "Back", "Language"].map(cell).join(",")];
    for (const f of flashes) {
      const p = f.payload as FlashPayload;
      const ch = chById.get(f.chapterId);
      const sub = ch ? subById.get(ch.subjectId) : undefined;
      rows.push([sub?.name ?? "", ch?.name ?? "", f.title, p.front ?? "", p.back ?? "", f.lang ?? "en"].map(cell).join(","));
    }
    return text(rows.join("\n"));
  });

  server.registerTool("list_review_logs", {
    description: "List recent review log events (flash, topic, cloze, quiz, exam).",
    inputSchema: { limit: z.number().int().min(1).max(200).optional() },
  }, async ({ limit }) => {
    const bundle = (await readDesk()).bundle;
    return text([...(bundle.reviewLogs ?? [])].sort((a, b) => b.at - a.at).slice(0, limit ?? 40));
  });
}
