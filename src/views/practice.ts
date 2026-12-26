import { t } from "../i18n";
import { accuracySummary, shakyTopics } from "../accuracy";
import { getItem, listItems, listMistakes, listReviews, listStats, listSubjects } from "../db";
import { renderInline, renderMarkdown } from "../markdown";
import { isDue } from "../srs";
import type { FlashPayload, Item, QuizPayload } from "../types";
import { esc } from "../util";

export async function dueFlashcards(): Promise<Item[]> {
  const items = (await listItems()).filter((item) => item.type === "flash");
  const reviews = await listReviews();
  const map = new Map(reviews.map((review) => [review.itemId, review]));
  return items.filter((item) => isDue(map.get(item.id)));
}

export async function renderPractice(): Promise<string> {
  const due = await dueFlashcards();
  const stats = await listStats();
  const weak = stats.filter((stat) => stat.lastWrong || stat.wrong > stat.right);
  const subjects = await listSubjects();
  const quizzes = (await listItems()).filter((item) => item.type === "quiz");
  const accuracy = await accuracySummary();
  const shaky = await shakyTopics();
  const mistakes = (await listMistakes()).filter((mistake) => !mistake.resolved);

  return `
    <p class="kicker">${t("practiceKicker")}</p>
    <h1>${t("practiceTitle")}</h1>
    <p class="sub">${t("practiceSub")}</p>
    <ul class="feats">
      <li><span class="n">01</span><h3>${t("quizAccuracyTitle")}</h3><p>${accuracy.accuracy}% · ${accuracy.quizRight} right · ${accuracy.quizWrong} wrong</p></li>
      <li><span class="n">02</span><h3>${t("recallRatings")}</h3><p>${accuracy.solid} solid · ${accuracy.shaky} shaky · ${accuracy.guessed} guessed</p></li>
      <li><span class="n">03</span><h3>${t("dueFlashcards")}</h3><p>${due.length} waiting.</p><div class="actions"><a class="hotbtn" href="/practice/review">${t("reviewDue")}</a></div></li>
      <li><span class="n">04</span><h3>${t("mixedQuiz")}</h3><p>${quizzes.length} questions · ${subjects.length} subjects</p><div class="actions"><a class="ghost" href="/practice/quiz/all">${t("startMixed")}</a></div></li>
    </ul>

    <section class="block">
      <p class="k">// shaky</p>
      <h2>${t("notSolid")}</h2>
      ${
        shaky.length
          ? `<ul class="list">${shaky
              .map(
                (row, index) => `
            <li><a class="row" href="/item/${row.item.id}"><span class="num">${String(index + 1).padStart(2, "0")}</span><span><b>${esc(row.item.title)}</b><div class="muted">${esc(row.subject.name)} / ${esc(row.chapter.name)} · ${esc(row.confidence)}</div></span></a></li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">${t("nothingShaky")}</div>`
      }
    </section>

    <section class="block">
      <p class="k">// mistakes</p>
      <h2>${t("errorLog")}</h2>
      ${
        mistakes.length
          ? `<ul class="list">${mistakes
              .map(
                (mistake, index) => `
            <li class="mistake">
              <div class="row">
                <span class="num">${String(index + 1).padStart(2, "0")}</span>
                <span>
                  <b>${esc(mistake.title)}</b>
                  <div class="muted">you: ${esc(mistake.given || "—")} · answer: ${esc(mistake.expected || "—")}</div>
                </span>
              </div>
              <form class="form mistake-form" data-mistake-note="${mistake.id}">
                <label>why it went wrong<input name="note" value="${esc(mistake.note)}" placeholder="mixed up the formula"></label>
                <div class="actions">
                  <button class="mini" type="submit">Save note</button>
                  <button class="mini" type="button" data-resolve-mistake="${mistake.id}">resolved</button>
                  ${mistake.itemId ? `<a class="mini" href="/item/${mistake.itemId}">open item</a>` : ""}
                </div>
              </form>
            </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No open mistakes.</div>`
      }
      <form class="form" data-add-mistake>
        <label>what you missed<input name="title" required maxlength="140" placeholder="sign error in the quadratic formula"></label>
        <label>why<input name="note" maxlength="200" placeholder="rushed the discriminant"></label>
        <div class="actions"><button class="ghost" type="submit">Add to error log</button></div>
      </form>
    </section>

    <section class="block">
      <p class="k">// weak quiz</p>
      <h2>Questions to redo</h2>
      ${
        weak.length
          ? `<ul class="list">${(
              await Promise.all(
                weak.map(async (stat, index) => {
                  const item = await getItem(stat.itemId);
                  if (!item) return "";
                  return `<li><a class="row" href="/item/${item.id}"><span class="num">${String(index + 1).padStart(2, "0")}</span><span><b>${esc(item.title)}</b><div class="muted">${stat.wrong} wrong · ${stat.right} right</div></span></a></li>`;
                }),
              )
            ).join("")}</ul>`
          : `<div class="empty">No weak quiz items yet.</div>`
      }
    </section>
  `;
}

export async function renderReview(): Promise<string> {
  const due = await dueFlashcards();
  const item = due[0];
  if (!item) {
    return `
      <p class="kicker">// practice / review</p>
      <h1>No cards due.</h1>
      <p class="sub">Add flashcards to a chapter, or come back when the next interval lands.</p>
      <div class="cta"><a class="open" href="/practice"><span>Back to practice</span><span>→</span></a></div>
    `;
  }
  const payload = item.payload as FlashPayload;
  return `
    <p class="kicker">// practice / review · ${due.length} due</p>
    <h1>${esc(item.title)}</h1>
    <div class="panel flash" data-flash data-review="${item.id}">
      <div>
        <div class="side">front · click to flip</div>
        <div class="prose" data-flash-face>${renderInline(payload.front || "empty")}</div>
      </div>
    </div>
    <div class="actions" data-grade hidden>
      <button class="mini" type="button" data-grade-card="again">again</button>
      <button class="mini" type="button" data-grade-card="hard">hard</button>
      <button class="hotbtn" type="button" data-grade-card="good">good</button>
      <button class="mini" type="button" data-grade-card="easy">easy</button>
    </div>
  `;
}

const quizSkip = new Set<string>();

export function markQuizSeen(id: string): void {
  quizSkip.add(id);
}

export async function quizItems(scope: string): Promise<Item[]> {
  const items = (await listItems()).filter((item) => item.type === "quiz");
  const scoped = scope === "all" ? items : items.filter((item) => item.chapterId === scope);
  const remaining = scoped.filter((item) => !quizSkip.has(item.id));
  if (!remaining.length && scoped.length) {
    quizSkip.clear();
    return scoped;
  }
  return remaining;
}

export async function renderQuiz(scope: string): Promise<string> {
  const items = await quizItems(scope);
  const item = items[0];
  if (!item) {
    return `
      <p class="kicker">// practice / quiz</p>
      <h1>No questions here.</h1>
      <div class="cta"><a class="open" href="/practice"><span>Back to practice</span><span>→</span></a></div>
    `;
  }
  const payload = item.payload as QuizPayload;
  const choices =
    payload.kind === "mcq"
      ? payload.choices
          .map((choice) => `<button type="button" class="choice" data-choice="${esc(choice)}">${esc(choice)}</button>`)
          .join("")
      : `<form class="form" data-short-quiz><label>your answer<input name="answer" required></label><button class="hotbtn" type="submit">Check</button></form>`;

  return `
    <p class="kicker">// practice / quiz · ${items.length} left in this pass</p>
    <h1>${esc(item.title)}</h1>
    <div class="prose">${renderMarkdown(payload.prompt || "")}</div>
    <div data-quiz-box data-quiz-item="${item.id}" data-quiz-scope="${esc(scope)}">${choices}</div>
    <p data-quiz-result></p>
    <div class="actions"><button class="ghost" type="button" data-next-quiz="${esc(scope)}" hidden>Next question</button></div>
  `;
}
