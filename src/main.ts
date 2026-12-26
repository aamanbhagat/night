import "katex/dist/katex.min.css";
import "./style.css";
import { exportBackup, importBackup } from "./backup";
import { bindControls, closeSelects, selectHtml } from "./controls";
import { importIndexesIfNeeded } from "./indexes";
import { purgeDemoIfPresent } from "./purge-demo";
import {
  addChapter,
  addItem,
  addSubject,
  deleteChapter,
  deleteItem,
  deleteMark,
  deletePlanBlock,
  deleteSubject,
  getChapter,
  getItem,
  getReview,
  getSubject,
  getTopicReview,
  listChapters,
  listItems,
  listSubjects,
  listMistakes,
  listPlan,
  moveChapter,
  saveDuckSession,
  saveTopicReview,
  moveSubject,
  recordQuiz,
  saveChapter,
  saveFile,
  saveItem,
  saveMark,
  saveMistake,
  savePlanBlock,
  saveReview,
  saveSubject,
  seedIfNeeded,
  setMeta,
  touchLastOpened,
} from "./db";
import { renderInline } from "./markdown";
import { runJavaScript, runPython } from "./play";
import { dueRevisions, gradeTopicReview, rememberRating } from "./revision";
import { gradeReview, type Grade } from "./srs";
import { parseHash, renderChrome, go, type Route } from "./shell";
import { mountMarginQuotes } from "./margin-quotes";
import { bindToc } from "./toc";
import { pullDeskIfNewer, pushDesk, startDeskSync } from "./sync";
import {
  formatClock,
  getTimer,
  onTimer,
  pauseTimer,
  resetTimer,
  setDurations,
  startTimer,
} from "./timer";
import type {
  FilePayload,
  FlashPayload,
  FormulaPayload,
  ItemType,
  LinkPayload,
  NotePayload,
  ProblemPayload,
  QuizPayload,
  TopicPayload,
} from "./types";
import type { Confidence, DuckCheck } from "./types";
import { uid, weekdayIndex } from "./util";
import { renderBackup } from "./views/backup";
import { renderToday } from "./views/today";
import { markExam, renderExam } from "./views/exam";
import { importShelfText } from "./import-shelf";
import { indexTopics } from "./shelf";
import { renderChapter } from "./views/chapter";
import { renderHome } from "./views/home";
import { emptyPayload, renderItem } from "./views/item";
import { generateBrief, renderGenerate } from "./views/generate";
import { getLang, setLang, t } from "./i18n";
import { renderDuck, renderDuckResult } from "./views/duck";
import { renderPlan } from "./views/plan";
import { renderRevise } from "./views/revise";
import { PLAY_EXAMPLES, PLAY_SNIPPETS, renderPlay } from "./views/play";
import { markQuizSeen, renderPractice, renderQuiz, renderReview } from "./views/practice";
import { renderSearch } from "./views/search";
import { renderSubject } from "./views/subject";
import { renderTimer } from "./views/timer";

let app!: HTMLDivElement;
let searchQuery = "";
let playLang = "js";
let playCode: Record<string, string> = { ...PLAY_SNIPPETS };
let playHistory: string[] = [];
let playSize = "13";
let rendering = false;
let queued = false;
let livePending = false;

async function pageHtml(route: Route): Promise<string> {
  switch (route.name) {
    case "home":
      return renderHome();
    case "subject":
      return renderSubject(route.id);
    case "chapter":
      return renderChapter(route.subjectId, route.id);
    case "item":
      await touchLastOpened(route.id);
      return renderItem(route.id);
    case "practice":
      return renderPractice();
    case "review":
      return renderReview();
    case "quiz":
      return renderQuiz(route.scope);
    case "exam":
      return renderExam(route.chapterId);
    case "today":
      return renderToday();
    case "plan":
      return renderPlan();
    case "revise":
      return renderRevise();
    case "duck":
      return renderDuck(route.itemId);
    case "timer":
      return renderTimer();
    case "play":
      return renderPlay(playLang);
    case "search":
      return renderSearch(searchQuery);
    case "backup":
      return renderBackup();
    case "generate":
      return renderGenerate();
  }
}

function isEditingDesk(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  if (active.closest("[data-filter-list]")) return false;
  return Boolean(active.closest("textarea, [contenteditable=true], input, select"));
}

let openItem = "";
let lastPath = "";

async function render(keepScroll = false): Promise<void> {
  if (rendering) {
    queued = true;
    return;
  }
  rendering = true;
  const y = window.scrollY;
  if (openItem) sessionStorage.setItem(`night-scroll:${openItem}`, String(y));
  try {
    const route = parseHash();
    lastPath = location.pathname;
    const html = await pageHtml(route);
    app.innerHTML = renderChrome(route, html);
    bind();
    bindControls(app);
    bindFilters();
    bindToc();
    if (route.name === "play") restorePlay();
    document.body.classList.toggle("focus-mode", sessionStorage.getItem("night-focus") === "1");
    if (route.name === "item") {
      openItem = route.id;
      const saved = Number(sessionStorage.getItem(`night-scroll:${route.id}`) || "0");
      window.scrollTo(0, keepScroll ? y : saved);
    } else {
      openItem = "";
      window.scrollTo(0, keepScroll ? y : 0);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    app.innerHTML = `<div class="page"><p class="kicker">// night</p><h1>This page did not open.</h1><p class="sub">${message}</p></div>`;
  } finally {
    rendering = false;
    if (queued) {
      queued = false;
      void render(keepScroll);
    }
  }
}

function restorePlay(): void {
  const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
  const hint = app.querySelector("[data-play-hint]");
  const run = app.querySelector<HTMLButtonElement>("[data-run]");
  if (!editor) return;
  editor.value = playCode[playLang] ?? "";
  editor.style.fontSize = `${playSize}px`;
  syncGutter();
  paintHistory();
  app.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((button) => {
    button.setAttribute("aria-selected", button.dataset.lang === playLang ? "true" : "false");
  });
  if (playLang === "rs") {
    if (run) run.hidden = true;
    if (hint) hint.textContent = "Rust stays in the editor. Copy it and run cargo on your machine.";
  } else if (playLang === "py") {
    if (run) run.hidden = false;
    if (hint) hint.textContent = "Python loads Pyodide on first run. After that it can work offline if the files stayed cached.";
  } else {
    if (run) run.hidden = false;
    if (hint) hint.textContent = "JavaScript runs in a sandboxed frame.";
  }
}

function formValue(form: HTMLFormElement, name: string): string {
  const field = form.elements.namedItem(name);
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) {
    return field.value;
  }
  return "";
}

