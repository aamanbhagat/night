import { NextResponse } from "next/server";
import { requireUser } from "../../../../src/server/firebase-admin";
import { readUserDeskRevision } from "../../../../src/server/firestore-desk";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const desk = await readUserDeskRevision(user.uid);
  return NextResponse.json(
    { revision: desk.revision, updatedAt: desk.updatedAt },
    { headers: { "Cache-Control": "no-store" } },
  );
}
