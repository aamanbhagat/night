import { listChapters, listItems, listPlan, listSubjects } from "./db";
import type { FlashPayload } from "./types";
import { todayKey } from "./util";

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string): string {
  const escaped = value.replaceAll('"', '""');
  return `"${escaped}"`;
}

export async function exportAnkiTsv(): Promise<number> {
  const [subjects, chapters, items] = await Promise.all([listSubjects(), listChapters(), listItems()]);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const flashes = items.filter((item) => item.type === "flash");
  const lines = [
    "#separator:tab",
    "#html:false",
    "#tags column:3",
  ];
  for (const item of flashes) {
    const p = item.payload as FlashPayload;
    const ch = chapterById.get(item.chapterId);
    const sub = ch ? subjectById.get(ch.subjectId) : undefined;
    const clean = (s: string) => s.replace(/[\t\r\n]+/g, " ").trim();
    const tag = [sub?.name, ch?.name]
      .filter(Boolean)
      .map((s) => s!.toLowerCase().replace(/[^a-z0-9]+/g, "_"))
      .join(" ");
    lines.push(`${clean(p.front || item.title)}\t${clean(p.back || "")}\t${tag}`);
  }
  downloadText(`night-anki-${todayKey()}.txt`, lines.join("\n"), "text/tab-separated-values;charset=utf-8");
  return flashes.length;
}

export async function exportFlashCsv(): Promise<number> {
  const [subjects, chapters, items] = await Promise.all([listSubjects(), listChapters(), listItems()]);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const flashes = items.filter((item) => item.type === "flash");
  const rows = [["Subject", "Chapter", "Title", "Front", "Back", "Language"].map(csvCell).join(",")];
  for (const item of flashes) {
    const p = item.payload as FlashPayload;
    const ch = chapterById.get(item.chapterId);
    const sub = ch ? subjectById.get(ch.subjectId) : undefined;
    rows.push(
      [sub?.name ?? "", ch?.name ?? "", item.title, p.front ?? "", p.back ?? "", item.lang ?? "en"]
        .map(csvCell)
        .join(","),
    );
  }
  downloadText(`night-flashcards-${todayKey()}.csv`, rows.join("\n"), "text/csv;charset=utf-8");
  return flashes.length;
}

function icsDate(d: Date, hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const copy = new Date(d);
  copy.setHours(h || 0, m || 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${copy.getFullYear()}${pad(copy.getMonth() + 1)}${pad(copy.getDate())}T${pad(copy.getHours())}${pad(copy.getMinutes())}00`;
}

export async function exportTimetableIcs(): Promise<number> {
  const [blocks, subjects] = await Promise.all([listPlan(), listSubjects()]);
  const subjectById = new Map(subjects.map((s) => [s.id, s.name]));
  const now = new Date();
  // Monday of current week
  const monday = new Date(now);
  const diffToMon = (now.getDay() + 6) % 7;
  monday.setDate(now.getDate() - diffToMon);
  monday.setHours(0, 0, 0, 0);

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//night-desk//study timetable//EN",
    "CALSCALE:GREGORIAN",
  ];
  for (const block of blocks) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + block.day);
    const desc = [block.kind || "study", subjectById.get(block.subjectId)].filter(Boolean).join(" · ");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${block.id}@night.local`,
      `DTSTAMP:${icsDate(now, "00:00")}Z`,
      `DTSTART:${icsDate(d, block.start)}`,
      `DTEND:${icsDate(d, block.end)}`,
      `SUMMARY:${block.title.replace(/[,;\\]/g, " ")}`,
      `DESCRIPTION:${desc.replace(/[,;\\]/g, " ")}`,
      "RRULE:FREQ=WEEKLY",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  downloadText(`night-timetable-${todayKey()}.ics`, lines.join("\r\n"), "text/calendar;charset=utf-8");
  return blocks.length;
}
