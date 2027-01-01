import { listChapters, listItems, listSubjects, putMany } from "./db";
import { STARTER_INDEXES, buildStarterLibrary, parseIndex, type ParsedIndex, type StarterLibrary } from "./starter-ids";

export { parseIndex, type ParsedIndex };

let cachedLibrary: StarterLibrary | null = null;
let loadingLibrary: Promise<StarterLibrary> | null = null;

async function loadIndex(file: string): Promise<string> {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`Could not load ${file}`);
  return response.text();
}

export async function loadStarterLibrary(): Promise<StarterLibrary> {
  if (cachedLibrary) return cachedLibrary;
  if (loadingLibrary) return loadingLibrary;
  loadingLibrary = (async () => {
    const files = await Promise.all(
      STARTER_INDEXES.map(async (entry) => ({
        subject: entry.subject,
        markdown: await loadIndex(entry.file),
      })),
    );
    cachedLibrary = buildStarterLibrary(files);
    return cachedLibrary;
  })().finally(() => {
    loadingLibrary = null;
  });
  return loadingLibrary;
}

export async function importIndexesIfNeeded(): Promise<boolean> {
  const starter = await loadStarterLibrary();
  const [existingSubjects, existingChapters, existingItems] = await Promise.all([
    listSubjects(),
    listChapters(),
    listItems(),
  ]);

  const haveSub = new Set(existingSubjects.map((s) => s.id));
  const haveCh = new Set(existingChapters.map((c) => c.id));
  const haveIt = new Set(existingItems.map((it) => it.id));

  const missingSubjects = starter.subjects.filter((s) => !haveSub.has(s.id));
  const missingChapters = starter.chapters.filter((c) => !haveCh.has(c.id));
  const missingItems = starter.items.filter((it) => !haveIt.has(it.id));

  // Local-only writes (notify=false): starter syllabus is served statically from
  // /indexes/*.md and must never flood Firestore sharedContent.
  if (missingSubjects.length) await putMany("subjects", missingSubjects, false);
  if (missingChapters.length) await putMany("chapters", missingChapters, false);
  if (missingItems.length) await putMany("items", missingItems, false);
  await putMany("meta", [{ key: "indexes-v2", value: true }], false);

  return missingSubjects.length > 0 || missingChapters.length > 0 || missingItems.length > 0;
}
