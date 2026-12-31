import { t } from "../i18n";
import { selectHtml } from "../controls";
import { listPlan, listSubjects } from "../db";
import { dueRevisions } from "../revision";
import { DAYS } from "../types";
import { esc, todayKey, weekdayIndex } from "../util";

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_PX = 48;

function minutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export async function renderPlan(): Promise<string> {
  const [blocks, subjects, due] = await Promise.all([listPlan(), listSubjects(), dueRevisions()]);
  const today = weekdayIndex();
  const todayStr = todayKey();
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const subjectOptions = [{ value: "", label: "no subject" }].concat(
    subjects.map((subject) => ({ value: subject.id, label: subject.name })),
  );
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, index) => START_HOUR + index);

  const columns = DAYS.map((label, day) => {
    const slots = blocks.filter((block) => block.day === day);
    const cards = slots
      .map((block) => {
        const top = ((minutes(block.start) - START_HOUR * 60) / 60) * HOUR_PX;
        const height = Math.max(36, ((minutes(block.end) - minutes(block.start)) / 60) * HOUR_PX - 4);
        const done = block.doneDate === todayStr;
        return `<article class="tt-block ${block.kind ?? "study"}${done ? " done" : ""}" style="top:${top}px;height:${height}px">
          <b>${esc(block.title)}</b>
          <span>${esc(block.start)}–${esc(block.end)}</span>
          <div class="tt-actions">
            <button class="mini" type="button" data-launch-plan="${block.id}">start</button>
            <button class="mini" type="button" data-done-plan="${block.id}">${done ? "✓" : "done"}</button>
            <button class="mini" type="button" data-delete-plan="${block.id}">×</button>
          </div>
        </article>`;
      })
      .join("");
    const marker =
      day === today && nowMin >= START_HOUR * 60 && nowMin <= END_HOUR * 60
        ? `<i class="tt-now" style="top:${((nowMin - START_HOUR * 60) / 60) * HOUR_PX}px"></i>`
        : "";
    return `<div class="tt-day${day === today ? " today" : ""}"><h3>${label}</h3><div class="tt-col" style="height:${hours.length * HOUR_PX}px">${marker}${cards}</div></div>`;
  }).join("");

  return `
    <p class="kicker">${t("planKicker")}</p>
    <h1>${t("planTitle")}</h1>
    <p class="sub">${t("planSub")}</p>
    <div class="actions">
      <button class="hotbtn" type="button" data-fill-revision>${t("placeRevision")}</button>
      <button class="ghost" type="button" data-reschedule-missed>Reschedule missed</button>
      <button class="ghost" type="button" data-export-ics>Export .ics</button>
      <a class="ghost" href="/revise">${due.length} revision${due.length === 1 ? "" : "s"} due</a>
    </div>
    <div class="timetable">
      <div class="tt-hours">
        <h3></h3>
        <div>${hours.map((hour) => `<div style="height:${HOUR_PX}px">${String(hour).padStart(2, "0")}:00</div>`).join("")}</div>
      </div>
      ${columns}
    </div>
    <form class="form" data-add-plan>
      <label>day${selectHtml(
        "day",
        DAYS.map((label, day) => ({ value: String(day), label })),
        String(today),
      )}</label>
      <label>start<input name="start" type="time" required value="19:00"></label>
      <label>end<input name="end" type="time" required value="20:00"></label>
      <label>title<input name="title" required maxlength="80" placeholder="physics problems"></label>
      <label>kind${selectHtml(
        "kind",
        [
          { value: "study", label: "study" },
          { value: "revision", label: "revision" },
          { value: "duck", label: "rubber duck" },
        ],
        "study",
      )}</label>
      <label>subject${selectHtml("subjectId", subjectOptions, "")}</label>
      <div class="actions"><button class="hotbtn" type="submit">${t("addBlock")}</button></div>
    </form>
  `;
}
