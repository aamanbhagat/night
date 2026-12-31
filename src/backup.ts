import { dumpAll, replaceAll } from "./db";
import type { BackupBundle, FileRecord } from "./types";
import { base64ToBlob, blobToBase64, downloadJson, todayKey } from "./util";

export async function exportBackup(): Promise<void> {
  const dump = await dumpAll();
  const files = [];
  for (const file of dump.files) {
    files.push({
      id: file.id,
      name: file.name,
      mime: file.mime,
      size: file.blob.size,
      data: await blobToBase64(file.blob),
    });
  }
  const bundle: BackupBundle = {
    version: 4,
    exportedAt: Date.now(),
    subjects: dump.subjects,
    chapters: dump.chapters,
    items: dump.items,
    reviews: dump.reviews,
    sessions: dump.sessions,
    plan: dump.plan,
    stats: dump.stats,
    meta: dump.meta,
    files,
    marks: dump.marks,
    mistakes: dump.mistakes,
    topicReviews: dump.topicReviews,
    ducks: dump.ducks,
    examHistory: dump.examHistory,
    snippets: dump.snippets,
    attempts: dump.attempts,
    reviewLogs: dump.reviewLogs,
  };
  downloadJson(`night-backup-${todayKey()}.json`, bundle);
}

export async function importBackup(file: File): Promise<void> {
  const text = await file.text();
  const bundle = JSON.parse(text) as BackupBundle;
  if (bundle.version !== 1 && bundle.version !== 2 && bundle.version !== 3 && bundle.version !== 4) {
    throw new Error("This backup version is not supported.");
  }
  const files: FileRecord[] = [];
  for (const row of bundle.files ?? []) {
    if (!row.data && row.external) continue;
    files.push({
      id: row.id,
      name: row.name,
      mime: row.mime,
      size: row.size,
      blob: base64ToBlob(row.data || "", row.mime),
    });
  }
  await replaceAll({
    subjects: bundle.subjects ?? [],
    chapters: bundle.chapters ?? [],
    items: bundle.items ?? [],
    reviews: bundle.reviews ?? [],
    sessions: bundle.sessions ?? [],
    plan: bundle.plan ?? [],
    stats: bundle.stats ?? [],
    meta: bundle.meta ?? [],
    files,
    marks: bundle.marks ?? [],
    mistakes: bundle.mistakes ?? [],
    topicReviews: bundle.topicReviews ?? [],
    ducks: bundle.ducks ?? [],
    examHistory: bundle.examHistory ?? [],
    snippets: bundle.snippets ?? [],
    attempts: bundle.attempts ?? [],
    reviewLogs: bundle.reviewLogs ?? [],
  });
}
