#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import http from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import {
  addChapterRow,
  addItemRow,
  addSubjectRow,
  ensureSubjects,
  findChapter,
  findSubject,
  overview,
  readDesk,
  updateDesk,
  writeDesk,
} from "../src/server/desk-store";
import type { ItemPayload, ItemType } from "../src/types";
import { contentBrief, generateWithModel, parseJsonObject, type ContentKind } from "./generate";
import { handleOAuthRoute, requestOrigin, resolveRemoteConfig, sendUnauthorized, verifyMcpAuth, type RemoteMcpConfig } from "./oauth";
import { listProjectFiles, projectStatus, readProjectFile, writeProjectFile } from "./project";
import { registerDeskControlTools } from "./tools";
import { MCP_SYSTEM_INSTRUCTIONS } from "../src/writing";

function text(data: unknown) {
  return { content: [{ type: "text" as const, text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }] };
}

function payloadFor(type: ItemType, body: Record<string, unknown>): ItemPayload {
  if (type === "note") return { markdown: String(body.markdown ?? body.body ?? "") };
  if (type === "topic") return { detail: String(body.detail ?? body.body ?? body.markdown ?? "") };
  if (type === "formula") return { expression: String(body.expression ?? ""), meaning: String(body.meaning ?? "") };
  if (type === "link") return { url: String(body.url ?? ""), note: String(body.note ?? "") };
  if (type === "flash") return { front: String(body.front ?? ""), back: String(body.back ?? "") };
  if (type === "quiz") {
    return {
      kind: body.kind === "short" ? "short" : "mcq",
      prompt: String(body.prompt ?? ""),
      choices: Array.isArray(body.choices) ? body.choices.map(String) : [],
      answer: String(body.answer ?? ""),
    };
  }
  if (type === "problem") return { prompt: String(body.prompt ?? ""), solution: String(body.solution ?? "") };
  if (type === "file") return { fileId: "", filename: "", mime: "", size: 0 };
  return { detail: String(body.detail ?? "") };
}

async function resolveChapter(subject: string, chapter: string) {
  const desk = await readDesk();
  await ensureSubjects(desk.bundle);
  const subjectRow = findSubject(desk.bundle, subject);
  if (!subjectRow) throw new Error(`No subject named ${subject}.`);
  let chapterRow = findChapter(desk.bundle, chapter, subjectRow.id);
  if (!chapterRow) {
    const saved = await updateDesk(async (bundle) => {
      await ensureSubjects(bundle);
      const liveSubject = findSubject(bundle, subject);
      if (!liveSubject) throw new Error(`No subject named ${subject}.`);
      if (!findChapter(bundle, chapter, liveSubject.id)) addChapterRow(bundle, liveSubject.id, chapter);
    });
    chapterRow = findChapter(saved.bundle, chapter, subjectRow.id);
  }
  if (!chapterRow) throw new Error(`No chapter named ${chapter}.`);
  return { subject: subjectRow, chapter: chapterRow };
}

