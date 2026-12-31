import { selectHtml } from "../controls";
import { t } from "../i18n";
import { listChapters, listItems, listMarks, listSubjects } from "../db";
import { searchDesk, type SearchFilters } from "../search";
import { ITEM_LABEL, ITEM_TYPES } from "../types";
import { esc } from "../util";

export async function renderSearch(query = "", filters: SearchFilters = {}): Promise<string> {
  const [subjects, chapters, items, marks] = await Promise.all([
    listSubjects(),
    listChapters(),
    listItems(),
    listMarks(),
  ]);
  const hits = searchDesk(query, items, chapters, subjects, marks, filters);
  const q = query.trim();

  const highlight = (text: string) => {
    const safe = esc(text);
    if (!q) return safe;
    const token = q.split(/\s+/)[0];
    if (!token || token.length < 2) return safe;
    const re = new RegExp(`(${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
    return safe.replace(re, "<mark>$1</mark>");
  };

  return `
    <p class="kicker">// search · fuzzy ranking &amp; filters</p>
    <h1>${t("searchTitle")}</h1>
    <div class="actions">
      <button class="mini" type="button" data-open-palette>Open Cmd/Ctrl+K palette</button>
      <a class="mini" href="/graph">Concept graph</a>
    </div>
    <form class="form" data-search>
      <label>${t("query")}<input class="searchbox" name="q" value="${esc(query)}" placeholder="eigenvalue, mitosis, borrow checker"></label>
      <div class="filter-grid">
        <label>subject${selectHtml(
          "subjectId",
          [{ value: "", label: "all subjects" }].concat(subjects.map((s) => ({ value: s.id, label: s.name }))),
          filters.subjectId ?? "",
        )}</label>
        <label>type${selectHtml(
          "type",
          [{ value: "", label: "all types" }].concat(ITEM_TYPES.map((tp) => ({ value: tp, label: ITEM_LABEL[tp] }))),
          filters.type ?? "",
        )}</label>
        <label>confidence${selectHtml(
          "confidence",
          [
            { value: "", label: "any" },
            { value: "solid", label: "solid" },
            { value: "shaky", label: "shaky" },
            { value: "guessed", label: "guessed" },
            { value: "unmarked", label: "unmarked" },
          ],
          filters.confidence ?? "",
        )}</label>
        <label>language${selectHtml(
          "lang",
          [
            { value: "", label: "both" },
            { value: "en", label: "English" },
            { value: "hi", label: "Hinglish" },
          ],
          filters.lang ?? "",
        )}</label>
      </div>
      <div class="actions"><button class="hotbtn" type="submit">${t("searchBtn")}</button></div>
    </form>
    ${
      !q && !filters.subjectId && !filters.type && !filters.confidence && !filters.lang
        ? `<div class="empty">Type a fuzzy query or apply a filter above.</div>`
        : hits.length
          ? `<ul class="list">${hits
              .map(
                ({ item, chapter, subject, snippet, confidence }, index) => `
              <li>
                <a class="row" href="/item/${item.id}">
                  <span class="num">${String(index + 1).padStart(2, "0")}</span>
                  <span>
                    <b>${highlight(item.title)}</b>
                    <div class="muted">${esc(subject?.name ?? "")} / ${esc(chapter?.name ?? "")} · ${ITEM_LABEL[item.type]}${item.lang ? ` · ${item.lang}` : ""}${confidence ? ` · ${confidence}` : ""}</div>
                    ${snippet ? `<div class="snippet">${highlight(snippet)}</div>` : ""}
                  </span>
                </a>
              </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">Nothing matched “${esc(query)}”.</div>`
    }
  `;
}
