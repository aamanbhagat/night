import { NextResponse } from "next/server";
import { applyDeskDelta, commitDesk, readDesk, type DeskDelta } from "../../../src/server/desk-store";
import type { BackupBundle } from "../../../src/types";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const desk = await readDesk();
  return NextResponse.json(
    {
      revision: desk.revision,
      updatedAt: desk.updatedAt,
      empty: desk.bundle.subjects.length === 0 && desk.bundle.items.length === 0,
      bundle: desk.bundle,
    },
    { headers: NO_STORE },
  );
}

export async function PUT(request: Request) {
  const body = (await request.json()) as { baseRevision?: number; bundle?: BackupBundle };
  if (!body.bundle) return NextResponse.json({ error: "Missing desk bundle." }, { status: 400, headers: NO_STORE });
  const saved = await commitDesk(body.bundle, body.baseRevision);
  if (!saved.ok) {
    return NextResponse.json(
      { error: saved.error, revision: saved.desk.revision, bundle: saved.desk.bundle },
      { status: 409, headers: NO_STORE },
    );
  }
  return NextResponse.json({ revision: saved.desk.revision, updatedAt: saved.desk.updatedAt }, { headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const delta = (await request.json()) as DeskDelta;
  if (!delta || (!delta.puts && !delta.deletes)) {
    return NextResponse.json({ error: "Missing delta payload." }, { status: 400, headers: NO_STORE });
  }
  const saved = await applyDeskDelta(delta);
  if (!saved.ok) {
    return NextResponse.json(
      { error: saved.error, revision: saved.desk.revision, bundle: saved.desk.bundle },
      { status: 409, headers: NO_STORE },
    );
  }
  return NextResponse.json({ revision: saved.desk.revision, updatedAt: saved.desk.updatedAt }, { headers: NO_STORE });
}