async function onSubmit(event: Event): Promise<void> {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();

  if (form.matches("[data-add-subject]")) {
    await addSubject(formValue(form, "name"));
    await render();
    return;
  }
  if (form.dataset.addChapter) {
    const chapter = await addChapter(form.dataset.addChapter, formValue(form, "name"));
    go(`/s/${form.dataset.addChapter}/c/${chapter.id}`);
    return;
  }
  if (form.dataset.addItem) {
    const type = formValue(form, "type") as ItemType;
    const item = await addItem(form.dataset.addItem, type, formValue(form, "title"), emptyPayload(type));
    go(`/item/${item.id}`);
    return;
  }
  if (form.dataset.saveItem) {
    await saveItemForm(form, form.dataset.saveItem);
    await render();
    return;
  }
  if (form.matches("[data-add-plan]")) {
    await savePlanBlock({
      id: uid(),
      day: Number(formValue(form, "day")),
      start: formValue(form, "start"),
      end: formValue(form, "end"),
      title: formValue(form, "title").trim(),
      subjectId: formValue(form, "subjectId"),
      kind: (formValue(form, "kind") || "study") as "study" | "revision" | "duck",
    });
    await render();
    return;
  }
  if (form.matches("[data-timer-settings]")) {
    setDurations(Number(formValue(form, "focus")) || 25, Number(formValue(form, "break")) || 5);
    await render();
    return;
  }
  if (form.matches("[data-search]")) {
    searchQuery = formValue(form, "q");
    await render();
    return;
  }
  if (form.dataset.mistakeNote) {
    const mistakes = await listMistakes();
    const mistake = mistakes.find((row) => row.id === form.dataset.mistakeNote);
    if (mistake) {
      mistake.note = formValue(form, "note");
      await saveMistake(mistake);
    }
    await render();
    return;
  }
  if (form.matches("[data-generate]")) {
    await generateShelf(form);
    return;
  }
  if (form.matches("[data-duck]")) {
    await checkDuck(form);
    return;
  }
  if (form.matches("[data-stuck]")) {
    const itemId = formValue(form, "itemId");
    const item = itemId ? await getItem(itemId) : undefined;
    await saveMistake({
      id: uid(),
      itemId,
      title: item?.title ?? "stuck point",
      given: "",
      expected: "",
      note: formValue(form, "note").trim(),
      createdAt: Date.now(),
      resolved: false,
    });
    if (itemId) await rememberRating(itemId, "shaky");
    const box = app.querySelector("[data-duck-result]");
    if (box) box.innerHTML = `<p class="ok">Saved. This point will come back in revision.</p>`;
    return;
  }
  if (form.matches("[data-add-mistake]")) {
    await saveMistake({
      id: uid(),
      itemId: "",
      title: formValue(form, "title").trim(),
      given: "",
      expected: "",
      note: formValue(form, "note").trim(),
      createdAt: Date.now(),
      resolved: false,
    });
    await render();
    return;
  }
  if (form.matches("[data-import]")) {
    const input = form.elements.namedItem("file");
    const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
    const msg = app.querySelector("[data-backup-msg]");
    if (!file) return;
    if (!confirm("Import replaces everything currently in this browser. Continue?")) return;
    try {
      await importBackup(file);
      await seedIfNeeded();
      if (msg) msg.textContent = "Backup imported.";
      go("/");
    } catch (error) {
      if (msg) msg.textContent = String(error);
    }
    return;
  }
  if (form.matches("[data-short-quiz]")) {
    await checkQuiz(formValue(form, "answer"), form);
  }
  if (form.matches("[data-exam-short]")) {
    const answer = formValue(form, "answer").trim();
    const expected = form.dataset.examAnswer ?? "";
    const ok = answer.toLowerCase() === expected.trim().toLowerCase() || expected.toLowerCase().includes(answer.toLowerCase());
    markExam(ok);
    const result = app.querySelector("[data-exam-result]");
    if (result) result.textContent = ok ? "Right." : "Not yet. Read the solution on the topic, then continue.";
    const next = app.querySelector<HTMLButtonElement>("[data-exam-next]");
    if (next) next.hidden = false;
    return;
  }
  if (form.matches("[data-shelf-import]")) {
    const msg = app.querySelector("[data-shelf-msg]");
    const input = form.elements.namedItem("files");
    const files = input instanceof HTMLInputElement ? [...(input.files ?? [])] : [];
    if (!files.length) return;
    try {
      let opened = "";
      for (const file of files) {
        const item = await importShelfText(await file.text(), file.name, {
          subject: formValue(form, "subject"),
          chapter: formValue(form, "chapter"),
          topic: formValue(form, "topic"),
        });
        if (item) opened = item.id;
      }
      if (msg) msg.textContent = "Saved onto the topic.";
      if (opened) go(`/item/${opened}`);
    } catch (error) {
      if (msg) msg.textContent = error instanceof Error ? error.message : String(error);
    }
  }
}

