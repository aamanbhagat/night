import type { FormulaPayload, Item, NotePayload, TopicPayload } from "./types";
import { esc } from "./util";

export type ClozeCard = {
  id: string;
  itemId: string;
  title: string;
  kind: "cloze" | "formula";
  promptHtml: string;
  answer: string;
  hint?: string;
};

const CLOZE_RE = /\{\{(?:c(\d+)::)?([^}:]+?)(?:::([^}]+?))?\}\}/g;

export function hasCloze(text: string): boolean {
  return /\{\{(?:c\d+::)?[^}]+\}\}/.test(text);
}

export function renderInlineCloze(text: string): string {
  return text.replace(CLOZE_RE, (_m, _num: string | undefined, answer: string, hint: string | undefined) => {
    const label = hint ? `[${esc(hint.trim())}]` : "[…]";
    return `<button type="button" class="cloze-blank" data-cloze-reveal data-cloze-answer="${esc(answer.trim())}" aria-pressed="false">${label}</button>`;
  });
}

export function extractClozeFromText(itemId: string, title: string, source: string): ClozeCard[] {
  const cards: ClozeCard[] = [];
  const lines = source.split(/\n{2,}/);
  let idx = 0;
  for (const para of lines) {
    if (!hasCloze(para)) continue;
    const matches = [...para.matchAll(CLOZE_RE)];
    for (const m of matches) {
      const answer = (m[2] ?? "").trim();
      const hint = m[3]?.trim();
      if (!answer) continue;
      idx += 1;
      const masked = para.replace(m[0], hint ? `[ ${hint} ]` : "[ _____ ]").replace(CLOZE_RE, "$2");
      cards.push({
        id: `${itemId}:c${idx}`,
        itemId,
        title,
        kind: "cloze",
        promptHtml: esc(masked.trim().slice(0, 320)),
        answer,
        hint,
      });
    }
  }
  return cards;
}

export function extractFormulaMasks(item: Item): ClozeCard[] {
  if (item.type !== "formula") return [];
  const payload = item.payload as FormulaPayload;
  const expr = payload.expression.replace(/^\$\$?|\$\$?$/g, "").trim();
  if (!expr) return [];
  const eqIdx = expr.indexOf("=");
  if (eqIdx > 0 && eqIdx < expr.length - 1) {
    const lhs = expr.slice(0, eqIdx).trim();
    const rhs = expr.slice(eqIdx + 1).trim();
    return [
      {
        id: `${item.id}:rhs`,
        itemId: item.id,
        title: item.title,
        kind: "formula",
        promptHtml: `${esc(lhs)} = <b>[ ? ]</b>${payload.meaning ? `<div class="muted">${esc(payload.meaning)}</div>` : ""}`,
        answer: rhs,
      },
    ];
  }
  return [
    {
      id: `${item.id}:expr`,
      itemId: item.id,
      title: item.title,
      kind: "formula",
      promptHtml: `${esc(payload.meaning || item.title)}<div class="muted">recall the expression</div>`,
      answer: expr,
    },
  ];
}

export function collectClozeCards(items: Item[]): ClozeCard[] {
  const out: ClozeCard[] = [];
  for (const item of items) {
    if (item.type === "note") {
      out.push(...extractClozeFromText(item.id, item.title, (item.payload as NotePayload).markdown || ""));
    } else if (item.type === "topic") {
      out.push(...extractClozeFromText(item.id, item.title, (item.payload as TopicPayload).detail || ""));
    } else if (item.type === "formula") {
      out.push(...extractFormulaMasks(item));
    }
  }
  return out;
}
