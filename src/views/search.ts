import { t } from "../i18n";
import { listChapters, listItems, listSubjects } from "../db";
import { ITEM_LABEL } from "../types";
import { esc, itemText } from "../util";

export async function renderSearch(query = ""): Promise<string> {
  const q = query.trim().toLowerCase();
  const items = await listItems();
  const chapters = new Map((await listChapters()).map((chapter) => [chapter.id, chapter]));
  const subjects = new Map((await listSubjects()).map((subject) => [subject.id, subject]));
  const hits = [];
  if (q) {
    for (const item of items) {
      const hay = `${item.title} ${ITEM_LABEL[item.type]} ${itemText(item.payload)}`.toLowerCase();
      if (!hay.includes(q)) continue;
      const chapter = chapters.get(item.chapterId);
      const subject = chapter ? subjects.get(chapter.subjectId) : undefined;
      hits.push({ item, chapter, subject });
    }
  }

  return `
    <p class="kicker">// search</p>
    <h1>${t("searchTitle")}</h1>
    <form class="form" data-search>
      <label>${t("query")}<input class="searchbox" name="q" value="${esc(query)}" placeholder="eigenvalue, mitosis, borrow checker"></label>
      <div class="actions"><button class="hotbtn" type="submit">${t("searchBtn")}</button></div>
    </form>
    ${
      !q
        ? `<div class="empty">Type a word from a title, note, card, or question.</div>`
        : hits.length
          ? `<ul class="list">${hits
              .map(
                ({ item, chapter, subject }, index) => `
              <li>
                <a class="row" href="/item/${item.id}">
                  <span class="num">${String(index + 1).padStart(2, "0")}</span>
                  <span>
                    <b>${esc(item.title)}</b>
                    <div class="muted">${esc(subject?.name ?? "")} / ${esc(chapter?.name ?? "")} · ${ITEM_LABEL[item.type]}</div>
                  </span>
                </a>
              </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">Nothing matched “${esc(query)}”.</div>`
    }
  `;
}
