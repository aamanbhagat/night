import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import type http from "node:http";
import path from "node:path";

type RegisteredClient = {
  clientId: string;
  clientSecretHash?: string;
  redirectUris: string[];
  clientName: string;
  tokenEndpointAuthMethod: string;
  createdAt: number;
};

type TokenRecord = {
  hash: string;
  kind: "access" | "refresh";
  clientId: string;
  resource: string;
  scope: string;
  expiresAt: number;
  familyId: string;
};

type OAuthStore = {
  clients: RegisteredClient[];
  tokens: TokenRecord[];
};

type PendingCode = {
  code: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  resource: string;
  scope: string;
  expiresAt: number;
};

type PendingConsent = {
  csrf: string;
  clientId: string;
  clientName: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  resource: string;
  scope: string;
  expiresAt: number;
};

export type RemoteMcpConfig = {
  enabled: boolean;
  mode: "none" | "oauth" | "bearer";
  password: string;
  staticToken: string;
  publicUrlOverride: string;
  allowFileTools: boolean;
};

const STORE_FILE = path.join(process.cwd(), "data", "mcp-oauth.json");
const ACCESS_TTL_MS = 60 * 60 * 1000; // 1 hour
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const CODE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const CONSENT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_BODY_BYTES = 64 * 1024;

const pendingCodes = new Map<string, PendingCode>();
const pendingConsents = new Map<string, PendingConsent>();
const failLog = new Map<string, { count: number; lockedUntil: number }>();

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

function escHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function resolveRemoteConfig(): RemoteMcpConfig {
  const password = (process.env.NIGHT_MCP_PASSWORD || "").trim();
  const staticToken = (process.env.NIGHT_MCP_TOKEN || "").trim();
  const publicUrlOverride = (process.env.NIGHT_MCP_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  const explicitMode = (process.env.NIGHT_MCP_AUTH || "").trim().toLowerCase();
  const allowFileTools = process.env.NIGHT_MCP_ALLOW_FILE_TOOLS === "1";

  let mode: RemoteMcpConfig["mode"] = "none";
  if (explicitMode === "oauth") mode = "oauth";
  else if (explicitMode === "bearer") mode = "bearer";
  else if (explicitMode === "none") mode = "none";
  else if (password) mode = "oauth";
  else if (staticToken) mode = "bearer";

  if (mode === "oauth" && !password) {
    throw new Error("NIGHT_MCP_AUTH=oauth requires NIGHT_MCP_PASSWORD to be set.");
  }
  if (mode === "bearer" && !staticToken) {
    throw new Error("NIGHT_MCP_AUTH=bearer requires NIGHT_MCP_TOKEN to be set.");
  }

  return {
    enabled: mode !== "none",
    mode,
    password,
    staticToken,
    publicUrlOverride,
    allowFileTools,
  };
}

export function requestOrigin(req: http.IncomingMessage, cfg: RemoteMcpConfig): string {
  if (cfg.publicUrlOverride) return cfg.publicUrlOverride;
  const protoHeader = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const hostHeader = String(req.headers["x-forwarded-host"] || req.headers.host || "127.0.0.1:5174")
    .split(",")[0]
    .trim();
  const proto = protoHeader || (hostHeader.startsWith("127.0.0.1") || hostHeader.startsWith("localhost") ? "http" : "https");
  return `${proto}://${hostHeader}`.replace(/\/+$/, "");
}

function clientIp(req: http.IncomingMessage): string {
  const fwd = String(req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "unknown";
}

function isRateLimited(ip: string): boolean {
  const entry = failLog.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.lockedUntil) {
    failLog.delete(ip);
    return false;
  }
  return entry.count >= 5;
}

function recordFailure(ip: string): void {
  const now = Date.now();
  const prev = failLog.get(ip);
  const count = prev && now <= prev.lockedUntil ? prev.count + 1 : 1;
  failLog.set(ip, { count, lockedUntil: now + 60_000 });
}

function clearFailures(ip: string): void {
  failLog.delete(ip);
}

async function readStore(): Promise<OAuthStore> {
  try {
    const raw = await readFile(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<OAuthStore>;
    const now = Date.now();
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      tokens: Array.isArray(parsed.tokens) ? parsed.tokens.filter((t) => t.expiresAt > now) : [],
    };
  } catch {
    return { clients: [], tokens: [] };
  }
}

async function writeStore(store: OAuthStore): Promise<void> {
  await mkdir(path.dirname(STORE_FILE), { recursive: true });
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(store, null, 2));
  await rename(tmp, STORE_FILE);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.byteLength;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown, extraHeaders?: Record<string, string>): void {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

function isAllowedRedirectUri(raw: string): boolean {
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
    return true;
  } catch {
    return false;
  }
}

