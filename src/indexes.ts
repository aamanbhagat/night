import {
  addSubject,
  getMeta,
  listChapters,
  listItems,
  listSubjects,
  putMany,
  saveChapter,
  saveSubject,
  setMeta,
} from "./db";
import type { Chapter, Item, Subject } from "./types";
import { uid } from "./util";

type ParsedIndex = {
  roadmap: string;
  az: string;
  resourcesTitle: string;
  resources: string;
  sections: { name: string; topics: string[] }[];
};

const INDEXES: { subject: string; file: string }[] = [
  { subject: "maths", file: "/indexes/mathematics.md" },
  { subject: "physics", file: "/indexes/physics.md" },
  { subject: "chemistry", file: "/indexes/chemistry.md" },
  { subject: "bio", file: "/indexes/biology.md" },
  { subject: "python", file: "/indexes/python.md" },
  { subject: "rust", file: "/indexes/rust.md" },
  { subject: "machine learning", file: "/indexes/machine-learning.md" },
];

async function loadIndex(file: string): Promise<string> {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`Could not load ${file}`);
  return response.text();
}

const SUBJECT_ORDER = [
  "maths",
  "physics",
  "chemistry",
  "bio",
  "python",
  "rust",
  "machine learning",
  "programming",
];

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
  const resourceMatch = markdown.match(/^## ((?:Practice and resources)|(?:Projects and resources)|(?:Safe activities and resources)|(?:Safe experiments and resources))$/m);
  const roadmap = rewriteAssets(markdown.slice(0, indexStart < 0 ? markdown.length : indexStart).trim());
  const indexBlock =
    indexStart < 0 ? "" : markdown.slice(indexStart, azStart < 0 ? markdown.length : azStart);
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

async function ensureSubject(name: string): Promise<Subject> {
  const subjects = await listSubjects();
  const existing = subjects.find((subject) => subject.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing;
  return addSubject(name);
}

async function orderSubjects(): Promise<void> {
  const subjects = await listSubjects();
  const rank = new Map(SUBJECT_ORDER.map((name, index) => [name, index]));
  const sorted = [...subjects].sort((a, b) => {
    const left = rank.get(a.name.toLowerCase()) ?? 100 + a.order;
    const right = rank.get(b.name.toLowerCase()) ?? 100 + b.order;
    return left - right;
  });
  for (const [index, subject] of sorted.entries()) {
    if (subject.order !== index) {
      subject.order = index;
      await saveSubject(subject);
    }
  }
}

export async function importIndexesIfNeeded(): Promise<boolean> {
  const now = Date.now();
  const newChapters: Chapter[] = [];
  const newItems: Item[] = [];
  const existingItems = await listItems();

  for (const entry of INDEXES) {
    const subject = await ensureSubject(entry.subject);
    const chapters = await listChapters(subject.id);
    const parsed = parseIndex(await loadIndex(entry.file));
    let order = chapters.reduce((max, chapter) => Math.max(max, chapter.order), -1) + 1;

    const ensureChapter = async (name: string) => {
      const found = chapters.find((chapter) => chapter.name === name);
      if (found) return found;
      const chapter: Chapter = {
        id: uid(),
        subjectId: subject.id,
        name,
        order,
        createdAt: now,
      };
      order += 1;
      chapters.push(chapter);
      newChapters.push(chapter);
      await saveChapter(chapter);
      return chapter;
    };

    const ensureNote = (chapterId: string, title: string, markdown: string) => {
      const found = existingItems.find((item) => item.chapterId === chapterId && item.title === title);
      if (found || !markdown.trim()) return;
      const note: Item = {
        id: uid(),
        chapterId,
        type: "note",
        title,
        order: 0,
        done: false,
        createdAt: now,
        updatedAt: now,
        payload: { markdown },
      };
      existingItems.push(note);
      newItems.push(note);
    };

    const roadmap = await ensureChapter("roadmap");
    ensureNote(roadmap.id, "roadmap", parsed.roadmap);

    for (const section of parsed.sections) {
      const chapter = await ensureChapter(section.name);
      const present = new Set(
        existingItems.filter((item) => item.chapterId === chapter.id).map((item) => item.title),
      );
      section.topics.forEach((topic, index) => {
        if (present.has(topic)) return;
        const item: Item = {
          id: uid(),
          chapterId: chapter.id,
          type: "topic",
          title: topic,
          order: index,
          done: false,
          createdAt: now,
          updatedAt: now,
          payload: { detail: topic },
        };
        existingItems.push(item);
        newItems.push(item);
        present.add(topic);
      });
    }

    if (parsed.az) {
      const az = await ensureChapter("A–Z index");
      ensureNote(az.id, "A–Z quick index", parsed.az);
    }
    if (parsed.resources) {
      const resources = await ensureChapter(parsed.resourcesTitle.toLowerCase());
      ensureNote(resources.id, parsed.resourcesTitle, parsed.resources);
    }
  }

  if (newChapters.length) await putMany("chapters", newChapters);
  if (newItems.length) await putMany("items", newItems);
  await orderSubjects();
  await setMeta("indexes-v1", true);
  return newChapters.length > 0 || newItems.length > 0;
}
