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
import { listProjectFiles, projectStatus, readProjectFile, writeProjectFile } from "./project";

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

function createServer(): McpServer {
  const server = new McpServer(
    { name: "night-desk", version: "1.0.0" },
    {
      instructions:
        "You write study content for the night desk. Always save both English and Hinglish versions onto the website with save_generated_shelf. Write in depth: cover the whole topic and every part of its section so nothing is missing. End each lesson with 5 to 10 problems from easy to super hard, with full solutions. Never paste the lesson, quiz, or explanation into the chat. After saving, reply with one short line naming the subject and chapter, and tell the user to open that chapter on the night site. The language toggle on the site switches the lesson. The site updates itself.",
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
    description: "Update an item title, done flag, or body fields.",
    inputSchema: {
      id: z.string(),
      title: z.string().optional(),
      done: z.boolean().optional(),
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
      if (args.title) item.title = args.title;
      if (typeof args.done === "boolean") item.done = args.done;
      item.payload = { ...item.payload, ...payloadFor(item.type, { ...item.payload, ...args }) };
      item.updatedAt = Date.now();
    });
    return text(saved.bundle.items.find((row) => row.id === args.id));
  });

  server.registerTool("delete_item", {
    description: "Delete one item from the desk.",
    inputSchema: { id: z.string() },
  }, async ({ id }) => {
    const saved = await updateDesk((bundle) => {
      bundle.items = bundle.items.filter((row) => row.id !== id);
      bundle.reviews = bundle.reviews.filter((row) => row.itemId !== id);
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
    inputSchema: { title: z.string(), note: z.string().optional(), itemId: z.string().optional() },
  }, async ({ title, note, itemId }) => {
    const saved = await updateDesk((bundle) => {
      bundle.mistakes = bundle.mistakes ?? [];
      bundle.mistakes.push({
        id: crypto.randomUUID(),
        itemId: itemId ?? "",
        title,
        given: "",
        expected: "",
        note: note ?? "",
        createdAt: Date.now(),
        resolved: false,
      });
    });
    return text({ revision: saved.revision });
  });

  server.registerTool("list_mistakes", {
    description: "List open mistakes.",
  }, async () => text(((await readDesk()).bundle.mistakes ?? []).filter((row) => !row.resolved)));

  server.registerTool("content_brief", {
    description: "Return a private writing brief. Use it to draft content, then save that draft to the desk. Do not paste the brief or the lesson into the chat.",
    inputSchema: {
      subject: z.string(),
      topic: z.string(),
      kind: z.enum(["note", "topic", "formula", "flash", "quiz", "problem", "shelf"]),
      language: z.enum(["en", "hi"]).optional(),
    },
  }, async ({ subject, topic, kind, language }) => text(contentBrief(kind, topic, subject, language ?? "en")));

  server.registerTool("generate_content", {
    description: "Generate study content and save it onto the night website. Do not paste the generated lesson into the chat. Reply only with the saved chapter.",
    inputSchema: {
      subject: z.string(),
      chapter: z.string(),
      topic: z.string(),
      kind: z.enum(["note", "topic", "formula", "flash", "quiz", "problem", "shelf"]),
      language: z.enum(["en", "hi"]).optional(),
    },
  }, async ({ subject, chapter, topic, kind, language }) => {
    const brief = contentBrief(kind, topic, subject, language ?? "en");
    const generated = await generateWithModel(brief);
    if (!generated) {
      return text({
        mode: "host",
        brief,
        next: "Draft the content privately, save it with save_generated_shelf, and tell the user only which chapter was written on the night site. Do not paste the lesson into the chat.",
      });
    }
    if (kind === "shelf") {
      const pack = parseJsonObject(generated);
      if (!pack) return text({ error: "The model did not return a shelf. Nothing was saved." });
      return saveShelf(subject, chapter, topic, pack);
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
    return text({
      saved: true,
      subject,
      chapter,
      itemId: item?.id ?? "",
      open: `http://localhost:5173/s/${chapterRow.subjectId}/c/${chapterRow.id}`,
      message: "Saved on the night site. Open that chapter. Do not paste the lesson into the chat.",
    });
  });

  server.registerTool("save_generated_shelf", {
    description: "Save a generated shelf onto the night website. Call this instead of printing the note, quiz, cards, or problem in the chat.",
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
    },
  }, async (args) => saveShelf(args.subject, args.chapter, args.topic, args));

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
  const saved = await updateDesk((bundle) => {
    if (hinglish) {
      writePack(bundle, chapterRow.id, topic, english, "en", pairBase);
      writePack(bundle, chapterRow.id, topic, hinglish, "hi", pairBase);
      return;
    }
    const lang = pack.language === "hi" ? "hi" : "en";
    writePack(bundle, chapterRow.id, topic, pack, lang, pairBase);
  });
  return text({
    saved: true,
    subject,
    chapter,
    languages: hinglish ? ["en", "hi"] : [pack.language === "hi" ? "hi" : "en"],
    open: `http://localhost:5173/s/${chapterRow.subjectId}/c/${chapterRow.id}`,
    message: "Saved on the night site in the requested languages. Open that chapter and use the language toggle. Do not paste the lesson into the chat.",
  });
}

async function startStdio() {
  const server = createServer();
  await server.connect(new StdioServerTransport());
}

async function startHttp() {
  const port = Number(process.env.NIGHT_MCP_PORT || 5174);
  const sessions = new Map<string, StreamableHTTPServerTransport>();

  const httpServer = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Mcp-Session-Id, Last-Event-Id");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, name: "night-desk" }));
      return;
    }
    if (url.pathname !== "/mcp") {
      res.writeHead(404);
      res.end("Not found");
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
      const server = createServer();
      await server.connect(transport);
    }
    await transport.handleRequest(req, res);
  });

  httpServer.listen(port, "127.0.0.1", () => {
    console.error(`night MCP HTTP on http://127.0.0.1:${port}/mcp`);
  });
}

const httpMode = process.argv.includes("--http");
if (httpMode) void startHttp();
else void startStdio();