async function saveItemForm(form: HTMLFormElement, id: string): Promise<void> {
  const item = await getItem(id);
  if (!item) return;
  item.updatedAt = Date.now();
  switch (item.type) {
    case "note":
      item.payload = { markdown: formValue(form, "markdown") } satisfies NotePayload;
      break;
    case "formula":
      item.payload = {
        expression: formValue(form, "expression"),
        meaning: formValue(form, "meaning"),
      } satisfies FormulaPayload;
      break;
    case "link":
      item.payload = { url: formValue(form, "url"), note: formValue(form, "note") } satisfies LinkPayload;
      break;
    case "flash":
      item.payload = { front: formValue(form, "front"), back: formValue(form, "back") } satisfies FlashPayload;
      break;
    case "quiz":
      item.payload = {
        kind: formValue(form, "kind") === "short" ? "short" : "mcq",
        prompt: formValue(form, "prompt"),
        choices: formValue(form, "choices")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        answer: formValue(form, "answer").trim(),
      } satisfies QuizPayload;
      break;
    case "problem":
      item.payload = {
        prompt: formValue(form, "prompt"),
        solution: formValue(form, "solution"),
      } satisfies ProblemPayload;
      break;
    case "topic":
      item.payload = { detail: formValue(form, "detail") } satisfies TopicPayload;
      if (item.payload.detail.trim()) item.title = item.payload.detail.trim();
      break;
    case "file": {
      const input = form.elements.namedItem("file");
      const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
      if (file) {
        const fileId = uid();
        await saveFile({ id: fileId, name: file.name, mime: file.type || "application/octet-stream", blob: file });
        item.payload = {
          fileId,
          filename: file.name,
          mime: file.type,
          size: file.size,
        } satisfies FilePayload;
        if (!item.title || item.title === "file") item.title = file.name;
      }
      break;
    }
  }
  await saveItem(item);
}

async function checkQuiz(given: string, from?: Element | null): Promise<void> {
  const scope = from?.closest<HTMLElement>("[data-quiz-box], [data-short-quiz], .shelf-piece, section") ?? app;
  const box = from?.closest<HTMLElement>("[data-quiz-box], [data-short-quiz]") ?? scope.querySelector<HTMLElement>("[data-quiz-box], [data-quiz-item]");
  const result = scope.querySelector("[data-quiz-result]") ?? app.querySelector("[data-quiz-result]");
  const route = parseHash();
  const itemId = box?.dataset.quizItem ?? (route.name === "item" ? route.id : "");
  const item = itemId ? await getItem(itemId) : undefined;
  if (!item || item.type !== "quiz" || !result) return;
  const payload = item.payload as QuizPayload;
  const correct = given.trim().toLowerCase() === payload.answer.trim().toLowerCase();
  await recordQuiz(item.id, correct);
  if (!correct) {
    await saveMistake({
      id: uid(),
      itemId: item.id,
      title: item.title,
      given,
      expected: payload.answer,
      note: "",
      createdAt: Date.now(),
      resolved: false,
    });
  }
  result.className = correct ? "ok" : "bad";
  result.textContent = correct ? "Right." : `Not yet. Answer: ${payload.answer}`;
  const next = app.querySelector<HTMLButtonElement>("[data-next-quiz]");
  if (next) next.hidden = false;
  markQuizSeen(item.id);
}

function bind(): void {
  app.querySelector("[data-timer-jump]")?.addEventListener("click", () => go("/timer"));
}

function bindFilters(): void {
  app.querySelectorAll<HTMLInputElement>("[data-filter-list]").forEach((input) => {
    input.addEventListener("input", () => {
      const query = input.value.trim().toLowerCase();
      const list = input.closest("section")?.querySelector("[data-filter-target]");
      list?.querySelectorAll<HTMLElement>("[data-filter-text]").forEach((row) => {
        row.hidden = Boolean(query) && !(row.dataset.filterText ?? "").includes(query);
      });
    });
  });
  const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
  editor?.addEventListener("input", () => {
    playCode[playLang] = editor.value;
    syncGutter();
  });
  editor?.addEventListener("scroll", () => {
    const gutter = app.querySelector("[data-gutter]");
    if (gutter) gutter.scrollTop = editor.scrollTop;
  });
  editor?.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      app.querySelector<HTMLButtonElement>("[data-run]")?.click();
    }
  });
  app.querySelector<HTMLInputElement>('input[name="example"]')?.addEventListener("change", (event) => {
    const value = (event.target as HTMLInputElement).value;
    const example = PLAY_EXAMPLES[playLang]?.find((row) => row.value === value);
    const box = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    if (example && box) {
      box.value = example.code;
      playCode[playLang] = example.code;
      syncGutter();
    }
  });
  app.querySelector<HTMLInputElement>('input[name="fontsize"]')?.addEventListener("change", (event) => {
    playSize = (event.target as HTMLInputElement).value;
    const box = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    const gutter = app.querySelector<HTMLElement>("[data-gutter]");
    if (box) box.style.fontSize = `${playSize}px`;
    if (gutter) gutter.style.fontSize = `${playSize}px`;
  });
}

function syncGutter(): void {
  const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
  const gutter = app.querySelector("[data-gutter]");
  if (!editor || !gutter) return;
  const lines = editor.value.split("\n").length;
  gutter.textContent = Array.from({ length: lines }, (_, index) => String(index + 1)).join("\n");
}

function paintHistory(): void {
  const list = app.querySelector("[data-history]");
  if (!list) return;
  list.innerHTML = playHistory.length
    ? playHistory
        .map(
          (line, index) =>
            `<li class="row"><span class="num">${String(index + 1).padStart(2, "0")}</span><span>${line}</span></li>`,
        )
        .join("")
    : `<li class="row"><span class="muted">No runs yet.</span></li>`;
}

