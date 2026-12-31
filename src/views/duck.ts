import { t } from "../i18n";
import { selectHtml } from "../controls";
import { getChapter, getItem, listChapters, listDuckSessions, listItems, listSubjects } from "../db";
import type { DuckCheck, DuckSession } from "../types";
import { esc } from "../util";

export async function renderDuck(itemId = ""): Promise<string> {
  const subjects = await listSubjects();
  const item = itemId ? await getItem(itemId) : undefined;
  const chapter = item ? await getChapter(item.chapterId) : undefined;
  const sessions = (await listDuckSessions()).slice(0, 8);
  let status = "checking checker…";
  try {
    const response = await fetch("/api/duck/status");
    const data = (await response.json()) as { ready?: boolean; provider?: string; model?: string };
    status = data.ready
      ? `${data.provider ?? "ai"} · ${data.model ?? "ready"}`
      : `no key (${data.provider ?? "grok"}) — set key in .env`;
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
      <label>your explanation
        <textarea name="answer" id="duck-answer-input" required placeholder="write or speak the full answer, including steps"></textarea>
      </label>
      <div class="actions">
        <button class="hotbtn" type="submit">${t("checkAnswer")}</button>
        <button class="mini" type="button" data-voice-for="duck-answer-input">🎤 Voice</button>
      </div>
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
            <li class="row">
              <span class="num">${String(index + 1).padStart(2, "0")}</span>
              <span><b>${esc(session.topic)}</b><div class="muted">${session.result ? `${session.result.score}/10 · ${esc(session.result.verdict)}` : "no score"}${session.messages && session.messages.length > 2 ? ` · ${Math.ceil(session.messages.length / 2)} turns` : ""}</div></span>
              ${session.itemId ? `<a class="mini" href="/duck/${esc(session.itemId)}">open</a>` : ""}
            </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No checks yet.</div>`
      }
    </section>
  `;
}

export function renderDuckResult(
  result: DuckCheck,
  session?: DuckSession,
  itemId = "",
  topic = "",
): string {
  const captureList = (title: string, rows: string[], kind: "error" | "missed" | "plain") => {
    if (!rows.length) return `<h3>${title}</h3><p class="muted">none named</p>`;
    return `<h3>${title}</h3><ul class="duck-points">${rows
      .map((row) => {
        const btns =
          kind === "plain"
            ? ""
            : `<span class="capture-btns">
                <button type="button" class="mini" data-capture-mistake data-item="${esc(itemId)}" data-topic="${esc(topic)}" data-text="${esc(row)}">+ mistake</button>
                <button type="button" class="mini" data-capture-card data-item="${esc(itemId)}" data-topic="${esc(topic)}" data-text="${esc(row)}">+ card</button>
                ${session ? `<button type="button" class="mini" data-duck-probe="${esc(session.id)}" data-focus="${esc(row)}">Probe?</button>` : ""}
              </span>`;
        return `<li><span>${esc(row)}</span>${btns}</li>`;
      })
      .join("")}</ul>`;
  };

  const threadHtml =
    session?.messages && session.messages.length > 2
      ? `<div class="duck-thread">${session.messages
          .map(
            (m) =>
              `<div class="duck-msg ${m.role}"><span class="k">${m.role === "user" ? "you" : "duck"}</span><p>${esc(m.text)}</p></div>`,
          )
          .join("")}</div>`
      : "";

  return `
    <section class="panel" data-duck-session="${esc(session?.id ?? "")}">
      <div class="fh"><span>duck mark · ${result.score}/10</span><span>socratic multi-turn</span></div>
      <div class="body prose">
        <p><b>${esc(result.verdict)}</b></p>
        ${captureList("errors", result.errors, "error")}
        ${captureList("missed", result.missed, "missed")}
        ${captureList("problems", result.problems, "plain")}
        ${captureList("strengths", result.strengths, "plain")}
        <h3>next</h3>
        <p>${esc(result.next)}</p>
        ${
          result.followUp
            ? `<div class="hint-box"><b>Socratic follow-up:</b> ${esc(result.followUp)}</div>`
            : ""
        }
        ${threadHtml}
        ${
          session
            ? `<form class="form" data-duck-followup="${esc(session.id)}">
                <input type="hidden" name="itemId" value="${esc(itemId)}">
                <input type="hidden" name="topic" value="${esc(topic)}">
                <label>reply to continue the oral exam
                  <textarea name="answer" id="duck-followup-${esc(session.id)}" rows="3" required placeholder="answer the follow-up question or defend your step…"></textarea>
                </label>
                <div class="actions">
                  <button class="hotbtn" type="submit">Send reply</button>
                  <button class="mini" type="button" data-voice-for="duck-followup-${esc(session.id)}">🎤 Voice</button>
                </div>
              </form>`
            : ""
        }
      </div>
    </section>
  `;
}
