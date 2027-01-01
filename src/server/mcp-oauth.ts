import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { adminAuth, adminDb } from "./firebase-admin";

const CLIENTS_COL = "mcpOAuthClients";
const CODES_COL = "mcpOAuthCodes";
const TOKENS_COL = "mcpOAuthTokens";

const ACCESS_TTL_MS = 60 * 60 * 1000; // 1 hour
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export type OAuthClient = {
  clientId: string;
  clientSecretHash?: string;
  redirectUris: string[];
  clientName: string;
  tokenEndpointAuthMethod: "none" | "client_secret_post";
  createdAt: number;
};

type AuthCodeRecord = {
  hash: string;
  uid: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  resource: string;
  scope: string;
  expiresAt: number;
};

type TokenRecord = {
  hash: string;
  kind: "access" | "refresh";
  uid: string;
  clientId: string;
  resource: string;
  scope: string;
  expiresAt: number;
  familyId: string;
};

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-Id",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function sha256Base64Url(value: string): string {
  return createHash("sha256").update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function publicOrigin(request: Request): string {
  const override = (process.env.NIGHT_MCP_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if (override) return override;
  const protoHeader = (request.headers.get("x-forwarded-proto") || "").split(",")[0].trim();
  const hostHeader = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").split(",")[0].trim();
  if (hostHeader) {
    const isLocal = hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1") || hostHeader.startsWith("[::1]");
    const proto = protoHeader || (isLocal ? "http" : "https");
    return `${proto}://${hostHeader}`.replace(/\/+$/, "");
  }
  return new URL(request.url).origin.replace(/\/+$/, "");
}

export function isAllowedRedirectUri(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost" || u.hostname === "::1")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isSafePublicHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h === "127.0.0.1" || h === "::1") return false;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return false;
    if (h.startsWith("[")) return false;
    return true;
  } catch {
    return false;
  }
}

export function protectedResourceMetadata(request: Request) {
  const origin = publicOrigin(request);
  return {
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    bearer_methods_supported: ["header"],
    scopes_supported: ["desk"],
    resource_name: "night-desk MCP",
  };
}

