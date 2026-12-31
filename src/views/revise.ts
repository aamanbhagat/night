import { t } from "../i18n";
import { listReviews, listTopicReviews } from "../db";
import { dailyCaps, dueRevisions, leechTopics, reviewedTodayCount, upcomingRevisions } from "../revision";
import { forecastLoad, previewIntervals } from "../srs";
import { esc, pad2 } from "../util";
import { renderForecastSvg } from "./stats";

export async function renderRevise(): Promise<string> {
  const [due, upcomingAll, caps, doneToday, reviews, topicReviews, leeches] = await Promise.all([
    dueRevisions(),
    upcomingRevisions(),
    dailyCaps(),
    reviewedTodayCount("topic"),
    listReviews(),
    listTopicReviews(),
    leechTopics(),
  ]);
  const upcoming = upcomingAll.filter((row) => row.review.due > Date.now()).slice(0, 8);
  const forecast = forecastLoad([...reviews, ...topicReviews], 30);
  const current = due[0];

  if (!current) {
    return `
      <p class="kicker">// revision · ${doneToday}/${caps.topics} daily cap</p>
      <h1>${t("reviseEmptyTitle")}</h1>
      <p class="sub">${t("reviseEmptySub")}</p>
      <div class="panel"><div class="fh"><span>30-day fsrs load forecast</span><span>${reviews.length + topicReviews.length} tracked</span></div><div class="body">${renderForecastSvg(forecast)}</div></div>
      ${
        upcoming.length
          ? `<section class="block"><p class="k">// upcoming</p><ul class="list">${upcoming
              .map(
                (row, index) => `
            <li><a class="row" href="/item/${row.item.id}"><span class="num">${String(index + 1).padStart(2, "0")}</span><span><b>${esc(row.item.title)}</b><div class="muted">comes back ${new Date(row.review.due).toLocaleString()} · ${row.retrievability}% R</div></span></a></li>`,
              )
              .join("")}</ul></section>`
          : `<div class="cta"><a class="open" href="/"><span>Back to the desk</span><span>→</span></a></div>`
      }
    `;
  }

  const intervals = previewIntervals(current.review);
  return `
    <p class="kicker">// revision · ${due.length} due · ${doneToday}/${caps.topics} today${current.retrievability ? ` · ${current.retrievability}% R` : ""}${current.leech ? " · LEECH" : ""}</p>
    <h1>${esc(current.item.title)}</h1>
    <p class="sub">${esc(current.subjectName)} / ${esc(current.chapterName)} · interval ${current.review.interval}d · stability ${(current.review.stability ?? 0).toFixed(1)}d · lapses ${current.review.lapses ?? 0}</p>
    <div class="panel">
      <div class="fh"><span>recall first</span><span>keyboard 1–4 grades</span></div>
      <div class="body">
        <p class="hint">Write or speak what you remember before opening the topic. Then grade under FSRS, or send the answer to the rubber duck.</p>
        <label class="filter">your recall
          <textarea data-revise-answer id="revise-answer-input" rows="6" placeholder="explain it without looking"></textarea>
        </label>
        <div class="actions">
          <button class="mini" type="button" data-voice-for="revise-answer-input">🎤 Voice</button>
          <a class="ghost" href="/item/${current.item.id}">Open the topic</a>
          <a class="ghost" href="/duck/${current.item.id}">Check with the duck</a>
        </div>
        <div class="actions">
          <button class="mini" type="button" data-revise-grade="again" data-item="${current.item.id}">[1] again · ${intervals.again}</button>
          <button class="mini" type="button" data-revise-grade="hard" data-item="${current.item.id}">[2] hard · ${intervals.hard}</button>
          <button class="hotbtn" type="button" data-revise-grade="good" data-item="${current.item.id}">[3] good · ${intervals.good}</button>
          <button class="mini" type="button" data-revise-grade="easy" data-item="${current.item.id}">[4] easy · ${intervals.easy}</button>
        </div>
      </div>
    </div>

    <section class="block split">
      <div>
        <p class="k">// queue</p>
        <h2>Also due</h2>
        <ul class="list">${due
          .slice(0, 8)
          .map(
            (row, index) => `
          <li><a class="row" href="/item/${row.item.id}"><span class="num">${pad2(index + 1)}</span><span><b>${esc(row.item.title)}</b><div class="muted">${esc(row.subjectName)} / ${esc(row.chapterName)}${row.leech ? " · leech" : ""}</div></span></a></li>`,
          )
          .join("")}</ul>
      </div>
      <div>
        <p class="k">// daily caps</p>
        <h2>FSRS limits</h2>
        <form class="form" data-save-caps>
          <label>max flashcards / day<input name="cards" type="number" min="5" max="500" value="${caps.cards}"></label>
          <label>max topics / day<input name="topics" type="number" min="5" max="500" value="${caps.topics}"></label>
          <div class="actions"><button class="ghost" type="submit">Save caps</button></div>
        </form>
        ${leeches.length ? `<p class="hint" style="margin-top:12px"><b>${leeches.length}</b> leech topic(s) need simpler notes or breakdown.</p>` : ""}
      </div>
    </section>

    <section class="block">
      <p class="k">// forecast</p>
      <h2>30-day review load</h2>
      <div class="panel"><div class="body">${renderForecastSvg(forecast)}</div></div>
    </section>
  `;
}
