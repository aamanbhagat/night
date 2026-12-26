import { NextResponse } from "next/server";
import { readDesk } from "../../../../src/server/desk-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const desk = await readDesk();
  return NextResponse.json(
    { revision: desk.revision, updatedAt: desk.updatedAt },
    { headers: { "Cache-Control": "no-store" } },
  );
}
