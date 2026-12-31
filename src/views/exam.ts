import { listChapters, listExamHistory, listItems, listSubjects } from "../db";
import { ensureChapterExam, extractQuestion, finalizeExam, getActiveExam } from "../exams";
import { renderMarkdown } from "../markdown";
import type { ExamHistory } from "../types";
import { esc } from "../util";

let lastFinishedExam: ExamHistory | null = null;

export function setLastFinishedExam(record: ExamHistory | null): void {
  lastFinishedExam = record;
}

export async function renderExamBuilder(): Promise<string> {
  const [subjects, chapters, items, history, active] = await Promise.all([
    listSubjects(),
    listChapters(),
    listItems(),
    listExamHistory(),
    getActiveExam(),
  ]);

  const quizCountBySubject = new Map<string, number>();
  const chapterToSub = new Map(chapters.map((c) => [c.id, c.subjectId]));
  for (const item of items) {
    if (item.type !== "quiz" && item.type !== "problem") continue;
    const sid = chapterToSub.get(item.chapterId);
    if (sid) quizCountBySubject.set(sid, (quizCountBySubject.get(sid) ?? 0) + 1);
  }

  return `
    <p class="kicker">// practice / mock exam</p>
    <h1>Build a timed <span>mock exam.</span></h1>
    <p class="sub">Mix multiple subjects or chapters. Active exams persist in IndexedDB across refreshes, and past scores feed the analytics trend.</p>

    ${
      active && active.index < active.questionIds.length
        ? `<section class="panel"><div class="fh"><span>active exam saved</span><span>${active.index}/${active.questionIds.length} answered</span></div><div class="body"><p><b>${esc(active.label)}</b> is in progress.</p><div class="actions"><a class="hotbtn" href="/practice/exam/${esc(active.scope)}">Resume exam →</a><button class="mini danger" type="button" data-abort-exam>Discard exam</button></div></div></section>`
        : ""
    }

    <form class="form" data-build-mock>
      <div class="field-group">
        <span class="k">subjects (leave blank for all)</span>
        <div class="chip-checks">${subjects
          .map(
            (s) =>
              `<label class="chip-check"><input type="checkbox" name="subjectIds" value="${esc(s.id)}"> ${esc(s.name)} <span class="muted">(${quizCountBySubject.get(s.id) ?? 0})</span></label>`,
          )
          .join("")}</div>
      </div>
      <label>question count<input name="count" type="number" min="1" max="60" value="10"></label>
      <label>time limit (minutes)<input name="minutes" type="number" min="2" max="180" value="20"></label>
      <label class="chip-check"><input type="checkbox" name="includeProblems" checked> Include open-ended problems</label>
      <div class="actions">
        <button class="hotbtn" type="submit">Start mock exam</button>
        <a class="ghost" href="/stats">View exam stats</a>
      </div>
    </form>

    <section class="block">
      <p class="k">// history</p>
      <h2>Past exam runs</h2>
      ${
        history.length
          ? `<ul class="list">${history
              .slice(0, 15)
              .map(
                (ex, i) => `
              <li class="row">
                <span class="num">${String(i + 1).padStart(2, "0")}</span>
                <span>
                  <b>${esc(ex.label)}</b>
                  <div class="muted">${ex.right}/${ex.total} (${ex.accuracy}%) · ${Math.max(1, Math.round(ex.durationSec / 60))} min · ${new Date(ex.completedAt).toLocaleString()}</div>
                  ${ex.weakTopics.length ? `<div class="hint">Weak: ${esc(ex.weakTopics.slice(0, 4).join(", "))}</div>` : ""}
                </span>
                <span class="meta-r">${ex.weakItemIds.length ? `<button class="mini" type="button" data-retry-weak="${ex.id}">retry weak</button>` : "100%"}</span>
              </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No exam history yet. Start a mock or chapter exam above.</div>`
      }
    </section>
  `;
}

export async function renderExam(chapterOrScope: string): Promise<string> {
  if (!chapterOrScope || chapterOrScope === "builder") return renderExamBuilder();

  let active = await getActiveExam();
  if (chapterOrScope !== "mock" && (!active || active.scope !== chapterOrScope)) {
    active = await ensureChapterExam(chapterOrScope);
  }
  if (!active && lastFinishedExam) {
    return renderExamSummary(lastFinishedExam);
  }
  if (!active) {
    return `<div class="empty">No quiz or problem items in this scope yet. <a href="/practice/exam">Open mock exam builder →</a></div>`;
  }

  const left = Math.max(0, active.limitSec - Math.floor((Date.now() - active.startedAt) / 1000));
  if (active.index >= active.questionIds.length || left <= 0) {
    const done = await finalizeExam(active);
    lastFinishedExam = done;
    return renderExamSummary(done);
  }

  const allItems = await listItems();
  const currentId = active.questionIds[active.index];
  const item = allItems.find((i) => i.id === currentId);
  if (!item) {
    const done = await finalizeExam(active);
    lastFinishedExam = done;
    return renderExamSummary(done);
  }
  const current = extractQuestion(item);
  const minutes = String(Math.floor(left / 60)).padStart(2, "0");
  const seconds = String(left % 60).padStart(2, "0");

  return `
    <p class="kicker">// exam · ${active.index + 1} of ${active.questionIds.length} · persisted</p>
    <h1>${esc(active.label)}</h1>
    <p class="sub" data-exam-clock>${minutes}:${seconds} left · ${active.right} right · ${active.wrong} wrong</p>
    <div class="actions">
      <button class="mini" type="button" data-finish-exam>Finish early</button>
      <a class="mini" href="/practice/exam">Mock builder</a>
    </div>
    <section class="block">
      <div class="prose">${renderMarkdown(current.prompt || item.title)}</div>
      ${
        current.choices.length
          ? `<div data-exam-choices>${current.choices
              .map(
                (choice) =>
                  `<button type="button" class="choice" data-exam-choice="${esc(choice)}" data-exam-item="${esc(item.id)}" data-exam-answer="${esc(current.answer)}">${esc(choice)}</button>`,
              )
              .join("")}</div>`
          : `<form class="form" data-exam-short data-exam-item="${esc(item.id)}" data-exam-answer="${esc(current.answer)}"><label>your answer<textarea name="answer" required></textarea></label><div class="actions"><button class="hotbtn" type="submit">Check</button></div></form>`
      }
      <p data-exam-result></p>
      <div class="actions"><button class="hotbtn" type="button" data-exam-next hidden>Next question →</button></div>
    </section>
  `;
}

function renderExamSummary(record: ExamHistory): string {
  return `
    <p class="kicker">// exam finished</p>
    <h1>${record.right} / ${record.total} <span>(${record.accuracy}%)</span></h1>
    <p class="sub">${esc(record.label)} · finished in ${Math.max(1, Math.round(record.durationSec / 60))} min. Saved to exam history.</p>
    ${
      record.weakTopics.length
        ? `<section class="block">
            <p class="k">// weak breakdown</p>
            <h2>Topics missed</h2>
            <ul class="list">${record.weakItemIds
              .map(
                (id, i) =>
                  `<li><a class="row" href="/item/${esc(id)}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><b>${esc(record.weakTopics[i] ?? "Review item")}</b><div class="muted">open to review</div></span></a></li>`,
              )
              .join("")}</ul>
            <div class="actions">
              <button class="hotbtn" type="button" data-retry-weak="${esc(record.id)}">Retry missed questions</button>
              <a class="ghost" href="/stats">Open stats</a>
            </div>
          </section>`
        : `<div class="empty">Clean sweep! Zero weak topics in this run.</div>`
    }
    <div class="actions">
      <a class="ghost" href="/practice/exam">Build another exam</a>
      <a class="ghost" href="/practice">Back to practice</a>
    </div>
  `;
}
