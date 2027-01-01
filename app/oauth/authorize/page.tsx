"use client";

import { useEffect, useState } from "react";
import { authFetch, getAuthNotice, getCurrentUser, normalizeLocalhost, onAuthChange, signInWithGoogle, signOutUser } from "../../../src/firebase";

type ClientMeta = {
  clientName: string;
  redirectHost: string;
  resource: string;
  scope: string;
};

export default function OAuthAuthorizePage() {
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const [client, setClient] = useState<ClientMeta | null>(null);
  const [error, setError] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (normalizeLocalhost()) return;
    const sp = new URLSearchParams(window.location.search);
    setParams(sp);
    setUserEmail(getCurrentUser()?.email ?? "");
    const unsub = onAuthChange((u) => setUserEmail(u?.email ?? ""));
    const onAuthNotice = () => {
      const notice = getAuthNotice();
      if (notice) setError(notice.message);
    };
    window.addEventListener("night:auth", onAuthNotice);

    void fetch(`/api/mcp/consent?${sp.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as ClientMeta & { error_description?: string; error?: string };
        if (!res.ok) throw new Error(data.error_description || data.error || "Invalid authorization request.");
        setClient(data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Invalid authorization request."));

    return () => {
      unsub();
      window.removeEventListener("night:auth", onAuthNotice);
    };
  }, []);

  async function decide(decision: "allow" | "deny") {
    if (!params || !client) return;
    setBusy(true);
    setError("");
    try {
      if (decision === "allow" && !getCurrentUser()) {
        const u = await signInWithGoogle();
        if (!u) {
          setBusy(false);
          return;
        }
      }
      const res = await authFetch("/api/mcp/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          responseType: params.get("response_type") || "",
          clientId: params.get("client_id") || "",
          redirectUri: params.get("redirect_uri") || "",
          codeChallenge: params.get("code_challenge") || "",
          codeChallengeMethod: params.get("code_challenge_method") || "",
          state: params.get("state") || "",
          resource: params.get("resource") || "",
          scope: params.get("scope") || "desk",
        }),
      });
      const data = (await res.json()) as { redirectUrl?: string; error_description?: string };
      if (!res.ok || !data.redirectUrl) {
        throw new Error(data.error_description || "Authorization failed.");
      }
      window.location.href = data.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed.");
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px" }}>
      <section
        style={{
          width: "100%",
          maxWidth: 460,
          background: "var(--card)",
          border: "1.5px solid var(--ink)",
          boxShadow: "6px 6px 0 var(--ink)",
          padding: 24,
        }}
      >
        <p className="k">// night-desk · connect ai client</p>
        <h1 style={{ fontSize: 24, margin: "6px 0 10px" }}>Authorize access?</h1>
        <p className="sub" style={{ fontSize: 13 }}>
          Allow this AI client to read and update your study desk shelves, notes, flashcards, quizzes, mistakes, exams, and timetable.
        </p>

        {client ? (
          <div
            style={{
              margin: "16px 0",
              padding: 12,
              background: "var(--soft)",
              border: "1px solid var(--ink)",
              fontSize: 12,
              wordBreak: "break-all",
              display: "grid",
              gap: 6,
            }}
          >
            <div><strong>Client:</strong> {client.clientName}</div>
            <div><strong>Redirect:</strong> {client.redirectHost}</div>
            <div><strong>Resource:</strong> {client.resource}</div>
            <div><strong>Scope:</strong> {client.scope}</div>
            <div><strong>Account:</strong> {userEmail || "Not signed in"}</div>
          </div>
        ) : null}

        {error ? (
          <div role="alert" style={{ margin: "12px 0", padding: 10, border: "1.5px solid var(--bad)", color: "var(--bad)", fontSize: 12, fontWeight: 700 }}>
            {error}
          </div>
        ) : null}

        <div className="actions" style={{ marginTop: 16 }}>
          {!userEmail && client ? (
            <button
              className="hotbtn"
              type="button"
              disabled={busy}
              onClick={() => void signInWithGoogle()}
            >
              Sign in with Google
            </button>
          ) : null}
          {userEmail && client ? (
            <>
              <button className="hotbtn" type="button" disabled={busy} onClick={() => void decide("allow")}>
                Approve
              </button>
              <button className="ghost" type="button" disabled={busy} onClick={() => void decide("deny")}>
                Deny
              </button>
              <button className="ghost" type="button" disabled={busy} onClick={() => void signOutUser()}>
                Switch account
              </button>
            </>
          ) : client ? (
            <button className="ghost" type="button" disabled={busy} onClick={() => void decide("deny")}>
              Deny
            </button>
          ) : null}
        </div>
      </section>
    </main>
  );
}
