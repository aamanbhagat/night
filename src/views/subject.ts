import { t } from "../i18n";
import { nextOpenTopic } from "../accuracy";
import { getSubject, listChapters, listItems, listMarks, listMistakes } from "../db";
import { barHtml, progressMaps, subjectProgress } from "../progress";
import { esc, pad2 } from "../util";

export async function renderSubject(id: string): Promise<string> {
  const subject = await getSubject(id);
  if (!subject) return `<div class="empty">That subject is gone. <a href="/">Back to the desk →</a></div>`;
  const chapters = await listChapters(id);
  const progress = await subjectProgress(id);
  const maps = await progressMaps();
  const marks = await listMarks();
  const shaky = marks.filter((mark) => mark.confidence !== "solid").length;
  const chaptersHere = new Set(chapters.map((chapter) => chapter.id));
  const subjectItems = (await listItems()).filter((item) => chaptersHere.has(item.chapterId));
  const itemById = new Map(subjectItems.map((item) => [item.id, item]));
  const weak = marks
    .filter((mark) => mark.confidence !== "solid" && itemById.has(mark.itemId))
    .map((mark) => ({ item: itemById.get(mark.itemId)!, confidence: mark.confidence }));
  const misses = (await listMistakes()).filter((mistake) => !mistake.resolved && mistake.itemId && itemById.has(mistake.itemId));
  const next = await nextOpenTopic();
  const nextHere = next && next.subject.id === subject.id ? next : null;
  const rows = [];
  for (const [index, chapter] of chapters.entries()) {
    const chapterProg = maps.byChapter.get(chapter.id) ?? { done: 0, total: 0, percent: 0 };
    rows.push(`
      <li data-filter-text="${esc(chapter.name.toLowerCase())}">
        <a class="row" href="/s/${subject.id}/c/${chapter.id}">
          <span class="num">${pad2(index + 1)}</span>
          <span>
            <b>${esc(chapter.name)}</b>
            <div class="muted">${chapterProg.done} of ${chapterProg.total} done</div>
          </span>
          <span class="meta-r">${barHtml(chapterProg)} ${chapterProg.percent}%</span>
        </a>
      </li>
    `);
  }

  return `
    <p class="kicker">// ${esc(subject.name)}</p>
    <h1>${esc(subject.name)}</h1>
    <p class="sub">${progress.done} of ${progress.total} ${t("itemsDone")} · ${progress.percent}% · ${shaky} marked not solid across the desk</p>
    <div class="fp" style="border:1px solid var(--ink);margin-top:16px">${barHtml(progress, true)} <b>${progress.percent}%</b></div>
    ${
      nextHere
        ? `<div class="cta"><a class="open" href="/item/${nextHere.item.id}"><span>${esc(nextHere.item.title)}</span><span>→</span></a><p class="trust">${t("nextTopic")} · ${esc(nextHere.chapter.name)}</p></div>`
        : ""
    }
    <div class="actions">
      <button class="mini" type="button" data-move-subject="${subject.id}" data-dir="-1">${t("moveUp")}</button>
      <button class="mini" type="button" data-move-subject="${subject.id}" data-dir="1">${t("moveDown")}</button>
      <button class="mini" type="button" data-rename-subject="${subject.id}">${t("rename")}</button>
      <button class="mini danger" type="button" data-delete-subject="${subject.id}">${t("deleteSubject")}</button>
    </div>
    <section class="block">
      <p class="k">// weak</p>
      <h2>Drill these next</h2>
      ${
        weak.length || misses.length
          ? `<ul class="list">${[
              ...weak.map(
                (row, index) =>
                  `<li><a class="row" href="/item/${row.item.id}"><span class="num">${String(index + 1).padStart(2, "0")}</span><span><b>${esc(row.item.title)}</b><div class="muted">${esc(row.confidence)}</div></span></a></li>`,
              ),
              ...misses.map(
                (mistake, index) =>
                  `<li><a class="row" href="/item/${mistake.itemId}"><span class="num">${String(weak.length + index + 1).padStart(2, "0")}</span><span><b>${esc(mistake.title)}</b><div class="muted">${esc(mistake.note || "missed")}</div></span></a></li>`,
              ),
            ].join("")}</ul>`
          : `<div class="empty">Nothing weak on this subject yet.</div>`
      }
    </section>
    <section class="block">
      <p class="k">// chapters</p>
      <div class="row-head">
        <h2>${t("chapters")}</h2>
      </div>
      <label class="filter">${t("findChapter")}<input data-filter-list placeholder="kinematics, ownership, regression"></label>
      ${rows.length ? `<ul class="list" data-filter-target>${rows.join("")}</ul>` : `<div class="empty">No chapters yet. Add the first one below.</div>`}
      <form class="form" data-add-chapter="${subject.id}">
        <label>${t("newChapter")}<input name="name" maxlength="80" required placeholder="e.g. kinematics"></label>
        <div class="actions"><button class="hotbtn" type="submit">${t("addChapter")}</button></div>
      </form>
    </section>
  `;
}
