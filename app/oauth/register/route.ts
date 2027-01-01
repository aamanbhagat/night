import { readBodyCapped } from "../../../src/server/desk-validate";
import { CORS_HEADERS, registerOAuthClient } from "../../../src/server/mcp-oauth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS_HEADERS };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const raw = await readBodyCapped(request, 64 * 1024);
    const body = JSON.parse(new TextDecoder().decode(raw)) as {
      client_name?: string;
      redirect_uris?: unknown;
      token_endpoint_auth_method?: string;
    };
    const result = await registerOAuthClient(body);
    if (!result.ok) {
      return new Response(
        JSON.stringify({ error: result.error, error_description: result.description }),
        { status: result.status, headers: NO_STORE },
      );
    }
    return new Response(JSON.stringify(result.payload), { status: result.status, headers: NO_STORE });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "invalid_client_metadata",
        error_description: error instanceof Error ? error.message : "Invalid client registration.",
      }),
      { status: 400, headers: NO_STORE },
    );
  }
}