async function rateItem(itemId: string, confidence: Confidence): Promise<void> {
  const item = await getItem(itemId);
  if (!item) return;
  item.done = confidence === "solid";
  item.updatedAt = Date.now();
  await saveItem(item);
  await saveMark({ itemId, confidence, at: Date.now() });
  await rememberRating(itemId, confidence);
  if (confidence !== "solid") {
    await saveMistake({
      id: uid(),
      itemId,
      title: item.title,
      given: confidence,
      expected: "solid",
      note: "",
      createdAt: Date.now(),
      resolved: false,
    });
  }
  await render();
}

async function onCardClick(event: Event): Promise<void> {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const reveal = target.closest<HTMLButtonElement>("[data-reveal]");
  if (reveal) {
    const box = reveal.closest(".actions")?.nextElementSibling;
    if (box instanceof HTMLElement && box.matches("[data-solution]")) {
      box.hidden = !box.hidden;
      reveal.textContent = box.hidden ? "Reveal solution" : "Hide solution";
    }
    return;
  }

  const lessonReveal = target.closest<HTMLButtonElement>("[data-reveal-lesson]");
  if (lessonReveal?.dataset.revealLesson) {
    const box = app.querySelector<HTMLElement>(`[data-lesson-solution="${lessonReveal.dataset.revealLesson}"]`);
    if (box) {
      box.hidden = !box.hidden;
      lessonReveal.textContent = box.hidden ? "Reveal solution" : "Hide solution";
    }
    return;
  }

  const examChoice = target.closest<HTMLButtonElement>("[data-exam-choice]");
  if (examChoice) {
    const ok = (examChoice.dataset.examChoice ?? "") === (examChoice.dataset.examAnswer ?? "");
    markExam(ok);
    const result = app.querySelector("[data-exam-result]");
    if (result) result.textContent = ok ? "Right." : `Answer: ${examChoice.dataset.examAnswer ?? ""}`;
    const next = app.querySelector<HTMLButtonElement>("[data-exam-next]");
    if (next) next.hidden = false;
    return;
  }

  if (target.closest("[data-reveal-topic]")) {
    const body = app.querySelector<HTMLElement>("[data-topic-body]");
    if (body) body.hidden = false;
    return;
  }

  const method = target.closest<HTMLButtonElement>("[data-method]");
  if (method?.dataset.method) {
    app.querySelectorAll<HTMLButtonElement>("[data-method]").forEach((button) => {
      button.setAttribute("aria-selected", button === method ? "true" : "false");
    });
    app.querySelectorAll<HTMLElement>("[data-method-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.methodPanel !== method.dataset.method;
    });
    return;
  }

  const choice = target.closest<HTMLButtonElement>("[data-choice]");
  if (choice) {
    const given = choice.dataset.choice ?? "";
    const routeNow = parseHash();
    const itemId =
      choice.closest<HTMLElement>("[data-quiz-box]")?.dataset.quizItem ??
      app.querySelector<HTMLElement>("[data-quiz-item]")?.dataset.quizItem ??
      (routeNow.name === "item" ? routeNow.id : "");
    const item = itemId ? await getItem(itemId) : undefined;
    if (!item || item.type !== "quiz") return;
    const payload = item.payload as QuizPayload;
    const correct = given.trim().toLowerCase() === payload.answer.trim().toLowerCase();
    choice.classList.add(correct ? "right" : "wrong");
    await checkQuiz(given, choice);
    return;
  }

  const card = target.closest<HTMLElement>("[data-flash]");
  if (!card) return;
  const route = parseHash();
  const id = card.dataset.flashItem ?? card.dataset.review ?? (route.name === "item" ? route.id : "");
  const item = id ? await getItem(id) : undefined;
  if (!item || item.type !== "flash") return;
  const payload = item.payload as FlashPayload;
  const face = card.querySelector("[data-flash-face]");
  const side = card.querySelector(".side");
  const showingBack = card.dataset.back === "1";
  card.dataset.back = showingBack ? "0" : "1";
  if (face) face.innerHTML = renderInline(showingBack ? payload.front : payload.back);
  if (side) side.textContent = showingBack ? "front · click to flip" : "back · click to flip";
  const grade = app.querySelector<HTMLElement>("[data-grade]");
  if (grade) grade.hidden = false;
}