function createServer(opts: { allowFileTools?: boolean } = {}): McpServer {
  const allowFileTools = opts.allowFileTools !== false;
  const server = new McpServer(
    { name: "night-desk", version: "1.0.0" },
    {
      instructions: MCP_SYSTEM_INSTRUCTIONS,
    },
  );

  server.registerTool("desk_overview", {
    description: "Summarise the night study desk: subjects, items, due cards, mistakes, and plan.",
  }, async () => {
    const desk = await readDesk();
    return text({ revision: desk.revision, updatedAt: desk.updatedAt, ...overview(desk.bundle) });
  });

  server.registerTool("list_subjects", {
    description: "List every subject on the desk.",
  }, async () => text((await readDesk()).bundle.subjects));

  server.registerTool("list_chapters", {
    description: "List chapters, optionally for one subject name or id.",
    inputSchema: { subject: z.string().optional() },
  }, async ({ subject }) => {
    const bundle = (await readDesk()).bundle;
    const subjectRow = subject ? findSubject(bundle, subject) : undefined;
    const chapters = subjectRow ? bundle.chapters.filter((row) => row.subjectId === subjectRow.id) : bundle.chapters;
    return text(chapters);
  });

  server.registerTool("list_items", {
    description: "List items in a chapter, or search titles across the desk.",
    inputSchema: {
      subject: z.string().optional(),
      chapter: z.string().optional(),
      query: z.string().optional(),
    },
  }, async ({ subject, chapter, query }) => {
    const bundle = (await readDesk()).bundle;
    let items = bundle.items;
    if (subject && chapter) {
      const subjectRow = findSubject(bundle, subject);
      const chapterRow = subjectRow ? findChapter(bundle, chapter, subjectRow.id) : undefined;
      items = chapterRow ? items.filter((item) => item.chapterId === chapterRow.id) : [];
    }
    if (query) {
      const needle = query.toLowerCase();
      items = items.filter((item) => `${item.title} ${JSON.stringify(item.payload)}`.toLowerCase().includes(needle));
    }
    return text(items.slice(0, 80).map((item) => ({ id: item.id, title: item.title, type: item.type, chapterId: item.chapterId, done: item.done })));
  });

  server.registerTool("get_item", {
    description: "Read one item, including its full note, quiz, card, or problem body.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const item = (await readDesk()).bundle.items.find((row) => row.id === id);
    if (!item) throw new Error("Item not found.");
    return text(item);
  });

  server.registerTool("create_subject", {
    description: "Create a subject on the desk.",
    inputSchema: { name: z.string() },
  }, async ({ name }) => {
    const saved = await updateDesk((bundle) => {
      addSubjectRow(bundle, name);
    });
    return text({ revision: saved.revision, subject: findSubject(saved.bundle, name) });
  });

  server.registerTool("create_chapter", {
    description: "Create a chapter under a subject. Creates the subject if needed.",
    inputSchema: { subject: z.string(), name: z.string() },
  }, async ({ subject, name }) => {
    const saved = await updateDesk(async (bundle) => {
      await ensureSubjects(bundle);
      const subjectRow = findSubject(bundle, subject) ?? addSubjectRow(bundle, subject);
      addChapterRow(bundle, subjectRow.id, name);
    });
    return text({ revision: saved.revision, chapter: findChapter(saved.bundle, name) });
  });

  server.registerTool("create_item", {
    description: "Create a note, topic, formula, flashcard, quiz, problem, or link. Pass the body fields for that type.",
    inputSchema: {
      subject: z.string(),
      chapter: z.string(),
      type: z.enum(["note", "topic", "formula", "flash", "quiz", "problem", "link"]),
      title: z.string(),
      markdown: z.string().optional(),
      detail: z.string().optional(),
      expression: z.string().optional(),
      meaning: z.string().optional(),
      front: z.string().optional(),
      back: z.string().optional(),
      prompt: z.string().optional(),
      choices: z.array(z.string()).optional(),
      answer: z.string().optional(),
      solution: z.string().optional(),
      url: z.string().optional(),
      note: z.string().optional(),
      kind: z.enum(["mcq", "short"]).optional(),
    },
  }, async (args) => {
    const { chapter } = await resolveChapter(args.subject, args.chapter);
    const saved = await updateDesk((bundle) => {
      addItemRow(bundle, chapter.id, args.type, args.title, payloadFor(args.type, args));
    });
    const item = saved.bundle.items.filter((row) => row.chapterId === chapter.id).at(-1);
    return text({ revision: saved.revision, item });
  });

  server.registerTool("update_item", {
    description: "Update an item title, done flag, order, chapterId, lang, pairKey, or body fields.",
    inputSchema: {
      id: z.string(),
      title: z.string().optional(),
      done: z.boolean().optional(),
      order: z.number().int().optional(),
      chapterId: z.string().optional(),
      lang: z.enum(["en", "hi"]).optional(),
      pairKey: z.string().optional(),
      kind: z.enum(["mcq", "short"]).optional(),
      markdown: z.string().optional(),
      detail: z.string().optional(),
      expression: z.string().optional(),
      meaning: z.string().optional(),
      front: z.string().optional(),
      back: z.string().optional(),
      prompt: z.string().optional(),
      choices: z.array(z.string()).optional(),
      answer: z.string().optional(),
      solution: z.string().optional(),
      url: z.string().optional(),
      note: z.string().optional(),
    },
  }, async (args) => {
    const saved = await updateDesk((bundle) => {
      const item = bundle.items.find((row) => row.id === args.id);
      if (!item) throw new Error("Item not found.");
      if (args.title !== undefined) item.title = args.title;
      if (typeof args.done === "boolean") item.done = args.done;
      if (typeof args.order === "number") item.order = args.order;
      if (args.chapterId) item.chapterId = args.chapterId;
      if (args.lang) item.lang = args.lang;
      if (args.pairKey !== undefined) item.pairKey = args.pairKey;
      item.payload = { ...item.payload, ...payloadFor(item.type, { ...item.payload, ...args }) };
      item.updatedAt = Date.now();
    });
    return text(saved.bundle.items.find((row) => row.id === args.id));
  });

  server.registerTool("delete_item", {
    description: "Delete one item and its associated reviews/marks/stats from the desk.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.items = bundle.items.filter((row) => row.id !== id);
      bundle.reviews = bundle.reviews.filter((row) => row.itemId !== id);
      bundle.marks = (bundle.marks ?? []).filter((row) => row.itemId !== id);
      bundle.topicReviews = (bundle.topicReviews ?? []).filter((row) => row.itemId !== id);
      bundle.stats = bundle.stats.filter((row) => row.itemId !== id);
    });
    return text({ revision: saved.revision, deleted: id });
  });

  server.registerTool("delete_chapter", {
    description: "Delete a chapter and its items.",
    inputSchema: { subject: z.string(), chapter: z.string() },
  }, async ({ subject, chapter }) => {
    const saved = await updateDesk((bundle) => {
      const subjectRow = findSubject(bundle, subject);
      const chapterRow = subjectRow ? findChapter(bundle, chapter, subjectRow.id) : undefined;
      if (!chapterRow) throw new Error("Chapter not found.");
      const ids = new Set(bundle.items.filter((item) => item.chapterId === chapterRow.id).map((item) => item.id));
      bundle.items = bundle.items.filter((item) => item.chapterId !== chapterRow.id);
      bundle.reviews = bundle.reviews.filter((review) => !ids.has(review.itemId));
      bundle.chapters = bundle.chapters.filter((row) => row.id !== chapterRow.id);
    });
    return text({ revision: saved.revision, deleted: chapter });
  });

  server.registerTool("add_plan_block", {
    description: "Add a timetable block. day is 0 for Monday through 6 for Sunday.",
    inputSchema: {
      day: z.number().int().min(0).max(6),
      start: z.string(),
      end: z.string(),
      title: z.string(),
      subject: z.string().optional(),
      kind: z.enum(["study", "revision", "duck"]).optional(),
    },
  }, async (args) => {
    const saved = await updateDesk((bundle) => {
      const subject = args.subject ? findSubject(bundle, args.subject) : undefined;
      bundle.plan.push({
        id: crypto.randomUUID(),
        day: args.day,
        start: args.start,
        end: args.end,
        title: args.title,
        subjectId: subject?.id ?? "",
        kind: args.kind ?? "study",
      });
    });
    return text({ revision: saved.revision, plan: saved.bundle.plan });
  });

  server.registerTool("list_plan", {
    description: "List timetable blocks.",
  }, async () => text((await readDesk()).bundle.plan));

  server.registerTool("add_mistake", {
    description: "Add an open mistake to the error log.",
    inputSchema: {
      title: z.string(),
      note: z.string().optional(),
      itemId: z.string().optional(),
      given: z.string().optional(),
      expected: z.string().optional(),
    },
  }, async ({ title, note, itemId, given, expected }) => {
    const id = randomUUID();
    const saved = await updateDesk((bundle) => {
      bundle.mistakes = bundle.mistakes ?? [];
      bundle.mistakes.push({
        id,
        itemId: itemId ?? "",
        title,
        given: given ?? "",
        expected: expected ?? "",
        note: note ?? "",
        createdAt: Date.now(),
        resolved: false,
      });
    });
    return text({ revision: saved.revision, id });
  });

  server.registerTool("list_mistakes", {
    description: "List mistakes from the error log (defaults to open only).",
    inputSchema: { includeResolved: z.boolean().optional() },
  }, async ({ includeResolved }) => {
    const all = (await readDesk()).bundle.mistakes ?? [];
    return text(includeResolved ? all : all.filter((row) => !row.resolved));
  });

  server.registerTool("next_unfinished_topic", {
    description: "Find the next unfinished index topic in syllabus order, optionally filtered by subject name.",
    inputSchema: { subject: z.string().optional() },
  }, async ({ subject }) => {
    const bundle = (await readDesk()).bundle;
    const subjects = [...bundle.subjects].sort((a, b) => a.order - b.order);
    const targetSubjects = subject ? subjects.filter((s) => s.id === subject || s.name.toLowerCase() === subject.trim().toLowerCase()) : subjects;
    const marks = new Map((bundle.marks ?? []).map((m) => [m.itemId, m.confidence]));
    for (const s of targetSubjects) {
      const chapters = bundle.chapters.filter((c) => c.subjectId === s.id).sort((a, b) => a.order - b.order);
      for (const c of chapters) {
        const items = bundle.items.filter((i) => i.chapterId === c.id).sort((a, b) => a.order - b.order);
        const hit = items.find((row) => row.type === "topic" && !row.lang && (!row.done || marks.get(row.id) !== "solid"));
        if (hit) {
          const existing = items.filter((row) => row.lang && (row.title === hit.title || row.title.startsWith(`${hit.title} `)));
          return text({
            subject: s.name,
            section: c.name,
            chapterId: c.id,
            topicId: hit.id,
            topic: hit.title,
            hasEnglish: existing.some((r) => r.lang === "en"),
            hasHinglish: existing.some((r) => r.lang === "hi"),
          });
        }
      }
    }
    return text({ done: true, message: "No unfinished topic found." });
  });

  server.registerTool("content_brief", {
    description: "Return the full built-in writing brief (first principles, history, parser markers, bilingual parity). Use it to draft content, then save to the desk. Do not paste into chat.",
    inputSchema: {
      subject: z.string(),
      section: z.string().optional(),
      topic: z.string(),
      kind: z.enum(["note", "topic", "formula", "flash", "quiz", "problem", "shelf"]),
      language: z.enum(["en", "hi"]).optional(),
    },
  }, async ({ subject, section, topic, kind, language }) => text(contentBrief(kind, topic, subject, language ?? "en", section ?? "")));

  server.registerTool("generate_content", {
    description: "Generate study content using the built-in night pre-prompt and save it onto the website. Do not paste the generated lesson into the chat. Reply only with one short line.",
    inputSchema: {
      subject: z.string(),
      chapter: z.string(),
      topic: z.string(),
      kind: z.enum(["note", "topic", "formula", "flash", "quiz", "problem", "shelf"]),
      language: z.enum(["en", "hi"]).optional(),
      replaceExisting: z.boolean().optional(),
    },
  }, async ({ subject, chapter, topic, kind, language, replaceExisting }) => {
    const brief = contentBrief(kind, topic, subject, language ?? "en", chapter);
    const generated = await generateWithModel(brief);
    if (!generated) {
      return text({
        mode: "host",
        brief,
        next: "Draft both English and Hinglish privately following this brief, call save_generated_shelf (with replaceExisting: true if upgrading), and reply with ONLY one short line. Do not paste the lesson into the chat.",
      });
    }
    if (kind === "shelf") {
      const pack = parseJsonObject(generated);
      if (!pack) return text({ error: "The model did not return a shelf. Nothing was saved." });
      return saveShelf(subject, chapter, topic, { ...pack, replaceExisting });
    }
    const { chapter: chapterRow } = await resolveChapter(subject, chapter);
    const saved = await updateDesk((bundle) => {
      if (kind === "note") addItemRow(bundle, chapterRow.id, "note", topic, { markdown: generated });
      else if (kind === "topic") addItemRow(bundle, chapterRow.id, "topic", topic, { detail: generated });
      else {
        const parsed = parseJsonObject(generated) ?? {};
        addItemRow(bundle, chapterRow.id, kind, topic, payloadFor(kind, parsed));
      }
    });
    const item = saved.bundle.items.filter((row) => row.chapterId === chapterRow.id).at(-1);
    const siteUrl = (process.env.NIGHT_SITE_URL || "http://localhost:5173").replace(/\/+$/, "");
    return text({
      saved: true,
      subject,
      chapter,
      itemId: item?.id ?? "",
      open: `${siteUrl}/s/${chapterRow.subjectId}/c/${chapterRow.id}`,
      message: "Saved on the night site. Open that chapter. Do not paste the lesson into the chat.",
    });
  });

  server.registerTool("save_generated_shelf", {
    description: "Save a generated English + Hinglish shelf onto the night website. Set replaceExisting: true to remove stale duplicate items while preserving the bare index topic anchor.",
    inputSchema: {
      subject: z.string(),
      chapter: z.string(),
      topic: z.string(),
      note: z.string().optional(),
      topicBody: z.string().optional(),
      formula: z.object({ expression: z.string(), meaning: z.string() }).optional(),
      flashes: z.array(z.object({ front: z.string(), back: z.string() })).optional(),
      quiz: z.object({ prompt: z.string(), choices: z.array(z.string()), answer: z.string() }).optional(),
      problem: z.object({ prompt: z.string(), solution: z.string() }).optional(),
      language: z.enum(["en", "hi"]).optional(),
      english: z.record(z.string(), z.unknown()).optional(),
      hinglish: z.record(z.string(), z.unknown()).optional(),
      replaceExisting: z.boolean().optional(),
    },
  }, async (args) => saveShelf(args.subject, args.chapter, args.topic, args));

  // Built-in reusable MCP prompts so users can trigger the full pre-prompt in one click or short message
  const promptMsg = (content: string) => ({ messages: [{ role: "user" as const, content: { type: "text" as const, text: content } }] });

  server.registerPrompt("generate_lesson", {
    description: "Generate a full first-principles English + Hinglish lesson (with History, visuals, hints, and 5–10 problems) and save it to night.",
    argsSchema: { subject: z.string(), section: z.string(), topic: z.string() },
  }, ({ subject, section, topic }) => promptMsg(`${MCP_SYSTEM_INSTRUCTIONS}\n\nACTION: GENERATE\nSubject: ${subject}\nSection: ${section}\nTopic: ${topic}`));

  server.registerPrompt("next_topic", {
    description: "Find the next unfinished topic in syllabus order and save a full English + Hinglish shelf for it.",
    argsSchema: { subject: z.string().optional() },
  }, ({ subject }) => promptMsg(`${MCP_SYSTEM_INSTRUCTIONS}\n\nACTION: NEXT${subject ? `\nSubject: ${subject}` : ""}`));

  server.registerPrompt("generate_section", {
    description: "Generate and save every topic in a section one by one in English and Hinglish.",
    argsSchema: { subject: z.string(), section: z.string() },
  }, ({ subject, section }) => promptMsg(`${MCP_SYSTEM_INSTRUCTIONS}\n\nACTION: SECTION\nSubject: ${subject}\nSection: ${section}`));

  server.registerPrompt("replace_lesson", {
    description: "Upgrade/replace an existing topic's content with a strictly better English + Hinglish shelf while preserving progress.",
    argsSchema: { subject: z.string(), section: z.string(), topic: z.string(), instructions: z.string().optional() },
  }, ({ subject, section, topic, instructions }) => promptMsg(`${MCP_SYSTEM_INSTRUCTIONS}\n\nACTION: REPLACE\nSubject: ${subject}\nSection: ${section}\nTopic: ${topic}${instructions ? `\nINSTRUCTIONS: ${instructions}` : ""}`));

  server.registerPrompt("edit_content", {
    description: "Surgically edit an existing item/topic via update_item without rewriting unrelated content.",
    argsSchema: { subject: z.string(), section: z.string(), topic: z.string(), instructions: z.string() },
  }, ({ subject, section, topic, instructions }) => promptMsg(`${MCP_SYSTEM_INSTRUCTIONS}\n\nACTION: EDIT\nSubject: ${subject}\nSection: ${section}\nTopic: ${topic}\nINSTRUCTIONS: ${instructions}`));

  server.registerPrompt("delete_content", {
    description: "Delete a specific item or chapter from the desk safely.",
    argsSchema: { subject: z.string(), section: z.string(), target: z.string() },
  }, ({ subject, section, target }) => promptMsg(`${MCP_SYSTEM_INSTRUCTIONS}\n\nACTION: DELETE\nSubject: ${subject}\nSection: ${section}\nTarget: ${target}`));

  server.registerTool("export_desk", {
    description: "Export the full desk bundle.",
  }, async () => text(await readDesk()));

  server.registerTool("import_desk", {
    description: "Replace the desk from a backup bundle JSON string.",
    inputSchema: { bundleJson: z.string() },
  }, async ({ bundleJson }) => {
    const bundle = JSON.parse(bundleJson);
    const saved = await writeDesk(bundle);
    return text({ revision: saved.revision });
  });

  server.registerTool("search", {
    description: "Search study items on the night desk (ChatGPT connector compatible).",
    inputSchema: { query: z.string() },
  }, async ({ query }) => {
    const bundle = (await readDesk()).bundle;
    const siteUrl = (process.env.NIGHT_SITE_URL || "http://localhost:5173").replace(/\/+$/, "");
    const needle = query.trim().toLowerCase();
    const hits = bundle.items
      .filter((item) => !needle || `${item.title} ${JSON.stringify(item.payload)}`.toLowerCase().includes(needle))
      .slice(0, 20)
      .map((item) => ({
        id: item.id,
        title: item.title,
        text: `${item.type} · ${JSON.stringify(item.payload).slice(0, 240)}`,
        url: `${siteUrl}/item/${item.id}`,
      }));
    return text({ results: hits });
  });

  server.registerTool("fetch", {
    description: "Fetch one full study item by id (ChatGPT connector compatible).",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const bundle = (await readDesk()).bundle;
    const siteUrl = (process.env.NIGHT_SITE_URL || "http://localhost:5173").replace(/\/+$/, "");
    const item = bundle.items.find((row) => row.id === id);
    if (!item) return text({ error: "Not found" });
    return text({
      id: item.id,
      title: item.title,
      text: JSON.stringify(item.payload),
      url: `${siteUrl}/item/${item.id}`,
      metadata: { type: item.type, chapterId: item.chapterId, done: item.done, lang: item.lang },
    });
  });

  if (allowFileTools) {
    server.registerTool("project_status", {
      description: "Show whether the night desk server is up and where the MCP HTTP endpoint lives.",
    }, async () => text(await projectStatus()));

    server.registerTool("list_project_files", {
      description: "List project files, skipping secrets, node_modules, and build output.",
      inputSchema: { dir: z.string().optional() },
    }, async ({ dir }) => text(await listProjectFiles(dir ?? ".")));

    server.registerTool("read_project_file", {
      description: "Read a project source file.",
      inputSchema: { path: z.string() },
    }, async ({ path: relative }) => text(await readProjectFile(relative)));

    server.registerTool("write_project_file", {
      description: "Write a project source file. Secrets and dependency folders are blocked.",
      inputSchema: { path: z.string(), contents: z.string() },
    }, async ({ path: relative, contents }) => text({ wrote: await writeProjectFile(relative, contents) }));
  }

  registerDeskControlTools(server);

  return server;
}

