import { NextResponse } from "next/server";

type DuckBody = {
  topic?: string;
  answer?: string;
  context?: string;
  mode?: string;
  question?: string;
  language?: string;
};

export async function POST(request: Request) {
  const apiKey = process.env.XAI_API_KEY || "";
  if (!apiKey) {
    return NextResponse.json({ error: "Add XAI_API_KEY to .env and restart the desk." }, { status: 503 });
  }

  const body = (await request.json()) as DuckBody;
  const topic = (body.topic ?? "").trim();
  const answer = (body.answer ?? "").trim();
  const mode = body.mode || "duck";
  const tongue =
    body.language === "hi"
      ? "Write the feedback in Hinglish: Roman Hindi mixed with English technical terms."
      : "Write the feedback in clear English.";
  if (!topic || (mode !== "question" && !answer)) {
    return NextResponse.json({ error: "Need a topic and a written answer." }, { status: 400 });
  }

  const markRules =
    `${tongue} Return only JSON with keys: score (0-10 number), verdict (string), errors (string array), missed (string array), problems (string array), strengths (string array), next (string). Be strict and specific.`;
  const prompt =
    mode === "question"
      ? `${tongue} Write one exam question that checks whether the student really understands this topic. Return only JSON: {"question":"..."}.\nTopic: ${topic}\n${body.context ?? ""}`
      : mode === "feynman"
        ? `You are marking a Feynman explanation. The student must explain the topic in plain words a beginner could follow. Penalise jargon that is not explained, skipped steps, and false analogies.\n${markRules}\nTopic: ${topic}\nStudent explanation:\n${answer}`
        : mode === "exam"
          ? `You are marking an exam answer.\n${markRules}\nTopic: ${topic}\nQuestion: ${body.question ?? ""}\nStudent answer:\n${answer}`
          : `You are marking a rubber-duck study answer. The student explained a topic in writing.\n${markRules}\nName the exact mistake, the missing step, and the misconception.\nTopic: ${topic}\n${body.context ? `Context: ${body.context}` : ""}\nStudent answer:\n${answer}`;

  const response = await fetch("https://api.grok.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: "grok-4.7", input: prompt }),
  });
  const data = (await response.json()) as {
    output_text?: string;
    output?: Array<{ content?: Array<{ text?: string }> }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    return NextResponse.json({ error: data.error?.message || "The checker request failed." }, { status: response.status });
  }
  const text =
    data.output_text ||
    data.output?.flatMap((row) => row.content ?? []).map((part) => part.text ?? "").join("") ||
    "";
  return NextResponse.json({ text });
}