async function onClick(event: Event): Promise<void> {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest("button");
  if (!button) return;

  if (button.dataset.langUi === "en" || button.dataset.langUi === "hi") {
    setLang(button.dataset.langUi);
    await render();
    return;
  }

  if (button.dataset.examQuestion) {
    const item = await getItem(button.dataset.examQuestion);
    const prompt = app.querySelector("[data-exam-prompt]");
    const field = app.querySelector<HTMLInputElement>("[data-exam-question-field]");
    if (!item || !prompt) return;
    prompt.textContent = "Writing a question…";
    try {
      const response = await fetch("/api/duck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: item.title, mode: "question", context: item.title, language: getLang() }),
      });
      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not write a question.");
      const start = (data.text ?? "").indexOf("{");
      const end = (data.text ?? "").lastIndexOf("}");
      const parsed = start >= 0 ? (JSON.parse((data.text ?? "").slice(start, end + 1)) as { question?: string }) : null;
      const question = parsed?.question || data.text || "Explain this topic.";
      prompt.textContent = question;
      if (field) field.value = question;
    } catch (error) {
      prompt.textContent = error instanceof Error ? error.message : String(error);
    }
    return;
  }
  if (button.dataset.saveBlurt) {
    const missed = app.querySelector<HTMLTextAreaElement>("[data-blurt-missed]")?.value.trim() ?? "";
    const item = await getItem(button.dataset.saveBlurt);
    if (missed && item) {
      await saveMistake({
        id: uid(),
        itemId: item.id,
        title: item.title,
        given: app.querySelector<HTMLTextAreaElement>("[data-blurt]")?.value.trim().slice(0, 180) ?? "",
        expected: "",
        note: missed,
        createdAt: Date.now(),
        resolved: false,
      });
      await rememberRating(item.id, "shaky");
    }
    const box = app.querySelector("[data-duck-result]");
    if (box) box.innerHTML = missed ? `<p class="ok">Gaps saved for revision.</p>` : `<p class="hint">Write what you missed first.</p>`;
    return;
  }
  if (button.dataset.confidence && button.dataset.item) {
    await rateItem(button.dataset.item, button.dataset.confidence as Confidence);
    return;
  }
  if (button.dataset.resolveMistake) {
    const mistakes = await listMistakes();
    const mistake = mistakes.find((row) => row.id === button.dataset.resolveMistake);
    if (mistake) {
      mistake.resolved = true;
      await saveMistake(mistake);
    }
    await render();
    return;
  }
  if (button.dataset.toggleDone) {
    const item = await getItem(button.dataset.toggleDone);
    if (!item) return;
    if (item.type === "topic" && !item.done) {
      go(`/item/${item.id}`);
      return;
    }
    item.done = !item.done;
    item.updatedAt = Date.now();
    await saveItem(item);
    if (!item.done) await deleteMark(item.id);
    if (item.done) {
      const { getMeta } = await import("./db");
      const { todayKey } = await import("./util");
      const days = await getMeta<string[]>("studyDays", []);
      const today = todayKey();
      if (!days.includes(today)) {
        days.push(today);
        await setMeta("studyDays", days);
      }
    }
    await render();
    return;
  }

  if (button.dataset.renameSubject) {
    const subject = await getSubject(button.dataset.renameSubject);
    const name = subject ? prompt("Subject name", subject.name) : null;
    if (subject && name?.trim()) {
      subject.name = name.trim();
      await saveSubject(subject);
      await render();
    }
    return;
  }
  if (button.dataset.deleteSubject) {
    if (!confirm("Delete this subject and every chapter on it?")) return;
    await deleteSubject(button.dataset.deleteSubject);
    go("/");
    return;
  }
  if (button.dataset.moveSubject) {
    await moveSubject(button.dataset.moveSubject, Number(button.dataset.dir) as -1 | 1);
    await render();
    return;
  }
  if (button.dataset.renameChapter) {
    const chapter = await getChapter(button.dataset.renameChapter);
    const name = chapter ? prompt("Chapter name", chapter.name) : null;
    if (chapter && name?.trim()) {
      chapter.name = name.trim();
      await saveChapter(chapter);
      await render();
    }
    return;
  }
  if (button.dataset.deleteChapter) {
    if (!confirm("Delete this chapter and its items?")) return;
    await deleteChapter(button.dataset.deleteChapter);
    go(`/s/${button.dataset.subject}`);
    return;
  }
  if (button.dataset.moveChapter) {
    await moveChapter(button.dataset.moveChapter, Number(button.dataset.dir) as -1 | 1);
    await render();
    return;
  }
  if (button.dataset.renameItem) {
    const item = await getItem(button.dataset.renameItem);
    const name = item ? prompt("Title", item.title) : null;
    if (item && name?.trim()) {
      item.title = name.trim();
      item.updatedAt = Date.now();
      await saveItem(item);
      await render();
    }
    return;
  }
  if (button.dataset.deleteItem) {
    if (!confirm("Delete this item?")) return;
    await deleteItem(button.dataset.deleteItem);
    go(`/s/${button.dataset.subject}/c/${button.dataset.chapter}`);
    return;
  }
  if (button.matches("[data-fill-revision]")) {
    await fillRevisionToday();
    await render();
    return;
  }
  if (button.dataset.reviseGrade && button.dataset.item) {
    const prev = (await getTopicReview(button.dataset.item)) ?? {
      itemId: button.dataset.item,
      due: Date.now(),
      interval: 0,
      reps: 0,
    };
    await saveTopicReview(gradeTopicReview(prev, button.dataset.reviseGrade as "again" | "hard" | "good" | "easy"));
    await render();
    return;
  }
  if (button.dataset.deletePlan) {
    await deletePlanBlock(button.dataset.deletePlan);
    await render();
    return;
  }
  if (button.dataset.gradeCard) {
    const card = app.querySelector<HTMLElement>("[data-review]");
    const id = card?.dataset.review;
    if (!id) return;
    const review = (await getReview(id)) ?? { itemId: id, due: Date.now(), interval: 0, ease: 2.5, reps: 0 };
    await saveReview(gradeReview(review, button.dataset.gradeCard as Grade));
    await render();
    return;
  }
  if (button.dataset.nextQuiz) {
    await render();
    return;
  }
  if (button.matches("[data-exam-next]")) {
    await render();
    return;
  }
  if (button.matches("[data-focus-mode]")) {
    const on = sessionStorage.getItem("night-focus") === "1";
    sessionStorage.setItem("night-focus", on ? "0" : "1");
    document.body.classList.toggle("focus-mode", !on);
    return;
  }
  if (button.dataset.problemMiss && button.dataset.topic) {
    const item = await getItem(button.dataset.topic);
    await saveMistake({
      id: uid(),
      itemId: button.dataset.topic,
      title: `${item?.title ?? "topic"} · ${button.dataset.title ?? "problem"}`,
      given: "",
      expected: "",
      note: "Missed a lesson problem.",
      createdAt: Date.now(),
      resolved: false,
    });
    await rememberRating(button.dataset.topic, "shaky");
    const box = button.closest(".lesson-problem")?.querySelector<HTMLElement>("[data-lesson-solution]");
    if (box) box.hidden = false;
    button.textContent = "saved for revision";
    return;
  }
  if (button.dataset.problemGot) {
    button.textContent = "kept";
    return;
  }
  if (button.dataset.lang) {
    const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    if (editor) playCode[playLang] = editor.value;
    playLang = button.dataset.lang;
    await render();
    return;
  }
  if (button.matches("[data-run]")) {
    const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    const output = app.querySelector("[data-console]");
    const runtime = app.querySelector("[data-runtime]");
    const stdin = app.querySelector<HTMLTextAreaElement>("[data-stdin]");
    if (!editor || !output) return;
    playCode[playLang] = editor.value;
    if (playLang === "rs") {
      output.textContent = "Rust does not run in this page.";
      return;
    }
    output.textContent = playLang === "py" ? "loading python…" : "running…";
    const started = performance.now();
    const text =
      playLang === "py" ? await runPython(editor.value, stdin?.value ?? "") : await runJavaScript(editor.value);
    const ms = Math.round(performance.now() - started);
    output.textContent = text;
    if (runtime) runtime.textContent = `${ms} ms`;
    playHistory.unshift(`${playLang} · ${ms} ms · ${text.split("\n")[0] ?? ""}`);
    playHistory = playHistory.slice(0, 8);
    paintHistory();
    return;
  }
  if (button.matches("[data-copy-code]")) {
    const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    if (editor) await navigator.clipboard.writeText(editor.value);
    return;
  }
  if (button.matches("[data-save-snippet]")) {
    const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    if (!editor) return;
    const saved = JSON.parse(localStorage.getItem("night-snippets") || "[]") as { lang: string; code: string }[];
    saved.unshift({ lang: playLang, code: editor.value });
    localStorage.setItem("night-snippets", JSON.stringify(saved.slice(0, 20)));
    const hint = app.querySelector("[data-play-hint]");
    if (hint) hint.textContent = "Snippet saved in this browser.";
    return;
  }
  if (button.matches("[data-reset-code]")) {
    const editor = app.querySelector<HTMLTextAreaElement>("[data-editor]");
    const code = PLAY_SNIPPETS[playLang] ?? "";
    if (editor) editor.value = code;
    playCode[playLang] = code;
    syncGutter();
    return;
  }
  if (button.matches("[data-clear-console]")) {
    const output = app.querySelector("[data-console]");
    if (output) output.textContent = "ready";
    return;
  }
  if (button.matches("[data-timer-toggle]")) {
    if (getTimer().running) pauseTimer();
    else startTimer();
    refreshTimerChrome();
    return;
  }
  if (button.matches("[data-timer-reset]")) {
    resetTimer();
    refreshTimerChrome();
    if (parseHash().name === "timer") await render();
    return;
  }
  if (button.matches("[data-export]")) {
    await exportBackup();
  }
}

