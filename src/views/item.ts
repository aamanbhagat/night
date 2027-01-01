import { getLang, t } from "../i18n";
import { selectHtml } from "../controls";
import { getChapter, getFile, getItem, getMark, getSubject, listAttempts, listChapters, listItems, listMarks, listSubjects } from "../db";
import { extractFormulaMasks } from "../cloze";
import { buildConceptGraph, buildLinkResolver, extractPrerequisites } from "../graph";
import { itemForLang } from "../locale";
import { renderInline, renderMarkdown, withHeadingIds } from "../markdown";
import { renderLessonProblems, splitLessonProblems } from "../lesson-problems";
import { renderRoadmapIndex } from "./roadmap-index";
import { shelfForTopic } from "../shelf";
import { renderToc } from "../toc";
import type {
  FilePayload,
  FlashPayload,
  FormulaPayload,
  Item,
  LinkPayload,
  NotePayload,
  ProblemPayload,
  QuizPayload,
  TopicPayload,
} from "../types";
import { ITEM_LABEL } from "../types";
import { esc } from "../util";

function editorFields(item: Item): string {
  switch (item.type) {
    case "note": {
      const payload = item.payload as NotePayload;
      return `<label>markdown<textarea name="markdown">${esc(payload.markdown)}</textarea></label>
        <p class="hint">Supports $...$ math, [[wikilinks]], Prerequisites: [[A]], {{c1::cloze}}, \`\`\`mermaid, \`\`\`plot, \`\`\`svg, and runnable js/py/rs code fences.</p>`;
    }
    case "formula": {
      const payload = item.payload as FormulaPayload;
      return `<label>expression<textarea name="expression">${esc(payload.expression)}</textarea></label>
        <label>meaning<textarea name="meaning">${esc(payload.meaning)}</textarea></label>`;
    }
    case "link": {
      const payload = item.payload as LinkPayload;
      return `<label>url<input name="url" type="url" value="${esc(payload.url)}" placeholder="https://"></label>
        <label>note<textarea name="note">${esc(payload.note)}</textarea></label>`;
    }
    case "flash": {
      const payload = item.payload as FlashPayload;
      return `<label>front<textarea name="front">${esc(payload.front)}</textarea></label>
        <label>back<textarea name="back">${esc(payload.back)}</textarea></label>`;
    }
    case "quiz": {
      const payload = item.payload as QuizPayload;
      return `        <label>kind${selectHtml(
          "kind",
          [
            { value: "mcq", label: "multiple choice" },
            { value: "short", label: "short answer" },
          ],
          payload.kind,
        )}</label>
        <label>prompt<textarea name="prompt">${esc(payload.prompt)}</textarea></label>
        <label>choices, one per line<textarea name="choices">${esc(payload.choices.join("\n"))}</textarea></label>
        <label>answer<input name="answer" value="${esc(payload.answer)}"></label>`;
    }
    case "problem": {
      const payload = item.payload as ProblemPayload;
      return `<label>prompt<textarea name="prompt">${esc(payload.prompt)}</textarea></label>
        <label>solution<textarea name="solution">${esc(payload.solution)}</textarea></label>`;
    }
    case "file": {
      const payload = item.payload as FilePayload;
      return `<p class="hint">${payload.filename ? esc(payload.filename) : "no file yet"} · ${payload.size || 0} bytes</p>
        <label>replace file<input name="file" type="file" accept="image/*,.pdf,application/pdf"></label>`;
    }
    case "topic": {
      const payload = item.payload as TopicPayload;
      return `<label>topic<textarea name="detail">${esc(payload.detail || item.title)}</textarea></label>`;
    }
  }
}

