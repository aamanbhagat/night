import { selectHtml } from "../controls";
import { computeHinglishCoverage } from "../coverage";
import { listSubjects } from "../db";
import { getLang, t } from "../i18n";
import { barHtml } from "../progress";
import { WRITING_RULES } from "../writing";
import { esc } from "../util";

export async function renderGenerate(): Promise<string> {
  const [subjects, coverage] = await Promise.all([listSubjects(), computeHinglishCoverage(24)]);
  const lang = getLang();
  return `
    <p class="kicker">${t("generateKicker")}</p>
    <h1>${t("generateTitle")}</h1>
    <p class="sub">${t("generateSub")}</p>
    <form class="form" data-generate>
      <label>${t("subject")}${selectHtml(
        "subjectId",
        subjects.map((subject) => ({ value: subject.id, label: subject.name })),
        subjects[0]?.id ?? "",
      )}</label>
      <label>${t("topic")}<input name="topic" maxlength="180" required placeholder="residue theorem, Q cycle, Pin"></label>
      <label>${t("language")}${selectHtml(
        "language",
        [
          { value: "en", label: t("english") },
          { value: "hi", label: t("hinglish") },
        ],
        lang,
      )}</label>
      <div class="actions"><button class="hotbtn" type="submit">${t("makeShelf")}</button></div>
      <p class="hint">${t("generateHint")}</p>
    </form>
    <div data-generate-result></div>

    <section class="block">
      <p class="k">// hinglish pair coverage</p>
      <div class="row-head">
        <h2>${coverage.covered} / ${coverage.totalTopics} topics paired (${coverage.percent}%)</h2>
        ${
          coverage.missing.length
            ? `<button class="ghost" type="button" data-batch-hinglish>Batch generate missing (${Math.min(5, coverage.missing.length)})</button>`
            : ""
        }
      </div>
      <div class="fp" style="border:1px solid var(--ink);margin-top:12px">${barHtml({ done: coverage.covered, total: coverage.totalTopics, percent: coverage.percent }, true)} <b>${coverage.percent}%</b></div>
      <div data-batch-status class="hint" style="margin-top:10px"></div>
      ${
        coverage.missing.length
          ? `<ul class="list">${coverage.missing
              .map(
                (m, i) => `
              <li class="row">
                <span class="num">${String(i + 1).padStart(2, "0")}</span>
                <span><b>${esc(m.topic.title)}</b><div class="muted">${esc(m.subject.name)} / ${esc(m.chapter.name)}</div></span>
                <button class="mini" type="button" data-gen-pair="${esc(m.topic.id)}">Generate HI</button>
              </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">Every indexed topic has a paired Hinglish version.</div>`
      }
    </section>
  `;
}

export function generateBrief(subject: string, topic: string, language: string): string {
  const tongue =
    language === "hi"
      ? "Write in Hinglish: Roman Hindi mixed with English technical terms. Keep formulas, code, and standard names exact."
      : "Write in clear English.";
  return `${tongue}
${WRITING_RULES}
Subject: ${subject}
Topic: ${topic}
Make a study shelf with:
1. an in-depth note that covers the whole topic and the section it sits in
2. enough flashcards to cover every key idea, at least six
3. one multiple-choice quiz
4. one worked problem
5. short prompts for duck, blurt, Feynman, exam, and stuck practice
6. at the end of the note, 5 to 10 problems from easy to super hard, with full solutions
Return JSON only:
{"note":"...","flashes":[{"front":"...","back":"..."}],"quiz":{"prompt":"...","choices":["..."],"answer":"..."},"problem":{"prompt":"...","solution":"..."},"methods":{"duck":"...","blurt":"...","feynman":"...","exam":"...","stuck":"..."}}`;
}

export function subjectName(subjects: { id: string; name: string }[], id: string): string {
  return subjects.find((subject) => subject.id === id)?.name ?? id;
}

export function escBrief(value: string): string {
  return esc(value);
}
