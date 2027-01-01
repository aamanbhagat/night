import { barHtml } from "../progress";
import { indexTopics } from "../shelf";
import type { Chapter, Confidence, Item, Subject } from "../types";
import { esc, pad2, pct } from "../util";

function isMetaChapter(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    n === "roadmap" ||
    n === "a–z index" ||
    n === "a-z index" ||
    n === "practice and resources" ||
    n === "projects and resources" ||
    n === "safe activities and resources" ||
    n === "safe experiments and resources"
  );
}

function shortSectionCode(name: string, fallbackIndex: number): string {
  const m = name.match(/^(§\d+|Module\s*\d+|Unit\s*\d+|Part\s*\d+|Phase\s*\d+)/i);
  return m ? m[1] : pad2(fallbackIndex + 1);
}

function topicLangBadges(topic: Item, chapterItems: Item[]): string {
  const prefix = `${topic.title} `;
  const hasEn = chapterItems.some(
    (row) => row.lang === "en" && row.type === "note" && (row.title === topic.title || row.title.startsWith(prefix)),
  );
  const hasHi = chapterItems.some(
    (row) => row.lang === "hi" && row.type === "note" && (row.title === topic.title || row.title.startsWith(prefix)),
  );
  const badges: string[] = [];
  if (hasEn) badges.push(`<span class="rm-lang">EN</span>`);
  if (hasHi) badges.push(`<span class="rm-lang">HI</span>`);
  return badges.join("");
}

export function renderRoadmapIndex(
  subject: Subject,
  allChapters: Chapter[],
  allItems: Item[],
  markById: Map<string, Confidence>,
): string {
  const subjectChapters = allChapters
    .filter((c) => c.subjectId === subject.id)
    .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

  const sections = subjectChapters.filter((c) => !isMetaChapter(c.name));
  const extras = subjectChapters.filter((c) => isMetaChapter(c.name) && c.name.trim().toLowerCase() !== "roadmap");
  if (!sections.length) return "";

  const itemsByChapter = new Map<string, Item[]>();
  for (const item of allItems) {
    let list = itemsByChapter.get(item.chapterId);
    if (!list) {
      list = [];
      itemsByChapter.set(item.chapterId, list);
    }
    list.push(item);
  }

  let totalTopics = 0;
  let totalDone = 0;

  const sectionData = sections.map((chapter, idx) => {
    const chapterItems = (itemsByChapter.get(chapter.id) ?? []).sort(
      (a, b) => a.order - b.order || a.createdAt - b.createdAt,
    );
    const bareTopics = indexTopics(chapterItems).filter((row) => row.type === "topic");
    const topics = bareTopics.length
      ? bareTopics
      : chapterItems.filter((row) => (row.type === "topic" || row.type === "note") && !row.lang);
    const done = topics.filter((row) => row.done).length;
    totalTopics += topics.length;
    totalDone += done;
    return {
      chapter,
      code: shortSectionCode(chapter.name, idx),
      chapterItems,
      topics,
      done,
      total: topics.length,
      percent: pct(done, topics.length),
    };
  });

  if (!totalTopics) return "";

  const overallPercent = pct(totalDone, totalTopics);
  const jumpChips = sectionData
    .map(
      (s) => `
      <a class="rm-chip${s.done === s.total && s.total > 0 ? " done" : ""}" href="#roadmap-sec-${esc(s.chapter.id)}" title="${esc(s.chapter.name)}">
        <b>${esc(s.code)}</b>
        <span>${s.done}/${s.total}</span>
      </a>`,
    )
    .join("");

  const sectionBlocks = sectionData
    .map((s) => {
      const sectionLower = s.chapter.name.toLowerCase();
      const rows = s.topics
        .map((topic, tIdx) => {
          const conf = markById.get(topic.id);
          const badges = topicLangBadges(topic, s.chapterItems);
          const searchHay = `${sectionLower} ${topic.title.toLowerCase()} ${conf ?? ""}`;
          return `
            <li class="tickrow rm-row" data-filter-text="${esc(searchHay)}">
              <button class="tick${topic.done ? " on" : ""}" type="button" data-toggle-done="${esc(topic.id)}" aria-pressed="${topic.done}" aria-label="${topic.done ? "Mark undone" : "Mark done"}">${topic.done ? "✓" : ""}</button>
              <a class="row" href="/item/${esc(topic.id)}">
                <span class="num">${pad2(tIdx + 1)}</span>
                <span class="rm-title">
                  <b>${esc(topic.title)}</b>
                  ${badges ? `<span class="rm-badges">${badges}</span>` : ""}
                </span>
                <span class="meta-r">${conf ? esc(conf) : topic.done ? "done" : "open"}</span>
              </a>
            </li>`;
        })
        .join("");

      return `
        <div class="rm-section" id="roadmap-sec-${esc(s.chapter.id)}">
          <div class="rm-sec-head">
            <a href="/s/${esc(subject.id)}/c/${esc(s.chapter.id)}">${esc(s.chapter.name)}</a>
            <span class="meta-r">${barHtml({ done: s.done, total: s.total, percent: s.percent })} ${s.done}/${s.total} · ${s.percent}%</span>
          </div>
          <ul class="list rm-list">${rows}</ul>
        </div>`;
    })
    .join("");

  const extraLinks = extras
    .map((c) => {
      const note = (itemsByChapter.get(c.id) ?? []).find((row) => row.type === "note");
      const href = note ? `/item/${note.id}` : `/s/${subject.id}/c/${c.id}`;
      return `<a class="mini" href="${esc(href)}">${esc(c.name)} →</a>`;
    })
    .join("");

  return `
    <section class="block rm-index-block" id="complete-topic-index">
      <p class="k">// complete topic index</p>
      <div class="row-head">
        <h2>Whole index roadmap</h2>
        <span class="muted">${totalDone} of ${totalTopics} done · ${overallPercent}%</span>
      </div>
      <div class="fp" style="border:1px solid var(--ink);margin-top:12px">
        ${barHtml({ done: totalDone, total: totalTopics, percent: overallPercent }, true)}
        <b>${overallPercent}%</b>
      </div>
      <div class="rm-chips" aria-label="Jump to section">${jumpChips}</div>
      <label class="filter">filter index<input data-filter-list placeholder="search any section or topic in ${esc(subject.name)}…"></label>
      <div class="rm-sections" data-filter-target>${sectionBlocks}</div>
      ${
        extraLinks
          ? `<div class="rm-extras"><span class="k">// quick reference</span><div class="actions">${extraLinks}</div></div>`
          : ""
      }
    </section>
  `;
}
