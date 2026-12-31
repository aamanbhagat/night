import { renderMarkdown } from "./markdown";
import type { ProblemAttempt } from "./types";
import { esc } from "./util";

export type LessonProblem = {
  title: string;
  prompt: string;
  hints: string[];
  solution: string;
};

function extractHints(prompt: string, solution: string): { cleanPrompt: string; hints: string[] } {
  const hints: string[] = [];
  let cleanPrompt = prompt;

  // Extract explicit **Hint.** or **Hints.** section from prompt
  const hintMatch = cleanPrompt.match(/\*\*(?:Hints?|Hint\s*\d+)\.?\*\*:?\s*([\s\S]*)$/i);
  if (hintMatch && typeof hintMatch.index === "number") {
    const rawHints = hintMatch[1].trim();
    cleanPrompt = cleanPrompt.slice(0, hintMatch.index).trim();
    const bulletLines = rawHints
      .split("\n")
      .map((l) => l.replace(/^[-*\d.]+\s*/, "").trim())
      .filter(Boolean);
    if (bulletLines.length) hints.push(...bulletLines);
    else if (rawHints) hints.push(rawHints);
  }

  // Fallback progressive hints derived from solution steps
  if (!hints.length && solution.trim()) {
    const steps = solution
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (steps.length >= 2) {
      hints.push(`Step 1: ${steps[0].slice(0, 140)}${steps[0].length > 140 ? "…" : ""}`);
      if (steps.length >= 3) {
        hints.push(`Next step: ${steps[1].slice(0, 140)}${steps[1].length > 140 ? "…" : ""}`);
      }
    }
  }
  return { cleanPrompt, hints: hints.slice(0, 3) };
}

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
    const rawPrompt = (split[0] ?? "").trim();
    const solution = (split[1] ?? "").trim();
    const { cleanPrompt, hints } = extractHints(rawPrompt, solution);
    problems.push({
      title,
      prompt: cleanPrompt,
      hints,
      solution,
    });
  }
  return { lesson, problems };
}

export function renderLessonProblems(
  problems: LessonProblem[],
  topicId: string,
  attempts: ProblemAttempt[] = [],
): string {
  if (!problems.length) return "";
  const byIdx = new Map(attempts.map((a) => [a.problemIndex, a]));

  return `
    <section class="block" id="lesson-problems">
      <p class="k">// problems</p>
      <h2>Try these before you look.</h2>
      <p class="sub">Attempts auto-save in your desk. Unlock hints one step at a time, grade your attempt with the AI checker, or reveal the full solution.</p>
      ${problems
        .map((problem, index) => {
          const saved = byIdx.get(index);
          const status = saved?.status === "got" ? "kept" : saved?.status === "missed" ? "saved for revision" : "";
          return `
        <article class="lesson-problem" id="lesson-problem-${index + 1}" data-lesson-problem="${index}" data-topic="${esc(topicId)}">
          <div class="row-head">
            <h3>${esc(problem.title)}</h3>
            ${status ? `<span class="badge">${esc(status)}</span>` : ""}
          </div>
          <div class="prose">${renderMarkdown(problem.prompt || "")}</div>
          ${
            problem.hints.length
              ? `<div class="hint-stack" data-hint-stack="${index}">
                  <button class="mini" type="button" data-show-hint="${index}" data-hint-total="${problem.hints.length}" data-hint-shown="0">Show hint (0/${problem.hints.length})</button>
                  ${problem.hints
                    .map(
                      (h, hIdx) =>
                        `<div class="hint-box prose" data-hint-item="${index}-${hIdx}" hidden><b>Hint ${hIdx + 1}:</b> ${renderMarkdown(h)}</div>`,
                    )
                    .join("")}
                </div>`
              : ""
          }
          <label class="filter">your attempt (auto-saved)
            <textarea data-attempt data-attempt-topic="${esc(topicId)}" data-attempt-index="${index}" rows="3" placeholder="work it before you reveal">${esc(saved?.text ?? "")}</textarea>
          </label>
          <div class="actions">
            <button class="ghost" type="button" data-reveal-lesson="${index}">Reveal solution</button>
            <button class="mini" type="button" data-grade-problem="${index}" data-topic="${esc(topicId)}" data-title="${esc(problem.title)}">Grade attempt</button>
            <button class="mini" type="button" data-problem-got="${index}" data-topic="${esc(topicId)}">${saved?.status === "got" ? "kept" : "I got it"}</button>
            <button class="mini" type="button" data-problem-miss="${index}" data-topic="${esc(topicId)}" data-title="${esc(problem.title)}">${saved?.status === "missed" ? "saved for revision" : "I missed it"}</button>
          </div>
          <div data-problem-feedback="${index}">${
            saved?.feedback
              ? `<p class="hint">Last AI grade: <b>${saved.feedback.score}/10</b> · ${esc(saved.feedback.verdict)}</p>`
              : ""
          }</div>
          <div class="panel" data-lesson-solution="${index}" hidden>
            <div class="body prose">${renderMarkdown(problem.solution || "No solution saved.")}</div>
          </div>
          <script type="application/json" data-problem-ref="${index}">${JSON.stringify({ prompt: problem.prompt, solution: problem.solution }).replace(/</g, "\\u003c")}</script>
        </article>`;
        })
        .join("")}
    </section>
  `;
}
