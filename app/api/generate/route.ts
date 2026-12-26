import { NextResponse } from "next/server";

type Body = {
  subject?: string;
  topic?: string;
  language?: string;
};

export async function POST(request: Request) {
  const apiKey = process.env.XAI_API_KEY || "";
  const body = (await request.json()) as Body;
  const subject = (body.subject ?? "").trim();
  const topic = (body.topic ?? "").trim();
  const language = body.language === "hi" ? "hi" : "en";
  if (!subject || !topic) return NextResponse.json({ error: "Need a subject and a topic." }, { status: 400 });

  const tongue =
    language === "hi"
      ? "Write in Hinglish: Roman Hindi mixed with English technical terms. Keep formulas, code, and standard names exact."
      : "Write in clear English.";
  const brief = `${tongue}
Teach from first principles. Assume the reader does not know this topic or the branch it sits in.
Start with the problem the idea solves, then the smallest facts needed, then the idea itself.
Define every term the first time it appears. Do not say "as you know", "obviously", or "clearly".
Use short sentences. One idea per paragraph. Prefer concrete examples before general rules.
Show the steps, including the step people usually skip.
Name the common mistake and why it happens.
Use headings, lists, tables, and worked examples. Use math or code only after the plain-language meaning is clear.
Write in depth. Cover the whole topic, and every part of its parent section that this topic needs.
If the topic title names several things, teach every named thing. Do not skip a sub-idea because it looks small.
Include what it is, why it exists, every definition, every rule, every case, every exception, the method, worked examples from easy to hard, edge cases, and how this topic connects to the other topics in the same section.
End with a check: what the reader should be able to explain without looking, and a short list confirming nothing from the topic was left out.
After that check, give 5 to 10 problems to solve. Mix them from easy to super hard. Easy problems take one or two steps. Harder problems take many steps, as the topic needs. Cover every part of the topic across the set. Put the full worked solution after each problem, including the skipped steps.
Subject: ${subject}
Topic: ${topic}
Make a study shelf with an in-depth note, at least six flashcards, one multiple-choice quiz, one worked problem, 5 to 10 mixed practice problems with solutions at the end of the note, and short prompts for duck, blurt, Feynman, exam, and stuck.
Return JSON only:
{"note":"...","flashes":[{"front":"...","back":"..."}],"quiz":{"prompt":"...","choices":["..."],"answer":"..."},"problem":{"prompt":"...","solution":"..."},"methods":{"duck":"...","blurt":"...","feynman":"...","exam":"...","stuck":"..."}}`;

  if (!apiKey) return NextResponse.json({ brief, ready: false }, { status: 503 });

  const response = await fetch("https://api.grok.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "grok-4.7", input: brief }),
  });
  const data = (await response.json()) as {
    output_text?: string;
    output?: Array<{ content?: Array<{ text?: string }> }>;
    error?: { message?: string };
  };
  if (!response.ok) return NextResponse.json({ error: data.error?.message || "Generate failed.", brief }, { status: response.status });
  const text =
    data.output_text ||
    data.output?.flatMap((row) => row.content ?? []).map((part) => part.text ?? "").join("") ||
    "";
  return NextResponse.json({ text, brief, ready: true });
}
