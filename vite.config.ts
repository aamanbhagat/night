import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Plugin } from "vite";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function duckApi(apiKey: string): Plugin {
  const handle = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith("/api/duck")) {
      next();
      return;
    }
    if (req.url.startsWith("/api/duck/status")) {
      send(res, 200, { ready: Boolean(apiKey) });
      return;
    }
    if (req.method !== "POST") {
      send(res, 405, { error: "POST only" });
      return;
    }
    if (!apiKey) {
      send(res, 503, { error: "Add XAI_API_KEY to .env and restart the desk." });
      return;
    }
    try {
      const body = JSON.parse(await readBody(req)) as {
        topic?: string;
        answer?: string;
        context?: string;
        mode?: string;
        question?: string;
      };
      const topic = (body.topic ?? "").trim();
      const answer = (body.answer ?? "").trim();
      const mode = body.mode || "duck";
      if (!topic || (mode !== "question" && !answer)) {
        send(res, 400, { error: "Need a topic and a written answer." });
        return;
      }
      const markRules =
        "Return only JSON with keys: score (0-10 number), verdict (string), errors (string array), missed (string array), problems (string array), strengths (string array), next (string). Be strict and specific.";
      const prompt =
        mode === "question"
          ? `Write one exam question that checks whether the student really understands this topic. Return only JSON: {"question":"..."}.\nTopic: ${topic}\n${body.context ?? ""}`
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
        send(res, response.status, { error: data.error?.message || "The checker request failed." });
        return;
      }
      const text =
        data.output_text ||
        data.output?.flatMap((row) => row.content ?? []).map((part) => part.text ?? "").join("") ||
        "";
      send(res, 200, { text });
    } catch (error) {
      send(res, 500, { error: error instanceof Error ? error.message : "Checker failed." });
    }
  };

  return {
    name: "duck-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handle(req, res, next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handle(req, res, next);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [duckApi(env.XAI_API_KEY || process.env.XAI_API_KEY || "")],
    server: {
      port: 5173,
      strictPort: true,
    },
  };
});
