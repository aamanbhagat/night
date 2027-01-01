import { NextResponse } from "next/server";
import { readBodyCapped } from "../../../../../src/server/desk-validate";
import { requireUser } from "../../../../../src/server/firebase-admin";
import { deleteUserDeskFile, readUserDeskFile, writeUserDeskFile } from "../../../../../src/server/firestore-desk";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const MAX_BYTES = 6 * 1024 * 1024;
const SAFE_INLINE_MIMES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf", "text/plain"]);

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  const { id } = await context.params;
  try {
    const file = await readUserDeskFile(user.uid, id);
    if (!file) return NextResponse.json({ error: "File not found." }, { status: 404, headers: NO_STORE });
    const baseMime = file.mime.split(";")[0].trim().toLowerCase();
    const disposition = SAFE_INLINE_MIMES.has(baseMime) ? "inline" : "attachment";
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `${disposition}; filename="${file.name.replace(/["\\\r\n]/g, "_")}"`,
        ...NO_STORE,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400, headers: NO_STORE });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  const { id } = await context.params;
  try {
    const mime = request.headers.get("content-type") || "application/octet-stream";
    const name = decodeURIComponent(request.headers.get("x-file-name") || id);
    const buf = await readBodyCapped(request, MAX_BYTES);
    await writeUserDeskFile(user.uid, id, buf, mime, name);
    return NextResponse.json({ ok: true, id, size: buf.byteLength }, { headers: NO_STORE });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: msg }, { status: msg.includes("limit") ? 413 : 400, headers: NO_STORE });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401, headers: NO_STORE });
  const { id } = await context.params;
  try {
    await deleteUserDeskFile(user.uid, id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400, headers: NO_STORE });
  }
}
