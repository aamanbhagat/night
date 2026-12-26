import { dumpAll, getMeta, replaceAll, setDbChangeListener, setMeta } from "./db";
import type { BackupBundle, FileRecord } from "./types";
import { base64ToBlob, blobToBase64 } from "./util";

let applying = false;
let pushing = false;
let pushAgain = false;
let pushTimer: number | null = null;
let started = false;
let lastPushed = "";
let pulling = false;
let pullAgain = false;

async function toBundle(): Promise<BackupBundle> {
  const dump = await dumpAll();
  const files = [];
  for (const file of dump.files) {
    files.push({
      id: file.id,
      name: file.name,
      mime: file.mime,
      data: await blobToBase64(file.blob),
    });
  }
  return {
    version: 3,
    exportedAt: Date.now(),
    subjects: dump.subjects,
    chapters: dump.chapters,
    items: dump.items,
    reviews: dump.reviews,
    sessions: dump.sessions,
    plan: dump.plan,
    stats: dump.stats,
    meta: dump.meta.filter((row) => row.key !== "deskRevision"),
    files,
    marks: dump.marks,
    mistakes: dump.mistakes,
    topicReviews: dump.topicReviews,
    ducks: dump.ducks,
  };
}

async function applyBundle(bundle: BackupBundle, revision: number): Promise<void> {
  applying = true;
  try {
    const files: FileRecord[] = (bundle.files ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      mime: row.mime,
      blob: base64ToBlob(row.data, row.mime),
    }));
    await replaceAll({
      subjects: bundle.subjects ?? [],
      chapters: bundle.chapters ?? [],
      items: bundle.items ?? [],
      reviews: bundle.reviews ?? [],
      sessions: bundle.sessions ?? [],
      plan: bundle.plan ?? [],
      stats: bundle.stats ?? [],
      meta: [...(bundle.meta ?? []).filter((row) => row.key !== "deskRevision"), { key: "deskRevision", value: revision }],
      files,
      marks: bundle.marks ?? [],
      mistakes: bundle.mistakes ?? [],
      topicReviews: bundle.topicReviews ?? [],
      ducks: bundle.ducks ?? [],
    });
    await setMeta("deskRevision", revision);
  } finally {
    applying = false;
  }
}

export async function pushDesk(): Promise<void> {
  if (applying) return;
  if (pushing) {
    pushAgain = true;
    return;
  }
  pushing = true;
  try {
    const bundle = await toBundle();
    const stamp = JSON.stringify(bundle);
    if (stamp === lastPushed) return;
    const baseRevision = await getMeta("deskRevision", 0);
    const response = await fetch("/api/desk", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ baseRevision, bundle }),
    });
    if (response.status === 409) {
      const data = (await response.json()) as { revision: number; bundle: BackupBundle };
      await applyBundle(data.bundle, data.revision);
      lastPushed = JSON.stringify(await toBundle());
      window.dispatchEvent(new Event("night:desk"));
      return;
    }
    if (!response.ok) return;
    const data = (await response.json()) as { revision: number };
    await setMeta("deskRevision", data.revision);
    lastPushed = stamp;
  } finally {
    pushing = false;
    if (pushAgain) {
      pushAgain = false;
      schedulePush();
    }
  }
}

export async function pullDeskIfNewer(): Promise<boolean> {
  if (pulling) {
    pullAgain = true;
    return false;
  }
  pulling = true;
  try {
    const local = await getMeta("deskRevision", 0);
    const head = await fetch("/api/desk/revision", { cache: "no-store" });
    if (!head.ok) return false;
    const status = (await head.json()) as { revision: number };
    if (status.revision === 0) {
      await pushDesk();
      return false;
    }
    if (status.revision <= local) return false;
    const response = await fetch("/api/desk", { cache: "no-store" });
    if (!response.ok) return false;
    const data = (await response.json()) as { revision: number; empty: boolean; bundle: BackupBundle };
    if (data.empty || data.revision <= local) return false;
    await applyBundle(data.bundle, data.revision);
    lastPushed = JSON.stringify(await toBundle());
    return true;
  } finally {
    pulling = false;
    if (pullAgain) {
      pullAgain = false;
      void pullDeskIfNewer().then((changed) => {
        if (changed) window.dispatchEvent(new Event("night:desk"));
      });
    }
  }
}

function schedulePush(): void {
  if (applying) return;
  if (pushTimer) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    void pushDesk();
  }, 400);
}

function watchDesk(onRemoteChange: () => void): void {
  const pull = () => {
    void pullDeskIfNewer().then((changed) => {
      if (changed) onRemoteChange();
    });
  };
  try {
    const source = new EventSource("/api/desk/events");
    source.onmessage = () => pull();
    source.onerror = () => {
      source.close();
      window.setTimeout(() => watchDesk(onRemoteChange), 1500);
    };
  } catch {
    // EventSource can be missing; polling still runs.
  }
  window.setInterval(pull, 1000);
  window.addEventListener("focus", pull);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") pull();
  });
}

export function startDeskSync(onRemoteChange: () => void): void {
  if (started) return;
  started = true;
  setDbChangeListener(schedulePush);
  watchDesk(onRemoteChange);
}
