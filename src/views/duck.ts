import { t } from "../i18n";
import { selectHtml } from "../controls";
import { getChapter, getItem, listChapters, listDuckSessions, listItems, listSubjects } from "../db";
import { esc } from "../util";

export async function renderDuck(itemId = ""): Promise<string> {
  const subjects = await listSubjects();
  const item = itemId ? await getItem(itemId) : undefined;
  const chapter = item ? await getChapter(item.chapterId) : undefined;
  const sessions = (await listDuckSessions()).slice(0, 5);
  let status = "checking checker…";
  try {
    const response = await fetch("/api/duck/status");
    const data = (await response.json()) as { ready?: boolean };
    status = data.ready ? "checker ready" : "add XAI_API_KEY to .env and restart";
  } catch {
    status = "checker is only available while the desk server is running";
  }

  const subjectOptions = subjects.map((subject) => ({ value: subject.id, label: subject.name }));
  const chapters = chapter ? await listChapters(chapter.subjectId) : subjects[0] ? await listChapters(subjects[0].id) : [];
  const chapterOptions = chapters.map((row) => ({ value: row.id, label: row.name }));
  const topics = chapter ? await listItems(chapter.id) : chapters[0] ? await listItems(chapters[0].id) : [];
  const topicOptions = topics
    .filter((row) => row.type === "topic" || row.type === "note" || row.type === "problem")
    .map((row) => ({ value: row.id, label: row.title }));

  return `
    <p class="kicker">// rubber duck · ${esc(status)}</p>
    <h1>${t("duckTitle")}</h1>
    <p class="sub">${t("duckSub")}</p>
    <form class="form" data-duck>
      <label>subject${selectHtml("subjectId", subjectOptions, chapter?.subjectId ?? subjects[0]?.id ?? "")}</label>
      <label>chapter${selectHtml("chapterId", chapterOptions.length ? chapterOptions : [{ value: "", label: "no chapter" }], chapter?.id ?? "")}</label>
      <label>topic${selectHtml("itemId", topicOptions.length ? topicOptions : [{ value: "", label: item?.title ?? "write a topic below" }], item?.id ?? "")}</label>
      <label>or type the topic<input name="topic" maxlength="180" value="${esc(item?.title ?? "")}" placeholder="why eigenvalues matter"></label>
      <label>your explanation<textarea name="answer" required placeholder="write the full answer, including steps"></textarea></label>
      <div class="actions"><button class="hotbtn" type="submit">${t("checkAnswer")}</button></div>
    </form>
    <div data-duck-result></div>
    <section class="block">
      <p class="k">// recent</p>
      <h2>${t("pastChecks")}</h2>
      ${
        sessions.length
          ? `<ul class="list">${sessions
              .map(
                (session, index) => `
            <li class="row"><span class="num">${String(index + 1).padStart(2, "0")}</span><span><b>${esc(session.topic)}</b><div class="muted">${session.result ? `${session.result.score}/10 · ${esc(session.result.verdict)}` : "no score"}</div></span></li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No checks yet.</div>`
      }
    </section>
  `;
}

export function renderDuckResult(result: {
  score: number;
  verdict: string;
  errors: string[];
  missed: string[];
  problems: string[];
  strengths: string[];
  next: string;
}): string {
  const list = (title: string, rows: string[]) =>
    `<h3>${title}</h3>${rows.length ? `<ul>${rows.map((row) => `<li>${esc(row)}</li>`).join("")}</ul>` : `<p class="muted">none named</p>`}`;
  return `
    <section class="panel">
      <div class="fh">duck mark · ${result.score}/10</div>
      <div class="body prose">
        <p><b>${esc(result.verdict)}</b></p>
        ${list("errors", result.errors)}
        ${list("missed", result.missed)}
        ${list("problems", result.problems)}
        ${list("strengths", result.strengths)}
        <h3>next</h3>
        <p>${esc(result.next)}</p>
      </div>
    </section>
  `;
}
