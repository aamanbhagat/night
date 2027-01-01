import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createNightMcpServer } from "../../mcp/create-server";
import { runWithDeskBackend } from "../../src/server/desk-context";
import { firestoreDeskBackend } from "../../src/server/firestore-desk";
import { CORS_HEADERS, publicOrigin, unauthorizedMcpResponse, verifyMcpBearer } from "../../src/server/mcp-oauth";

export const dynamic = "force-dynamic";

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleMcp(request: Request): Promise<Response> {
  const authed = await verifyMcpBearer(request);
  if (!authed) return unauthorizedMcpResponse(request);

  const origin = publicOrigin(request);
  const server = createNightMcpServer({ siteUrl: origin });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    maxRequestBodySize: 4 * 1024 * 1024,
  });

  try {
    await server.connect(transport);
    const response = await runWithDeskBackend(firestoreDeskBackend(authed.uid), () =>
      transport.handleRequest(request),
    );
    return withCors(response);
  } finally {
    await transport.close().catch(() => undefined);
    await server.close().catch(() => undefined);
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  return handleMcp(request);
}

export async function GET(request: Request) {
  return handleMcp(request);
}

export async function DELETE(request: Request) {
  return handleMcp(request);
}
