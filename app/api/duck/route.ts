import { NextResponse } from "next/server";
import { callAi, resolveAiConfig, sseAiResponse } from "../../../src/server/ai";

export const dynamic = "force-dynamic";

type DuckBody = {
  topic?: string;
  answer?: string;
  context?: string;
  mode?: string;
  question?: string;
  language?: string;
  history?: Array<{ role: "user" | "assistant"; text: string }>;
  focus?: string;
  stream?: boolean;
};

import { requireUser } from "../../../src/server/firebase-admin";

export async function POST(request: Request) {
  const cfg = resolveAiConfig();
  if (!cfg.ready) {
    return NextResponse.json(
      { error: "Add an AI key (XAI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, or OLLAMA_BASE_URL) to .env and restart the desk." },
      { status: 503 },
    );
  }
  const user = await requireUser(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in with Google to use AI checking." }, { status: 401 });
  }

  const body = (await request.json()) as DuckBody;
  const topic = (body.topic ?? "").trim();
  const answer = (body.answer ?? "").trim();
  const mode = body.mode || "duck";
  const tongue =
    body.language === "hi"
      ? "Write the feedback in Hinglish: Roman Hindi mixed with English technical terms."
      : "Write the feedback in clear English.";
  if (!topic || (mode !== "question" && mode !== "probe" && !answer)) {
    return NextResponse.json({ error: "Need a topic and a written answer." }, { status: 400 });
  }

  const markRules =
    `${tongue} Return only JSON with keys: score (0-10 number), verdict (string), errors (string array), missed (string array), problems (string array), strengths (string array), next (string), followUp (string - one sharp Socratic follow-up question targeting the biggest gap or misconception). Be strict and specific.`;

  const historyBlock = (body.history ?? [])
    .slice(-8)
    .map((m) => `${m.role.toUpperCase()}: ${m.text}`)
    .join("\n\n");

  const prompt =
    mode === "question"
      ? `${tongue} Write one exam question that checks whether the student really understands this topic. Return only JSON: {"question":"..."}.\nTopic: ${topic}\n${body.context ?? ""}`
      : mode === "probe"
        ? `${tongue} You are a Socratic tutor probing a student's weak spot on "${topic}".\nWeak spot to probe: ${body.focus || body.context || topic}\n${historyBlock ? `Conversation so far:\n${historyBlock}\n\n` : ""}Ask ONE short, probing question that forces the student to reason through the gap without giving away the answer. Return only JSON: {"question":"..."}.`
        : mode === "feynman"
          ? `You are marking a Feynman explanation. The student must explain the topic in plain words a beginner could follow. Penalise jargon that is not explained, skipped steps, and false analogies.\n${markRules}\nTopic: ${topic}\n${historyBlock ? `Previous turns:\n${historyBlock}\n\n` : ""}Student explanation:\n${answer}`
          : mode === "exam"
            ? `You are marking an exam answer.\n${markRules}\nTopic: ${topic}\nQuestion: ${body.question ?? ""}\nStudent answer:\n${answer}`
            : mode === "problem"
              ? `You are grading a student's worked attempt on a practice problem.\n${markRules}\nProblem context:\n${body.question ?? topic}\nReference solution (do not just parrot; pinpoint the first step where the student diverged):\n${body.context ?? ""}\nStudent attempt:\n${answer}`
              : mode === "followup"
                ? `You are continuing a multi-turn Socratic rubber-duck session on "${topic}". Evaluate the student's latest reply in light of the prior conversation, update what is still wrong or missing, and ask the next sharp probing question in followUp.\n${markRules}\nConversation so far:\n${historyBlock}\n\nStudent latest reply:\n${answer}`
                : `You are marking a rubber-duck study answer. The student explained a topic in writing.\n${markRules}\nName the exact mistake, the missing step, and the misconception.\nTopic: ${topic}\n${body.context ? `Context: ${body.context}` : ""}\nStudent answer:\n${answer}`;

  if (body.stream) {
    return sseAiResponse(prompt);
  }

  try {
    const out = await callAi(prompt);
    return NextResponse.json({ text: out.text, provider: out.provider, model: out.model });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The checker request failed." }, { status: 502 });
  }
}