async function resolveClientForAuth(clientId: string, redirectUri: string): Promise<RegisteredClient | null> {
  const store = await readStore();
  const registered = store.clients.find((c) => c.clientId === clientId);
  if (registered) {
    return registered.redirectUris.includes(redirectUri) ? registered : null;
  }

  // Client ID Metadata Document (CIMD) support used by modern Claude.ai & ChatGPT.com connectors
  if (isSafePublicHttpsUrl(clientId)) {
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
      if (!doc.redirect_uris.includes(redirectUri)) return null;
      const cimdClient: RegisteredClient = {
        clientId,
        clientName: String(doc.client_name || new URL(clientId).hostname),
        redirectUris: doc.redirect_uris.filter(isAllowedRedirectUri),
        tokenEndpointAuthMethod: "none",
        createdAt: Date.now(),
      };
      return cimdClient;
    } catch {
      return null;
    }
  }

  return null;
}

function renderConsentPage(params: {
  csrf: string;
  clientName: string;
  redirectHost: string;
  resource: string;
  scope: string;
  error?: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Authorize night-desk MCP</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f4f1e8;color:#161512;font-family:ui-monospace,Menlo,Consolas,monospace}
    .card{width:100%;max-width:440px;background:#fbf9f3;border:1.5px solid #161512;box-shadow:6px 6px 0 #161512;padding:24px}
    .k{font-size:12px;color:#655f58;margin:0 0 8px}
    h1{font-size:22px;margin:0 0 10px;line-height:1.2}
    .meta{font-size:12px;background:#ebe6d8;border:1px solid #161512;padding:10px;margin:14px 0;word-break:break-all}
    label{display:grid;gap:6px;font-size:12px;color:#655f58;margin:16px 0}
    input{width:100%;box-sizing:border-box;min-height:42px;padding:8px 10px;border:1.5px solid #161512;background:#fff;font:inherit;color:#161512}
    .row{display:flex;gap:10px;margin-top:16px}
    button{min-height:42px;padding:0 16px;border:1.5px solid #161512;font:700 13px ui-monospace,Menlo,monospace;cursor:pointer}
    .hot{flex:1;background:#ff4d1a;color:#161512;box-shadow:3px 3px 0 #161512}
    .ghost{background:#f4f1e8;color:#161512}
    .err{margin:10px 0;padding:8px 10px;border:1.5px solid #a52a0a;background:#f3cfc4;color:#a52a0a;font-size:12px;font-weight:700}
  </style>
</head>
<body>
  <main class="card">
    <p class="k">// night-desk · remote mcp oauth</p>
    <h1>Connect AI client?</h1>
    <p style="font-size:13px;line-height:1.5">Approve access to your study desk shelves, notes, flashcards, mistakes, and timetable.</p>
    <div class="meta">
      <div><strong>Client:</strong> ${escHtml(params.clientName)}</div>
      <div><strong>Redirect:</strong> ${escHtml(params.redirectHost)}</div>
      <div><strong>Resource:</strong> ${escHtml(params.resource)}</div>
      <div><strong>Scope:</strong> ${escHtml(params.scope || "desk")}</div>
    </div>
    ${params.error ? `<div class="err">${escHtml(params.error)}</div>` : ""}
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="csrf" value="${escHtml(params.csrf)}">
      <label>
        Owner password (NIGHT_MCP_PASSWORD)
        <input type="password" name="password" required autofocus autocomplete="current-password" placeholder="Enter your MCP passphrase">
      </label>
      <div class="row">
        <button class="hot" type="submit" name="decision" value="allow">Approve</button>
        <button class="ghost" type="submit" name="decision" value="deny" formnovalidate>Deny</button>
      </div>
    </form>
  </main>
</body>
</html>`;
}

export async function verifyMcpAuth(req: http.IncomingMessage, cfg: RemoteMcpConfig): Promise<boolean> {
  if (!cfg.enabled) return true;
  const auth = req.headers.authorization || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return false;
  const token = auth.slice(7).trim();
  if (!token) return false;

  // Allow static bearer token in bearer mode (or as convenience override when configured)
  if (cfg.staticToken && safeEqual(token, cfg.staticToken)) return true;
  if (cfg.mode !== "oauth") return false;

  const hash = sha256Hex(token);
  const store = await readStore();
  const record = store.tokens.find((t) => t.kind === "access" && t.hash === hash && t.expiresAt > Date.now());
  if (!record) return false;
  const expectedResource = `${requestOrigin(req, cfg)}/mcp`;
  if (record.resource && record.resource !== expectedResource) return false;
  return true;
}

export function sendUnauthorized(req: http.IncomingMessage, res: http.ServerResponse, cfg: RemoteMcpConfig): void {
  const origin = requestOrigin(req, cfg);
  const header =
    cfg.mode === "oauth"
      ? `Bearer realm="night-desk", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`
      : `Bearer realm="night-desk"`;
  sendJson(res, 401, { error: "unauthorized", error_description: "Valid Bearer token required." }, { "WWW-Authenticate": header });
}

export async function handleOAuthRoute(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  url: URL,
  cfg: RemoteMcpConfig,
): Promise<boolean> {
  if (cfg.mode !== "oauth") return false;
  const origin = requestOrigin(req, cfg);
  const resourceUrl = `${origin}/mcp`;

  // RFC 9728 Protected Resource Metadata
  if (
    req.method === "GET" &&
    (url.pathname === "/.well-known/oauth-protected-resource" || url.pathname === "/.well-known/oauth-protected-resource/mcp")
  ) {
    sendJson(res, 200, {
      resource: resourceUrl,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: ["desk"],
      resource_name: "night-desk MCP",
    });
    return true;
  }

  // RFC 8414 Authorization Server Metadata (also served at OpenID path for compatibility)
  if (
    req.method === "GET" &&
    (url.pathname === "/.well-known/oauth-authorization-server" ||
      url.pathname === "/.well-known/oauth-authorization-server/mcp" ||
      url.pathname === "/.well-known/openid-configuration")
  ) {
    sendJson(res, 200, {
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
    });
    return true;
  }

  // RFC 7591 Dynamic Client Registration
  if (req.method === "POST" && url.pathname === "/oauth/register") {
    try {
      const body = JSON.parse(await readBody(req)) as {
        client_name?: string;
        redirect_uris?: string[];
        token_endpoint_auth_method?: string;
      };
      const redirects = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter(isAllowedRedirectUri) : [];
      if (!redirects.length) {
        sendJson(res, 400, { error: "invalid_redirect_uri", error_description: "At least one valid https or localhost redirect_uri is required." });
        return true;
      }
      const method = body.token_endpoint_auth_method === "client_secret_post" ? "client_secret_post" : "none";
      const clientId = `night-${randomToken(12)}`;
      const clientSecret = method === "client_secret_post" ? randomToken(24) : undefined;
      const store = await readStore();
      // Keep store bounded to 100 dynamic clients
      if (store.clients.length >= 100) store.clients = store.clients.slice(-99);
      store.clients.push({
        clientId,
        clientSecretHash: clientSecret ? sha256Hex(clientSecret) : undefined,
        redirectUris: redirects,
        clientName: String(body.client_name || "MCP Client").slice(0, 80),
        tokenEndpointAuthMethod: method,
        createdAt: Date.now(),
      });
      await writeStore(store);
      sendJson(res, 201, {
        client_id: clientId,
        ...(clientSecret ? { client_secret: clientSecret } : {}),
        client_name: String(body.client_name || "MCP Client").slice(0, 80),
        redirect_uris: redirects,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: method,
      });
    } catch (error) {
      sendJson(res, 400, { error: "invalid_client_metadata", error_description: error instanceof Error ? error.message : String(error) });
    }
    return true;
  }

  // OAuth 2.1 Authorization Endpoint (GET displays consent screen)
  if (req.method === "GET" && url.pathname === "/oauth/authorize") {
    const responseType = url.searchParams.get("response_type") || "";
    const clientId = url.searchParams.get("client_id") || "";
    const redirectUri = url.searchParams.get("redirect_uri") || "";
    const codeChallenge = url.searchParams.get("code_challenge") || "";
    const codeMethod = url.searchParams.get("code_challenge_method") || "";
    const state = url.searchParams.get("state") || "";
    const scope = url.searchParams.get("scope") || "desk";
    const resource = url.searchParams.get("resource") || resourceUrl;

    if (responseType !== "code") {
      sendJson(res, 400, { error: "unsupported_response_type" });
      return true;
    }
    if (!codeChallenge || codeMethod !== "S256") {
      sendJson(res, 400, { error: "invalid_request", error_description: "PKCE with code_challenge_method=S256 is required." });
      return true;
    }
    const client = await resolveClientForAuth(clientId, redirectUri);
    if (!client) {
      sendJson(res, 400, { error: "invalid_client", error_description: "Unknown client_id or redirect_uri mismatch." });
      return true;
    }

    const csrf = randomToken(24);
    pendingConsents.set(csrf, {
      csrf,
      clientId: client.clientId,
      clientName: client.clientName,
      redirectUri,
      state,
      codeChallenge,
      resource,
      scope,
      expiresAt: Date.now() + CONSENT_TTL_MS,
    });
    // Prune expired entries
    for (const [k, v] of pendingConsents) if (v.expiresAt < Date.now()) pendingConsents.delete(k);

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(
      renderConsentPage({
        csrf,
        clientName: client.clientName,
        redirectHost: new URL(redirectUri).host,
        resource,
        scope,
      }),
    );
    return true;
  }

  // OAuth 2.1 Authorization Endpoint (POST handles password + decision)
  if (req.method === "POST" && url.pathname === "/oauth/authorize") {
    const ip = clientIp(req);
    const form = new URLSearchParams(await readBody(req));
    const csrf = form.get("csrf") || "";
    const decision = form.get("decision") || "deny";
    const password = form.get("password") || "";
    const pending = pendingConsents.get(csrf);
    if (!pending || pending.expiresAt < Date.now()) {
      pendingConsents.delete(csrf);
      sendJson(res, 400, { error: "invalid_request", error_description: "Authorization session expired. Try connecting again." });
      return true;
    }
    if (decision !== "allow") {
      pendingConsents.delete(csrf);
      const back = new URL(pending.redirectUri);
      back.searchParams.set("error", "access_denied");
      if (pending.state) back.searchParams.set("state", pending.state);
      res.writeHead(302, { Location: back.toString(), "Cache-Control": "no-store" });
      res.end();
      return true;
    }
    if (isRateLimited(ip)) {
      res.writeHead(429, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(
        renderConsentPage({
          csrf,
          clientName: pending.clientName,
          redirectHost: new URL(pending.redirectUri).host,
          resource: pending.resource,
          scope: pending.scope,
          error: "Too many failed attempts. Wait 60 seconds and try again.",
        }),
      );
      return true;
    }
    if (!safeEqual(password, cfg.password)) {
      recordFailure(ip);
      res.writeHead(401, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(
        renderConsentPage({
          csrf,
          clientName: pending.clientName,
          redirectHost: new URL(pending.redirectUri).host,
          resource: pending.resource,
          scope: pending.scope,
          error: "Incorrect password.",
        }),
      );
      return true;
    }

    clearFailures(ip);
    pendingConsents.delete(csrf);
    const code = randomToken(32);
    pendingCodes.set(code, {
      code,
      clientId: pending.clientId,
      redirectUri: pending.redirectUri,
      codeChallenge: pending.codeChallenge,
      resource: pending.resource,
      scope: pending.scope,
      expiresAt: Date.now() + CODE_TTL_MS,
    });
    for (const [k, v] of pendingCodes) if (v.expiresAt < Date.now()) pendingCodes.delete(k);

    const back = new URL(pending.redirectUri);
    back.searchParams.set("code", code);
    if (pending.state) back.searchParams.set("state", pending.state);
    res.writeHead(302, { Location: back.toString(), "Cache-Control": "no-store" });
    res.end();
    return true;
  }

  // OAuth 2.1 Token Endpoint
  if (req.method === "POST" && url.pathname === "/oauth/token") {
    const raw = await readBody(req);
    const contentType = String(req.headers["content-type"] || "");
    const params = contentType.includes("application/json")
      ? new URLSearchParams(Object.entries(JSON.parse(raw) as Record<string, string>))
      : new URLSearchParams(raw);
    const grantType = params.get("grant_type") || "";

    if (grantType === "authorization_code") {
      const code = params.get("code") || "";
      const verifier = params.get("code_verifier") || "";
      const redirectUri = params.get("redirect_uri") || "";
      const clientId = params.get("client_id") || "";
      const pending = pendingCodes.get(code);
      pendingCodes.delete(code);

      if (!pending || pending.expiresAt < Date.now()) {
        sendJson(res, 400, { error: "invalid_grant", error_description: "Authorization code is invalid or expired." });
        return true;
      }
      if (clientId && pending.clientId !== clientId) {
        sendJson(res, 400, { error: "invalid_grant", error_description: "client_id mismatch." });
        return true;
      }
      if (redirectUri && pending.redirectUri !== redirectUri) {
        sendJson(res, 400, { error: "invalid_grant", error_description: "redirect_uri mismatch." });
        return true;
      }
      if (!verifier || !safeEqual(sha256Base64Url(verifier), pending.codeChallenge)) {
        sendJson(res, 400, { error: "invalid_grant", error_description: "PKCE code_verifier check failed." });
        return true;
      }

      const store = await readStore();
      const accessToken = randomToken(32);
      const refreshToken = randomToken(32);
      const familyId = randomToken(12);
      const now = Date.now();
      store.tokens.push(
        { hash: sha256Hex(accessToken), kind: "access", clientId: pending.clientId, resource: pending.resource, scope: pending.scope, expiresAt: now + ACCESS_TTL_MS, familyId },
        { hash: sha256Hex(refreshToken), kind: "refresh", clientId: pending.clientId, resource: pending.resource, scope: pending.scope, expiresAt: now + REFRESH_TTL_MS, familyId },
      );
      await writeStore(store);
      sendJson(res, 200, {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: Math.floor(ACCESS_TTL_MS / 1000),
        refresh_token: refreshToken,
        scope: pending.scope,
      });
      return true;
    }

    if (grantType === "refresh_token") {
      const refresh = params.get("refresh_token") || "";
      const hash = sha256Hex(refresh);
      const store = await readStore();
      const prev = store.tokens.find((t) => t.kind === "refresh" && t.hash === hash && t.expiresAt > Date.now());
      if (!prev) {
        sendJson(res, 400, { error: "invalid_grant", error_description: "Refresh token is invalid or expired." });
        return true;
      }
      // Rotate refresh token
      store.tokens = store.tokens.filter((t) => t.familyId !== prev.familyId);
      const nextAccess = randomToken(32);
      const nextRefresh = randomToken(32);
      const now = Date.now();
      store.tokens.push(
        { hash: sha256Hex(nextAccess), kind: "access", clientId: prev.clientId, resource: prev.resource, scope: prev.scope, expiresAt: now + ACCESS_TTL_MS, familyId: prev.familyId },
        { hash: sha256Hex(nextRefresh), kind: "refresh", clientId: prev.clientId, resource: prev.resource, scope: prev.scope, expiresAt: now + REFRESH_TTL_MS, familyId: prev.familyId },
      );
      await writeStore(store);
      sendJson(res, 200, {
        access_token: nextAccess,
        token_type: "Bearer",
        expires_in: Math.floor(ACCESS_TTL_MS / 1000),
        refresh_token: nextRefresh,
        scope: prev.scope,
      });
      return true;
    }

    sendJson(res, 400, { error: "unsupported_grant_type" });
    return true;
  }

  // OAuth Token Revocation
  if (req.method === "POST" && url.pathname === "/oauth/revoke") {
    const params = new URLSearchParams(await readBody(req));
    const token = params.get("token") || "";
    if (token) {
      const hash = sha256Hex(token);
      const store = await readStore();
      const target = store.tokens.find((t) => t.hash === hash);
      if (target) {
        store.tokens = store.tokens.filter((t) => t.familyId !== target.familyId);
        await writeStore(store);
      }
    }
    res.writeHead(200, { "Cache-Control": "no-store" });
    res.end();
    return true;
  }

  return false;
}