async function reader(item: Item, resolveLink: (target: string) => Item | undefined): Promise<string> {
  switch (item.type) {
    case "note":
      return `<div class="prose">${renderMarkdown((item.payload as NotePayload).markdown || "_empty note_", { resolveLink })}</div>`;
    case "formula": {
      const payload = item.payload as FormulaPayload;
      const tex = payload.expression.replace(/^\$\$?|\$\$?$/g, "").trim();
      const mask = extractFormulaMasks(item)[0];
      return `<div class="prose" data-formula-full>${renderMarkdown(tex ? `$$${tex}$$` : "")}</div>
        ${
          mask
            ? `<div class="panel" data-formula-mask hidden><div class="body"><p class="hint">Recall the hidden part:</p><div class="prose">${mask.promptHtml}</div><button type="button" class="mini" data-cloze-reveal data-cloze-answer="${esc(mask.answer)}" aria-pressed="false">[reveal RHS]</button></div></div>
               <div class="actions"><button type="button" class="mini" data-toggle-formula-mask>Mask formula</button></div>`
            : ""
        }
        <p class="prose">${renderInline(payload.meaning || "")}</p>`;
    }
    case "link": {
      const payload = item.payload as LinkPayload;
      return `<p><a class="open" href="${esc(payload.url)}" target="_blank" rel="noopener"><span>Open link</span><span>→</span></a></p>
        <p class="prose">${esc(payload.note)}</p>
        <p class="muted">${esc(payload.url)}</p>`;
    }
    case "flash": {
      const payload = item.payload as FlashPayload;
      return `<div class="panel flash" data-flash data-flash-item="${item.id}">
        <div>
          <div class="side">front · click to flip</div>
          <div class="prose" data-flash-face>${renderInline(payload.front || "empty")}</div>
        </div>
      </div>`;
    }
    case "quiz": {
      const payload = item.payload as QuizPayload;
      const choices =
        payload.kind === "mcq"
          ? payload.choices
              .map((choice) => `<button type="button" class="choice" data-choice="${esc(choice)}">${esc(choice)}</button>`)
              .join("")
          : `<form class="form" data-short-quiz data-quiz-item="${item.id}"><label>your answer<input name="answer" required></label><button class="hotbtn" type="submit">Check</button></form>`;
      return `<div class="prose">${renderMarkdown(payload.prompt || "", { resolveLink })}</div>
        <div data-quiz-box data-quiz-item="${item.id}">${choices}</div>
        <p data-quiz-result></p>`;
    }
    case "problem": {
      const payload = item.payload as ProblemPayload;
      return `<div class="prose">${renderMarkdown(payload.prompt || "", { resolveLink })}</div>
        <div class="actions"><button class="ghost" type="button" data-reveal>Reveal solution</button></div>
        <div class="panel" data-solution hidden><div class="body prose">${renderMarkdown(payload.solution || "", { resolveLink })}</div></div>`;
    }
    case "topic": {
      const payload = item.payload as TopicPayload;
      return `<div class="prose">${renderMarkdown(payload.detail || item.title, { resolveLink })}</div>`;
    }
    case "file": {
      const payload = item.payload as FilePayload;
      if (!payload.fileId) return `<div class="empty">No file uploaded yet.</div>`;
      const file = await getFile(payload.fileId);
      if (!file) return `<div class="empty">The file is missing from this browser.</div>`;
      const url = URL.createObjectURL(file.blob);
      if (file.mime.startsWith("image/")) return `<img class="fileimg" src="${url}" alt="${esc(file.name)}">`;
      return `<iframe class="fileframe" src="${url}" title="${esc(file.name)}"></iframe>`;
    }
  }
}

async function learnedText(item: Item, resolveLink: (target: string) => Item | undefined): Promise<string> {
  if (item.type === "note") return renderMarkdown((item.payload as NotePayload).markdown || item.title, { resolveLink });
  if (item.type === "problem") return renderMarkdown((item.payload as ProblemPayload).prompt || item.title, { resolveLink });
  if (item.type === "formula") {
    const payload = item.payload as FormulaPayload;
    return renderMarkdown(`${payload.expression}\n\n${payload.meaning}`, { resolveLink });
  }
  if (item.type === "topic") return renderMarkdown((item.payload as TopicPayload).detail || item.title, { resolveLink });
  return esc(item.title);
}

