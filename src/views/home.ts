import { t } from "../i18n";
import { accuracySummary, nextOpenTopic } from "../accuracy";
import { getItem, getMeta, listMistakes, listPlan, listReviews, listSubjects } from "../db";
import { barHtml, progressMaps } from "../progress";
import { decayingTopics } from "../revision";
import { isDue } from "../srs";
import { currentStreak, minutesToday } from "../timer";
import type { Item } from "../types";
import { esc, formatMinutes, pad2, weekdayIndex } from "../util";

export async function renderHome(): Promise<string> {
  const [subjects, maps, streak, minutes, reviews, last, allPlan, next, accuracy, allMistakes, decaying] = await Promise.all([
    listSubjects(),
    progressMaps(),
    currentStreak(),
    minutesToday(),
    listReviews(),
    getMeta<{ itemId: string } | null>("lastOpened", null),
    listPlan(),
    nextOpenTopic(),
    accuracySummary(),
    listMistakes(),
    decayingTopics(80, 4),
  ]);
  const overall = maps.overall;
  const due = reviews.filter((review) => isDue(review)).length;
  const lastItem: Item | undefined = last ? await getItem(last.itemId) : undefined;
  const today = weekdayIndex();
  const plan = allPlan.filter((block) => block.day === today);
  const mistakes = allMistakes.filter((mistake) => !mistake.resolved).slice(0, 4);

  const cards = [];
  for (const [index, subject] of subjects.entries()) {
    const progress = maps.bySubject.get(subject.id) ?? { done: 0, total: 0, percent: 0 };
    cards.push(`
      <a class="subject-card" href="/s/${subject.id}">
        <span class="num">${pad2(index + 1)}</span>
        <b>${esc(subject.name)}</b>
        <span class="muted">${progress.done} of ${progress.total}</span>
        ${barHtml(progress, true)}
        <span class="pct">${progress.percent}%</span>
      </a>
    `);
  }

  const continueHref = next
    ? `/item/${next.item.id}`
    : lastItem
      ? `/item/${lastItem.id}`
      : subjects[0]
        ? `/s/${subjects[0].id}`
        : "/";
  const continueLabel = next ? next.item.title : lastItem ? `Continue ${lastItem.title}` : t("openSubject");

  return `
    <section class="hero">
      <div>
        <p class="kicker">${t("heroKicker")}</p>
        <h1>${t("heroTitle")}</h1>
        <p class="sub">${t("heroSub")}</p>
        <div class="cta">
          <a class="open" href="${continueHref}"><span>${esc(continueLabel)}</span><span aria-hidden="true">→</span></a>
          <p class="trust">${next ? `${esc(next.subject.name)} / ${esc(next.chapter.name)}` : t("noSignup")}</p>
        </div>
        <div class="actions">
          <a class="hotbtn" href="/today">Start today</a>
          <a class="ghost" href="/stats">Analytics</a>
          <a class="ghost" href="/practice/exam">Mock exam</a>
          <a class="ghost" href="/graph">Concept graph</a>
          <button class="ghost" type="button" data-open-palette>⌘K Search</button>
        </div>
      </div>
      <aside class="facts">
        <div class="fh">${t("glance")}</div>
        <dl>
          <div><dt>${t("streak")}</dt><dd>${streak} day${streak === 1 ? "" : "s"}</dd></div>
          <div><dt>${t("today")}</dt><dd>${formatMinutes(minutes)}</dd></div>
          <div><dt>${t("quizAccuracy")}</dt><dd>${accuracy.accuracy}%</dd></div>
          <div><dt>${t("solidShaky")}</dt><dd>${accuracy.solid} / ${accuracy.shaky + accuracy.guessed}</dd></div>
          <div><dt>${t("openMistakes")}</dt><dd>${accuracy.openMistakes}</dd></div>
          <div><dt>${t("dueCards")}</dt><dd>${due}</dd></div>
        </dl>
        <div class="fp">${barHtml(overall, true)} <b>${overall.percent}%</b> <span>${overall.done} of ${overall.total} ${t("doneOf")}</span></div>
      </aside>
    </section>

    ${
      decaying.length
        ? `<section class="block">
            <div class="prereq-alert">
              <b>Mastery decay alert:</b> ${decaying.map((d) => `<a href="/item/${esc(d.item.id)}">${esc(d.item.title)} (${d.retrievability}%)</a>`).join(" · ")}
            </div>
          </section>`
        : ""
    }

    <section class="block">
      <p class="k">${t("generateKicker")}</p>
      <div class="row-head">
        <h2>${t("generateTitle")}</h2>
        <a class="mini" href="/generate">${t("generate")}</a>
      </div>
      <p class="sub">${t("generateSub")}</p>
      <div class="cta"><a class="open" href="/generate"><span>${t("makeShelf")}</span><span aria-hidden="true">→</span></a></div>
    </section>

    <section class="block">
      <p class="k">${t("shelves")}</p>
      <div class="row-head">
        <h2>${t("subjects")}</h2>
        <a class="mini" href="/practice">${t("openAccuracy")}</a>
      </div>
      <div class="subject-grid">${cards.join("")}</div>
      <form class="form" data-add-subject>
        <label>${t("newSubject")}<input name="name" maxlength="60" required placeholder="e.g. astronomy"></label>
        <div class="actions"><button class="ghost" type="submit">${t("addSubject")}</button></div>
      </form>
    </section>

    <section class="block split">
      <div>
        <p class="k">// ${t("today")}</p>
        <h2>${t("todayPlan")}</h2>
        ${
          plan.length
            ? `<ul class="list">${plan
                .map(
                  (block, index) => `
              <li class="row">
                <span class="num">${pad2(index + 1)}</span>
                <span><b>${esc(block.title)}</b><div class="muted">${esc(block.start)}–${esc(block.end)}</div></span>
              </li>`,
                )
                .join("")}</ul>`
            : `<div class="empty">${t("nothingPlanned")} <a href="/plan">${t("openWeek")}</a></div>`
        }
      </div>
      <div>
        <p class="k">${t("mistakes")}</p>
        <h2>${t("fixNext")}</h2>
        ${
          mistakes.length
            ? `<ul class="list">${mistakes
                .map(
                  (mistake, index) => `
              <li><a class="row" href="/practice"><span class="num">${pad2(index + 1)}</span><span><b>${esc(mistake.title)}</b><div class="muted">${esc(mistake.note || mistake.given || "needs another pass")}</div></span></a></li>`,
                )
                .join("")}</ul>`
            : `<div class="empty">${t("noMistakes")}</div>`
        }
      </div>
    </section>
  `;
}
