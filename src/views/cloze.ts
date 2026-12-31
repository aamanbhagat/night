import { collectClozeCards } from "../cloze";
import { listItems } from "../db";
import { getLang } from "../i18n";
import { esc } from "../util";

let clozeCursor = 0;

export function advanceCloze(): void {
  clozeCursor += 1;
}

export async function renderCloze(): Promise<string> {
  const lang = getLang();
  const items = (await listItems()).filter((i) => !i.lang || i.lang === lang);
  const cards = collectClozeCards(items);
  if (!cards.length) {
    return `
      <p class="kicker">// practice / cloze</p>
      <h1>No cloze blanks or formulas yet.</h1>
      <p class="sub">Add <code>{{c1::key term}}</code> inside any note/lesson, or add formula items, and they show up here automatically without duplicating cards.</p>
      <div class="cta"><a class="open" href="/practice"><span>Back to practice</span><span>→</span></a></div>
    `;
  }
  const idx = clozeCursor % cards.length;
  const card = cards[idx];
  return `
    <p class="kicker">// practice / cloze · ${idx + 1} of ${cards.length} · ${card.kind}</p>
    <h1>${esc(card.title)}</h1>
    <div class="panel flash" data-cloze-card>
      <div>
        <div class="side">${card.kind === "formula" ? "masked formula · click to reveal" : "fill the blank · click to reveal"}</div>
        <div class="prose">${card.promptHtml}</div>
        <div class="cloze-answer" data-cloze-card-answer hidden>${esc(card.answer)}</div>
      </div>
    </div>
    <div class="actions">
      <button class="ghost" type="button" data-reveal-cloze-card>Reveal answer</button>
      <button class="hotbtn" type="button" data-next-cloze>Next blank →</button>
      <a class="mini" href="/item/${card.itemId}">Open source item</a>
    </div>
  `;
}