export function authorizationServerMetadata(request: Request) {
  const origin = publicOrigin(request);
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    revocation_endpoint: `${origin}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post"],
    scopes_supported: ["desk"],
    client_id_metadata_document_supported: true,
  };
}

export async function registerOAuthClient(body: {
  client_name?: string;
  redirect_uris?: unknown;
  token_endpoint_auth_method?: string;
}): Promise<
  | { ok: true; status: number; payload: Record<string, unknown> }
  | { ok: false; status: number; error: string; description: string }
> {
  const rawRedirects = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  const redirects = rawRedirects
    .filter((v): v is string => typeof v === "string")
    .slice(0, 12)
    .filter(isAllowedRedirectUri);
  if (!redirects.length) {
    return {
      ok: false,
      status: 400,
      error: "invalid_redirect_uri",
      description: "At least one valid https or localhost redirect_uri is required.",
    };
  }
  const method: OAuthClient["tokenEndpointAuthMethod"] =
    body.token_endpoint_auth_method === "client_secret_post" ? "client_secret_post" : "none";
  const clientId = `night-${randomToken(12)}`;
  const clientSecret = method === "client_secret_post" ? randomToken(24) : undefined;
  const clientName = String(body.client_name || "MCP Client").trim().slice(0, 80) || "MCP Client";
  const record: OAuthClient = {
    clientId,
    ...(clientSecret ? { clientSecretHash: sha256Hex(clientSecret) } : {}),
    redirectUris: redirects,
    clientName,
    tokenEndpointAuthMethod: method,
    createdAt: Date.now(),
  };
  await adminDb.collection(CLIENTS_COL).doc(clientId).set(record);
  return {
    ok: true,
    status: 201,
    payload: {
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret } : {}),
      client_name: clientName,
      redirect_uris: redirects,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: method,
    },
  };
}

export async function resolveOAuthClient(clientId: string, redirectUri: string): Promise<OAuthClient | null> {
  if (!clientId || !redirectUri || !isAllowedRedirectUri(redirectUri)) return null;
  if (!clientId.startsWith("https://")) {
    const snap = await adminDb.collection(CLIENTS_COL).doc(clientId.slice(0, 128)).get();
    if (!snap.exists) return null;
    const data = snap.data() as OAuthClient;
    return Array.isArray(data.redirectUris) && data.redirectUris.includes(redirectUri) ? data : null;
  }

  // Client ID Metadata Document (CIMD) used by Claude.ai / ChatGPT.com connectors.
  if (!isSafePublicHttpsUrl(clientId)) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const resp = await fetch(clientId, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const doc = (await resp.json()) as {
      client_id?: string;
      client_name?: string;
      redirect_uris?: string[];
    };
    if (doc.client_id !== clientId || !Array.isArray(doc.redirect_uris)) return null;
    const allowed = doc.redirect_uris.filter((v): v is string => typeof v === "string" && isAllowedRedirectUri(v));
    if (!allowed.includes(redirectUri)) return null;
    return {
      clientId,
      clientName: String(doc.client_name || new URL(clientId).hostname).slice(0, 80),
      redirectUris: allowed,
      tokenEndpointAuthMethod: "none",
      createdAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function createAuthorizationCode(params: {
  uid: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  resource: string;
  scope: string;
}): Promise<string> {
  const code = randomToken(32);
  const hash = sha256Hex(code);
  const record: AuthCodeRecord = {
    hash,
    uid: params.uid,
    clientId: params.clientId,
    redirectUri: params.redirectUri,
    codeChallenge: params.codeChallenge,
    resource: params.resource,
    scope: params.scope || "desk",
    expiresAt: Date.now() + CODE_TTL_MS,
  };
  await adminDb.collection(CODES_COL).doc(hash).set(record);
  return code;
}

async function verifyClientSecretIfNeeded(clientId: string, clientSecret: string): Promise<boolean> {
  if (!clientId || clientId.startsWith("https://")) return true;
  const snap = await adminDb.collection(CLIENTS_COL).doc(clientId.slice(0, 128)).get();
  if (!snap.exists) return true;
  const data = snap.data() as OAuthClient;
  if (data.tokenEndpointAuthMethod !== "client_secret_post") return true;
  if (!data.clientSecretHash || !clientSecret) return false;
  return safeEqual(sha256Hex(clientSecret), data.clientSecretHash);
}

export async function exchangeAuthorizationCode(params: {
  code: string;
  verifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; error: string; description: string }
> {
  if (!params.code) {
    return { ok: false, error: "invalid_grant", description: "Authorization code is required." };
  }
  const codeHash = sha256Hex(params.code);
  const ref = adminDb.collection(CODES_COL).doc(codeHash);

  const pending = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    tx.delete(ref);
    return snap.data() as AuthCodeRecord;
  });

  if (!pending || pending.expiresAt < Date.now()) {
    return { ok: false, error: "invalid_grant", description: "Authorization code is invalid or expired." };
  }
  if (params.clientId && pending.clientId !== params.clientId) {
    return { ok: false, error: "invalid_grant", description: "client_id mismatch." };
  }
  if (params.redirectUri && pending.redirectUri !== params.redirectUri) {
    return { ok: false, error: "invalid_grant", description: "redirect_uri mismatch." };
  }
  if (!(await verifyClientSecretIfNeeded(pending.clientId, params.clientSecret))) {
    return { ok: false, error: "invalid_client", description: "Invalid client_secret." };
  }
  if (!params.verifier || !safeEqual(sha256Base64Url(params.verifier), pending.codeChallenge)) {
    return { ok: false, error: "invalid_grant", description: "PKCE code_verifier check failed." };
  }

  const accessToken = randomToken(32);
  const refreshToken = randomToken(32);
  const familyId = randomToken(12);
  const now = Date.now();
  const accessRec: TokenRecord = {
    hash: sha256Hex(accessToken),
    kind: "access",
    uid: pending.uid,
    clientId: pending.clientId,
    resource: pending.resource,
    scope: pending.scope,
    expiresAt: now + ACCESS_TTL_MS,
    familyId,
  };
  const refreshRec: TokenRecord = {
    hash: sha256Hex(refreshToken),
    kind: "refresh",
    uid: pending.uid,
    clientId: pending.clientId,
    resource: pending.resource,
    scope: pending.scope,
    expiresAt: now + REFRESH_TTL_MS,
    familyId,
  };
  const batch = adminDb.batch();
  batch.set(adminDb.collection(TOKENS_COL).doc(accessRec.hash), accessRec);
  batch.set(adminDb.collection(TOKENS_COL).doc(refreshRec.hash), refreshRec);
  await batch.commit();

  return {
    ok: true,
    payload: {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: Math.floor(ACCESS_TTL_MS / 1000),
      refresh_token: refreshToken,
      scope: pending.scope,
    },
  };
}

export async function rotateRefreshToken(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; error: string; description: string }
> {
  if (!params.refreshToken) {
    return { ok: false, error: "invalid_grant", description: "Refresh token is required." };
  }
  const hash = sha256Hex(params.refreshToken);
  const ref = adminDb.collection(TOKENS_COL).doc(hash);
  const snap = await ref.get();
  if (!snap.exists) {
    return { ok: false, error: "invalid_grant", description: "Refresh token is invalid or expired." };
  }
  const prev = snap.data() as TokenRecord;
  if (prev.kind !== "refresh" || prev.expiresAt < Date.now()) {
    await ref.delete().catch(() => undefined);
    return { ok: false, error: "invalid_grant", description: "Refresh token is invalid or expired." };
  }
  if (params.clientId && prev.clientId !== params.clientId) {
    return { ok: false, error: "invalid_grant", description: "client_id mismatch." };
  }
  if (!(await verifyClientSecretIfNeeded(prev.clientId, params.clientSecret))) {
    return { ok: false, error: "invalid_client", description: "Invalid client_secret." };
  }

  const familySnap = await adminDb.collection(TOKENS_COL).where("familyId", "==", prev.familyId).get();
  const nextAccess = randomToken(32);
  const nextRefresh = randomToken(32);
  const now = Date.now();
  const batch = adminDb.batch();
  for (const doc of familySnap.docs) batch.delete(doc.ref);
  const accessRec: TokenRecord = {
    hash: sha256Hex(nextAccess),
    kind: "access",
    uid: prev.uid,
    clientId: prev.clientId,
    resource: prev.resource,
    scope: prev.scope,
    expiresAt: now + ACCESS_TTL_MS,
    familyId: prev.familyId,
  };
  const refreshRec: TokenRecord = {
    hash: sha256Hex(nextRefresh),
    kind: "refresh",
    uid: prev.uid,
    clientId: prev.clientId,
    resource: prev.resource,
    scope: prev.scope,
    expiresAt: now + REFRESH_TTL_MS,
    familyId: prev.familyId,
  };
  batch.set(adminDb.collection(TOKENS_COL).doc(accessRec.hash), accessRec);
  batch.set(adminDb.collection(TOKENS_COL).doc(refreshRec.hash), refreshRec);
  await batch.commit();

  return {
    ok: true,
    payload: {
      access_token: nextAccess,
      token_type: "Bearer",
      expires_in: Math.floor(ACCESS_TTL_MS / 1000),
      refresh_token: nextRefresh,
      scope: prev.scope,
    },
  };
}

export async function revokeToken(token: string): Promise<void> {
  if (!token) return;
  const hash = sha256Hex(token);
  const snap = await adminDb.collection(TOKENS_COL).doc(hash).get();
  if (!snap.exists) return;
  const data = snap.data() as TokenRecord;
  const familySnap = await adminDb.collection(TOKENS_COL).where("familyId", "==", data.familyId).get();
  const batch = adminDb.batch();
  for (const doc of familySnap.docs) batch.delete(doc.ref);
  await batch.commit();
}

export async function verifyMcpBearer(request: Request): Promise<{ uid: string; method: "oauth" | "firebase" } | null> {
  const header = request.headers.get("authorization") || "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  // 1. Check opaque Firestore-stored OAuth 2.1 access token first.
  const hash = sha256Hex(token);
  const snap = await adminDb.collection(TOKENS_COL).doc(hash).get();
  if (snap.exists) {
    const rec = snap.data() as TokenRecord;
    if (rec.kind === "access" && rec.expiresAt > Date.now() && rec.uid) {
      return { uid: rec.uid, method: "oauth" };
    }
    return null;
  }

  // 2. Fallback: allow direct verified Firebase ID tokens (for CLI/dev/direct API use).
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return { uid: decoded.uid, method: "firebase" };
  } catch {
    return null;
  }
}

export function unauthorizedMcpResponse(request: Request): Response {
  const origin = publicOrigin(request);
  return new Response(
    JSON.stringify({ error: "unauthorized", error_description: "Valid OAuth Bearer token or Firebase ID token required." }),
    {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "WWW-Authenticate": `Bearer realm="night-desk", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
        ...CORS_HEADERS,
      },
    },
  );
}
