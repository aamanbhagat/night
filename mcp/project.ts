import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const BLOCKED = new Set([".env", ".env.local", "node_modules", ".git", ".next", "data"]);

function resolveSafe(relative: string): string {
  const target = path.resolve(ROOT, relative);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    throw new Error("Path is outside the night project.");
  }
  const parts = path.relative(ROOT, target).split(path.sep);
  if (parts.some((part) => BLOCKED.has(part) || part.startsWith(".env"))) {
    throw new Error("That path is blocked.");
  }
  return target;
}

export async function projectStatus() {
  let desk = "http://localhost:5173";
  let deskUp = false;
  try {
    const response = await fetch(desk, { method: "GET" });
    deskUp = response.ok;
  } catch {
    deskUp = false;
  }
  return {
    root: ROOT,
    desk,
    deskUp,
    mcpHttp: "http://127.0.0.1:5174/mcp",
  };
}

export async function listProjectFiles(dir = "."): Promise<string[]> {
  const start = resolveSafe(dir);
  const out: string[] = [];
  async function walk(current: string): Promise<void> {
    const entries = await readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      if (BLOCKED.has(entry.name) || entry.name.startsWith(".env")) continue;
      const full = path.join(current, entry.name);
      const rel = path.relative(ROOT, full);
      if (entry.isDirectory()) await walk(full);
      else out.push(rel);
      if (out.length >= 400) return;
    }
  }
  const info = await stat(start);
  if (info.isFile()) return [path.relative(ROOT, start)];
  await walk(start);
  return out;
}

export async function readProjectFile(relative: string): Promise<string> {
  const target = resolveSafe(relative);
  const info = await stat(target);
  if (info.size > 400_000) throw new Error("File is too large to read through MCP.");
  return readFile(target, "utf8");
}

export async function writeProjectFile(relative: string, contents: string): Promise<string> {
  const target = resolveSafe(relative);
  await writeFile(target, contents);
  return path.relative(ROOT, target);
}
