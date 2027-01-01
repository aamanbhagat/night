import { initializeApp, getApps, getApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type AuthNotice = {
  message: string;
  openInBrowserUrl?: string;
};

let authNotice: AuthNotice | null = null;
let signingIn: Promise<User | null> | null = null;

export function getAuthNotice(): AuthNotice | null {
  return authNotice;
}

export function clearAuthNotice(): void {
  authNotice = null;
  window.dispatchEvent(new Event("night:auth"));
}

export function standaloneBrowserUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === "127.0.0.1") {
    url.hostname = "localhost";
  }
  return url.toString();
}

export function isEmbeddedPreview(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function normalizeLocalhost(): boolean {
  const url = new URL(window.location.href);
  if (url.hostname === "127.0.0.1") {
    url.hostname = "localhost";
    window.location.replace(url.toString());
    return true;
  }
  return false;
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function onAuthChange(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User | null> {
  if (normalizeLocalhost()) return null;
  if (auth.currentUser) return auth.currentUser;
  if (signingIn) return signingIn;

  signingIn = (async () => {
    authNotice = null;
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      authNotice = null;
      window.dispatchEvent(new Event("night:auth"));
      return result.user;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? "";
      const fallbackUrl = standaloneBrowserUrl();
      if (
        isEmbeddedPreview() ||
        code === "auth/popup-blocked" ||
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        code === "auth/unauthorized-domain"
      ) {
        authNotice = {
          message:
            code === "auth/unauthorized-domain"
              ? "This domain is still activating for Google Sign-In. Open in a browser tab or retry in a moment."
              : "Pop-up sign-in was blocked or closed. Open this page in a browser tab to sign in with Google.",
          openInBrowserUrl: fallbackUrl,
        };
      } else {
        authNotice = {
          message: error instanceof Error ? error.message : "Google Sign-In failed.",
        };
      }
      window.dispatchEvent(new Event("night:auth"));
      return null;
    } finally {
      signingIn = null;
    }
  })();

  return signingIn;
}

export async function signOutUser(): Promise<void> {
  authNotice = null;
  await signOut(auth);
  window.dispatchEvent(new Event("night:auth"));
}

export async function getIdToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = await getIdToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

export async function sha256Hex(value: string, length = 40): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out.slice(0, length);
}

export async function deskRecordDocId(ownerId: string, store: string, recordKey: string): Promise<string> {
  const hash = await sha256Hex(recordKey, 40);
  return `${ownerId}_${store}_${hash}`;
}

export async function deskChunkDocId(ownerId: string, fileId: string, index: number): Promise<string> {
  const hash = await sha256Hex(fileId, 24);
  return `${ownerId}_${hash}_${index}`;
}

export async function sharedContentDocId(store: string, recordKey: string): Promise<string> {
  const hash = await sha256Hex(recordKey, 40);
  return `${store}_${hash}`;
}

export async function sharedChunkDocId(fileId: string, index: number): Promise<string> {
  const hash = await sha256Hex(fileId, 24);
  return `${hash}_${index}`;
}
