import { getLang } from "./i18n";
import type { Item } from "./types";

export function isIndexTopic(item: Item): boolean {
  return item.type === "topic" && !item.lang;
}

export function normalizeTopicKey(title: string): string {
  return title
    .trim()
    .replace(/[\s.;:!?]+$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function topicBase(title: string): string {
  return title.replace(/ (formula|card|quiz|problem)$/i, "").trim();
}

export function belongsToTopic(item: Item, topicTitle: string): boolean {
  if (!item.lang) return false;
  const target = normalizeTopicKey(topicTitle);
  const base = normalizeTopicKey(topicBase(item.title));
  const full = normalizeTopicKey(item.title);
  if (base === target || full === target) return true;
  return item.title.toLowerCase().startsWith(`${topicTitle.trim().toLowerCase()} `);
}

export function chapterListItems(items: Item[]): Item[] {
  const topics = items.filter(isIndexTopic);
  if (!topics.length) return items.filter((item) => !item.lang || item.lang === getLang());
  return items
    .filter((item) => {
      if (isIndexTopic(item)) return true;
      if (!item.lang) return true;
      return !topics.some((topic) => belongsToTopic(item, topic.title));
    })
    .filter((item) => !item.lang || item.lang === getLang());
}

export function shelfForTopic(topic: Item, items: Item[]): Item[] {
  const lang = getLang();
  return items
    .filter(
      (item) =>
        item.lang === lang &&
        belongsToTopic(item, topic.title) &&
        item.type !== "note" &&
        item.type !== "topic",
    )
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

export function indexTopics(items: Item[]): Item[] {
  return items.filter(isIndexTopic).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}
