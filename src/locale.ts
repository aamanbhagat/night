import { getLang } from "./i18n";
import type { Item, NotePayload, TopicPayload } from "./types";

export function itemLang(item: Item): "en" | "hi" | "" {
  return item.lang ?? "";
}

export function visibleItems(items: Item[]): Item[] {
  const lang = getLang();
  return items.filter((item) => !item.lang || item.lang === lang);
}

function topicBody(item: Item): string {
  if (item.type !== "topic") return "";
  return ((item.payload as TopicPayload).detail || "").trim();
}

function topicIsBare(item: Item): boolean {
  if (item.type !== "topic" || item.lang) return false;
  const detail = topicBody(item);
  return !detail || detail === item.title.trim();
}

function relatedLesson(item: Item, items: Item[], lang: "en" | "hi"): Item | undefined {
  const related = items.filter(
    (row) =>
      row.lang === lang &&
      (row.type === "note" || row.type === "topic" || row.type === item.type) &&
      (row.title === item.title || row.title.startsWith(item.title) || item.title.startsWith(row.title)),
  );
  return related.find((row) => row.type === "note") ?? related.find((row) => row.type === "topic") ?? related[0];
}

export function itemForLang(item: Item, items: Item[]): Item {
  const lang = getLang();
  if (item.pairKey) {
    const pair = items.find((row) => row.pairKey === item.pairKey && row.lang === lang);
    if (pair) return pair;
  }
  if (item.lang === lang) return item;
  if (topicIsBare(item) || (!item.lang && item.type === "topic")) {
    const lesson = relatedLesson(item, items, lang);
    if (lesson) {
      if (lesson.type === "note") {
        return {
          ...item,
          payload: { detail: (lesson.payload as NotePayload).markdown || item.title },
        };
      }
      return lesson.lang === lang && lesson.type === "topic" ? { ...item, payload: lesson.payload } : lesson;
    }
  }
  if (lang === "en" && !item.lang) return item;
  return relatedLesson(item, items, lang) ?? item;
}
