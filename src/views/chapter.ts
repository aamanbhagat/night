import { getLang, t } from "../i18n";
import { indexTopics, normalizeTopicKey } from "../shelf";
import { selectHtml } from "../controls";
import { getChapter, getSubject, listItems, listMarks } from "../db";
import { barHtml, chapterProgress } from "../progress";
import { ITEM_LABEL, ITEM_TYPES, type Item, type ItemType } from "../types";
import { esc, pad2 } from "../util";

const SECTION_META: Array<{ type: Exclude<ItemType, "topic">; kicker: string; heading: string }> = [
  { type: "note", kicker: "notes", heading: "Notes" },
  { type: "formula", kicker: "formulas", heading: "Formulas" },
  { type: "flash", kicker: "flashcards", heading: "Flashcards" },
  { type: "quiz", kicker: "quizzes", heading: "Quizzes" },
  { type: "problem", kicker: "problems", heading: "Problems" },
  { type: "link", kicker: "links", heading: "Links" },
  { type: "file", kicker: "files", heading: "Files" },
];

type IndexEntry = {
  anchor: Item;
  target: Item;
  hasEn: boolean;
  hasHi: boolean;
  done: boolean;
};

function buildTopicIndex(all: Item[], lang: "en" | "hi"): IndexEntry[] {
  const bare = indexTopics(all);
  const langTopics = all
    .filter((item) => item.type === "topic" && Boolean(item.lang))
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

  const byKey = new Map<string, { en?: Item; hi?: Item }>();
  for (const row of langTopics) {
    const k = normalizeTopicKey(row.title);
    const slot = byKey.get(k) ?? {};
    if (row.lang === "en" && !slot.en) slot.en = row;
    if (row.lang === "hi" && !slot.hi) slot.hi = row;
    byKey.set(k, slot);
  }

  const matchedKeys = new Set<string>();
  const entries: IndexEntry[] = bare.map((topic) => {
    const k = normalizeTopicKey(topic.title);
    matchedKeys.add(k);
    const slot = byKey.get(k);
    const preferred = lang === "hi" ? (slot?.hi ?? slot?.en) : (slot?.en ?? slot?.hi);
    const target = preferred ?? topic;
    return {
      anchor: topic,
      target,
      hasEn: Boolean(slot?.en),
      hasHi: Boolean(slot?.hi),
      done: Boolean(topic.done || target.done),
    };
  });

  // Include any standalone language-tagged topics that do not match a starter topic.
  for (const [k, slot] of byKey.entries()) {
    if (matchedKeys.has(k)) continue;
    const target = lang === "hi" ? (slot.hi ?? slot.en) : (slot.en ?? slot.hi);
    if (!target) continue;
    entries.push({
      anchor: target,
      target,
      hasEn: Boolean(slot.en),
      hasHi: Boolean(slot.hi),
      done: Boolean(target.done),
    });
  }

  return entries;
}