function refreshTimerChrome(): void {
  const timer = getTimer();
  const clock = app.querySelector("[data-clock]");
  if (clock) clock.textContent = formatClock(timer.remaining);
  const toggle = app.querySelector("[data-timer-toggle]");
  if (toggle) toggle.textContent = timer.running ? "Pause" : "Start";
  const bar = app.querySelector("#tickbar");
  if (bar) {
    bar.classList.toggle("on", timer.running);
    const label = bar.querySelector("span");
    if (label) label.textContent = `${timer.mode} · ${formatClock(timer.remaining)}`;
  }
}

function parseDuck(text: string): DuckCheck | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1)) as Partial<DuckCheck>;
    return {
      score: Number(data.score) || 0,
      verdict: String(data.verdict ?? ""),
      errors: Array.isArray(data.errors) ? data.errors.map(String) : [],
      missed: Array.isArray(data.missed) ? data.missed.map(String) : [],
      problems: Array.isArray(data.problems) ? data.problems.map(String) : [],
      strengths: Array.isArray(data.strengths) ? data.strengths.map(String) : [],
      next: String(data.next ?? ""),
    };
  } catch {
    return null;
  }
}

async function generateShelf(form: HTMLFormElement): Promise<void> {
  const box = app.querySelector("[data-generate-result]");
  const topic = formValue(form, "topic").trim();
  const subjectId = formValue(form, "subjectId");
  const language = formValue(form, "language") === "hi" ? "hi" : "en";
  if (!topic) {
    if (box) box.innerHTML = `<p class="bad">${t("needTopic")}</p>`;
    return;
  }
  const subjects = await listSubjects();
  const subject = subjects.find((row) => row.id === subjectId);
  if (!subject) return;
  if (box) box.innerHTML = `<p class="hint">${t("generating")}</p>`;
  const brief = generateBrief(subject.name, topic, language);
  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: subject.name, topic, language }),
    });
    const data = (await response.json()) as { text?: string; brief?: string; error?: string };
    if (!response.ok || !data.text) {
      if (box) {
        box.innerHTML = `<p class="hint">${t("checkerMissing")}</p>`;
      }
      return;
    }
    const start = data.text.indexOf("{");
    const end = data.text.lastIndexOf("}");
    const pack = JSON.parse(data.text.slice(start, end + 1)) as {
      note?: string;
      flashes?: { front: string; back: string }[];
      quiz?: { prompt: string; choices: string[]; answer: string };
      problem?: { prompt: string; solution: string };
      methods?: Record<string, string>;
    };
    const chapterName = `${language === "hi" ? "hinglish" : "english"} · ${topic}`.slice(0, 80);
    const chapter = await addChapter(subject.id, chapterName);
    const methodNote = pack.methods
      ? `\n\n## Study methods\n\n- duck: ${pack.methods.duck ?? ""}\n- blurt: ${pack.methods.blurt ?? ""}\n- feynman: ${pack.methods.feynman ?? ""}\n- exam: ${pack.methods.exam ?? ""}\n- stuck: ${pack.methods.stuck ?? ""}`
      : "";
    await addItem(chapter.id, "note", topic, { markdown: `${pack.note ?? ""}${methodNote}` });
    for (const flash of pack.flashes ?? []) {
      await addItem(chapter.id, "flash", `${topic} card`, { front: flash.front, back: flash.back });
    }
    if (pack.quiz) {
      await addItem(chapter.id, "quiz", `${topic} quiz`, {
        kind: "mcq",
        prompt: pack.quiz.prompt,
        choices: pack.quiz.choices ?? [],
        answer: pack.quiz.answer,
      });
    }
    if (pack.problem) {
      await addItem(chapter.id, "problem", `${topic} problem`, {
        prompt: pack.problem.prompt,
        solution: pack.problem.solution,
      });
    }
    const opened = (await listItems(chapter.id)).find((row) => row.type === "note") ?? (await listItems(chapter.id))[0];
    go(opened ? `/item/${opened.id}` : `/s/${subject.id}/c/${chapter.id}`);
  } catch (error) {
    if (box) box.innerHTML = `<p class="bad">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function checkDuck(form: HTMLFormElement): Promise<void> {
  const resultBox = app.querySelector("[data-duck-result]");
  const itemId = formValue(form, "itemId");
  const item = itemId ? await getItem(itemId) : undefined;
  const topic = formValue(form, "topic").trim() || item?.title || "";
  const answer = formValue(form, "answer").trim();
  if (resultBox) resultBox.innerHTML = `<p class="hint">Checking the explanation…</p>`;
  try {
    const response = await fetch("/api/duck", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        answer,
        context: item ? item.title : "",
        mode: formValue(form, "mode") || "duck",
        question: formValue(form, "question"),
        language: getLang(),
      }),
    });
    const data = (await response.json()) as { text?: string; error?: string };
    if (!response.ok) throw new Error(data.error || "Checker failed.");
    const parsed = parseDuck(data.text ?? "");
    await saveDuckSession({
      id: uid(),
      itemId,
      topic,
      answer,
      createdAt: Date.now(),
      result: parsed,
      raw: data.text ?? "",
    });
    if (parsed && itemId && parsed.score < 7) {
      await rememberRating(itemId, parsed.score < 4 ? "guessed" : "shaky");
      await saveMistake({
        id: uid(),
        itemId,
        title: topic,
        given: answer.slice(0, 180),
        expected: parsed.next,
        note: parsed.errors[0] || parsed.missed[0] || parsed.verdict,
        createdAt: Date.now(),
        resolved: false,
      });
    } else if (parsed && itemId && parsed.score >= 7) {
      await rememberRating(itemId, "solid");
    }
    if (resultBox) {
      resultBox.innerHTML = parsed
        ? renderDuckResult(parsed)
        : `<div class="panel"><div class="body prose"><p>${(data.text ?? "").replaceAll("<", "&lt;")}</p></div></div>`;
    }
  } catch (error) {
    if (resultBox) resultBox.innerHTML = `<p class="bad">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function fillRevisionToday(): Promise<void> {
  const due = await dueRevisions();
  const day = weekdayIndex();
  const blocks = (await listPlan()).filter((block) => block.day === day);
  let cursor = 18 * 60;
  const taken = blocks.map((block) => {
    const [sh, sm] = block.start.split(":").map(Number);
    const [eh, em] = block.end.split(":").map(Number);
    return { start: sh * 60 + sm, end: eh * 60 + em };
  });
  const free = (start: number) => !taken.some((slot) => start < slot.end && start + 25 > slot.start);
  for (const row of due.slice(0, 4)) {
    while (cursor < 22 * 60 && !free(cursor)) cursor += 15;
    if (cursor >= 22 * 60) break;
    const start = `${String(Math.floor(cursor / 60)).padStart(2, "0")}:${String(cursor % 60).padStart(2, "0")}`;
    const endMin = cursor + 25;
    const end = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
    await savePlanBlock({
      id: uid(),
      day,
      start,
      end,
      title: `revise · ${row.item.title}`.slice(0, 80),
      subjectId: "",
      kind: "revision",
    });
    taken.push({ start: cursor, end: endMin });
    cursor = endMin + 5;
  }
}

async function nextTopicInChapter(): Promise<void> {
  const route = parseHash();
  if (route.name !== "item") return;
  const item = await getItem(route.id);
  if (!item) return;
  const topics = indexTopics(await listItems(item.chapterId));
  const current = topics.findIndex((topic) => topic.id === item.id || item.title.startsWith(topic.title) || topic.title === item.title);
  const next = topics[current + 1] ?? topics[0];
  if (next) go(`/item/${next.id}`);
}

async function boot(): Promise<void> {
  try {
    await seedIfNeeded();
    app.addEventListener("submit", (event) => {
      void onSubmit(event);
    });
    app.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      const href = link?.getAttribute("href");
      if (href && href.startsWith("/") && !href.startsWith("//") && link?.target !== "_blank") {
        event.preventDefault();
        go(href);
      }
      if (href?.startsWith("#") && !href.startsWith("#/")) {
        event.preventDefault();
        const heading = document.getElementById(href.slice(1));
        const panel = document.querySelector<HTMLDetailsElement>("[data-toc]");
        if (panel && link?.closest("[data-toc]") && window.innerWidth < 720) {
          panel.open = false;
          sessionStorage.setItem("night-toc", "0");
        }
        heading?.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState({}, "", `${location.pathname}${href}`);
        window.setTimeout(() => heading?.scrollIntoView({ behavior: "smooth", block: "start" }), 220);
      }
      closeSelects(app, event.target);
      void onCardClick(event);
      void onClick(event);
    });
    window.addEventListener("popstate", () => {
      if (location.pathname === lastPath) return;
      void render();
    });
    window.addEventListener("hashchange", () => {
      if (!location.hash.startsWith("#/")) return;
      history.replaceState({}, "", location.hash.slice(1) || "/");
      void render();
    });
    window.addEventListener("night:navigate", () => {
      void render();
    });
    window.addEventListener("keydown", (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable=true]")) return;
      if (event.key === "f") {
        const on = sessionStorage.getItem("night-focus") === "1";
        sessionStorage.setItem("night-focus", on ? "0" : "1");
        document.body.classList.toggle("focus-mode", !on);
      }
      if (event.key === "t") {
        if (getTimer().running) pauseTimer();
        else startTimer();
        refreshTimerChrome();
      }
      if (event.key === "s") {
        const solid = app.querySelector<HTMLButtonElement>("[data-confidence='solid']");
        solid?.click();
      }
      if (event.key === "r") {
        const solution = app.querySelector<HTMLElement>("[data-solution], [data-lesson-solution]");
        if (solution?.hidden) app.querySelector<HTMLButtonElement>("[data-reveal], [data-reveal-lesson]")?.click();
      }
      if (event.key === "n") {
        void nextTopicInChapter();
      }
    });
    window.setInterval(() => {
      if (parseHash().name !== "exam") return;
      const clock = app.querySelector("[data-exam-clock]");
      if (clock) void renderExam(parseHash().name === "exam" ? (parseHash() as { chapterId: string }).chapterId : "").then((html) => {
        const next = html.match(/data-exam-clock>([^<]+)/);
        if (next && clock) clock.textContent = next[1];
        if (html.includes("Exam finished.")) void render(true);
      });
    }, 1000);
    window.addEventListener("night:desk", () => {
      if (isEditingDesk()) {
        livePending = true;
        return;
      }
      void render(true);
    });
    window.addEventListener("focusout", () => {
      window.setTimeout(() => {
        if (!livePending || isEditingDesk()) return;
        livePending = false;
        void render(true);
      }, 0);
    });
    app.addEventListener("change", (event) => {
      void onDuckSelect(event);
    });
    onTimer(() => {
      if (parseHash().name === "timer" || getTimer().running) refreshTimerChrome();
      if (!getTimer().running && parseHash().name === "timer") {
        refreshTimerChrome();
        void render();
      }
    });
    if (location.hash.startsWith("#/")) {
      history.replaceState({}, "", location.hash.slice(1) || "/");
    }
    await render();
    void (async () => {
      const pulled = await pullDeskIfNewer();
      const imported = await importIndexesIfNeeded();
      const purged = await purgeDemoIfPresent();
      if (imported || purged) await pushDesk();
      if (imported || pulled || purged) await render();
      startDeskSync(() => {
        if (isEditingDesk()) {
          livePending = true;
          return;
        }
        void render(true);
      });
    })().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      const main = app.querySelector("#main");
      if (main && !main.querySelector(".subject-card, h1")) {
        main.innerHTML = `<div class="empty">${message}</div>`;
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    app.innerHTML = `<div class="page"><p class="kicker">// night</p><h1>The desk did not open.</h1><p class="sub">${message}</p><p class="trust">Reload this tab. If it stays stuck, close other night tabs and reload again.</p></div>`;
  }
}