async function studyDesk(item: Item, resolveLink: (target: string) => Item | undefined): Promise<string> {
  if (!["topic", "note", "problem", "formula"].includes(item.type)) return "";
  const mark = await getMark(item.id);
  return `
    <section class="block" data-study>
      <p class="k">${t("afterLearn")}</p>
      <h2>${t("testHere")}</h2>
      <p class="sub">${t("testSub")}</p>
      <div class="tabs" role="tablist">
        <button type="button" data-method="duck" aria-selected="true">${t("duck")}</button>
        <button type="button" data-method="blurt" aria-selected="false">${t("blurt")}</button>
        <button type="button" data-method="feynman" aria-selected="false">${t("feynman")}</button>
        <button type="button" data-method="exam" aria-selected="false">${t("exam")}</button>
        <button type="button" data-method="stuck" aria-selected="false">${t("stuck")}</button>
      </div>

      <form class="form" data-duck data-method-panel="duck">
        <input type="hidden" name="itemId" value="${item.id}">
        <input type="hidden" name="topic" value="${esc(item.title)}">
        <input type="hidden" name="mode" value="duck">
        <p class="hint">${t("duckHint")}</p>
        <label>${t("yourExplanation")}<textarea name="answer" id="item-duck-input" required placeholder="${t("teachStart")}"></textarea></label>
        <div class="actions">
          <button class="hotbtn" type="submit">${t("checkDuck")}</button>
          <button class="mini" type="button" data-voice-for="item-duck-input">🎤 Voice</button>
        </div>
      </form>

      <div class="form" data-method-panel="blurt" hidden>
        <p class="hint">${t("blurtHint")}</p>
        <label>${t("brainDump")}<textarea data-blurt id="item-blurt-input" rows="6" placeholder="${t("rememberAll")}"></textarea></label>
        <div class="actions">
          <button class="mini" type="button" data-voice-for="item-blurt-input">🎤 Voice</button>
          <button class="ghost" type="button" data-reveal-topic>${t("revealStudied")}</button>
        </div>
        <div class="prose" data-topic-body hidden>${await learnedText(item, resolveLink)}</div>
        <label>${t("whatMissed")}<textarea data-blurt-missed rows="3" placeholder="${t("missedPoints")}"></textarea></label>
        <div class="actions"><button class="ghost" type="button" data-save-blurt="${item.id}">${t("saveGaps")}</button></div>
      </div>

      <form class="form" data-duck data-method-panel="feynman" hidden>
        <input type="hidden" name="itemId" value="${item.id}">
        <input type="hidden" name="topic" value="${esc(item.title)}">
        <input type="hidden" name="mode" value="feynman">
        <p class="hint">${t("feynmanHint")}</p>
        <label>${t("plainExplanation")}<textarea name="answer" id="item-feynman-input" required placeholder="${t("explainBeginner")}"></textarea></label>
        <div class="actions">
          <button class="hotbtn" type="submit">${t("checkPlain")}</button>
          <button class="mini" type="button" data-voice-for="item-feynman-input">🎤 Voice</button>
        </div>
      </form>

      <div class="form" data-method-panel="exam" hidden>
        <p class="hint">${t("examHint")}</p>
        <div class="actions"><button class="ghost" type="button" data-exam-question="${item.id}">${t("giveQuestion")}</button></div>
        <p data-exam-prompt class="prose"></p>
        <form class="form" data-duck>
          <input type="hidden" name="itemId" value="${item.id}">
          <input type="hidden" name="topic" value="${esc(item.title)}">
          <input type="hidden" name="mode" value="exam">
          <input type="hidden" name="question" value="" data-exam-question-field>
          <label>${t("yourAnswer")}<textarea name="answer" required placeholder="${t("answerQuestion")}"></textarea></label>
          <div class="actions"><button class="hotbtn" type="submit">${t("markAnswer")}</button></div>
        </form>
      </div>

      <form class="form" data-stuck data-method-panel="stuck" hidden>
        <input type="hidden" name="itemId" value="${item.id}">
        <p class="hint">${t("stuckHint")}</p>
        <label>${t("whatStuck")}<input name="note" required maxlength="200" placeholder="${t("stuckPlaceholder")}"></label>
        <div class="actions"><button class="ghost" type="submit">${t("saveErrorLog")}</button></div>
      </form>

      <div data-duck-result></div>
      <div class="actions">
        <button class="mini" type="button" data-confidence="guessed" data-item="${item.id}">${t("guessed")}</button>
        <button class="mini" type="button" data-confidence="shaky" data-item="${item.id}">${t("shaky")}</button>
        <button class="hotbtn" type="button" data-confidence="solid" data-item="${item.id}">${t("solid")}</button>
      </div>
      <p class="muted">${mark ? `${t("lastRating")}: ${mark.confidence}` : t("rateAfter")}</p>
    </section>
  `;
}

