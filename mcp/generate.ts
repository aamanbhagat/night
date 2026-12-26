import { WRITING_RULES } from "../src/writing";

export type ContentKind = "note" | "topic" | "formula" | "flash" | "quiz" | "problem" | "shelf";

export function contentBrief(kind: ContentKind, topic: string, subject: string, language = "en"): string {
  const tongue =
    language === "hi"
      ? "Write in Hinglish: Roman Hindi mixed with English technical terms. Keep formulas, code, and standard names exact."
      : "Write in clear English.";
  const common = `Subject: ${subject}
Topic: ${topic}
${tongue}
${WRITING_RULES}
Use markdown with headings, lists, tables, and math in $...$ or $$...$$ where the subject needs it.
Write the full topic in depth. Cover every part of the topic and the section it sits in.
At the end, give 5 to 10 problems from easy to super hard, with full solutions.
Also include short practice prompts for duck, blurt, Feynman, exam, and stuck.`;

  if (kind === "note") {
    return `${common}
Return a full note with:
- a short definition
- the mechanism or derivation
- a markdown table
- a numbered method
- one common mistake`;
  }
  if (kind === "topic") return `${common}\nReturn an in-depth topic explanation that covers every part of the topic and the section it sits in.`;
  if (kind === "formula") return `${common}\nReturn JSON: {"expression":"TeX without dollar signs","meaning":"plain sentence"}`;
  if (kind === "flash") return `${common}\nReturn JSON: {"front":"...","back":"..."}`;
  if (kind === "quiz") {
    return `${common}\nReturn JSON: {"kind":"mcq","prompt":"...","choices":["..."],"answer":"exact choice text"}`;
  }
  if (kind === "problem") return `${common}\nReturn JSON: {"prompt":"...","solution":"worked solution"}`;
  return `${common}
Return JSON:
{
  "note": "in-depth markdown note covering the whole topic",
  "topic": "in-depth markdown topic covering the whole topic",
  "formula": {"expression":"...","meaning":"..."},
  "flashes": [{"front":"...","back":"..."}],
  "quiz": {"prompt":"...","choices":["..."],"answer":"..."},
  "problem": {"prompt":"...","solution":"..."}
}
Include enough flashcards to cover every key idea, at least six.
Put 5 to 10 mixed problems, easy to super hard, with full solutions, at the end of the note and topic.`;
}

export async function generateWithModel(brief: string): Promise<string | null> {
  const apiKey = process.env.XAI_API_KEY || process.env.GROK_API_KEY || "";
  if (!apiKey) return null;
  const response = await fetch("https://api.grok.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "grok-4.7", input: brief }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as {
    output_text?: string;
    output?: Array<{ content?: Array<{ text?: string }> }>;
  };
  return (
    data.output_text ||
    data.output?.flatMap((row) => row.content ?? []).map((part) => part.text ?? "").join("") ||
    null
  );
}

export function parseJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}
