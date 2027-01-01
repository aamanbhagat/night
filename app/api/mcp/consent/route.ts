import { NextResponse } from "next/server";
import { readBodyCapped } from "../../../../src/server/desk-validate";
import { requireUser } from "../../../../src/server/firebase-admin";
import { createAuthorizationCode, publicOrigin, resolveOAuthClient } from "../../../../src/server/mcp-oauth";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const url = new URL(request.url);
  const responseType = url.searchParams.get("response_type") || "";
  const clientId = url.searchParams.get("client_id") || "";
  const redirectUri = url.searchParams.get("redirect_uri") || "";
  const codeChallenge = url.searchParams.get("code_challenge") || "";
  const codeMethod = url.searchParams.get("code_challenge_method") || "";
  const resource = url.searchParams.get("resource") || `${publicOrigin(request)}/mcp`;
  const scope = url.searchParams.get("scope") || "desk";

  if (responseType !== "code") {
    return NextResponse.json({ error: "unsupported_response_type", error_description: "response_type must be code." }, { status: 400, headers: NO_STORE });
  }
  if (!codeChallenge || codeMethod !== "S256") {
    return NextResponse.json({ error: "invalid_request", error_description: "PKCE code_challenge with S256 is required." }, { status: 400, headers: NO_STORE });
  }
  const client = await resolveOAuthClient(clientId, redirectUri);
  if (!client) {
    return NextResponse.json({ error: "invalid_client", error_description: "Unknown client_id or redirect_uri mismatch." }, { status: 400, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      clientName: client.clientName,
      redirectHost: new URL(redirectUri).host,
      resource,
      scope,
    },
    { headers: NO_STORE },
  );
}

export async function POST(request: Request) {
  try {
    const raw = await readBodyCapped(request, 16 * 1024);
    const body = JSON.parse(new TextDecoder().decode(raw)) as {
      decision?: string;
      responseType?: string;
      clientId?: string;
      redirectUri?: string;
      codeChallenge?: string;
      codeChallengeMethod?: string;
      state?: string;
      resource?: string;
      scope?: string;
    };

    const clientId = String(body.clientId || "");
    const redirectUri = String(body.redirectUri || "");
    const codeChallenge = String(body.codeChallenge || "");
    const codeMethod = String(body.codeChallengeMethod || "");
    const state = String(body.state || "");
    const scope = String(body.scope || "desk").slice(0, 64);
    const resource = String(body.resource || `${publicOrigin(request)}/mcp`);

    if (body.responseType !== "code" || !codeChallenge || codeMethod !== "S256") {
      return NextResponse.json({ error: "invalid_request", error_description: "Invalid OAuth PKCE parameters." }, { status: 400, headers: NO_STORE });
    }
    const client = await resolveOAuthClient(clientId, redirectUri);
    if (!client) {
      return NextResponse.json({ error: "invalid_client", error_description: "Unknown client_id or redirect_uri mismatch." }, { status: 400, headers: NO_STORE });
    }

    const back = new URL(redirectUri);
    if (body.decision !== "allow") {
      back.searchParams.set("error", "access_denied");
      if (state) back.searchParams.set("state", state);
      return NextResponse.json({ redirectUrl: back.toString() }, { headers: NO_STORE });
    }

    const user = await requireUser(request);
    if (!user) {
      return NextResponse.json({ error: "unauthorized", error_description: "Sign in with Google first." }, { status: 401, headers: NO_STORE });
    }

    const code = await createAuthorizationCode({
      uid: user.uid,
      clientId: client.clientId,
      redirectUri,
      codeChallenge,
      resource,
      scope,
    });
    back.searchParams.set("code", code);
    if (state) back.searchParams.set("state", state);
    return NextResponse.json({ redirectUrl: back.toString() }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "invalid_request", error_description: "Could not complete authorization." }, { status: 400, headers: NO_STORE });
  }
}