function writePack(
  bundle: Parameters<typeof addItemRow>[0],
  chapterId: string,
  topic: string,
  pack: Record<string, unknown>,
  lang: "en" | "hi",
  pairBase: string,
) {
  const add = (type: ItemType, title: string, payload: ItemPayload, suffix: string) => {
    const pairKey = `${pairBase}:${suffix}`;
    const existing = bundle.items.find((row) => row.pairKey === pairKey && row.lang === lang);
    if (existing) {
      existing.title = title;
      existing.payload = payload;
      existing.updatedAt = Date.now();
      return existing;
    }
    const item = addItemRow(bundle, chapterId, type, title, payload);
    item.lang = lang;
    item.pairKey = pairKey;
    return item;
  };
  const note = typeof pack.note === "string" ? pack.note : "";
  const topicBody = typeof pack.topicBody === "string" ? pack.topicBody : typeof pack.topic === "string" ? pack.topic : note;
  if (note) add("note", topic, { markdown: note }, "note");
  if (topicBody) add("topic", topic, { detail: topicBody }, "topic");
  if (lang === "en" && topicBody) {
    const indexTopic = bundle.items.find(
      (row) => row.chapterId === chapterId && row.type === "topic" && !row.lang && row.title === topic,
    );
    if (indexTopic) {
      indexTopic.payload = { detail: topicBody };
      indexTopic.updatedAt = Date.now();
    }
  }
  const formula = pack.formula as { expression?: string; meaning?: string } | undefined;
  if (formula?.expression) add("formula", `${topic} formula`, { expression: formula.expression, meaning: formula.meaning ?? "" }, "formula");
  const flashes = Array.isArray(pack.flashes) ? (pack.flashes as { front: string; back: string }[]) : [];
  flashes.forEach((flash, index) => add("flash", `${topic} card`, { front: flash.front, back: flash.back }, `flash-${index}`));
  const quiz = pack.quiz as { prompt?: string; choices?: string[]; answer?: string } | undefined;
  if (quiz?.prompt) {
    add("quiz", `${topic} quiz`, { kind: "mcq", prompt: quiz.prompt, choices: quiz.choices ?? [], answer: quiz.answer ?? "" }, "quiz");
  }
  const problem = pack.problem as { prompt?: string; solution?: string } | undefined;
  if (problem?.prompt) add("problem", `${topic} problem`, { prompt: problem.prompt, solution: problem.solution ?? "" }, "problem");
}

