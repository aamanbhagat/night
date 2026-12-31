import { listChapters, listItems, listMistakes, listSubjects } from "../db";
import { renderInline, renderMarkdown } from "../markdown";
import type { FormulaPayload } from "../types";
import { esc } from "../util";

export async function renderCheatsheet(subjectFilter = ""): Promise<string> {
  const [subjects, chapters, items, mistakes] = await Promise.all([
    listSubjects(),
    listChapters(),
    listItems(),
    listMistakes(),
  ]);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));

  const formulas = items
    .filter((i) => i.type === "formula")
    .map((i) => {
      const ch = chapterById.get(i.chapterId);
      const sub = ch ? subjectById.get(ch.subjectId) : undefined;
      return { item: i, chapter: ch, subject: sub };
    })
    .filter((r) => !subjectFilter || r.subject?.id === subjectFilter);

  const openMistakes = mistakes
    .filter((m) => !m.resolved)
    .filter((m) => {
      if (!subjectFilter) return true;
      const it = items.find((i) => i.id === m.itemId);
      const ch = it ? chapterById.get(it.chapterId) : undefined;
      return ch?.subjectId === subjectFilter;
    });

  const filters = [`<a class="mini${!subjectFilter ? " on" : ""}" href="/cheatsheet">all</a>`]
    .concat(
      subjects.map(
        (s) =>
          `<a class="mini${subjectFilter === s.id ? " on" : ""}" href="/cheatsheet?subject=${encodeURIComponent(s.id)}">${esc(s.name)}</a>`,
      ),
    )
    .join("");

  return `
    <div class="no-print">
      <p class="kicker">// printable cheat sheet</p>
      <h1>Formulas &amp; <span>mistakes.</span></h1>
      <p class="sub">Print or save as PDF directly from your browser. Filter by subject before printing.</p>
      <div class="actions">
        <button class="hotbtn" type="button" data-print-page>Print / Save PDF</button>
        <a class="ghost" href="/backup">Back to backup</a>
      </div>
      <div class="actions">${filters}</div>
    </div>

    <div class="cheatsheet-print">
      <h2>Formulas (${formulas.length})</h2>
      ${
        formulas.length
          ? `<div class="sheet-grid">${formulas
              .map(({ item, subject, chapter }) => {
                const p = item.payload as FormulaPayload;
                const tex = p.expression.replace(/^\$\$?|\$\$?$/g, "").trim();
                return `<article class="sheet-card">
                  <div class="muted">${esc(subject?.name ?? "")} / ${esc(chapter?.name ?? "")}</div>
                  <b>${esc(item.title)}</b>
                  <div class="prose">${tex ? renderMarkdown(`$$${tex}$$`) : ""}</div>
                  ${p.meaning ? `<p class="hint">${renderInline(p.meaning)}</p>` : ""}
                </article>`;
              })
              .join("")}</div>`
          : `<div class="empty">No formula items found for this filter.</div>`
      }

      <h2>Open mistakes (${openMistakes.length})</h2>
      ${
        openMistakes.length
          ? `<ul class="list">${openMistakes
              .map(
                (m, i) =>
                  `<li class="row"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><b>${esc(m.title)}</b><div class="muted">${esc(m.note || m.given || "review needed")}${m.expected ? ` · expected: ${esc(m.expected)}` : ""}</div></span></li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No open mistakes for this filter.</div>`
      }
    </div>
  `;
}