export async function renderChapter(subjectId: string, chapterId: string): Promise<string> {
  const subject = await getSubject(subjectId);
  const chapter = await getChapter(chapterId);
  if (!subject || !chapter) {
    return `<div class="empty">That chapter is gone. <a href="/">Back to the desk →</a></div>`;
  }
  const lang = getLang();
  const all = await listItems(chapterId);
  const progress = await chapterProgress(chapterId);
  const topicEntries = buildTopicIndex(all, lang);
  const firstTopic = topicEntries[0]?.target ?? all.find((item) => !item.lang || item.lang === lang);
  const typeOptions = ITEM_TYPES.map((type) => ({ value: type, label: ITEM_LABEL[type] }));
  const marks = new Map((await listMarks()).map((mark) => [mark.itemId, mark.confidence]));

  const visibleByType = new Map<Exclude<ItemType, "topic">, Item[]>();
  for (const meta of SECTION_META) {
    const rows = all
      .filter((item) => item.type === meta.type && (!item.lang || item.lang === lang))
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    if (rows.length) visibleByType.set(meta.type, rows);
  }

  const jumpChips: string[] = [];
  if (topicEntries.length) {
    const doneCount = topicEntries.filter((e) => e.done).length;
    jumpChips.push(
      `<a class="rm-chip${doneCount === topicEntries.length ? " done" : ""}" href="#sec-topics"><b>index</b><span>${doneCount}/${topicEntries.length}</span></a>`,
    );
  }
  for (const meta of SECTION_META) {
    const rows = visibleByType.get(meta.type);
    if (!rows?.length) continue;
    const doneCount = rows.filter((r) => r.done).length;
    jumpChips.push(
      `<a class="rm-chip${doneCount === rows.length ? " done" : ""}" href="#sec-${meta.type}"><b>${meta.kicker}</b><span>${rows.length}</span></a>`,
    );
  }

  const indexSection = topicEntries.length
    ? (() => {
        const doneCount = topicEntries.filter((e) => e.done).length;
        const pctVal = Math.round((doneCount / topicEntries.length) * 100);
        const rowsHtml = topicEntries
          .map((entry, idx) => {
            const conf = marks.get(entry.target.id) ?? marks.get(entry.anchor.id);
            const badges = [
              entry.hasEn ? `<span class="rm-lang">EN</span>` : "",
              entry.hasHi ? `<span class="rm-lang">HI</span>` : "",
            ]
              .filter(Boolean)
              .join("");
            const searchText = `${entry.anchor.title} ${entry.target.title} topic ${conf ?? ""}`.toLowerCase();
            return `
            <li class="tickrow rm-row" data-filter-text="${esc(searchText)}">
              <button class="tick${entry.done ? " on" : ""}" type="button" data-toggle-done="${entry.target.id}" aria-pressed="${entry.done}" aria-label="${entry.done ? "Mark undone" : "Mark done"}">${entry.done ? "✓" : ""}</button>
              <a class="row" href="/item/${entry.target.id}">
                <span class="num">${pad2(idx + 1)}</span>
                <span class="rm-title">
                  <b>${esc(entry.anchor.title)}</b>
                  ${badges ? `<span class="rm-badges">${badges}</span>` : ""}
                </span>
                <span class="meta-r">${conf ? esc(conf) : entry.done ? "done" : "open"}</span>
              </a>
            </li>`;
          })
          .join("");
        return `
        <div class="rm-section" id="sec-topics">
          <div class="rm-sec-head">
            <span>// full content index</span>
            <span class="meta-r">${barHtml({ done: doneCount, total: topicEntries.length, percent: pctVal })} ${doneCount}/${topicEntries.length} · ${pctVal}%</span>
          </div>
          <ul class="list rm-list">${rowsHtml}</ul>
        </div>`;
      })()
    : "";

  const typeSections = SECTION_META.map((meta) => {
    const rows = visibleByType.get(meta.type);
    if (!rows?.length) return "";
    const doneCount = rows.filter((r) => r.done).length;
    const rowsHtml = rows
      .map((item, idx) => {
        const conf = marks.get(item.id);
        const searchText = `${item.title} ${ITEM_LABEL[item.type]} ${meta.kicker} ${conf ?? ""}`.toLowerCase();
        return `
          <li class="tickrow rm-row" data-filter-text="${esc(searchText)}">
            <button class="tick${item.done ? " on" : ""}" type="button" data-toggle-done="${item.id}" aria-pressed="${item.done}" aria-label="${item.done ? "Mark undone" : "Mark done"}">${item.done ? "✓" : ""}</button>
            <a class="row" href="/item/${item.id}">
              <span class="num">${pad2(idx + 1)}</span>
              <span class="rm-title">
                <b>${esc(item.title)}</b>
                ${item.lang ? `<span class="rm-badges"><span class="rm-lang">${item.lang === "hi" ? "HI" : "EN"}</span></span>` : ""}
              </span>
              <span class="meta-r">${conf ? esc(conf) : item.done ? "done" : "open"}</span>
            </a>
          </li>`;
      })
      .join("");
    return `
      <div class="rm-section" id="sec-${meta.type}">
        <div class="rm-sec-head">
          <span>// ${meta.kicker}</span>
          <span class="meta-r">${doneCount}/${rows.length} done</span>
        </div>
        <ul class="list rm-list">${rowsHtml}</ul>
      </div>`;
  }).join("");

  const hasContent = Boolean(indexSection || typeSections);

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
      ${jumpChips.length > 1 ? `<div class="rm-chips" aria-label="Jump to section">${jumpChips.join("")}</div>` : ""}
      <label class="filter">${t("findShelf")}<input data-filter-list placeholder="topic, note, formula, card, quiz"></label>
      ${
        hasContent
          ? `<div class="rm-sections" data-filter-target>${indexSection}${typeSections}</div>`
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