async function saveShelf(subject: string, chapter: string, topic: string, pack: Record<string, unknown>) {
  const { chapter: chapterRow } = await resolveChapter(subject, chapter);
  const pairBase = `${chapterRow.id}:${topic}`;
  const english = (pack.english as Record<string, unknown> | undefined) ?? pack;
  const hinglish = pack.hinglish as Record<string, unknown> | undefined;
  const replaceExisting = Boolean(pack.replaceExisting);
  const langs: Array<"en" | "hi"> = hinglish ? ["en", "hi"] : [pack.language === "hi" ? "hi" : "en"];
  let removed = 0;

  await updateDesk((bundle) => {
    if (replaceExisting) {
      const langSet = new Set(langs);
      const dropIds = new Set<string>();
      for (const row of bundle.items) {
        if (row.chapterId !== chapterRow.id) continue;
        // Always protect the bare index topic anchor so progress/ratings/links survive replacement
        if (!row.lang) continue;
        if (!langSet.has(row.lang)) continue;
        const matchesPair = Boolean(row.pairKey && row.pairKey.startsWith(`${pairBase}:`));
        const matchesTitle =
          row.title === topic ||
          row.title === `${topic} formula` ||
          row.title === `${topic} card` ||
          row.title === `${topic} quiz` ||
          row.title === `${topic} problem`;
        if (matchesPair || matchesTitle) dropIds.add(row.id);
      }
      if (dropIds.size) {
        removed = dropIds.size;
        bundle.items = bundle.items.filter((row) => !dropIds.has(row.id));
        bundle.reviews = bundle.reviews.filter((review) => !dropIds.has(review.itemId));
      }
    }

    if (hinglish) {
      writePack(bundle, chapterRow.id, topic, english, "en", pairBase);
      writePack(bundle, chapterRow.id, topic, hinglish, "hi", pairBase);
      return;
    }
    const lang = pack.language === "hi" ? "hi" : "en";
    writePack(bundle, chapterRow.id, topic, pack, lang, pairBase);
  });
  const siteUrl = (process.env.NIGHT_SITE_URL || "http://localhost:5173").replace(/\/+$/, "");
  return text({
    saved: true,
    replaced: replaceExisting,
    removedStaleItems: removed,
    subject,
    chapter,
    topic,
    languages: langs,
    open: `${siteUrl}/s/${chapterRow.subjectId}/c/${chapterRow.id}`,
    message: `Saved ${subject} → ${chapter} → ${topic} in ${langs.join(" and ")}. Open that topic on the night site. Do not paste the lesson into the chat.`,
  });
}

