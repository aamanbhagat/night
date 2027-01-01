import { NextResponse } from "next/server";
import { callAi, resolveAiConfig, sseAiResponse } from "../../../src/server/ai";
import { WRITING_RULES } from "../../../src/writing";

export const dynamic = "force-dynamic";

type Body = {
  subject?: string;
  topic?: string;
  language?: string;
  sourceNote?: string;
  stream?: boolean;
};

export async function POST(request: Request) {
  const cfg = resolveAiConfig();
  const body = (await request.json()) as Body;
  const subject = (body.subject ?? "").trim();
  const topic = (body.topic ?? "").trim();
  const language = body.language === "hi" ? "hi" : "en";
  if (!subject || !topic) return NextResponse.json({ error: "Need a subject and a topic." }, { status: 400 });

  const tongue =
    language === "hi"
      ? "Write in Hinglish: Roman Hindi mixed with exact English technical terms. Keep formulas, code, LaTeX, [[wikilinks]], and English markers (## Problems, **Hint.**, **Solution.**, Prerequisites:) exact."
      : "Write in clear English.";

  const adaptSource = body.sourceNote
    ? `\nTranslate/adapt this saved English lesson faithfully into Hinglish while preserving every formula, code block, history fact, diagram, [[wikilink]], and ## Problems/**Hint.**/**Solution.** block:\n${body.sourceNote.slice(0, 12000)}`
    : "";

  const brief = `${tongue}
${WRITING_RULES}
Subject: ${subject}
Topic: ${topic}${adaptSource}
Return JSON only:
{"note":"...","flashes":[{"front":"...","back":"..."}],"quiz":{"prompt":"...","choices":["..."],"answer":"exact choice text verbatim"},"problem":{"prompt":"...","solution":"..."},"methods":{"duck":"...","blurt":"...","feynman":"...","exam":"...","stuck":"..."}}`;

  if (!cfg.ready) return NextResponse.json({ brief, ready: false, provider: cfg.provider, model: cfg.model }, { status: 503 });

  const { requireUser } = await import("../../../src/server/firebase-admin");
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in with Google to generate lessons.", brief }, { status: 401 });
  }

  if (body.stream) {
    return sseAiResponse(brief);
  }

  try {
    const out = await callAi(brief);
    return NextResponse.json({ text: out.text, brief, ready: true, provider: out.provider, model: out.model });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Generate failed.", brief },
      { status: 502 },
    );
  }
}
