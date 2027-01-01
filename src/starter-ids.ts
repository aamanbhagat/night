import type { Chapter, Item, Subject } from "./types";

export type StarterIndexEntry = {
  subject: string;
  file: string;
};

export type ParsedIndex = {
  roadmap: string;
  az: string;
  resourcesTitle: string;
  resources: string;
  sections: { name: string; topics: string[] }[];
};

export type StarterLibrary = {
  subjects: Subject[];
  chapters: Chapter[];
  items: Item[];
};

export const STARTER_INDEXES: StarterIndexEntry[] = [
  { subject: "maths", file: "/indexes/mathematics.md" },
  { subject: "physics", file: "/indexes/physics.md" },
  { subject: "chemistry", file: "/indexes/chemistry.md" },
  { subject: "bio", file: "/indexes/biology.md" },
  { subject: "python", file: "/indexes/python.md" },
  { subject: "rust", file: "/indexes/rust.md" },
  { subject: "machine learning", file: "/indexes/machine-learning.md" },
];

export const SUBJECT_ORDER = [
  "maths",
  "physics",
  "chemistry",
  "bio",
  "python",
  "rust",
  "machine learning",
  "programming",
];

// Fixed epoch so starter records are byte-identical across browsers and servers.
export const STARTER_EPOCH = 1704067200000;

function fnv1aHex(input: string, seed = 0x811c9dc5): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function slugPart(value: string, maxLen = 28): string {
  const clean = value
    .toLowerCase()
    .replace(/§/g, "s")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (clean || "item").slice(0, maxLen).replace(/-+$/g, "") || "item";
}

export function starterSubjectId(subjectName: string): string {
  return `st-sub-${slugPart(subjectName, 32)}`;
}

export function starterChapterId(subjectId: string, chapterName: string): string {
  const h = fnv1aHex(`${subjectId}\0${chapterName}`);
  return `st-ch-${slugPart(subjectId.replace(/^st-sub-/, ""), 16)}-${slugPart(chapterName, 24)}-${h}`;
}

export function starterItemId(chapterId: string, type: string, title: string): string {
  const key = `${chapterId}\0${type}\0${title}`;
  return `st-it-${fnv1aHex(key, 0x811c9dc5)}${fnv1aHex(key, 0x01000193)}`;
}

export function isStarterId(id: string): boolean {
  return id.startsWith("st-sub-") || id.startsWith("st-ch-") || id.startsWith("st-it-");
}

function sectionBody(markdown: string, heading: string): string {
  const start = markdown.indexOf(`## ${heading}`);
  if (start < 0) return "";
  const from = markdown.indexOf("\n", start);
  const rest = markdown.slice(from + 1);
  const next = rest.search(/^## /m);
  return (next < 0 ? rest : rest.slice(0, next)).trim();
}

function rewriteAssets(markdown: string): string {
  return markdown.replaceAll("](images/", "](/indexes/");
}

export function parseIndex(markdown: string): ParsedIndex {
  const indexStart = markdown.search(/^## Complete topic index$/m);
  const azStart = markdown.search(/^## A–Z quick index$/m);
  const resourceMatch = markdown.match(
    /^## ((?:Practice and resources)|(?:Projects and resources)|(?:Safe activities and resources)|(?:Safe experiments and resources))$/m,
  );
  const roadmap = rewriteAssets(markdown.slice(0, indexStart < 0 ? markdown.length : indexStart).trim());
  const indexBlock = indexStart < 0 ? "" : markdown.slice(indexStart, azStart < 0 ? markdown.length : azStart);
  const sections: ParsedIndex["sections"] = [];
  const chunks = indexBlock.split(/^### /m).slice(1);
  for (const chunk of chunks) {
    const newline = chunk.indexOf("\n");
    const name = (newline < 0 ? chunk : chunk.slice(0, newline)).trim();
    const body = newline < 0 ? "" : chunk.slice(newline + 1);
    const topics = [...body.matchAll(/^- \[[ xX]\] (.+)$/gm)].map((match) => match[1].trim());
    if (name) sections.push({ name, topics });
  }
  const resourcesTitle = resourceMatch?.[1] ?? "resources";
  return {
    roadmap,
    az: azStart < 0 ? "" : sectionBody(markdown, "A–Z quick index"),
    resourcesTitle,
    resources: resourceMatch ? sectionBody(markdown, resourcesTitle) : "",
    sections,
  };
}

export function buildStarterLibrary(files: Array<{ subject: string; markdown: string }>): StarterLibrary {
  const subjects: Subject[] = [];
  const chapters: Chapter[] = [];
  const items: Item[] = [];
  const rank = new Map(SUBJECT_ORDER.map((name, index) => [name, index]));
  const seenSubjects = new Set<string>();

  for (const entry of files) {
    const subId = starterSubjectId(entry.subject);
    if (seenSubjects.has(subId)) continue;
    seenSubjects.add(subId);
    subjects.push({
      id: subId,
      name: entry.subject,
      order: rank.get(entry.subject.toLowerCase()) ?? subjects.length,
      createdAt: STARTER_EPOCH,
    });

    const parsed = parseIndex(entry.markdown);
    let chOrder = 0;

    const addChapter = (name: string): Chapter => {
      const chId = starterChapterId(subId, name);
      const chapter: Chapter = {
        id: chId,
        subjectId: subId,
        name,
        order: chOrder,
        createdAt: STARTER_EPOCH,
      };
      chOrder += 1;
      chapters.push(chapter);
      return chapter;
    };

    const addNote = (chapterId: string, title: string, markdown: string) => {
      if (!markdown.trim()) return;
      items.push({
        id: starterItemId(chapterId, "note", title),
        chapterId,
        type: "note",
        title,
        order: 0,
        done: false,
        createdAt: STARTER_EPOCH,
        updatedAt: STARTER_EPOCH,
        payload: { markdown },
      });
    };

    const roadmap = addChapter("roadmap");
    addNote(roadmap.id, "roadmap", parsed.roadmap);

    for (const section of parsed.sections) {
      const chapter = addChapter(section.name);
      const seenTitles = new Set<string>();
      section.topics.forEach((topic, index) => {
        if (seenTitles.has(topic)) return;
        seenTitles.add(topic);
        items.push({
          id: starterItemId(chapter.id, "topic", topic),
          chapterId: chapter.id,
          type: "topic",
          title: topic,
          order: index,
          done: false,
          createdAt: STARTER_EPOCH,
          updatedAt: STARTER_EPOCH,
          payload: { detail: topic },
        });
      });
    }

    if (parsed.az) {
      const az = addChapter("A–Z index");
      addNote(az.id, "A–Z quick index", parsed.az);
    }
    if (parsed.resources) {
      const resources = addChapter(parsed.resourcesTitle.toLowerCase());
      addNote(resources.id, parsed.resourcesTitle, parsed.resources);
    }
  }

  // Keep the default "programming" subject present with a stable ID.
  const progId = starterSubjectId("programming");
  if (!seenSubjects.has(progId)) {
    subjects.push({
      id: progId,
      name: "programming",
      order: rank.get("programming") ?? subjects.length,
      createdAt: STARTER_EPOCH,
    });
  }

  subjects.sort((a, b) => a.order - b.order);
  return { subjects, chapters, items };
}

export function starterFingerprint(record: unknown): string {
  if (!record || typeof record !== "object") return "";
  const copy = { ...(record as Record<string, unknown>) };
  delete copy.done;
  delete copy.updatedAt;
  delete copy.createdAt;
  return JSON.stringify(copy);
}
