import { NextResponse } from "next/server";
import { requireUser } from "../../../../src/server/firebase-admin";
import { readUserDeskRevision } from "../../../../src/server/firestore-desk";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const rev = await readUserDeskRevision(user.uid);
  const body = `data: ${JSON.stringify(rev)}\n\n`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
    },
  });
}
