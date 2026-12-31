import type { Chapter, Item, Mark, Subject } from "./types";
import { ITEM_LABEL } from "./types";
import { itemText } from "./util";

export type SearchFilters = {
  subjectId?: string;
  type?: string;
  confidence?: string;
  lang?: string;
};

export type SearchHit = {
  item: Item;
  chapter?: Chapter;
  subject?: Subject;
  score: number;
  snippet: string;
  confidence: string;
};

export function fuzzyScore(haystack: string, query: string): number {
  const h = haystack.toLowerCase();
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  if (h === q) return 1000;
  const exactIdx = h.indexOf(q);
  if (exactIdx >= 0) {
    return 400 + Math.max(0, 120 - exactIdx) + (exactIdx === 0 || /\W/.test(h[exactIdx - 1]) ? 80 : 0);
  }
  const tokens = q.split(/\s+/).filter(Boolean);
  let score = 0;
  if (tokens.length > 1) {
    let matched = 0;
    for (const tok of tokens) {
      const idx = h.indexOf(tok);
      if (idx >= 0) {
        matched += 1;
        score += 110 + Math.max(0, 40 - idx);
      }
    }
    if (matched === tokens.length) return score + 100;
    if (matched > 0) return score;
  }
  // Subsequence fuzzy match
  let qi = 0;
  let streak = 0;
  for (let hi = 0; hi < h.length && qi < q.length; hi += 1) {
    if (h[hi] === q[qi]) {
      qi += 1;
      streak += 1;
      score += 4 + streak * 3;
    } else {
      streak = 0;
    }
  }
  return qi === q.length ? score : 0;
}

export function extractSnippet(text: string, query: string, radius = 90): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const q = query.trim().toLowerCase();
  const idx = q ? clean.toLowerCase().indexOf(q.split(/\s+/)[0] || q) : -1;
  if (idx < 0) return clean.slice(0, radius * 2) + (clean.length > radius * 2 ? "…" : "");
  const start = Math.max(0, idx - radius);
  const end = Math.min(clean.length, idx + q.length + radius);
  return `${start > 0 ? "…" : ""}${clean.slice(start, end)}${end < clean.length ? "…" : ""}`;
}

export function searchDesk(
  query: string,
  items: Item[],
  chapters: Chapter[],
  subjects: Subject[],
  marks: Mark[],
  filters: SearchFilters = {},
): SearchHit[] {
  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const markById = new Map(marks.map((m) => [m.itemId, m.confidence]));
  const q = query.trim();

  const hits: SearchHit[] = [];
  for (const item of items) {
    const chapter = chapterById.get(item.chapterId);
    const subject = chapter ? subjectById.get(chapter.subjectId) : undefined;
    const confidence = markById.get(item.id) ?? "";

    if (filters.subjectId && subject?.id !== filters.subjectId) continue;
    if (filters.type && item.type !== filters.type) continue;
    if (filters.confidence) {
      if (filters.confidence === "unmarked" && confidence) continue;
      if (filters.confidence !== "unmarked" && confidence !== filters.confidence) continue;
    }
    if (filters.lang) {
      if (filters.lang === "en" && item.lang === "hi") continue;
      if (filters.lang === "hi" && item.lang !== "hi") continue;
    }

    const body = itemText(item.payload);
    if (!q) {
      if (filters.subjectId || filters.type || filters.confidence || filters.lang) {
        hits.push({
          item,
          chapter,
          subject,
          score: item.updatedAt / 1e12,
          snippet: extractSnippet(body, "", 80),
          confidence,
        });
      }
      continue;
    }
    const titleScore = fuzzyScore(item.title, q) * 2.2;
    const metaScore = fuzzyScore(`${subject?.name ?? ""} ${chapter?.name ?? ""} ${ITEM_LABEL[item.type]}`, q) * 1.1;
    const bodyScore = fuzzyScore(body, q);
    const score = Math.max(titleScore, bodyScore) + Math.min(metaScore, 150);
    if (score <= 0) continue;
    hits.push({
      item,
      chapter,
      subject,
      score,
      snippet: extractSnippet(body, q),
      confidence,
    });
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, 120);
}
