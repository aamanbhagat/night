export type AiProvider = "grok" | "openai" | "anthropic" | "gemini" | "ollama";

export type AiConfig = {
  provider: AiProvider;
  model: string;
  ready: boolean;
  available: AiProvider[];
};

export function resolveAiConfig(): AiConfig {
  const hasGrok = Boolean(process.env.XAI_API_KEY);
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasOllama = Boolean(process.env.OLLAMA_BASE_URL || process.env.OLLAMA_MODEL);

  const available: AiProvider[] = [];
  if (hasGrok) available.push("grok");
  if (hasOpenAI) available.push("openai");
  if (hasAnthropic) available.push("anthropic");
  if (hasGemini) available.push("gemini");
  if (hasOllama) available.push("ollama");

  const forced = (process.env.AI_PROVIDER || "").trim().toLowerCase() as AiProvider | "";
  let provider: AiProvider = "grok";
  if (forced && ["grok", "openai", "anthropic", "gemini", "ollama"].includes(forced)) {
    provider = forced;
  } else if (hasGrok) {
    provider = "grok";
  } else if (hasOpenAI) {
    provider = "openai";
  } else if (hasAnthropic) {
    provider = "anthropic";
  } else if (hasGemini) {
    provider = "gemini";
  } else if (hasOllama) {
    provider = "ollama";
  }

  const defaultModels: Record<AiProvider, string> = {
    grok: "grok-4.7",
    openai: "gpt-4o-mini",
    anthropic: "claude-3-7-sonnet-latest",
    gemini: "gemini-2.5-flash",
    ollama: process.env.OLLAMA_MODEL || "llama3.2",
  };
  const model = (process.env.AI_MODEL || "").trim() || defaultModels[provider];
  const ready =
    provider === "ollama"
      ? hasOllama
      : available.includes(provider);

  return { provider, model, ready, available };
}

export async function callAi(prompt: string, systemPrompt?: string): Promise<{ text: string; provider: AiProvider; model: string }> {
  const cfg = resolveAiConfig();
  if (!cfg.ready) {
    throw new Error(
      "No AI provider configured. Set XAI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, or OLLAMA_BASE_URL in .env and restart.",
    );
  }

  if (cfg.provider === "grok") {
    const response = await fetch("https://api.grok.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.XAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: cfg.model,
        input: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt,
      }),
    });
    const data = (await response.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ text?: string }> }>;
      error?: { message?: string };
    };
    if (!response.ok) throw new Error(data.error?.message || "Grok request failed.");
    const text =
      data.output_text ||
      data.output?.flatMap((row) => row.content ?? []).map((part) => part.text ?? "").join("") ||
      "";
    return { text, provider: cfg.provider, model: cfg.model };
  }

  if (cfg.provider === "openai") {
    const messages = [];
    if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
    messages.push({ role: "user", content: prompt });
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: cfg.model, messages }),
    });
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (!response.ok) throw new Error(data.error?.message || "OpenAI request failed.");
    return { text: data.choices?.[0]?.message?.content ?? "", provider: cfg.provider, model: cfg.model };
  }

  if (cfg.provider === "anthropic") {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY || "",
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: 4096,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = (await response.json()) as {
      content?: Array<{ text?: string }>;
      error?: { message?: string };
    };
    if (!response.ok) throw new Error(data.error?.message || "Anthropic request failed.");
    return {
      text: (data.content ?? []).map((part) => part.text ?? "").join(""),
      provider: cfg.provider,
      model: cfg.model,
    };
  }

  if (cfg.provider === "gemini") {
    const key = process.env.GEMINI_API_KEY || "";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(key)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
    });
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (!response.ok) throw new Error(data.error?.message || "Gemini request failed.");
    return {
      text: data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "",
      provider: cfg.provider,
      model: cfg.model,
    };
  }

  // Ollama local server
  const base = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
  const response = await fetch(`${base}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.model,
      prompt: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt,
      stream: false,
    }),
  });
  const data = (await response.json()) as { response?: string; error?: string };
  if (!response.ok) throw new Error(data.error || "Ollama request failed.");
  return { text: data.response ?? "", provider: cfg.provider, model: cfg.model };
}

export function sseAiResponse(prompt: string, systemPrompt?: string): Response {
  const encoder = new TextEncoder();
  const cfg = resolveAiConfig();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      try {
        if (!cfg.ready) {
          send({ type: "error", error: "No AI provider configured in .env." });
          controller.close();
          return;
        }
        send({ type: "meta", provider: cfg.provider, model: cfg.model });

        // Native streaming for OpenAI and Ollama; chunked emission for others
        if (cfg.provider === "openai") {
          const messages = [];
          if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
          messages.push({ role: "user", content: prompt });
          const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ model: cfg.model, messages, stream: true }),
          });
          if (!res.ok || !res.body) throw new Error(`OpenAI stream failed (${res.status}).`);
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";
          let full = "";
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const line of lines) {
              if (!line.startsWith("data:")) continue;
              const raw = line.slice(5).trim();
              if (raw === "[DONE]") continue;
              try {
                const parsed = JSON.parse(raw) as { choices?: Array<{ delta?: { content?: string } }> };
                const chunk = parsed.choices?.[0]?.delta?.content ?? "";
                if (chunk) {
                  full += chunk;
                  send({ type: "delta", text: chunk });
                }
              } catch {
                // Skip malformed SSE line
              }
            }
          }
          send({ type: "done", text: full });
        } else if (cfg.provider === "ollama") {
          const base = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
          const res = await fetch(`${base}/api/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: cfg.model,
              prompt: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt,
              stream: true,
            }),
          });
          if (!res.ok || !res.body) throw new Error(`Ollama stream failed (${res.status}).`);
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";
          let full = "";
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const line of lines) {
              if (!line.trim()) continue;
              try {
                const parsed = JSON.parse(line) as { response?: string };
                if (parsed.response) {
                  full += parsed.response;
                  send({ type: "delta", text: parsed.response });
                }
              } catch {
                // Skip partial chunk
              }
            }
          }
          send({ type: "done", text: full });
        } else {
          const out = await callAi(prompt, systemPrompt);
          send({ type: "delta", text: out.text });
          send({ type: "done", text: out.text });
        }
      } catch (error) {
        send({ type: "error", error: error instanceof Error ? error.message : String(error) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
    },
  });
}
