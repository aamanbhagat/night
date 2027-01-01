import { readFile } from "node:fs/promises";
import path from "node:path";
import { STARTER_INDEXES, buildStarterLibrary, starterFingerprint, type StarterLibrary } from "../starter-ids";

let cached: StarterLibrary | null = null;
let cachedFingerprints: {
  subjects: Map<string, string>;
  chapters: Map<string, string>;
  items: Map<string, string>;
} | null = null;

function resolvePublicFile(relPath: string): string {
  const clean = relPath.replace(/^\/+/, "");
  return path.join(process.cwd(), "public", clean);
}

export async function loadServerStarterLibrary(): Promise<StarterLibrary> {
  if (cached) return cached;
  const files = await Promise.all(
    STARTER_INDEXES.map(async (entry) => ({
      subject: entry.subject,
      markdown: await readFile(resolvePublicFile(entry.file), "utf8"),
    })),
  );
  cached = buildStarterLibrary(files);
  cachedFingerprints = {
    subjects: new Map(cached.subjects.map((s) => [s.id, starterFingerprint(s)])),
    chapters: new Map(cached.chapters.map((c) => [c.id, starterFingerprint(c)])),
    items: new Map(cached.items.map((it) => [it.id, starterFingerprint(it)])),
  };
  return cached;
}

export async function isUnmodifiedStarterRecord(store: string, record: Record<string, unknown>): Promise<boolean> {
  await loadServerStarterLibrary();
  if (!cachedFingerprints) return false;
  const id = String(record.id ?? "");
  if (!id) return false;
  const map =
    store === "subjects"
      ? cachedFingerprints.subjects
      : store === "chapters"
        ? cachedFingerprints.chapters
        : store === "items"
          ? cachedFingerprints.items
          : null;
  if (!map) return false;
  const expected = map.get(id);
  return expected !== undefined && expected === starterFingerprint(record);
}