async function startStdio() {
  const server = createServer({ allowFileTools: true });
  await server.connect(new StdioServerTransport());
}

async function startHttp() {
  const port = Number(process.env.NIGHT_MCP_PORT || 5174);
  const host = (process.env.NIGHT_MCP_HOST || "127.0.0.1").trim();
  const remoteCfg: RemoteMcpConfig = resolveRemoteConfig();
  const allowFileTools = remoteCfg.enabled ? remoteCfg.allowFileTools : process.env.NIGHT_MCP_ALLOW_FILE_TOOLS !== "0";
  const sessions = new Map<string, StreamableHTTPServerTransport>();

  const httpServer = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-Id");
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, WWW-Authenticate");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const origin = requestOrigin(req, remoteCfg);
    const url = new URL(req.url || "/", origin);
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(
        JSON.stringify({
          ok: true,
          name: "night-desk",
          auth: remoteCfg.mode,
          fileTools: allowFileTools,
        }),
      );
      return;
    }

    // Handle OAuth 2.1 discovery, DCR, consent, token & revocation routes
    if (await handleOAuthRoute(req, res, url, remoteCfg)) return;

    if (url.pathname !== "/mcp") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const authed = await verifyMcpAuth(req, remoteCfg);
    if (!authed) {
      sendUnauthorized(req, res, remoteCfg);
      return;
    }

    const sessionId = req.headers["mcp-session-id"];
    let transport = typeof sessionId === "string" ? sessions.get(sessionId) : undefined;
    if (!transport) {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          sessions.set(id, transport!);
        },
      });
      transport.onclose = () => {
        if (transport?.sessionId) sessions.delete(transport.sessionId);
      };
      const server = createServer({ allowFileTools });
      await server.connect(transport);
    }
    await transport.handleRequest(req, res);
  });

  httpServer.listen(port, host, () => {
    console.error(
      `night MCP HTTP on http://${host}:${port}/mcp (auth=${remoteCfg.mode}, fileTools=${allowFileTools}${remoteCfg.publicUrlOverride ? `, public=${remoteCfg.publicUrlOverride}` : ""})`,
    );
  });
}

const httpMode = process.argv.includes("--http");
if (httpMode) void startHttp();
else void startStdio();
