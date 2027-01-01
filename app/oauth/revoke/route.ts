import { readBodyCapped } from "../../../src/server/desk-validate";
import { CORS_HEADERS, revokeToken } from "../../../src/server/mcp-oauth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const raw = await readBodyCapped(request, 16 * 1024);
    const params = new URLSearchParams(new TextDecoder().decode(raw));
    const token = params.get("token") || "";
    if (token) await revokeToken(token);
  } catch {
    // Per RFC 7009, revocation returns 200 even on malformed/unknown tokens.
  }
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store", ...CORS_HEADERS } });
}