export async function renderItem(id: string): Promise<string> {
  const stored = await getItem(id);
  if (!stored) return `<div class="empty">That item is gone. <a href="/">Back to the desk →</a></div>`;
  const [chapterItems, allItems, allSubjects, allChapters, allMarks] = await Promise.all([
    listItems(stored.chapterId),
    listItems(),
    listSubjects(),
    listChapters(),
    listMarks(),
  ]);
  const item = itemForLang(stored, chapterItems);
  const chapter = await getChapter(item.chapterId);
  const subject = chapter ? await getSubject(chapter.subjectId) : undefined;
  const topicAnchor =
    stored.type === "topic" && !stored.lang
      ? stored
      : chapterItems.find((row) => row.type === "topic" && !row.lang && (row.title === stored.title || stored.title.startsWith(row.title)));

  const resolveLink = buildLinkResolver(allItems);
  const lessonSource =
    item.type === "topic"
      ? (item.payload as TopicPayload).detail || item.title
      : item.type === "note"
        ? (item.payload as NotePayload).markdown || item.title
        : "";
  const split = lessonSource ? splitLessonProblems(lessonSource) : { lesson: "", problems: [] };
  const rendered = lessonSource ? withHeadingIds(renderMarkdown(split.lesson || lessonSource, { resolveLink })) : null;
  const body = rendered ? `<div class="prose">${rendered.html}</div>` : await reader(item, resolveLink);
  const attempts = await listAttempts((topicAnchor ?? item).id);

  // Concept graph prerequisites & backlinks
  const prereqNames = lessonSource ? extractPrerequisites(lessonSource) : [];
  const markById = new Map(allMarks.map((m) => [m.itemId, m.confidence]));
  const unstudiedPrereqs: Array<{ title: string; id?: string }> = [];
  for (const name of prereqNames) {
    const target = resolveLink(name);
    if (!target || !target.done || markById.get(target.id) !== "solid") {
      unstudiedPrereqs.push({ title: target?.title ?? name, id: target?.id });
    }
  }
  const graph = buildConceptGraph(allSubjects, allChapters, allItems, allMarks);
  const node = graph.byItem.get(item.id) ?? graph.byItem.get((topicAnchor ?? item).id);
  const backlinks = (node?.incoming ?? []).map((bid) => allItems.find((i) => i.id === bid)).filter((x): x is Item => Boolean(x));

  const isRoadmapPage =
    Boolean(subject) &&
    item.type === "note" &&
    item.title.trim().toLowerCase() === "roadmap" &&
    chapter?.name.trim().toLowerCase() === "roadmap";
  const roadmapIndexHtml =
    isRoadmapPage && subject ? renderRoadmapIndex(subject, allChapters, allItems, markById) : "";

  const shelf = topicAnchor ? shelfForTopic(topicAnchor, chapterItems) : [];
  const shelfHtml = [];
  for (const piece of shelf) {
    shelfHtml.push(`<article class="shelf-piece"><p class="k">${ITEM_LABEL[piece.type]}</p>${await reader(piece, resolveLink)}</article>`);
  }

  return `
    <p class="kicker">// ${subject ? `<a href="/s/${subject.id}">${esc(subject.name)}</a>` : "subject"} / ${
      chapter ? `<a href="/s/${chapter.subjectId}/c/${chapter.id}">${esc(chapter.name)}</a>` : "chapter"
    } / ${ITEM_LABEL[item.type]}</p>
    <h1>${esc(topicAnchor?.title ?? item.title)}</h1>
    <div class="actions">
      <button class="hotbtn" type="button" data-toggle-done="${(topicAnchor ?? item).id}">${(topicAnchor ?? item).done ? t("markUndone") : t("markDone")}</button>
      <button class="mini" type="button" data-start-topic-timer data-subject="${esc(subject?.id ?? "")}" data-chapter="${esc(chapter?.id ?? "")}" data-item="${esc((topicAnchor ?? item).id)}" data-label="${esc(item.title)}">Focus 25m</button>
      <button class="mini" type="button" data-focus-mode>Focus</button>
      <button class="mini" type="button" data-rename-item="${item.id}">${t("rename")}</button>
      <button class="mini danger" type="button" data-delete-item="${item.id}" data-chapter="${item.chapterId}" data-subject="${chapter?.subjectId ?? ""}">${t("delete")}</button>
      <a class="mini" href="/practice/exam/${item.chapterId}">chapter exam</a>
    </div>
    ${
      unstudiedPrereqs.length
        ? `<div class="prereq-alert"><b>Unstudied prerequisites:</b> ${unstudiedPrereqs
            .map((p) => (p.id ? `<a href="/item/${esc(p.id)}">${esc(p.title)}</a>` : `<a href="/search?q=${encodeURIComponent(p.title)}">${esc(p.title)}</a>`))
            .join(", ")}</div>`
        : ""
    }
    ${renderToc(
      roadmapIndexHtml
        ? [...(rendered?.headings ?? []), { id: "complete-topic-index", text: "Complete topic index", level: 2 }]
        : (rendered?.headings ?? []),
      split.problems,
    )}
    <section class="block">
      <p class="k">${t("learn")}</p>
      ${item.id === stored.id && getLang() === "hi" && !chapterItems.some((row) => row.lang === "hi" && (row.title === stored.title || row.title.startsWith(stored.title) || stored.title.startsWith(row.title))) ? `<p class="hint">Is topic ka Hinglish version abhi save nahi hai. <a href="/generate">Generate missing Hinglish →</a></p>` : ""}
      ${body}
    </section>
    ${roadmapIndexHtml}
    ${
      backlinks.length
        ? `<section class="block"><p class="k">// backlinks</p><div class="actions">${backlinks
            .map((b) => `<a class="mini" href="/item/${esc(b.id)}">← ${esc(b.title)}</a>`)
            .join("")}<a class="mini" href="/graph">view graph →</a></div></section>`
        : ""
    }
    ${renderLessonProblems(split.problems, (topicAnchor ?? item).id, attempts)}
    ${
      shelfHtml.length
        ? `<section class="block"><p class="k">// shelf</p><h2>Cards, quiz, and problem</h2>${shelfHtml.join("")}</section>`
        : ""
    }
    ${await studyDesk(topicAnchor ?? item, resolveLink)}
    <section class="block" data-edit-block>
      <p class="k">${t("edit")}</p>
      <h2>${t("edit")} ${ITEM_LABEL[item.type]}</h2>
      <form class="form" data-save-item="${item.id}">
        ${editorFields(item)}
        <div class="actions"><button class="ghost" type="submit">${t("saveChanges")}</button></div>
      </form>
    </section>
  `;
}

export function emptyPayload(type: Item["type"]): Item["payload"] {
  switch (type) {
    case "note":
      return { markdown: "" };
    case "formula":
      return { expression: "", meaning: "" };
    case "link":
      return { url: "", note: "" };
    case "flash":
      return { front: "", back: "" };
    case "quiz":
      return { kind: "mcq", prompt: "", choices: [], answer: "" };
    case "problem":
      return { prompt: "", solution: "" };
    case "file":
      return { fileId: "", filename: "", mime: "", size: 0 };
    case "topic":
      return { detail: "" };
  }
}