function topicOptions(items: Awaited<ReturnType<typeof listItems>>) {
  return items
    .filter((row) => row.type === "topic" || row.type === "note" || row.type === "problem")
    .map((row) => ({ value: row.id, label: row.title }));
}

function replaceSelect(form: HTMLFormElement, name: string, options: { value: string; label: string }[], selected: string): void {
  const current = form.querySelector(`input[name="${name}"]`)?.closest("[data-select]");
  if (!current) return;
  current.outerHTML = selectHtml(name, options.length ? options : [{ value: "", label: "none" }], selected);
}

async function onDuckSelect(event: Event): Promise<void> {
  const field = event.target;
  if (!(field instanceof HTMLInputElement)) return;
  const form = field.form;
  if (!form?.matches("[data-duck]") || parseHash().name !== "duck") return;
  if (field.name !== "subjectId" && field.name !== "chapterId" && field.name !== "itemId") return;

  if (field.name === "subjectId") {
    const chapters = await listChapters(field.value);
    replaceSelect(
      form,
      "chapterId",
      chapters.map((chapter) => ({ value: chapter.id, label: chapter.name })),
      chapters[0]?.id ?? "",
    );
    const items = chapters[0] ? await listItems(chapters[0].id) : [];
    const topics = topicOptions(items);
    replaceSelect(form, "itemId", topics, topics[0]?.value ?? "");
    const topic = form.elements.namedItem("topic");
    if (topic instanceof HTMLInputElement) topic.value = topics[0]?.label ?? "";
    bindControls(form);
    return;
  }

  if (field.name === "chapterId") {
    const items = field.value ? await listItems(field.value) : [];
    const topics = topicOptions(items);
    replaceSelect(form, "itemId", topics, topics[0]?.value ?? "");
    const topic = form.elements.namedItem("topic");
    if (topic instanceof HTMLInputElement) topic.value = topics[0]?.label ?? "";
    bindControls(form);
    return;
  }

  const item = field.value ? await getItem(field.value) : undefined;
  const topic = form.elements.namedItem("topic");
  if (item && topic instanceof HTMLInputElement) topic.value = item.title;
}

export async function startDesk(): Promise<void> {
  const root = document.querySelector<HTMLDivElement>("#app");
  if (!root) return;
  app = root;
  mountMarginQuotes();
  await boot();
}
