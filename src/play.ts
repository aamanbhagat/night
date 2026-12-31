type PyodideLike = {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (text: string) => void }) => void;
  setStderr: (opts: { batched: (text: string) => void }) => void;
};

let pyodide: PyodideLike | null = null;
let pyLoading: Promise<PyodideLike> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Python."));
    document.head.append(script);
  });
}

async function getPyodide(): Promise<PyodideLike> {
  if (pyodide) return pyodide;
  if (!pyLoading) {
    pyLoading = (async () => {
      await loadScript("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js");
      const loader = (window as unknown as { loadPyodide: (opts: { indexURL: string }) => Promise<PyodideLike> })
        .loadPyodide;
      pyodide = await loader({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/" });
      return pyodide;
    })();
  }
  return pyLoading;
}

export async function runJavaScript(code: string): Promise<string> {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.sandbox.add("allow-scripts");
    iframe.style.display = "none";
    const channel = `night-${crypto.randomUUID()}`;
    const timer = window.setTimeout(() => {
      cleanup();
      resolve("Timed out.");
    }, 4000);
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      iframe.remove();
    }
    function onMessage(event: MessageEvent) {
      if (!event.data || event.data.channel !== channel) return;
      cleanup();
      resolve(String(event.data.output ?? ""));
    }
    window.addEventListener("message", onMessage);
    iframe.srcdoc = `<script>
      const logs = [];
      const send = (output) => parent.postMessage({ channel: ${JSON.stringify(channel)}, output }, "*");
      console.log = (...args) => { logs.push(args.map(String).join(" ")); };
      console.error = (...args) => { logs.push(args.map(String).join(" ")); };
      try {
        const result = eval(${JSON.stringify(code)});
        if (result !== undefined) logs.push(String(result));
        send(logs.join("\\n") || "(no output)");
      } catch (err) {
        send(String(err));
      }
    <\/script>`;
    document.body.append(iframe);
  });
}

export async function runPython(code: string, stdin = ""): Promise<string> {
  const runtime = await getPyodide();
  const lines: string[] = [];
  const inputs = stdin.split("\n");
  runtime.setStdout({ batched: (text) => lines.push(text) });
  runtime.setStderr({ batched: (text) => lines.push(text) });
  const withStdin = runtime as PyodideLike & {
    setStdin?: (opts: { stdin: () => string | null }) => void;
  };
  withStdin.setStdin?.({
    stdin: () => (inputs.length ? (inputs.shift() ?? null) : null),
  });
  try {
    const result = await runtime.runPythonAsync(code);
    if (result !== undefined && result !== null) lines.push(String(result));
    return lines.join("\n") || "(no output)";
  } catch (error) {
    return String(error);
  }
}

export async function runRust(
  code: string,
  stdin = "",
  backend: "local" | "playground" = "local",
): Promise<{ text: string; runner: string; ok: boolean }> {
  try {
    const response = await fetch("/api/play/rust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, stdin, backend }),
    });
    const raw = await response.text();
    let data: { output?: string; error?: string; runner?: string; ok?: boolean } = {};
    try {
      data = JSON.parse(raw) as typeof data;
    } catch {
      return {
        text: `Rust runner returned HTTP ${response.status}: ${raw.slice(0, 200) || "non-JSON response"}`,
        runner: backend,
        ok: false,
      };
    }
    if (!response.ok) {
      return { text: data.error || "Rust runner failed.", runner: backend, ok: false };
    }
    return {
      text: data.output || "(no output)",
      runner: data.runner || backend,
      ok: Boolean(data.ok),
    };
  } catch (error) {
    return {
      text: error instanceof Error ? error.message : String(error),
      runner: backend,
      ok: false,
    };
  }
}

