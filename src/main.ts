import "katex/dist/katex.min.css";
import "./style.css";
import { exportBackup, importBackup } from "./backup";
import { bindControls, closeSelects, selectHtml } from "./controls";
import { computeHinglishCoverage } from "./coverage";
import {
  addChapter,
  addItem,
  addReviewLog,
  addSubject,
  deleteChapter,
  deleteItem,
  deleteMark,
  deletePlanBlock,
  deleteSnippet,
  deleteSubject,
  getAttempt,
  getChapter,
  getDuckSession,
  getItem,
  getReview,
  getSubject,
  getTopicReview,
  listChapters,
  listExamHistory,
  listItems,
  listMistakes,
  listPlan,
  listSnippets,
  listSubjects,
  moveChapter,
  moveSubject,
  recordQuiz,
  saveAttempt,
  saveChapter,
  saveDuckSession,
  saveFile,
  saveItem,
  saveItemLocalOnly,
  saveMark,
  saveMistake,
  savePlanBlock,
  saveReview,
  saveSnippet,
  saveSubject,
  saveTopicReview,
  seedIfNeeded,
  setMeta,
  touchLastOpened,
} from "./db";
import { bindPlots } from "./diagrams";
import { answerActiveExam, buildMockExam, createExamSession, finalizeExam, getActiveExam, saveActiveExam } from "./exams";
import { exportAnkiTsv, exportFlashCsv, exportTimetableIcs } from "./exports";
import { authFetch, clearAuthNotice, getAuthNotice, getCurrentUser, normalizeLocalhost, signInWithGoogle, signOutUser } from "./firebase";
import { getLang, setLang, t } from "./i18n";
import { importIndexesIfNeeded } from "./indexes";
import { importShelfText } from "./import-shelf";
import { renderInline } from "./markdown";
import { mountMarginQuotes } from "./margin-quotes";
import { openPalette } from "./palette";
import { runJavaScript, runPython, runRust } from "./play";
import { purgeDemoIfPresent } from "./purge-demo";
import { dueRevisions, gradeTopicReview, rememberRating } from "./revision";
import type { SearchFilters } from "./search";
import { indexTopics } from "./shelf";
import { go, parseHash, renderChrome, type Route } from "./shell";
import { gradeReview, type Grade } from "./srs";
import { acceptRemoteOnConflict, getSyncConflict, getSyncStatus, keepLocalOnConflict, pushDesk, remoteSharedHasContent, startDeskSync } from "./sync";
import { applyTheme, getTheme, toggleTheme } from "./theme";
import { formatClock, getTimer, onTimer, pauseTimer, resetTimer, setDurations, startTimer } from "./timer";
import { bindToc } from "./toc";
import type {
  Confidence,
  DuckCheck,
  DuckMessage,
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
import { todayKey, uid, weekdayIndex } from "./util";
import { stopVoice, toggleVoice } from "./voice";
import { renderBackup } from "./views/backup";
import { renderChapter } from "./views/chapter";
import { renderCheatsheet } from "./views/cheatsheet";
import { advanceCloze, renderCloze } from "./views/cloze";
import { renderDuck, renderDuckResult } from "./views/duck";
import { renderExam, setLastFinishedExam } from "./views/exam";
import { generateBrief, renderGenerate } from "./views/generate";
import { renderGraph } from "./views/graph";
import { renderHome } from "./views/home";
import { emptyPayload, renderItem } from "./views/item";
import { renderPlan } from "./views/plan";
import { PLAY_EXAMPLES, PLAY_SNIPPETS, renderPlay } from "./views/play";
import { allowExtraCards, markQuizSeen, renderPractice, renderQuiz, renderReview } from "./views/practice";
import { renderRevise } from "./views/revise";
import { renderSearch } from "./views/search";
import { renderStats } from "./views/stats";
import { renderSubject } from "./views/subject";
import { renderTimer } from "./views/timer";
import { renderToday } from "./views/today";

let app!: HTMLDivElement;
let searchQuery = "";
let searchFilters: SearchFilters = {};
let playLang = "js";
let rustBackend: "local" | "playground" = "local";
let playCode: Record<string, string> = { ...PLAY_SNIPPETS };
let playHistory: string[] = [];
let playSize = "13";
let rendering = false;
let queued = false;
let livePending = false;
let batchRunning = false;
const attemptTimers = new Map<string, number>();

async function pageHtml(route: Route): Promise<string> {
  const params = new URLSearchParams(location.search);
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
    case "cloze":
      return renderCloze();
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
      return renderPlay(playLang, rustBackend);
    case "search":
      if (params.has("q") && !searchQuery) searchQuery = params.get("q") || "";
      return renderSearch(searchQuery, searchFilters);
    case "backup":
      return renderBackup();
    case "generate":
      return renderGenerate();
    case "stats":
      return renderStats();
    case "graph":
      return renderGraph(params.get("subject") || "");
    case "cheatsheet":
      return renderCheatsheet(params.get("subject") || "");
  }
}

function isEditingDesk(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  if (active.closest("[data-filter-list]")) return false;
  return Boolean(active.closest("textarea, [contenteditable=true], input, select"));
}

function paintConflictBanner(): void {
  const bar = app.querySelector<HTMLElement>("#conflict-bar");
  const text = app.querySelector("[data-conflict-text]");
  const conflict = getSyncConflict();
  if (!bar) return;
  if (!conflict) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  if (text) text.textContent = `Sync conflict merged (${conflict.count} item${conflict.count === 1 ? "" : "s"} changed both locally and remotely).`;
}

