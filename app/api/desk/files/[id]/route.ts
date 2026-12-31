import { NextResponse } from "next/server";
import { deleteDeskFile, readDeskFile, writeDeskFile } from "../../../../../src/server/desk-store";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const file = await readDeskFile(id);
    if (!file) return NextResponse.json({ error: "File not found." }, { status: 404, headers: NO_STORE });
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `inline; filename="${file.name.replace(/["\\\r\n]/g, "_")}"`,
        ...NO_STORE,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400, headers: NO_STORE });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const mime = request.headers.get("content-type") || "application/octet-stream";
    const name = decodeURIComponent(request.headers.get("x-file-name") || id);
    const buf = new Uint8Array(await request.arrayBuffer());
    if (buf.byteLength > 25 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 25 MB limit." }, { status: 413, headers: NO_STORE });
    }
    await writeDeskFile(id, buf, mime, name);
    return NextResponse.json({ ok: true, id, size: buf.byteLength }, { headers: NO_STORE });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400, headers: NO_STORE });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    await deleteDeskFile(id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 400, headers: NO_STORE });
  }
}
