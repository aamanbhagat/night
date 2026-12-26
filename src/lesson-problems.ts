import { renderMarkdown } from "./markdown";
import { esc } from "./util";

export type LessonProblem = {
  title: string;
  prompt: string;
  solution: string;
};

export function splitLessonProblems(markdown: string): { lesson: string; problems: LessonProblem[] } {
  const match = markdown.search(/^## .*Problems\b.*$/im);
  if (match < 0) return { lesson: markdown, problems: [] };
  const lesson = markdown.slice(0, match).trim();
  const block = markdown.slice(match);
  const chunks = block.split(/^### /m).slice(1);
  const problems: LessonProblem[] = [];
  for (const chunk of chunks) {
    const newline = chunk.indexOf("\n");
    const title = (newline < 0 ? chunk : chunk.slice(0, newline)).trim();
    const body = newline < 0 ? "" : chunk.slice(newline + 1).trim();
    const split = body.split(/\*\*Solution\.\*\*|\*\*Solution\*\*/i);
    problems.push({
      title,
      prompt: (split[0] ?? "").trim(),
      solution: (split[1] ?? "").trim(),
    });
  }
  return { lesson, problems };
}

export function renderLessonProblems(problems: LessonProblem[], topicId: string): string {
  if (!problems.length) return "";
  return `
    <section class="block" id="lesson-problems">
      <p class="k">// problems</p>
      <h2>Try these before you look.</h2>
      <p class="sub">Write the attempt first. The solution stays hidden until you ask for it.</p>
      ${problems
        .map(
          (problem, index) => `
        <article class="lesson-problem" id="lesson-problem-${index + 1}" data-lesson-problem="${index}">
          <h3>${esc(problem.title)}</h3>
          <div class="prose">${renderMarkdown(problem.prompt || "")}</div>
          <label class="filter">your attempt<textarea data-attempt rows="3" placeholder="work it before you reveal"></textarea></label>
          <div class="actions">
            <button class="ghost" type="button" data-reveal-lesson="${index}">Reveal solution</button>
            <button class="mini" type="button" data-problem-got="${index}">I got it</button>
            <button class="mini" type="button" data-problem-miss="${index}" data-topic="${esc(topicId)}" data-title="${esc(problem.title)}">I missed it</button>
          </div>
          <div class="panel" data-lesson-solution="${index}" hidden>
            <div class="body prose">${renderMarkdown(problem.solution || "No solution saved.")}</div>
          </div>
        </article>`,
        )
        .join("")}
    </section>
  `;
}
