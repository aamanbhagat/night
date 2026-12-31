import { t } from "../i18n";
import { accuracySummary, shakyTopics } from "../accuracy";
import { collectClozeCards } from "../cloze";
import { getItem, listItems, listMistakes, listReviews, listStats, listSubjects } from "../db";
import { renderInline, renderMarkdown } from "../markdown";
import { dailyCaps, reviewedTodayCount } from "../revision";
import { cardRetrievability, isDue, isLeech, previewIntervals } from "../srs";
import type { FlashPayload, Item, QuizPayload } from "../types";
import { esc } from "../util";

let overrideCardCap = false;

export function allowExtraCards(): void {
  overrideCardCap = true;
}

export async function dueFlashcards(): Promise<Item[]> {
  const items = (await listItems()).filter((item) => item.type === "flash");
  const reviews = await listReviews();
  const map = new Map(reviews.map((review) => [review.itemId, review]));
  return items.filter((item) => isDue(map.get(item.id)));
}

export async function renderPractice(): Promise<string> {
  const [due, stats, subjects, allItems, accuracy, shaky, allMistakes, reviews, caps, doneToday] = await Promise.all([
    dueFlashcards(),
    listStats(),
    listSubjects(),
    listItems(),
    accuracySummary(),
    shakyTopics(),
    listMistakes(),
    listReviews(),
    dailyCaps(),
    reviewedTodayCount("flash"),
  ]);
  const weak = stats.filter((stat) => stat.lastWrong || stat.wrong > stat.right);
  const quizzes = allItems.filter((item) => item.type === "quiz");
  const mistakes = allMistakes.filter((mistake) => !mistake.resolved);
  const clozeCount = collectClozeCards(allItems).length;
  const leechCount = reviews.filter((r) => isLeech(r)).length;

  return `
    <p class="kicker">${t("practiceKicker")}</p>
    <h1>${t("practiceTitle")}</h1>
    <p class="sub">${t("practiceSub")}</p>
    <div class="actions">
      <a class="ghost" href="/practice/exam">Mock exam builder</a>
      <a class="ghost" href="/practice/cloze">Cloze &amp; formulas (${clozeCount})</a>
      <a class="ghost" href="/stats">Analytics &amp; FSRS forecast</a>
      <a class="ghost" href="/graph">Concept graph</a>
      <a class="ghost" href="/cheatsheet">Cheat sheet</a>
    </div>
    <ul class="feats">
      <li><span class="n">01</span><h3>${t("quizAccuracyTitle")}</h3><p>${accuracy.accuracy}% · ${accuracy.quizRight} right · ${accuracy.quizWrong} wrong</p></li>
      <li><span class="n">02</span><h3>${t("recallRatings")}</h3><p>${accuracy.solid} solid · ${accuracy.shaky} shaky · ${accuracy.guessed} guessed · ${leechCount} leeches</p></li>
      <li><span class="n">03</span><h3>${t("dueFlashcards")} (FSRS)</h3><p>${due.length} waiting · ${doneToday}/${caps.cards} daily cap done</p><div class="actions"><a class="hotbtn" href="/practice/review">${t("reviewDue")}</a></div></li>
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
  const [due, caps, doneToday, reviews] = await Promise.all([
    dueFlashcards(),
    dailyCaps(),
    reviewedTodayCount("flash"),
    listReviews(),
  ]);
  if (!overrideCardCap && doneToday >= caps.cards && due.length) {
    return `
      <p class="kicker">// practice / review · daily cap reached</p>
      <h1>${doneToday} / ${caps.cards} cards done today.</h1>
      <p class="sub">${due.length} more card${due.length === 1 ? "" : "s"} waiting in the queue.</p>
      <div class="actions">
        <button class="hotbtn" type="button" data-override-card-cap>Review extra cards</button>
        <a class="ghost" href="/stats">See 30-day load</a>
      </div>
    `;
  }
  const item = due[0];
  if (!item) {
    return `
      <p class="kicker">// practice / review</p>
      <h1>No cards due.</h1>
      <p class="sub">Add flashcards to a chapter, or try cloze &amp; formula masking.</p>
      <div class="actions">
        <a class="hotbtn" href="/practice/cloze">Practice cloze →</a>
        <a class="ghost" href="/practice">Back to practice</a>
      </div>
    `;
  }
  const review = reviews.find((r) => r.itemId === item.id);
  const intervals = previewIntervals(review);
  const leech = isLeech(review);
  const ret = review ? cardRetrievability(review) : 0;
  const payload = item.payload as FlashPayload;
  return `
    <p class="kicker">// practice / review · ${due.length} due · ${doneToday}/${caps.cards} today${ret ? ` · ${ret}% R` : ""}${leech ? " · LEECH" : ""}</p>
    <h1>${esc(item.title)}</h1>
    <div class="panel flash" data-flash data-review="${item.id}">
      <div>
        <div class="side">front · click or press Space to flip</div>
        <div class="prose" data-flash-face>${renderInline(payload.front || "empty")}</div>
      </div>
    </div>
    <div class="actions" data-grade hidden>
      <button class="mini" type="button" data-grade-card="again">[1] again · ${intervals.again}</button>
      <button class="mini" type="button" data-grade-card="hard">[2] hard · ${intervals.hard}</button>
      <button class="hotbtn" type="button" data-grade-card="good">[3] good · ${intervals.good}</button>
      <button class="mini" type="button" data-grade-card="easy">[4] easy · ${intervals.easy}</button>
    </div>
    <p class="hint">Keyboard: <b>Space</b> flips · <b>1–4</b> grades under FSRS.</p>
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
