import { t } from "../i18n";
import { dueRevisions, upcomingRevisions } from "../revision";
import { esc, pad2 } from "../util";

export async function renderRevise(): Promise<string> {
  const due = await dueRevisions();
  const upcoming = (await upcomingRevisions()).filter((row) => row.review.due > Date.now()).slice(0, 8);
  const current = due[0];
  if (!current) {
    return `
      <p class="kicker">// revision</p>
      <h1>${t("reviseEmptyTitle")}</h1>
      <p class="sub">${t("reviseEmptySub")}</p>
      ${
        upcoming.length
          ? `<ul class="list">${upcoming
              .map(
                (row, index) => `
            <li><a class="row" href="/item/${row.item.id}"><span class="num">${String(index + 1).padStart(2, "0")}</span><span><b>${esc(row.item.title)}</b><div class="muted">comes back ${new Date(row.review.due).toLocaleString()}</div></span></a></li>`,
              )
              .join("")}</ul>`
          : `<div class="cta"><a class="open" href="/"><span>Back to the desk</span><span>→</span></a></div>`
      }
    `;
  }

  return `
    <p class="kicker">// revision · ${due.length} due</p>
    <h1>${esc(current.item.title)}</h1>
    <p class="sub">${esc(current.subjectName)} / ${esc(current.chapterName)} · interval ${current.review.interval} day${current.review.interval === 1 ? "" : "s"}</p>
    <div class="panel">
      <div class="fh">recall first</div>
      <div class="body">
        <p class="hint">Write what you remember before you open the topic. Then grade the recall, or send the same answer to the rubber duck.</p>
        <label class="filter">your recall<textarea data-revise-answer rows="6" placeholder="explain it without looking"></textarea></label>
        <div class="actions">
          <a class="ghost" href="/item/${current.item.id}">Open the topic</a>
          <a class="ghost" href="/duck/${current.item.id}">Check with the duck</a>
        </div>
        <div class="actions">
          <button class="mini" type="button" data-revise-grade="again" data-item="${current.item.id}">again</button>
          <button class="mini" type="button" data-revise-grade="hard" data-item="${current.item.id}">hard</button>
          <button class="hotbtn" type="button" data-revise-grade="good" data-item="${current.item.id}">good</button>
          <button class="mini" type="button" data-revise-grade="easy" data-item="${current.item.id}">easy</button>
        </div>
      </div>
    </div>
    <section class="block">
      <p class="k">// queue</p>
      <h2>Also due</h2>
      <ul class="list">${due
        .slice(0, 8)
        .map(
          (row, index) => `
        <li><a class="row" href="/item/${row.item.id}"><span class="num">${pad2(index + 1)}</span><span><b>${esc(row.item.title)}</b><div class="muted">${esc(row.subjectName)} / ${esc(row.chapterName)}</div></span></a></li>`,
        )
        .join("")}</ul>
    </section>
  `;
}
