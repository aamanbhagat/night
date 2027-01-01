#!/usr/bin/env node
/**
 * One-time migration & cleanup script for `night-db` (Firestore REST API via gcloud token).
 *
 * Usage:
 *   node scripts/migrate-shared.mjs            # dry run (default): report real lessons found
 *   node scripts/migrate-shared.mjs --apply    # copy real lessons/edits into sharedContent
 *   node scripts/migrate-shared.mjs --apply --cleanup  # also delete legacy content stores from deskRecords
 *
 * Run this once `night-db`'s daily free-tier read/write quota resets (midnight PT).
 */
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

const PROJECT_ID = "mesmerizing-shuttle-b3zd3";
const DATABASE_ID = "night-db";
const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const APPLY = process.argv.includes("--apply");
const CLEANUP = process.argv.includes("--cleanup");
const LEGACY_CONTENT_STORES = new Set(["subjects", "chapters", "items", "files"]);

function getToken() {
  return execSync("gcloud auth print-access-token", { encoding: "utf8" }).trim();
}

function sha256Hex(value, len) {
  return createHash("sha256").update(value).digest("hex").slice(0, len);
}

function sharedDocId(store, recordKey) {
  return `${store}_${sha256Hex(recordKey, 40)}`;
}

function fnv1aHex(input, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function slugPart(value, maxLen = 28) {
  const clean = value
    .toLowerCase()
    .replace(/§/g, "s")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (clean || "item").slice(0, maxLen).replace(/-+$/g, "") || "item";
}

function starterSubjectId(name) {
  return `st-sub-${slugPart(name, 32)}`;
}

function starterChapterId(subId, name) {
  const h = fnv1aHex(`${subId}\0${name}`);
  return `st-ch-${slugPart(subId.replace(/^st-sub-/, ""), 16)}-${slugPart(name, 24)}-${h}`;
}

function fromFsValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return String(v.stringValue);
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(fromFsValue);
  if ("mapValue" in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue.fields ?? {})) out[k] = fromFsValue(val);
    return out;
  }
  return null;
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === "object") {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function fsRequest(token, endpoint, body, method = "POST") {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "x-goog-user-project": PROJECT_ID,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore ${res.status}: ${text.slice(0, 400)}`);
  }
  return res.json();
}

async function queryStore(token, store) {
  const docs = [];
  const res = await fsRequest(token, ":runQuery", {
    structuredQuery: {
      from: [{ collectionId: "deskRecords" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "store" },
          op: "EQUAL",
          value: { stringValue: store },
        },
      },
      limit: 20000,
    },
  });
  for (const row of res) {
    if (!row.document) continue;
    const fields = {};
    for (const [k, v] of Object.entries(row.document.fields ?? {})) fields[k] = fromFsValue(v);
    docs.push({ name: row.document.name, ...fields });
  }
  return docs;
}

async function loadStarterChapterSets() {
  const entries = [
    ["maths", "indexes/mathematics.md"],
    ["physics", "indexes/physics.md"],
    ["chemistry", "indexes/chemistry.md"],
    ["bio", "indexes/biology.md"],
    ["python", "indexes/python.md"],
    ["rust", "indexes/rust.md"],
    ["machine learning", "indexes/machine-learning.md"],
  ];
  const map = new Map();
  for (const [subject, rel] of entries) {
    const md = await readFile(path.join(process.cwd(), "public", rel), "utf8");
    const indexStart = md.search(/^## Complete topic index$/m);
    const azStart = md.search(/^## A–Z quick index$/m);
    const block = indexStart < 0 ? "" : md.slice(indexStart, azStart < 0 ? md.length : azStart);
    const names = new Set(["roadmap", "A–Z index"]);
    for (const chunk of block.split(/^### /m).slice(1)) {
      const nl = chunk.indexOf("\n");
      const name = (nl < 0 ? chunk : chunk.slice(0, nl)).trim();
      if (name) names.add(name);
    }
    map.set(subject.toLowerCase(), names);
  }
  return map;
}

const STARTER_NOTE_TITLES = new Set([
  "roadmap",
  "A–Z quick index",
  "Practice and resources",
  "Projects and resources",
  "Safe activities and resources",
  "Safe experiments and resources",
]);

async function main() {
  const token = getToken();
  const starterChaptersBySubject = await loadStarterChapterSets();

  console.log(`Mode: ${APPLY ? "APPLY" : "DRY-RUN"}${CLEANUP ? " + CLEANUP" : ""}`);
  const subjects = await queryStore(token, "subjects");
  const chapters = await queryStore(token, "chapters");
  const items = await queryStore(token, "items");
  const files = await queryStore(token, "files");

  console.log(
    `Scanned deskRecords: subjects=${subjects.length}, chapters=${chapters.length}, items=${items.length}, files=${files.length}`,
  );

  const subById = new Map(subjects.map((d) => [d.recordKey, d]));
  const chById = new Map(chapters.map((d) => [d.recordKey, d]));

  const realItems = [];
  for (const doc of items) {
    const p = doc.payload ?? {};
    const type = String(p.type ?? "");
    const title = String(p.title ?? "");
    if (type === "topic") {
      const detail = String(p.payload?.detail ?? "");
      if (detail.trim() && detail.trim() !== title.trim()) {
        realItems.push(doc);
      }
      continue;
    }
    if (type === "note" && STARTER_NOTE_TITLES.has(title)) continue;
    realItems.push(doc);
  }

  console.log(`Found ${realItems.length} real user/AI-created or edited items:`);
  const writes = new Map();
  const now = Date.now();

  const stageShared = (store, recordKey, payload, updatedBy) => {
    const clean = { ...payload };
    if (store === "items") clean.done = false;
    const docId = sharedDocId(store, recordKey);
    writes.set(docId, {
      store,
      recordKey,
      payload: clean,
      updatedBy: updatedBy || "migration",
      updatedAt: now,
    });
  };

  for (const doc of realItems) {
    const p = doc.payload;
    const oldCh = chById.get(p.chapterId);
    const oldSub = oldCh ? subById.get(oldCh.payload.subjectId) : null;
    const subName = String(oldSub?.payload?.name ?? "").trim();
    const chName = String(oldCh?.payload?.name ?? "").trim();
    const starterSet = starterChaptersBySubject.get(subName.toLowerCase());

    let targetChapterId = p.chapterId;
    if (starterSet) {
      const targetSubId = starterSubjectId(subName);
      if (starterSet.has(chName)) {
        targetChapterId = starterChapterId(targetSubId, chName);
      } else if (oldCh) {
        // Keep non-starter custom chapters under the canonical starter subject.
        const remappedCh = { ...oldCh.payload, subjectId: targetSubId };
        stageShared("chapters", oldCh.recordKey, remappedCh, doc.ownerId);
      }
    } else if (oldSub && oldCh) {
      stageShared("subjects", oldSub.recordKey, oldSub.payload, doc.ownerId);
      stageShared("chapters", oldCh.recordKey, oldCh.payload, doc.ownerId);
    }

    const migratedItem = { ...p, chapterId: targetChapterId, done: false };
    stageShared("items", doc.recordKey, migratedItem, doc.ownerId);
    console.log(
      `  [${p.type}] (${p.lang ?? "en"}) "${subName || "?"}" -> "${chName || "?"}" :: ${String(p.title ?? "").slice(0, 72)}`,
    );
  }

  for (const f of files) {
    stageShared("files", f.recordKey, { ...f.payload, external: true, data: "" }, f.ownerId);
  }

  console.log(`\nTotal sharedContent writes staged: ${writes.size}`);
  if (!APPLY) {
    console.log("Dry run only. Re-run with --apply (and optionally --cleanup) to commit.");
    return;
  }

  // Commit staged writes to sharedContent in batches of 200.
  const writeEntries = [...writes.entries()];
  for (let i = 0; i < writeEntries.length; i += 200) {
    const slice = writeEntries.slice(i, i + 200);
    await fsRequest(token, ":commit", {
      writes: slice.map(([docId, data]) => ({
        update: {
          name: `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/sharedContent/${docId}`,
          fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, toFsValue(v)])),
        },
      })),
    });
    console.log(`Committed sharedContent ${i + slice.length}/${writeEntries.length}`);
  }

  if (CLEANUP) {
    const toDelete = [...subjects, ...chapters, ...items, ...files].filter((d) => LEGACY_CONTENT_STORES.has(d.store));
    console.log(`\nDeleting ${toDelete.length} legacy content documents from deskRecords...`);
    for (let i = 0; i < toDelete.length; i += 400) {
      const slice = toDelete.slice(i, i + 400);
      await fsRequest(token, ":commit", {
        writes: slice.map((d) => ({ delete: d.name })),
      });
      console.log(`Deleted deskRecords ${i + slice.length}/${toDelete.length}`);
    }
  }

  console.log("\nMigration complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
