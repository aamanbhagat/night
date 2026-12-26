import { nextOpenTopic } from "../accuracy";
import { listMistakes } from "../db";
import { dueRevisions } from "../revision";
import { esc } from "../util";

export async function renderToday(): Promise<string> {
  const next = await nextOpenTopic();
  const due = await dueRevisions();
  const mistakes = (await listMistakes()).filter((mistake) => !mistake.resolved);
  const first = next
    ? `/item/${next.item.id}`
    : due[0]
      ? `/revise`
      : mistakes[0]?.itemId
        ? `/item/${mistakes[0].itemId}`
        : "/practice";

  return `
    <p class="kicker">// today</p>
    <h1>One pass for <span>today.</span></h1>
    <p class="sub">Study the next open topic, then due revision, then the mistakes still open.</p>
    <div class="cta"><a class="open" href="${first}"><span>Start today</span><span aria-hidden="true">→</span></a></div>
    <section class="block">
      <p class="k">// steps</p>
      <ol class="list">
        <li class="row"><span class="num">01</span><span><b>Next topic</b><div class="muted">${next ? `${esc(next.subject.name)} / ${esc(next.item.title)}` : "No open topic."}</div></span>${next ? `<a class="mini" href="/item/${next.item.id}">open</a>` : ""}</li>
        <li class="row"><span class="num">02</span><span><b>Due revision</b><div class="muted">${due.length} topic${due.length === 1 ? "" : "s"} waiting</div></span><a class="mini" href="/revise">open</a></li>
        <li class="row"><span class="num">03</span><span><b>Mistakes</b><div class="muted">${mistakes.length} still open</div></span><a class="mini" href="/practice">open</a></li>
      </ol>
    </section>
  `;
}
