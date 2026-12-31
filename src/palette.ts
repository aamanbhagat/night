import { listChapters, listItems, listSubjects } from "./db";
import { fuzzyScore } from "./search";
import { go } from "./shell";
import { toggleTheme, getTheme } from "./theme";
import { getTimer, pauseTimer, startTimer } from "./timer";
import { getLang, setLang } from "./i18n";
import { ITEM_LABEL } from "./types";
import { esc } from "./util";

type PaletteAction = {
  id: string;
  label: string;
  meta: string;
  run: () => void | Promise<void>;
};

let overlay: HTMLDivElement | null = null;
let selectedIdx = 0;
let currentActions: PaletteAction[] = [];

function staticActions(): PaletteAction[] {
  const timer = getTimer();
  const theme = getTheme();
  const lang = getLang();
  return [
    { id: "act:today", label: "Open today's session", meta: "action · /today", run: () => go("/today") },
    { id: "act:review", label: "Review due flashcards (FSRS)", meta: "action · /practice/review", run: () => go("/practice/review") },
    { id: "act:revise", label: "Open spaced revision queue", meta: "action · /revise", run: () => go("/revise") },
    { id: "act:cloze", label: "Practice cloze & formula masks", meta: "action · /practice/cloze", run: () => go("/practice/cloze") },
    { id: "act:mock", label: "Build a mock exam", meta: "action · /practice/exam", run: () => go("/practice/exam") },
    { id: "act:stats", label: "Open analytics & retention dashboard", meta: "action · /stats", run: () => go("/stats") },
    { id: "act:graph", label: "Open concept graph", meta: "action · /graph", run: () => go("/graph") },
    { id: "act:sheet", label: "Open printable cheat sheet", meta: "action · /cheatsheet", run: () => go("/cheatsheet") },
    { id: "act:duck", label: "Open rubber duck checker", meta: "action · /duck", run: () => go("/duck") },
    { id: "act:play", label: "Open code playground", meta: "action · /play", run: () => go("/play") },
    { id: "act:gen", label: "Generate shelf / Hinglish coverage", meta: "action · /generate", run: () => go("/generate") },
    {
      id: "act:timer",
      label: timer.running ? "Pause focus timer" : "Start focus timer",
      meta: "action · timer",
      run: () => {
        if (getTimer().running) pauseTimer();
        else startTimer();
        window.dispatchEvent(new Event("night:timer-ui"));
      },
    },
    {
      id: "act:theme",
      label: theme === "dark" ? "Switch to light paper theme" : "Switch to dark night theme",
      meta: "action · theme",
      run: () => {
        toggleTheme();
        window.dispatchEvent(new Event("night:navigate"));
      },
    },
    {
      id: "act:lang",
      label: lang === "hi" ? "Switch language to English" : "Switch language to Hinglish",
      meta: "action · language",
      run: () => {
        setLang(getLang() === "hi" ? "en" : "hi");
        window.dispatchEvent(new Event("night:navigate"));
      },
    },
  ];
}

async function queryActions(q: string): Promise<PaletteAction[]> {
  const needle = q.trim();
  const base = staticActions();
  const [subjects, chapters, items] = await Promise.all([listSubjects(), listChapters(), listItems()]);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));

  if (!needle) {
    return base.slice(0, 12);
  }

  const scored: Array<{ score: number; action: PaletteAction }> = [];
  for (const act of base) {
    const sc = fuzzyScore(`${act.label} ${act.meta}`, needle) * 1.15;
    if (sc > 0) scored.push({ score: sc, action: act });
  }
  for (const sub of subjects) {
    const sc = fuzzyScore(sub.name, needle) * 1.4;
    if (sc > 0) {
      scored.push({ score: sc, action: { id: `sub:${sub.id}`, label: sub.name, meta: "subject", run: () => go(`/s/${sub.id}`) } });
    }
  }
  for (const ch of chapters) {
    const sub = subjectById.get(ch.subjectId);
    const sc = fuzzyScore(`${ch.name} ${sub?.name ?? ""}`, needle) * 1.1;
    if (sc > 0) {
      scored.push({
        score: sc,
        action: { id: `ch:${ch.id}`, label: ch.name, meta: `${sub?.name ?? ""} · chapter`, run: () => go(`/s/${ch.subjectId}/c/${ch.id}`) },
      });
    }
  }
  for (const item of items) {
    const sc = fuzzyScore(item.title, needle);
    if (sc <= 0) continue;
    const ch = chapterById.get(item.chapterId);
    const sub = ch ? subjectById.get(ch.subjectId) : undefined;
    scored.push({
      score: sc,
      action: {
        id: `item:${item.id}`,
        label: item.title,
        meta: `${sub?.name ?? ""} / ${ch?.name ?? ""} · ${ITEM_LABEL[item.type]}`,
        run: () => go(`/item/${item.id}`),
      },
    });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 16)
    .map((r) => r.action);
}

function paintList(): void {
  const list = overlay?.querySelector("[data-palette-list]");
  if (!list) return;
  if (!currentActions.length) {
    list.innerHTML = `<li class="palette-empty">No matches.</li>`;
    return;
  }
  list.innerHTML = currentActions
    .map(
      (act, i) =>
        `<li><button type="button" class="palette-row${i === selectedIdx ? " on" : ""}" data-palette-idx="${i}"><b>${esc(act.label)}</b><span class="muted">${esc(act.meta)}</span></button></li>`,
    )
    .join("");
}

export function closePalette(): void {
  overlay?.remove();
  overlay = null;
}

export async function openPalette(): Promise<void> {
  if (overlay) {
    closePalette();
    return;
  }
  const el = document.createElement("div");
  el.className = "palette-backdrop";
  el.innerHTML = `
    <div class="palette-modal" role="dialog" aria-modal="true" aria-label="Command palette">
      <input class="palette-input" data-palette-input placeholder="Jump to a topic, chapter, or action… (Esc to close)" autocomplete="off">
      <ul class="palette-list" data-palette-list></ul>
      <div class="palette-foot muted">↑↓ navigate · Enter open · Esc close · Cmd/Ctrl+K toggle</div>
    </div>
  `;
  document.body.append(el);
  overlay = el;
  selectedIdx = 0;
  currentActions = await queryActions("");
  paintList();

  const input = el.querySelector<HTMLInputElement>("[data-palette-input]");
  input?.focus();

  el.addEventListener("click", (e) => {
    if (e.target === el) {
      closePalette();
      return;
    }
    const btn = e.target instanceof Element ? e.target.closest<HTMLButtonElement>("[data-palette-idx]") : null;
    if (btn) {
      const idx = Number(btn.dataset.paletteIdx);
      const act = currentActions[idx];
      closePalette();
      if (act) void act.run();
    }
  });

  input?.addEventListener("input", () => {
    void queryActions(input.value).then((rows) => {
      currentActions = rows;
      selectedIdx = 0;
      paintList();
    });
  });

  input?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closePalette();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      selectedIdx = Math.min(currentActions.length - 1, selectedIdx + 1);
      paintList();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      selectedIdx = Math.max(0, selectedIdx - 1);
      paintList();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const act = currentActions[selectedIdx];
      closePalette();
      if (act) void act.run();
    }
  });
}