function paintAuthUi(): void {
  const slot = app.querySelector<HTMLElement>("[data-auth-slot]");
  const status = getSyncStatus();
  if (slot) {
    if (status.signedIn) {
      const label = (status.displayName || status.email || "Account").replace(/[<>&"]/g, "");
      const title = (status.email || "").replace(/[<>&"]/g, "");
      slot.innerHTML = `<span class="auth-pill" title="${title}">${label}${status.syncing ? " · …" : ""}</span><button type="button" class="mini" data-google-signout>Sign out</button>`;
    } else {
      slot.innerHTML = `<button type="button" class="mini" data-google-signin>Sign in</button>`;
    }
  }
  const bar = app.querySelector<HTMLElement>("#auth-bar");
  const text = app.querySelector<HTMLElement>("[data-auth-text]");
  const actions = app.querySelector<HTMLElement>("[data-auth-actions]");
  if (!bar || !text || !actions) return;
  const notice = getAuthNotice();
  if (notice) {
    bar.hidden = false;
    text.textContent = notice.message;
    actions.innerHTML = notice.openInBrowserUrl
      ? `<a class="mini" href="${notice.openInBrowserUrl.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer">Open in Browser to Sign In</a><button type="button" class="mini" data-auth-dismiss>Dismiss</button>`
      : `<button type="button" class="mini" data-auth-dismiss>Dismiss</button>`;
    return;
  }
  if (status.error) {
    bar.hidden = false;
    text.textContent = status.error;
    actions.innerHTML = `<button type="button" class="mini" data-retry-sync>Retry sync</button>`;
    return;
  }
  bar.hidden = true;
}

async function ensureSignedIn(): Promise<boolean> {
  if (getCurrentUser()) return true;
  const user = await signInWithGoogle();
  paintAuthUi();
  return Boolean(user);
}

let openItem = "";
let lastPath = "";

async function render(keepScroll = false): Promise<void> {
  if (rendering) {
    queued = true;
    return;
  }
  rendering = true;
  stopVoice();
  const y = window.scrollY;
  if (openItem) sessionStorage.setItem(`night-scroll:${openItem}`, String(y));
  try {
    const route = parseHash();
    lastPath = `${location.pathname}${location.search}`;
    const html = await pageHtml(route);
    app.innerHTML = renderChrome(route, html);
    bind();
    bindControls(app);
    bindFilters();
    bindToc();
    bindPlots(app);
    paintConflictBanner();
    paintAuthUi();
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
  if (run) run.hidden = false;
  if (playLang === "rs") {
    if (hint) hint.textContent = "Rust compiles via local rustc when available, with play.rust-lang.org fallback.";
  } else if (playLang === "py") {
    if (hint) hint.textContent = "Python loads Pyodide on first run. After that it can work offline if the files stayed cached.";
  } else {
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
    if (!(await ensureSignedIn())) return;
    await addSubject(formValue(form, "name"));
    await render();
    return;
  }
  if (form.dataset.addChapter) {
    if (!(await ensureSignedIn())) return;
    const chapter = await addChapter(form.dataset.addChapter, formValue(form, "name"));
    go(`/s/${form.dataset.addChapter}/c/${chapter.id}`);
    return;
  }
  if (form.dataset.addItem) {
    if (!(await ensureSignedIn())) return;
    const type = formValue(form, "type") as ItemType;
    const item = await addItem(form.dataset.addItem, type, formValue(form, "title"), emptyPayload(type));
    go(`/item/${item.id}`);
    return;
  }
  if (form.dataset.saveItem) {
    if (!(await ensureSignedIn())) return;
    await saveItemForm(form, form.dataset.saveItem);
    await render();
    return;
  }
  if (form.matches("[data-add-plan]")) {
    if (!(await ensureSignedIn())) return;
    await savePlanBlock({
      id: uid(),
      day: Number(formValue(form, "day")),
      start: formValue(form, "start"),
      end: formValue(form, "end"),
      title: formValue(form, "title").trim(),
      subjectId: formValue(form, "subjectId"),
      kind: (formValue(form, "kind") || "study") as "study" | "revision" | "duck",
      updatedAt: Date.now(),
    });
    await render();
    return;
  }
  if (form.matches("[data-timer-settings]")) {
    setDurations(Number(formValue(form, "focus")) || 25, Number(formValue(form, "break")) || 5);
    await render();
    return;
  }
  if (form.matches("[data-save-caps]")) {
    await setMeta("dailyCaps", {
      cards: Math.max(5, Number(formValue(form, "cards")) || 50),
      topics: Math.max(5, Number(formValue(form, "topics")) || 30),
    });
    await render();
    return;
  }
  if (form.matches("[data-search]")) {
    searchQuery = formValue(form, "q");
    searchFilters = {
      subjectId: formValue(form, "subjectId"),
      type: formValue(form, "type"),
      confidence: formValue(form, "confidence"),
      lang: formValue(form, "lang"),
    };
    const qs = searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : "";
    history.replaceState({}, "", `/search${qs}`);
    await render();
    return;
  }
  if (form.matches("[data-build-mock]")) {
    const subjectIds = [...form.querySelectorAll<HTMLInputElement>('input[name="subjectIds"]:checked')].map((el) => el.value);
    const count = Math.max(1, Number(formValue(form, "count")) || 10);
    const minutes = Math.max(2, Number(formValue(form, "minutes")) || 20);
    const includeProblems = Boolean(form.querySelector<HTMLInputElement>('input[name="includeProblems"]')?.checked);
    const exam = await buildMockExam({ subjectIds, chapterIds: [], count, minutes, includeProblems });
    if (!exam) {
      alert("No quizzes or problems found for that selection.");
      return;
    }
    setLastFinishedExam(null);
    go("/practice/exam/mock");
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
    if (!(await ensureSignedIn())) return;
    await generateShelf(form);
    return;
  }
  if (form.matches("[data-duck]")) {
    await checkDuck(form);
    return;
  }
  if (form.dataset.duckFollowup) {
    await continueDuck(form, form.dataset.duckFollowup);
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
    if (!(await ensureSignedIn())) return;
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
    return;
  }
  if (form.matches("[data-exam-short]")) {
    const answer = formValue(form, "answer").trim();
    const expected = form.dataset.examAnswer ?? "";
    const itemId = form.dataset.examItem ?? "";
    const item = itemId ? await getItem(itemId) : undefined;
    const ok =
      Boolean(answer) &&
      (answer.toLowerCase() === expected.trim().toLowerCase() || expected.toLowerCase().includes(answer.toLowerCase()));
    if (item) {
      const outcome = await answerActiveExam(item, answer, expected, ok);
      if (outcome?.finished) setLastFinishedExam(outcome.finished);
    }
    const result = app.querySelector("[data-exam-result]");
    if (result) {
      result.className = ok ? "ok" : "bad";
      result.textContent = ok ? "Right." : "Not yet. Recorded for weak-topic review.";
    }
    const next = app.querySelector<HTMLButtonElement>("[data-exam-next]");
    if (next) next.hidden = false;
    return;
  }
  if (form.matches("[data-shelf-import]")) {
    if (!(await ensureSignedIn())) return;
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
      if (item.payload.detail.trim()) item.title = item.payload.detail.trim().split("\n")[0].slice(0, 120);
      break;
    case "file": {
      const input = form.elements.namedItem("file");
      const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
      if (file) {
        const fileId = uid();
        await saveFile({ id: fileId, name: file.name, mime: file.type || "application/octet-stream", blob: file, size: file.size });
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
  await addReviewLog({
    id: uid(),
    itemId: item.id,
    kind: "quiz",
    grade: correct ? "good" : "again",
    at: Date.now(),
    correct,
  });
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
      list?.querySelectorAll<HTMLElement>(".rm-section").forEach((sec) => {
        const rows = [...sec.querySelectorAll<HTMLElement>("[data-filter-text]")];
        sec.hidden = Boolean(query) && rows.length > 0 && rows.every((r) => r.hidden);
      });
    });
  });

  // Auto-save lesson problem attempts
  app.querySelectorAll<HTMLTextAreaElement>("[data-attempt]").forEach((textarea) => {
    const topicId = textarea.dataset.attemptTopic ?? "";
    const idx = Number(textarea.dataset.attemptIndex ?? "0");
    if (!topicId) return;
    const key = `${topicId}:${idx}`;
    textarea.addEventListener("input", () => {
      const prev = attemptTimers.get(key);
      if (prev) window.clearTimeout(prev);
      const timer = window.setTimeout(() => {
        void (async () => {
          const existing = await getAttempt(key);
          await saveAttempt({
            key,
            itemId: topicId,
            problemIndex: idx,
            text: textarea.value,
            status: existing?.status ?? "open",
            feedback: existing?.feedback ?? null,
            updatedAt: Date.now(),
          });
        })();
      }, 350);
      attemptTimers.set(key, timer);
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
  app.querySelector<HTMLInputElement>('input[name="rustBackend"]')?.addEventListener("change", (event) => {
    rustBackend = (event.target as HTMLInputElement).value === "playground" ? "playground" : "local";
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
  await saveItemLocalOnly(item);
  await saveMark({ itemId, confidence, at: Date.now() });
  await rememberRating(itemId, confidence);
  await addReviewLog({
    id: uid(),
    itemId,
    kind: "topic",
    grade: confidence === "solid" ? "good" : confidence === "shaky" ? "hard" : "again",
    at: Date.now(),
  });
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

  const clozeBtn = target.closest<HTMLButtonElement>("[data-cloze-reveal]");
  if (clozeBtn) {
    const revealed = clozeBtn.classList.toggle("revealed");
    clozeBtn.setAttribute("aria-pressed", revealed ? "true" : "false");
    if (revealed) {
      clozeBtn.dataset.clozeOrig = clozeBtn.textContent ?? "[…]";
      clozeBtn.textContent = clozeBtn.dataset.clozeAnswer ?? "";
    } else {
      clozeBtn.textContent = clozeBtn.dataset.clozeOrig ?? "[…]";
    }
    return;
  }

  const clozeCard = target.closest<HTMLElement>("[data-cloze-card]");
  if (clozeCard) {
    const ans = app.querySelector<HTMLElement>("[data-cloze-card-answer]");
    if (ans) ans.hidden = !ans.hidden;
    return;
  }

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
    const given = examChoice.dataset.examChoice ?? "";
    const expected = examChoice.dataset.examAnswer ?? "";
    const itemId = examChoice.dataset.examItem ?? "";
    const ok = given.trim().toLowerCase() === expected.trim().toLowerCase();
    examChoice.classList.add(ok ? "right" : "wrong");
    const item = itemId ? await getItem(itemId) : undefined;
    if (item) {
      const outcome = await answerActiveExam(item, given, expected, ok);
      if (outcome?.finished) setLastFinishedExam(outcome.finished);
    }
    const result = app.querySelector("[data-exam-result]");
    if (result) {
      result.className = ok ? "ok" : "bad";
      result.textContent = ok ? "Right." : `Answer: ${expected}`;
    }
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
  if (side) side.textContent = showingBack ? "front · click or press Space to flip" : "back · click to flip";
  const grade = app.querySelector<HTMLElement>("[data-grade]");
  if (grade) grade.hidden = false;
}

async function onClick(event: Event): Promise<void> {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest("button");
  if (!button) return;

  if (button.matches("[data-open-palette]")) {
    await openPalette();
    return;
  }
  if (button.matches("[data-google-signin]")) {
    button.disabled = true;
    await signInWithGoogle();
    paintAuthUi();
    button.disabled = false;
    return;
  }
  if (button.matches("[data-google-signout]")) {
    await signOutUser();
    paintAuthUi();
    return;
  }
  if (button.matches("[data-auth-dismiss]")) {
    clearAuthNotice();
    paintAuthUi();
    return;
  }
  if (button.matches("[data-retry-sync]")) {
    await pushDesk();
    paintAuthUi();
    return;
  }
  if (button.matches("[data-theme-toggle]")) {
    toggleTheme();
    await render(true);
    return;
  }
  if (button.matches("[data-conflict-local]")) {
    await keepLocalOnConflict();
    paintConflictBanner();
    return;
  }
  if (button.matches("[data-conflict-remote]")) {
    await acceptRemoteOnConflict();
    paintConflictBanner();
    await render(true);
    return;
  }
  if (button.matches("[data-toggle-formula-mask]")) {
    const full = button.closest("section")?.querySelector<HTMLElement>("[data-formula-full]");
    const mask = button.closest("section")?.querySelector<HTMLElement>("[data-formula-mask]");
    if (full && mask) {
      const masking = mask.hidden;
      mask.hidden = !masking;
      full.hidden = masking;
      button.textContent = masking ? "Show formula" : "Mask formula";
    }
    return;
  }
  if (button.matches("[data-reveal-cloze-card]")) {
    const ans = app.querySelector<HTMLElement>("[data-cloze-card-answer]");
    if (ans) ans.hidden = !ans.hidden;
    return;
  }
  if (button.matches("[data-next-cloze]")) {
    advanceCloze();
    await render();
    return;
  }
  if (button.matches("[data-override-card-cap]")) {
    allowExtraCards();
    await render();
    return;
  }
  if (button.matches("[data-print-page]")) {
    window.print();
    return;
  }
  if (button.matches("[data-export-anki]")) {
    await exportAnkiTsv();
    return;
  }
  if (button.matches("[data-export-csv]")) {
    await exportFlashCsv();
    return;
  }
  if (button.matches("[data-export-ics]")) {
    await exportTimetableIcs();
    return;
  }

  if (button.dataset.voiceFor) {
    const field = document.getElementById(button.dataset.voiceFor);
    if (field instanceof HTMLTextAreaElement) toggleVoice(button, field, getLang());
    return;
  }

  if (button.dataset.runSnippet && button.dataset.code) {
    const lang = button.dataset.runSnippet;
    playLang = lang === "py" || lang === "rs" ? lang : "js";
    playCode[playLang] = decodeURIComponent(button.dataset.code);
    go("/play");
    return;
  }

  if (button.matches("[data-start-topic-timer]")) {
    startTimer({
      subjectId: button.dataset.subject || undefined,
      chapterId: button.dataset.chapter || undefined,
      itemId: button.dataset.item || undefined,
      label: button.dataset.label || undefined,
    });
    refreshTimerChrome();
    return;
  }

  if (button.dataset.showHint !== undefined) {
    const idx = button.dataset.showHint;
    const total = Number(button.dataset.hintTotal ?? "0");
    const shown = Number(button.dataset.hintShown ?? "0");
    if (shown < total) {
      const box = app.querySelector<HTMLElement>(`[data-hint-item="${idx}-${shown}"]`);
      if (box) box.hidden = false;
      const nextShown = shown + 1;
      button.dataset.hintShown = String(nextShown);
      button.textContent = nextShown < total ? `Show hint (${nextShown}/${total})` : `All hints shown (${total}/${total})`;
    }
    return;
  }

  if (button.dataset.gradeProblem !== undefined && button.dataset.topic) {
    await gradeProblemAttempt(button);
    return;
  }

  if (button.dataset.captureMistake !== undefined) {
    const itemId = button.dataset.item || "";
    const topic = button.dataset.topic || "duck check";
    const text = button.dataset.text || "";
    await saveMistake({
      id: uid(),
      itemId,
      title: topic,
      given: "",
      expected: "",
      note: text,
      createdAt: Date.now(),
      resolved: false,
    });
    button.textContent = "added ✓";
    button.disabled = true;
    return;
  }

  if (button.dataset.captureCard !== undefined) {
    if (!(await ensureSignedIn())) return;
    const itemId = button.dataset.item || "";
    const topic = button.dataset.topic || "review";
    const text = button.dataset.text || "";
    const item = itemId ? await getItem(itemId) : undefined;
    let chapterId = item?.chapterId;
    if (!chapterId) {
      const chapters = await listChapters();
      chapterId = chapters[0]?.id;
    }
    if (chapterId) {
      await addItem(chapterId, "flash", `${topic} gap`, {
        front: `Explain this point on "${topic}"`,
        back: text,
      });
      button.textContent = "card saved ✓";
      button.disabled = true;
    }
    return;
  }

  if (button.dataset.duckProbe) {
    await probeDuck(button.dataset.duckProbe, button.dataset.focus || "");
    return;
  }

  if (button.dataset.genPair) {
    if (!(await ensureSignedIn())) return;
    await generateHinglishPair(button.dataset.genPair, button);
    return;
  }
  if (button.matches("[data-batch-hinglish]")) {
    if (!(await ensureSignedIn())) return;
    await batchGenerateHinglish(button);
    return;
  }

  if (button.matches("[data-abort-exam]")) {
    await saveActiveExam(null);
    setLastFinishedExam(null);
    await render();
    return;
  }
  if (button.matches("[data-finish-exam]")) {
    const active = await getActiveExam();
    if (active) {
      const done = await finalizeExam(active);
      setLastFinishedExam(done);
    }
    await render();
    return;
  }
  if (button.dataset.retryWeak) {
    const history = await listExamHistory();
    const rec = history.find((h) => h.id === button.dataset.retryWeak);
    if (rec && rec.weakItemIds.length) {
      const all = await listItems();
      const chIds = [...new Set(all.filter((i) => rec.weakItemIds.includes(i.id)).map((i) => i.chapterId))];
      const exam = await createExamSession({
        scope: "mock",
        label: `Retry · ${rec.label}`.slice(0, 60),
        chapterIds: chIds,
        shuffle: false,
      });
      if (exam) {
        exam.questionIds = rec.weakItemIds;
        await saveActiveExam(exam);
        setLastFinishedExam(null);
        go("/practice/exam/mock");
      }
    }
    return;
  }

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
      const response = await authFetch("/api/duck", {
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
    if (!(await ensureSignedIn())) return;
    const item = await getItem(button.dataset.toggleDone);
    if (!item) return;
    if (item.type === "topic" && !item.done) {
      go(`/item/${item.id}`);
      return;
    }
    item.done = !item.done;
    item.updatedAt = Date.now();
    await saveItemLocalOnly(item);
    if (!item.done) {
      await deleteMark(item.id);
    } else {
      await saveMark({ itemId: item.id, confidence: "solid", at: Date.now() });
      const { getMeta } = await import("./db");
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
    if (!(await ensureSignedIn())) return;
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
    if (!(await ensureSignedIn())) return;
    if (!confirm("Delete this subject and every chapter on it for everyone?")) return;
    await deleteSubject(button.dataset.deleteSubject);
    go("/");
    return;
  }
  if (button.dataset.moveSubject) {
    if (!(await ensureSignedIn())) return;
    await moveSubject(button.dataset.moveSubject, Number(button.dataset.dir) as -1 | 1);
    await render();
    return;
  }
  if (button.dataset.renameChapter) {
    if (!(await ensureSignedIn())) return;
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
    if (!(await ensureSignedIn())) return;
    if (!confirm("Delete this chapter and its items for everyone?")) return;
    await deleteChapter(button.dataset.deleteChapter);
    go(`/s/${button.dataset.subject}`);
    return;
  }
  if (button.dataset.moveChapter) {
    if (!(await ensureSignedIn())) return;
    await moveChapter(button.dataset.moveChapter, Number(button.dataset.dir) as -1 | 1);
    await render();
    return;
  }
  if (button.dataset.renameItem) {
    if (!(await ensureSignedIn())) return;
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
    if (!(await ensureSignedIn())) return;
    if (!confirm("Delete this item for everyone?")) return;
    await deleteItem(button.dataset.deleteItem);
    go(`/s/${button.dataset.subject}/c/${button.dataset.chapter}`);
    return;
  }
  if (button.matches("[data-fill-revision]")) {
    await fillRevisionToday();
    await render();
    return;
  }
  if (button.matches("[data-reschedule-missed]")) {
    await rescheduleMissedBlocks();
    await render();
    return;
  }
  if (button.dataset.launchPlan) {
    const blocks = await listPlan();
    const block = blocks.find((b) => b.id === button.dataset.launchPlan);
    if (!block) return;
    startTimer({
      subjectId: block.subjectId || undefined,
      chapterId: block.chapterId || undefined,
      itemId: block.itemId || undefined,
      label: block.title,
    });
    refreshTimerChrome();
    if (block.itemId) go(`/item/${block.itemId}`);
    else if (block.subjectId && block.chapterId) go(`/s/${block.subjectId}/c/${block.chapterId}`);
    else if (block.subjectId) go(`/s/${block.subjectId}`);
    else go("/timer");
    return;
  }
  if (button.dataset.donePlan) {
    const blocks = await listPlan();
    const block = blocks.find((b) => b.id === button.dataset.donePlan);
    if (block) {
      const today = todayKey();
      block.doneDate = block.doneDate === today ? undefined : today;
      block.updatedAt = Date.now();
      await savePlanBlock(block);
    }
    await render();
    return;
  }
  if (button.dataset.reviseGrade && button.dataset.item) {
    const grade = button.dataset.reviseGrade as Grade;
    const prev = (await getTopicReview(button.dataset.item)) ?? {
      itemId: button.dataset.item,
      due: Date.now(),
      interval: 0,
      reps: 0,
    };
    await saveTopicReview(gradeTopicReview(prev, grade));
    await addReviewLog({ id: uid(), itemId: button.dataset.item, kind: "topic", grade, at: Date.now() });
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
    const grade = button.dataset.gradeCard as Grade;
    const review = (await getReview(id)) ?? { itemId: id, due: Date.now(), interval: 0, ease: 2.5, reps: 0 };
    await saveReview(gradeReview(review, grade));
    await addReviewLog({ id: uid(), itemId: id, kind: "flash", grade, at: Date.now() });
    await render();
    return;
  }
  if (button.dataset.nextQuiz || button.matches("[data-exam-next]")) {
    await render();
    return;
  }
  if (button.matches("[data-focus-mode]")) {
    const on = sessionStorage.getItem("night-focus") === "1";
    sessionStorage.setItem("night-focus", on ? "0" : "1");
    document.body.classList.toggle("focus-mode", !on);
    return;
  }
  if (button.dataset.problemMiss !== undefined && button.dataset.topic) {
    const idx = Number(button.dataset.problemMiss);
    const topicId = button.dataset.topic;
    const item = await getItem(topicId);
    const key = `${topicId}:${idx}`;
    const existing = await getAttempt(key);
    await saveAttempt({
      key,
      itemId: topicId,
      problemIndex: idx,
      text: existing?.text ?? app.querySelector<HTMLTextAreaElement>(`[data-attempt-index="${idx}"]`)?.value ?? "",
      status: "missed",
      feedback: existing?.feedback ?? null,
      updatedAt: Date.now(),
    });
    await saveMistake({
      id: uid(),
      itemId: topicId,
      title: `${item?.title ?? "topic"} · ${button.dataset.title ?? "problem"}`,
      given: "",
      expected: "",
      note: "Missed a lesson problem.",
      createdAt: Date.now(),
      resolved: false,
    });
    await rememberRating(topicId, "shaky");
    const box = button.closest(".lesson-problem")?.querySelector<HTMLElement>("[data-lesson-solution]");
    if (box) box.hidden = false;
    button.textContent = "saved for revision";
    return;
  }
  if (button.dataset.problemGot !== undefined) {
    const idx = Number(button.dataset.problemGot);
    const topicId = button.dataset.topic || "";
    if (topicId) {
      const key = `${topicId}:${idx}`;
      const existing = await getAttempt(key);
      await saveAttempt({
        key,
        itemId: topicId,
        problemIndex: idx,
        text: existing?.text ?? app.querySelector<HTMLTextAreaElement>(`[data-attempt-index="${idx}"]`)?.value ?? "",
        status: "got",
        feedback: existing?.feedback ?? null,
        updatedAt: Date.now(),
      });
    }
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
    const started = performance.now();
    let text = "";
    let runnerLabel = playLang;
    if (playLang === "rs") {
      output.textContent = "compiling & running rust…";
      const out = await runRust(editor.value, stdin?.value ?? "", rustBackend);
      text = out.text;
      runnerLabel = `rs/${out.runner}`;
    } else if (playLang === "py") {
      output.textContent = "loading python…";
      text = await runPython(editor.value, stdin?.value ?? "");
    } else {
      output.textContent = "running…";
      text = await runJavaScript(editor.value);
    }
    const ms = Math.round(performance.now() - started);
    output.textContent = text;
    if (runtime) runtime.textContent = `${runnerLabel} · ${ms} ms`;
    playHistory.unshift(`${runnerLabel} · ${ms} ms · ${text.split("\n")[0] ?? ""}`);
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
    const title = prompt("Snippet title", `${playLang} snippet ${todayKey()}`)?.trim();
    if (!title) return;
    await saveSnippet({
      id: uid(),
      lang: playLang === "py" || playLang === "rs" ? playLang : "js",
      title,
      code: editor.value,
      updatedAt: Date.now(),
    });
    await render(true);
    return;
  }
  if (button.dataset.loadSnippet) {
    const snippets = await listSnippets();
    const s = snippets.find((row) => row.id === button.dataset.loadSnippet);
    if (s) {
      playLang = s.lang;
      playCode[s.lang] = s.code;
      await render();
    }
    return;
  }
  if (button.dataset.deleteSnippet) {
    await deleteSnippet(button.dataset.deleteSnippet);
    await render(true);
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
    if (label) label.textContent = `${timer.mode}${timer.label ? ` · ${timer.label}` : ""} · ${formatClock(timer.remaining)}`;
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
      followUp: data.followUp ? String(data.followUp) : undefined,
    };
  } catch {
    return null;
  }
}

async function fetchAiWithStream(
  url: string,
  payload: Record<string, unknown>,
  onDelta?: (partial: string) => void,
): Promise<{ text: string; ok: boolean; error?: string }> {
  const response = await authFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, stream: true }),
  });
  const ct = response.headers.get("content-type") || "";
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    return { text: "", ok: false, error: data.error || `Request failed (${response.status})` };
  }
  if (!ct.includes("text/event-stream") || !response.body) {
    const data = (await response.json()) as { text?: string; error?: string };
    return { text: data.text ?? "", ok: true, error: data.error };
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let full = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const raw = line.slice(5).trim();
      if (!raw) continue;
      try {
        const msg = JSON.parse(raw) as { type: string; text?: string; error?: string };
        if (msg.type === "error") return { text: full, ok: false, error: msg.error || "Stream failed." };
        if (msg.type === "delta" && msg.text) {
          full += msg.text;
          onDelta?.(full);
        } else if (msg.type === "done" && msg.text) {
          full = msg.text;
        }
      } catch {
        // skip invalid chunk
      }
    }
  }
  return { text: full, ok: true };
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
  try {
    const out = await fetchAiWithStream("/api/generate", { subject: subject.name, topic, language }, (partial) => {
      if (box) box.innerHTML = `<p class="hint">${t("generating")} (${partial.length} chars)</p>`;
    });
    if (!out.ok || !out.text) {
      if (box) {
        const brief = generateBrief(subject.name, topic, language);
        box.innerHTML = `<p class="hint">${t("checkerMissing")}</p><details style="margin-top:8px"><summary class="mini">Copy writing brief</summary><pre class="console" style="margin-top:8px">${brief.replaceAll("<", "&lt;")}</pre></details>`;
      }
      return;
    }
    const opened = await saveGeneratedPack(subject.id, topic, language, out.text);
    go(opened);
  } catch (error) {
    if (box) box.innerHTML = `<p class="bad">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function saveGeneratedPack(
  subjectId: string,
  topic: string,
  language: "en" | "hi",
  rawText: string,
  existingChapterId?: string,
  pairKey?: string,
): Promise<string> {
  const start = rawText.indexOf("{");
  const end = rawText.lastIndexOf("}");
  const pack = JSON.parse(rawText.slice(start, end + 1)) as {
    note?: string;
    flashes?: { front: string; back: string }[];
    quiz?: { prompt: string; choices: string[]; answer: string };
    problem?: { prompt: string; solution: string };
    methods?: Record<string, string>;
  };
  const chapter = existingChapterId
    ? await getChapter(existingChapterId)
    : await addChapter(subjectId, `${language === "hi" ? "hinglish" : "english"} · ${topic}`.slice(0, 80));
  if (!chapter) return `/s/${subjectId}`;
  const methodNote = pack.methods
    ? `\n\n## Study methods\n\n- duck: ${pack.methods.duck ?? ""}\n- blurt: ${pack.methods.blurt ?? ""}\n- feynman: ${pack.methods.feynman ?? ""}\n- exam: ${pack.methods.exam ?? ""}\n- stuck: ${pack.methods.stuck ?? ""}`
    : "";
  const noteItem = await addItem(chapter.id, "note", topic, { markdown: `${pack.note ?? ""}${methodNote}` });
  noteItem.lang = language;
  if (pairKey) noteItem.pairKey = pairKey;
  await saveItem(noteItem);
  for (const flash of pack.flashes ?? []) {
    const f = await addItem(chapter.id, "flash", `${topic} card`, { front: flash.front, back: flash.back });
    f.lang = language;
    if (pairKey) f.pairKey = pairKey;
    await saveItem(f);
  }
  if (pack.quiz) {
    const q = await addItem(chapter.id, "quiz", `${topic} quiz`, {
      kind: "mcq",
      prompt: pack.quiz.prompt,
      choices: pack.quiz.choices ?? [],
      answer: pack.quiz.answer,
    });
    q.lang = language;
    if (pairKey) q.pairKey = pairKey;
    await saveItem(q);
  }
  if (pack.problem) {
    const p = await addItem(chapter.id, "problem", `${topic} problem`, {
      prompt: pack.problem.prompt,
      solution: pack.problem.solution,
    });
    p.lang = language;
    if (pairKey) p.pairKey = pairKey;
    await saveItem(p);
  }
  return `/item/${noteItem.id}`;
}

async function generateHinglishPair(topicId: string, button?: HTMLButtonElement): Promise<boolean> {
  const statusEl = app.querySelector("[data-batch-status]");
  const topic = await getItem(topicId);
  if (!topic) return false;
  const chapter = await getChapter(topic.chapterId);
  const subject = chapter ? await getSubject(chapter.subjectId) : undefined;
  if (!chapter || !subject) return false;
  if (button) {
    button.disabled = true;
    button.textContent = "Generating…";
  }
  const peers = await listItems(chapter.id);
  const engNote = peers.find((p) => p.type === "note" && p.lang !== "hi" && p.title.startsWith(topic.title));
  const sourceNote = engNote ? (engNote.payload as NotePayload).markdown : (topic.payload as TopicPayload).detail;
  const out = await fetchAiWithStream("/api/generate", {
    subject: subject.name,
    topic: topic.title,
    language: "hi",
    sourceNote,
  });
  if (!out.ok || !out.text) {
    if (statusEl) statusEl.textContent = out.error || "Configure an AI provider key in .env to generate Hinglish pairs.";
    if (button) {
      button.disabled = false;
      button.textContent = "Generate HI";
    }
    return false;
  }
  const pairKey = topic.pairKey || `pair-${topic.id}`;
  if (!topic.pairKey) {
    topic.pairKey = pairKey;
    await saveItem(topic);
  }
  await saveGeneratedPack(subject.id, topic.title, "hi", out.text, chapter.id, pairKey);
  if (button) button.textContent = "Saved ✓";
  return true;
}

async function batchGenerateHinglish(button: HTMLButtonElement): Promise<void> {
  if (batchRunning) {
    batchRunning = false;
    button.textContent = "Stopping…";
    return;
  }
  const coverage = await computeHinglishCoverage(5);
  const statusEl = app.querySelector("[data-batch-status]");
  batchRunning = true;
  button.textContent = "Stop batch";
  let done = 0;
  for (const row of coverage.missing) {
    if (!batchRunning) break;
    if (statusEl) statusEl.textContent = `Generating ${done + 1}/${coverage.missing.length}: ${row.topic.title}…`;
    const ok = await generateHinglishPair(row.topic.id);
    if (!ok) break;
    done += 1;
  }
  batchRunning = false;
  if (statusEl) statusEl.textContent = done ? `Generated ${done} Hinglish pair(s).` : statusEl.textContent;
  await render(true);
}

async function gradeProblemAttempt(button: HTMLButtonElement): Promise<void> {
  const idx = Number(button.dataset.gradeProblem);
  const topicId = button.dataset.topic || "";
  const title = button.dataset.title || "problem";
  const article = button.closest<HTMLElement>("[data-lesson-problem]");
  const attemptText = article?.querySelector<HTMLTextAreaElement>("[data-attempt]")?.value.trim() ?? "";
  const feedbackEl = article?.querySelector(`[data-problem-feedback="${idx}"]`);
  const refEl = article?.querySelector<HTMLScriptElement>(`[data-problem-ref="${idx}"]`);
  if (!attemptText) {
    if (feedbackEl) feedbackEl.innerHTML = `<p class="hint">Write your attempt before grading.</p>`;
    return;
  }
  let ref = { prompt: "", solution: "" };
  try {
    if (refEl?.textContent) ref = JSON.parse(refEl.textContent) as { prompt: string; solution: string };
  } catch {
    // ignore malformed json
  }
  if (feedbackEl) feedbackEl.innerHTML = `<p class="hint">Grading your attempt…</p>`;
  const out = await fetchAiWithStream("/api/duck", {
    topic: title,
    mode: "problem",
    question: ref.prompt,
    context: ref.solution,
    answer: attemptText,
    language: getLang(),
  });
  if (!out.ok) {
    if (feedbackEl) feedbackEl.innerHTML = `<p class="bad">${out.error || "Grading failed."}</p>`;
    return;
  }
  const parsed = parseDuck(out.text);
  const key = `${topicId}:${idx}`;
  const existing = await getAttempt(key);
  await saveAttempt({
    key,
    itemId: topicId,
    problemIndex: idx,
    text: attemptText,
    status: parsed && parsed.score >= 7 ? "got" : existing?.status ?? "open",
    feedback: parsed,
    updatedAt: Date.now(),
  });
  if (feedbackEl) {
    feedbackEl.innerHTML = parsed
      ? renderDuckResult(parsed, undefined, topicId, title)
      : `<p class="hint">${out.text.replaceAll("<", "&lt;")}</p>`;
  }
}

async function checkDuck(form: HTMLFormElement): Promise<void> {
  const resultBox = app.querySelector("[data-duck-result]");
  const itemId = formValue(form, "itemId");
  const item = itemId ? await getItem(itemId) : undefined;
  const topic = formValue(form, "topic").trim() || item?.title || "";
  const answer = formValue(form, "answer").trim();
  const mode = formValue(form, "mode") || "duck";
  if (resultBox) resultBox.innerHTML = `<p class="hint">Checking the explanation…</p>`;
  try {
    const out = await fetchAiWithStream(
      "/api/duck",
      {
        topic,
        answer,
        context: item ? item.title : "",
        mode,
        question: formValue(form, "question"),
        language: getLang(),
      },
      (partial) => {
        if (resultBox) resultBox.innerHTML = `<p class="hint">Streaming feedback… (${partial.length} chars)</p>`;
      },
    );
    if (!out.ok) throw new Error(out.error || "Checker failed.");
    const parsed = parseDuck(out.text);
    const messages: DuckMessage[] = [
      { role: "user", text: answer, createdAt: Date.now() },
      { role: "assistant", text: parsed?.verdict || out.text, createdAt: Date.now(), result: parsed },
    ];
    const session = {
      id: uid(),
      itemId,
      topic,
      answer,
      createdAt: Date.now(),
      result: parsed,
      raw: out.text,
      mode,
      messages,
    };
    await saveDuckSession(session);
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
        ? renderDuckResult(parsed, session, itemId, topic)
        : `<div class="panel"><div class="body prose"><p>${out.text.replaceAll("<", "&lt;")}</p></div></div>`;
    }
  } catch (error) {
    if (resultBox) resultBox.innerHTML = `<p class="bad">${error instanceof Error ? error.message : String(error)}</p>`;
  }
}

async function continueDuck(form: HTMLFormElement, sessionId: string): Promise<void> {
  const resultBox = app.querySelector("[data-duck-result]");
  const session = await getDuckSession(sessionId);
  if (!session || !resultBox) return;
  const answer = formValue(form, "answer").trim();
  if (!answer) return;
  const history = (session.messages ?? []).map((m) => ({ role: m.role, text: m.text }));
  const out = await fetchAiWithStream("/api/duck", {
    topic: session.topic,
    answer,
    mode: "followup",
    history,
    language: getLang(),
  });
  if (!out.ok) {
    alert(out.error || "Follow-up failed.");
    return;
  }
  const parsed = parseDuck(out.text);
  session.messages = [
    ...(session.messages ?? []),
    { role: "user", text: answer, createdAt: Date.now() },
    { role: "assistant", text: parsed?.verdict || out.text, createdAt: Date.now(), result: parsed },
  ];
  session.result = parsed ?? session.result;
  session.raw = out.text;
  await saveDuckSession(session);
  resultBox.innerHTML = session.result ? renderDuckResult(session.result, session, session.itemId, session.topic) : out.text;
}

async function probeDuck(sessionId: string, focus: string): Promise<void> {
  const session = await getDuckSession(sessionId);
  const resultBox = app.querySelector("[data-duck-result]");
  if (!session || !resultBox) return;
  const out = await fetchAiWithStream("/api/duck", {
    topic: session.topic,
    mode: "probe",
    focus,
    history: (session.messages ?? []).map((m) => ({ role: m.role, text: m.text })),
    language: getLang(),
  });
  if (!out.ok) {
    alert(out.error || "Could not probe deeper.");
    return;
  }
  let question = out.text;
  try {
    const start = out.text.indexOf("{");
    const end = out.text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      question = (JSON.parse(out.text.slice(start, end + 1)) as { question?: string }).question || out.text;
    }
  } catch {
    // keep raw text
  }
  session.messages = [
    ...(session.messages ?? []),
    { role: "assistant", text: `Probe: ${question}`, createdAt: Date.now() },
  ];
  await saveDuckSession(session);
  if (session.result) resultBox.innerHTML = renderDuckResult(session.result, session, session.itemId, session.topic);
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
      subjectId: row.subjectId,
      itemId: row.item.id,
      kind: "revision",
      updatedAt: Date.now(),
    });
    taken.push({ start: cursor, end: endMin });
    cursor = endMin + 5;
  }
}

async function rescheduleMissedBlocks(): Promise<void> {
  const blocks = await listPlan();
  const today = weekdayIndex();
  const todayStr = todayKey();
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const missed = blocks.filter((b) => {
    if (b.doneDate === todayStr) return false;
    if (b.kind !== "revision" && b.kind !== "study") return false;
    if (b.day < today) return true;
    if (b.day === today) {
      const [eh, em] = b.end.split(":").map(Number);
      return eh * 60 + em < nowMin;
    }
    return false;
  });
  if (!missed.length) return;
  const targetDay = nowMin >= 21 * 60 ? (today + 1) % 7 : today;
  const occupied = blocks
    .filter((b) => b.day === targetDay && !missed.includes(b))
    .map((b) => {
      const [sh, sm] = b.start.split(":").map(Number);
      const [eh, em] = b.end.split(":").map(Number);
      return { start: sh * 60 + sm, end: eh * 60 + em };
    });
  let cursor = targetDay === today ? Math.ceil((nowMin + 15) / 15) * 15 : 18 * 60;
  for (const block of missed) {
    const [sh, sm] = block.start.split(":").map(Number);
    const [eh, em] = block.end.split(":").map(Number);
    const dur = Math.max(20, Math.min(90, eh * 60 + em - (sh * 60 + sm) || 30));
    while (cursor + dur <= 22 * 60 && occupied.some((s) => cursor < s.end && cursor + dur > s.start)) {
      cursor += 15;
    }
    if (cursor + dur > 22 * 60) break;
    block.day = targetDay;
    block.start = `${String(Math.floor(cursor / 60)).padStart(2, "0")}:${String(cursor % 60).padStart(2, "0")}`;
    block.end = `${String(Math.floor((cursor + dur) / 60)).padStart(2, "0")}:${String((cursor + dur) % 60).padStart(2, "0")}`;
    block.updatedAt = Date.now();
    await savePlanBlock(block);
    occupied.push({ start: cursor, end: cursor + dur });
    cursor += dur + 10;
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
  if (normalizeLocalhost()) return;
  try {
    applyTheme(getTheme());
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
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
      if (`${location.pathname}${location.search}` === lastPath) return;
      void render();
    });
    window.addEventListener("hashchange", () => {
      if (!location.hash.startsWith("#/")) return;
      history.replaceState({}, "", location.hash.slice(1) || "/");
      void render();
    });
    window.addEventListener("night:navigate", () => void render());
    window.addEventListener("night:conflict", () => paintConflictBanner());
    window.addEventListener("night:auth", () => paintAuthUi());
    window.addEventListener("night:timer-ui", () => refreshTimerChrome());
    window.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        void openPalette();
        return;
      }
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable=true]")) return;

      const route = parseHash();
      if (route.name === "review") {
        if (event.key === " ") {
          event.preventDefault();
          app.querySelector<HTMLElement>("[data-flash]")?.click();
          return;
        }
        const map: Record<string, Grade> = { "1": "again", "2": "hard", "3": "good", "4": "easy" };
        if (map[event.key]) {
          app.querySelector<HTMLButtonElement>(`[data-grade-card="${map[event.key]}"]`)?.click();
          return;
        }
      }
      if (route.name === "revise") {
        const map: Record<string, Grade> = { "1": "again", "2": "hard", "3": "good", "4": "easy" };
        if (map[event.key]) {
          app.querySelector<HTMLButtonElement>(`[data-revise-grade="${map[event.key]}"]`)?.click();
          return;
        }
      }
      if (route.name === "cloze" && event.key === " ") {
        event.preventDefault();
        app.querySelector<HTMLButtonElement>("[data-reveal-cloze-card]")?.click();
        return;
      }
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
        app.querySelector<HTMLButtonElement>("[data-confidence='solid']")?.click();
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
      const route = parseHash();
      if (route.name !== "exam" || !route.chapterId || route.chapterId === "builder") return;
      const clock = app.querySelector("[data-exam-clock]");
      if (!clock) return;
      void getActiveExam().then((active) => {
        if (!active) return;
        const left = Math.max(0, active.limitSec - Math.floor((Date.now() - active.startedAt) / 1000));
        if (left <= 0) {
          void render(true);
          return;
        }
        const m = String(Math.floor(left / 60)).padStart(2, "0");
        const s = String(left % 60).padStart(2, "0");
        clock.textContent = `${m}:${s} left · ${active.right} right · ${active.wrong} wrong`;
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
      startDeskSync(() => {
        if (isEditingDesk()) {
          livePending = true;
          return;
        }
        void render(true);
      });
      const hasShared = await remoteSharedHasContent();
      const imported = hasShared ? false : await importIndexesIfNeeded();
      const purged = await purgeDemoIfPresent();
      if (imported || purged) await pushDesk();
      if (imported || purged) await render();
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
