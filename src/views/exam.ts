import { getChapter, getSubject, listItems } from "../db";
import { getLang } from "../i18n";
import { renderMarkdown } from "../markdown";
import type { Item, ProblemPayload, QuizPayload } from "../types";
import { esc } from "../util";

export type ExamQuestion = {
  item: Item;
  prompt: string;
  answer: string;
  choices: string[];
};

let examChapter = "";
let examIndex = 0;
let examRight = 0;
let examStarted = 0;
let examLimit = 0;

export function resetExam(chapterId: string): void {
  if (examChapter === chapterId && examStarted) return;
  examChapter = chapterId;
  examIndex = 0;
  examRight = 0;
  examStarted = Date.now();
  examLimit = 0;
}

export function markExam(correct: boolean): void {
  if (correct) examRight += 1;
  examIndex += 1;
}

export async function examQuestions(chapterId: string): Promise<ExamQuestion[]> {
  const lang = getLang();
  const items = (await listItems(chapterId)).filter((item) => !item.lang || item.lang === lang);
  const questions: ExamQuestion[] = [];
  for (const item of items) {
    if (item.type === "quiz") {
      const payload = item.payload as QuizPayload;
      questions.push({ item, prompt: payload.prompt, answer: payload.answer, choices: payload.choices });
    }
    if (item.type === "problem") {
      const payload = item.payload as ProblemPayload;
      questions.push({ item, prompt: payload.prompt, answer: payload.solution, choices: [] });
    }
  }
  return questions;
}

export async function renderExam(chapterId: string): Promise<string> {
  resetExam(chapterId);
  const chapter = await getChapter(chapterId);
  const subject = chapter ? await getSubject(chapter.subjectId) : undefined;
  const questions = await examQuestions(chapterId);
  if (!examLimit) examLimit = Math.max(8, questions.length * 2) * 60;
  const left = Math.max(0, examLimit - Math.floor((Date.now() - examStarted) / 1000));
  if (!questions.length) {
    return `<div class="empty">This chapter has no quiz or problem to sit. <a href="/s/${subject?.id ?? ""}/c/${chapterId}">Back to the chapter →</a></div>`;
  }
  if (examIndex >= questions.length || left <= 0) {
    return `
      <p class="kicker">// exam</p>
      <h1>Exam finished.</h1>
      <p class="sub">${examRight} of ${questions.length} marked right · ${chapter ? esc(chapter.name) : "chapter"}</p>
      <div class="cta"><a class="open" href="/s/${subject?.id ?? ""}/c/${chapterId}"><span>Back to the chapter</span><span>→</span></a></div>
    `;
  }
  const current = questions[examIndex];
  const minutes = String(Math.floor(left / 60)).padStart(2, "0");
  const seconds = String(left % 60).padStart(2, "0");
  return `
    <p class="kicker">// exam · ${examIndex + 1} of ${questions.length}</p>
    <h1>${esc(chapter?.name ?? "Chapter exam")}</h1>
    <p class="sub" data-exam-clock>${minutes}:${seconds} left · answer before you reveal.</p>
    <section class="block">
      <div class="prose">${renderMarkdown(current.prompt || current.item.title)}</div>
      ${
        current.choices.length
          ? `<div data-exam-choices>${current.choices.map((choice) => `<button type="button" class="choice" data-exam-choice="${esc(choice)}" data-exam-answer="${esc(current.answer)}">${esc(choice)}</button>`).join("")}</div>`
          : `<form class="form" data-exam-short data-exam-answer="${esc(current.answer)}"><label>your answer<textarea name="answer" required></textarea></label><div class="actions"><button class="hotbtn" type="submit">Check</button></div></form>`
      }
      <p data-exam-result></p>
      <div class="actions"><button class="mini" type="button" data-exam-next hidden>Next</button></div>
    </section>
  `;
}
