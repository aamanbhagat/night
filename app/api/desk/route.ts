import { NextResponse } from "next/server";
import type { DeskDelta } from "../../../src/server/desk-store";
import { readBodyCapped } from "../../../src/server/desk-validate";
import { requireUser } from "../../../src/server/firebase-admin";
import { applyUserDeskDelta, commitUserDesk, readUserDesk } from "../../../src/server/firestore-desk";
import type { BackupBundle } from "../../../src/types";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_JSON_BYTES = 12 * 1024 * 1024;

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  try {
    const desk = await readUserDesk(user.uid);
    return NextResponse.json(
      {
        revision: desk.revision,
        updatedAt: desk.updatedAt,
        empty: desk.bundle.subjects.length === 0 && desk.bundle.items.length === 0,
        bundle: desk.bundle,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Could not read desk." }, { status: 500, headers: NO_STORE });
  }
}

export async function PUT(request: Request) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  try {
    const raw = await readBodyCapped(request, MAX_JSON_BYTES);
    const body = JSON.parse(new TextDecoder().decode(raw)) as { baseRevision?: number; bundle?: BackupBundle };
    if (!body || typeof body !== "object" || !body.bundle || typeof body.bundle !== "object") {
      return NextResponse.json({ error: "Missing desk bundle." }, { status: 400, headers: NO_STORE });
    }
    const saved = await commitUserDesk(user.uid, body.bundle, body.baseRevision);
    if (!saved.ok) {
      return NextResponse.json(
        { error: saved.error, revision: saved.desk.revision, bundle: saved.desk.bundle },
        { status: 409, headers: NO_STORE },
      );
    }
    return NextResponse.json({ revision: saved.desk.revision, updatedAt: saved.desk.updatedAt }, { headers: NO_STORE });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Invalid request.";
    return NextResponse.json({ error: msg }, { status: msg.includes("limit") ? 413 : 400, headers: NO_STORE });
  }
}

export async function PATCH(request: Request) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  try {
    const raw = await readBodyCapped(request, MAX_JSON_BYTES);
    const delta = JSON.parse(new TextDecoder().decode(raw)) as DeskDelta;
    if (!delta || typeof delta !== "object" || (!delta.puts && !delta.deletes)) {
      return NextResponse.json({ error: "Missing delta payload." }, { status: 400, headers: NO_STORE });
    }
    const saved = await applyUserDeskDelta(user.uid, delta);
    if (!saved.ok) {
      return NextResponse.json(
        { error: saved.error, revision: saved.desk.revision, bundle: saved.desk.bundle },
        { status: 409, headers: NO_STORE },
      );
    }
    return NextResponse.json({ revision: saved.desk.revision, updatedAt: saved.desk.updatedAt }, { headers: NO_STORE });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Invalid request.";
    return NextResponse.json({ error: msg }, { status: msg.includes("limit") ? 413 : 400, headers: NO_STORE });
  }
}
