import { readBodyCapped } from "../../../src/server/desk-validate";
import { CORS_HEADERS, exchangeAuthorizationCode, rotateRefreshToken } from "../../../src/server/mcp-oauth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS_HEADERS };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const raw = await readBodyCapped(request, 64 * 1024);
    const text = new TextDecoder().decode(raw);
    const ct = request.headers.get("content-type") || "";
    const params = ct.includes("application/json")
      ? new URLSearchParams(Object.entries(JSON.parse(text) as Record<string, string>))
      : new URLSearchParams(text);

    const grantType = params.get("grant_type") || "";
    if (grantType === "authorization_code") {
      const res = await exchangeAuthorizationCode({
        code: params.get("code") || "",
        verifier: params.get("code_verifier") || "",
        redirectUri: params.get("redirect_uri") || "",
        clientId: params.get("client_id") || "",
        clientSecret: params.get("client_secret") || "",
      });
      if (!res.ok) {
        return new Response(JSON.stringify({ error: res.error, error_description: res.description }), {
          status: 400,
          headers: NO_STORE,
        });
      }
      return new Response(JSON.stringify(res.payload), { status: 200, headers: NO_STORE });
    }

    if (grantType === "refresh_token") {
      const res = await rotateRefreshToken({
        refreshToken: params.get("refresh_token") || "",
        clientId: params.get("client_id") || "",
        clientSecret: params.get("client_secret") || "",
      });
      if (!res.ok) {
        return new Response(JSON.stringify({ error: res.error, error_description: res.description }), {
          status: 400,
          headers: NO_STORE,
        });
      }
      return new Response(JSON.stringify(res.payload), { status: 200, headers: NO_STORE });
    }

    return new Response(JSON.stringify({ error: "unsupported_grant_type" }), { status: 400, headers: NO_STORE });
  } catch {
    return new Response(JSON.stringify({ error: "invalid_request" }), { status: 400, headers: NO_STORE });
  }
}
