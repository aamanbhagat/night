import type { Chapter, Item, Mark, NotePayload, Subject, TopicPayload } from "./types";

export type ConceptNode = {
  item: Item;
  subjectName: string;
  chapterName: string;
  done: boolean;
  confidence: string;
  outgoing: string[];
  incoming: string[];
};

export type ConceptGraph = {
  nodes: ConceptNode[];
  edges: Array<{ from: string; to: string; kind: "link" | "prereq" }>;
  byItem: Map<string, ConceptNode>;
};

const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g;

function normalizeTitle(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function itemBodyText(item: Item): string {
  if (item.type === "note") return (item.payload as NotePayload).markdown || "";
  if (item.type === "topic") return (item.payload as TopicPayload).detail || "";
  return "";
}

export function extractWikilinks(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(WIKILINK_RE)) {
    const raw = (match[1] ?? "").trim();
    if (raw) found.add(raw);
  }
  return [...found];
}

export function extractPrerequisites(text: string): string[] {
  const out: string[] = [];
  const lines = text.split("\n");
  for (const line of lines) {
    const m = line.match(/^(?:\*\*)?prerequisites?(?:\*\*)?:\s*(.+)$/i);
    if (!m) continue;
    const wiki = extractWikilinks(m[1]);
    if (wiki.length) {
      out.push(...wiki);
    } else {
      m[1]
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => out.push(s));
    }
  }
  return [...new Set(out)];
}

export function buildLinkResolver(items: Item[]): (target: string) => Item | undefined {
  const byTitle = new Map<string, Item>();
  for (const item of items) {
    if (item.lang === "hi") continue;
    const key = normalizeTitle(item.title);
    if (!byTitle.has(key) || item.type === "topic") byTitle.set(key, item);
  }
  return (target: string) => {
    const clean = target.includes("/") ? target.split("/").pop() || target : target;
    const key = normalizeTitle(clean);
    if (byTitle.has(key)) return byTitle.get(key);
    return items.find((i) => !i.lang && normalizeTitle(i.title).includes(key) && key.length >= 3);
  };
}

export function buildConceptGraph(
  subjects: Subject[],
  chapters: Chapter[],
  items: Item[],
  marks: Mark[],
): ConceptGraph {
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const markById = new Map(marks.map((m) => [m.itemId, m.confidence]));
  const resolve = buildLinkResolver(items);

  const byItem = new Map<string, ConceptNode>();
  const edges: Array<{ from: string; to: string; kind: "link" | "prereq" }> = [];
  const edgeKeys = new Set<string>();

  for (const item of items) {
    if (item.type !== "topic" && item.type !== "note") continue;
    const text = itemBodyText(item);
    const links = extractWikilinks(text);
    const prereqs = extractPrerequisites(text);
    if (!links.length && !prereqs.length && item.type !== "topic") continue;
    const chapter = chapterById.get(item.chapterId);
    const subject = chapter ? subjectById.get(chapter.subjectId) : undefined;
    byItem.set(item.id, {
      item,
      subjectName: subject?.name ?? "",
      chapterName: chapter?.name ?? "",
      done: item.done,
      confidence: markById.get(item.id) ?? "",
      outgoing: [],
      incoming: [],
    });
  }

  for (const node of byItem.values()) {
    const text = itemBodyText(node.item);
    const prereqNames = new Set(extractPrerequisites(text).map(normalizeTitle));
    for (const ref of extractWikilinks(text)) {
      const target = resolve(ref);
      if (!target || target.id === node.item.id) continue;
      if (!byItem.has(target.id)) {
        const chapter = chapterById.get(target.chapterId);
        const subject = chapter ? subjectById.get(chapter.subjectId) : undefined;
        byItem.set(target.id, {
          item: target,
          subjectName: subject?.name ?? "",
          chapterName: chapter?.name ?? "",
          done: target.done,
          confidence: markById.get(target.id) ?? "",
          outgoing: [],
          incoming: [],
        });
      }
      const kind = prereqNames.has(normalizeTitle(ref)) ? "prereq" : "link";
      const ek = `${node.item.id}->${target.id}`;
      if (edgeKeys.has(ek)) continue;
      edgeKeys.add(ek);
      edges.push({ from: node.item.id, to: target.id, kind });
      node.outgoing.push(target.id);
      byItem.get(target.id)!.incoming.push(node.item.id);
    }
    for (const pname of prereqNames) {
      const target = resolve(pname);
      if (!target || target.id === node.item.id) continue;
      const ek = `${node.item.id}->${target.id}`;
      if (edgeKeys.has(ek)) continue;
      edgeKeys.add(ek);
      edges.push({ from: node.item.id, to: target.id, kind: "prereq" });
      if (!byItem.has(target.id)) {
        const chapter = chapterById.get(target.chapterId);
        const subject = chapter ? subjectById.get(chapter.subjectId) : undefined;
        byItem.set(target.id, {
          item: target,
          subjectName: subject?.name ?? "",
          chapterName: chapter?.name ?? "",
          done: target.done,
          confidence: markById.get(target.id) ?? "",
          outgoing: [],
          incoming: [],
        });
      }
      node.outgoing.push(target.id);
      byItem.get(target.id)!.incoming.push(node.item.id);
    }
  }

  return { nodes: [...byItem.values()], edges, byItem };
}
