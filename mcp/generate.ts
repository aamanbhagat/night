import { callAi, resolveAiConfig } from "../src/server/ai";
import { WRITING_RULES } from "../src/writing";

export type ContentKind = "note" | "topic" | "formula" | "flash" | "quiz" | "problem" | "shelf";

export function contentBrief(kind: ContentKind, topic: string, subject: string, language = "en", section = ""): string {
  const tongue =
    language === "hi"
      ? "Write in Hinglish: Roman Hindi mixed with exact English technical terms. Keep formulas, code, LaTeX, [[wikilinks]], and English markers (## Problems, **Hint.**, **Solution.**, Prerequisites:) exact."
      : "Write in clear English.";
  const common = `Subject: ${subject}
${section ? `Section: ${section}\n` : ""}Topic: ${topic}
${tongue}
${WRITING_RULES}`;

  if (kind === "note") {
    return `${common}\nReturn the full in-depth markdown lesson (including History, Study methods, Self-check, and 5–10 ## Problems with **Hint.** and **Solution.**).`;
  }
  if (kind === "topic") {
    return `${common}\nReturn the full in-depth markdown topic lesson covering every part of the topic and its section.`;
  }
  if (kind === "formula") return `${common}\nReturn JSON only: {"expression":"TeX without dollar signs","meaning":"plain sentence"}`;
  if (kind === "flash") return `${common}\nReturn JSON only: {"front":"...","back":"..."}`;
  if (kind === "quiz") {
    return `${common}\nReturn JSON only: {"kind":"mcq","prompt":"...","choices":["..."],"answer":"exact choice text verbatim"}`;
  }
  if (kind === "problem") return `${common}\nReturn JSON only: {"prompt":"...","solution":"full worked solution including skipped steps"}`;
  return `${common}
Return JSON only:
{
  "english": {
    "note": "full in-depth markdown lesson (15 sections including History + ## Problems with **Hint.** and **Solution.**)",
    "topicBody": "same full in-depth markdown lesson",
    "formula": {"expression":"TeX without dollar signs","meaning":"plain sentence"},
    "flashes": [{"front":"...","back":"..."}],
    "quiz": {"prompt":"...","choices":["..."],"answer":"exact choice text verbatim"},
    "problem": {"prompt":"...","solution":"worked solution"}
  },
  "hinglish": {
    "note": "same full lesson in Roman-script Hinglish keeping exact English parser markers",
    "topicBody": "same full Hinglish lesson",
    "formula": {"expression":"...","meaning":"..."},
    "flashes": [{"front":"...","back":"..."}],
    "quiz": {"prompt":"...","choices":["..."],"answer":"exact choice text verbatim"},
    "problem": {"prompt":"...","solution":"worked solution"}
  }
}
When saving via \`save_generated_shelf\`, pass \`replaceExisting: true\` if upgrading an existing topic.`;
}

export async function generateWithModel(brief: string): Promise<string | null> {
  const cfg = resolveAiConfig();
  if (!cfg.ready) return null;
  try {
    const out = await callAi(brief);
    return out.text || null;
  } catch {
    return null;
  }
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
