import { selectHtml } from "../controls";
import { listSubjects } from "../db";
import { getLang, t } from "../i18n";
import { WRITING_RULES } from "../writing";
import { esc } from "../util";

export async function renderGenerate(): Promise<string> {
  const subjects = await listSubjects();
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
