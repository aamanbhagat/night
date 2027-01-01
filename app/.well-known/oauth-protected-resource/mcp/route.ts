import { CORS_HEADERS, protectedResourceMetadata } from "../../../../src/server/mcp-oauth";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function GET(request: Request) {
  return new Response(JSON.stringify(protectedResourceMetadata(request)), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS_HEADERS },
  });
}
