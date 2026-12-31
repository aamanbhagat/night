import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MAX_CODE = 32_000;
const MAX_OUTPUT = 32_000;

function isLoopbackRequest(request: Request): boolean {
  if (process.env.NIGHT_ALLOW_REMOTE_RUST === "1") return true;
  const host = (request.headers.get("host") || "").split(":")[0].toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

function runCmd(cmd: string, args: string[], input: string, timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const child = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => {
      if (stdout.length < MAX_OUTPUT) stdout += chunk.toString("utf8").slice(0, MAX_OUTPUT - stdout.length);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < MAX_OUTPUT) stderr += chunk.toString("utf8").slice(0, MAX_OUTPUT - stderr.length);
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: err.message, timedOut: false });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr, timedOut });
    });
    if (input) child.stdin.write(input);
    child.stdin.end();
  });
}

async function runViaPlayground(code: string) {
  const res = await fetch("https://play.rust-lang.org/execute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      channel: "stable",
      mode: "debug",
      edition: "2021",
      crateType: "bin",
      tests: false,
      code,
      backtrace: false,
    }),
  });
  if (!res.ok) throw new Error(`Rust Playground returned ${res.status}.`);
  const data = (await res.json()) as { success?: boolean; stdout?: string; stderr?: string };
  const output = [data.stdout, data.stderr].filter(Boolean).join("\n").trim() || "(no output)";
  return { ok: Boolean(data.success), output, runner: "playground" as const };
}

export async function POST(request: Request) {
  const body = (await request.json()) as { code?: string; stdin?: string; backend?: "local" | "playground" };
  const code = String(body.code ?? "");
  const stdin = String(body.stdin ?? "");
  if (!code.trim()) return NextResponse.json({ error: "No Rust code provided." }, { status: 400 });
  if (code.length > MAX_CODE) return NextResponse.json({ error: "Code is too large (max 32 KB)." }, { status: 413 });

  if (body.backend === "playground" || !isLoopbackRequest(request)) {
    try {
      const out = await runViaPlayground(code);
      return NextResponse.json(out);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 502 });
    }
  }

  let dir = "";
  try {
    dir = await mkdtemp(path.join(os.tmpdir(), "night-rust-"));
    const src = path.join(dir, "main.rs");
    const bin = path.join(dir, "main");
    await writeFile(src, code, "utf8");

    const compile = await runCmd("rustc", ["--edition=2021", src, "-o", bin], "", 10_000);
    if (compile.code === -1 && compile.stderr.includes("ENOENT")) {
      const out = await runViaPlayground(code);
      return NextResponse.json(out);
    }
    if (compile.timedOut) {
      return NextResponse.json({ ok: false, output: "Compilation timed out.", runner: "rustc" });
    }
    if (compile.code !== 0) {
      return NextResponse.json({ ok: false, output: compile.stderr.trim() || "Compilation failed.", runner: "rustc" });
    }

    const exec = await runCmd(bin, [], stdin, 4_000);
    if (exec.timedOut) {
      return NextResponse.json({ ok: false, output: "Program timed out.", runner: "rustc" });
    }
    const output = [exec.stdout, exec.stderr].filter(Boolean).join("\n").trim() || "(no output)";
    return NextResponse.json({ ok: exec.code === 0, output, runner: "rustc" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
