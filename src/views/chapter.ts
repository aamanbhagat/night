import { t } from "../i18n";
import { chapterListItems, indexTopics } from "../shelf";
import { selectHtml } from "../controls";
import { getChapter, getSubject, listItems, listMarks } from "../db";
import { barHtml, chapterProgress } from "../progress";
import { ITEM_LABEL, ITEM_TYPES } from "../types";
import { esc, pad2 } from "../util";

export async function renderChapter(subjectId: string, chapterId: string): Promise<string> {
  const subject = await getSubject(subjectId);
  const chapter = await getChapter(chapterId);
  if (!subject || !chapter) {
    return `<div class="empty">That chapter is gone. <a href="/">Back to the desk →</a></div>`;
  }
  const all = await listItems(chapterId);
  const items = chapterListItems(all);
  const progress = await chapterProgress(chapterId);
  const firstTopic = indexTopics(all)[0] ?? items[0];
  const typeOptions = ITEM_TYPES.map((type) => ({ value: type, label: ITEM_LABEL[type] }));
  const marks = new Map((await listMarks()).map((mark) => [mark.itemId, mark.confidence]));

  return `
    <p class="kicker">// <a href="/s/${subject.id}">${esc(subject.name)}</a> / ${esc(chapter.name)}</p>
    <h1>${esc(chapter.name)}</h1>
    <p class="sub">${progress.done} of ${progress.total} done · ${progress.percent}%</p>
    <div class="actions">
      <button class="mini" type="button" data-move-chapter="${chapter.id}" data-dir="-1">${t("moveUp")}</button>
      <button class="mini" type="button" data-move-chapter="${chapter.id}" data-dir="1">${t("moveDown")}</button>
      <button class="mini" type="button" data-rename-chapter="${chapter.id}">${t("rename")}</button>
      <button class="mini danger" type="button" data-delete-chapter="${chapter.id}" data-subject="${subject.id}">${t("deleteChapter")}</button>
      <a class="mini" href="/practice/quiz/${chapter.id}">${t("quizChapter")}</a>
      <a class="mini" href="/practice/exam/${chapter.id}">chapter exam</a>
      ${firstTopic ? `<a class="mini" href="/item/${firstTopic.id}">${t("studyTest")}</a>` : ""}
    </div>
    <section class="block">
      <p class="k">// items</p>
      <h2>${t("onShelf")}</h2>
      <label class="filter">${t("findShelf")}<input data-filter-list placeholder="topic, note, formula"></label>
      ${
        items.length
          ? `<ul class="list" data-filter-target>${items
              .map(
                (item, index) => `
            <li class="tickrow" data-filter-text="${esc(item.title.toLowerCase())}">
              <button class="tick${item.done ? " on" : ""}" type="button" data-toggle-done="${item.id}" aria-pressed="${item.done}" aria-label="${item.done ? "Mark undone" : "Mark done"}">${item.done ? "✓" : ""}</button>
              <a class="row" href="/item/${item.id}">
                <span class="num">${pad2(index + 1)}</span>
                <span>
                  <b>${esc(item.title)}</b>
                  <div class="muted">${ITEM_LABEL[item.type]}${item.done ? " · done" : ""}${marks.get(item.id) ? ` · ${marks.get(item.id)}` : ""}</div>
                </span>
                <span class="meta-r">${item.done ? "done" : "open"}</span>
              </a>
            </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">This chapter is empty. Add a note, card, or problem.</div>`
      }
      <form class="form" data-add-item="${chapter.id}">
        <label>${t("type")}${selectHtml("type", typeOptions, "note")}</label>
        <label>${t("title")}<input name="title" maxlength="200" required placeholder="title"></label>
        <div class="actions"><button class="hotbtn" type="submit">${t("addItem")}</button></div>
        <p class="hint">You will fill in the body on the next screen.</p>
      </form>
    </section>
    <div class="fp" style="border:1px solid var(--ink);margin-top:18px">${barHtml(progress, true)} <b>${progress.percent}%</b></div>
  `;
}
