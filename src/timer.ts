import { addSession, getMeta, setMeta } from "./db";
import { todayKey, uid } from "./util";

export type TimerState = {
  mode: "focus" | "break";
  running: boolean;
  remaining: number;
  focusMin: number;
  breakMin: number;
  startedAt: number | null;
  subjectId?: string;
  chapterId?: string;
  itemId?: string;
  label?: string;
};

const listeners = new Set<() => void>();
let tick: number | null = null;

const state: TimerState = {
  mode: "focus",
  running: false,
  remaining: 25 * 60,
  focusMin: 25,
  breakMin: 5,
  startedAt: null,
};

function emit(): void {
  for (const listener of listeners) listener();
}

export function onTimer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTimer(): TimerState {
  return { ...state };
}

export function formatClock(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

async function finishBlock(): Promise<void> {
  const minutes = state.mode === "focus" ? state.focusMin : state.breakMin;
  await addSession({
    id: uid(),
    startedAt: state.startedAt ?? Date.now(),
    minutes,
    kind: state.mode,
    subjectId: state.subjectId,
    chapterId: state.chapterId,
    itemId: state.itemId,
  });
  if (state.mode === "focus") {
    const days = await getMeta<string[]>("studyDays", []);
    const today = todayKey();
    if (!days.includes(today)) {
      days.push(today);
      await setMeta("studyDays", days);
    }
  }
  state.mode = state.mode === "focus" ? "break" : "focus";
  state.remaining = (state.mode === "focus" ? state.focusMin : state.breakMin) * 60;
  state.running = false;
  state.startedAt = null;
  stopTick();
  emit();
}

function stopTick(): void {
  if (tick !== null) {
    window.clearInterval(tick);
    tick = null;
  }
}

function startTick(): void {
  stopTick();
  tick = window.setInterval(() => {
    if (!state.running) return;
    state.remaining -= 1;
    if (state.remaining <= 0) {
      void finishBlock();
      return;
    }
    emit();
  }, 1000);
}

export function startTimer(context?: { subjectId?: string; chapterId?: string; itemId?: string; label?: string }): void {
  if (context) {
    state.subjectId = context.subjectId;
    state.chapterId = context.chapterId;
    state.itemId = context.itemId;
    state.label = context.label;
    state.mode = "focus";
    if (!state.running) state.remaining = state.focusMin * 60;
  }
  if (state.running) return;
  state.running = true;
  state.startedAt = state.startedAt ?? Date.now();
  startTick();
  emit();
}

export function pauseTimer(): void {
  state.running = false;
  stopTick();
  emit();
}

export function resetTimer(): void {
  state.running = false;
  state.mode = "focus";
  state.remaining = state.focusMin * 60;
  state.startedAt = null;
  stopTick();
  emit();
}

export function setDurations(focusMin: number, breakMin: number): void {
  state.focusMin = focusMin;
  state.breakMin = breakMin;
  if (!state.running) {
    state.remaining = (state.mode === "focus" ? focusMin : breakMin) * 60;
  }
  emit();
}

export async function currentStreak(): Promise<number> {
  const days = new Set(await getMeta<string[]>("studyDays", []));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(todayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(todayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function minutesToday(): Promise<number> {
  const { listSessions } = await import("./db");
  const today = todayKey();
  const sessions = await listSessions();
  return sessions
    .filter((session) => session.kind === "focus" && todayKey(new Date(session.startedAt)) === today)
    .reduce((sum, session) => sum + session.minutes, 0);
}
