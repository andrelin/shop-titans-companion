// Sign in with Apple through Apple's own script, in a popup, on the live site.
// Firebase's helper can't do Apple there: Apple posts its answer to the helper
// page, and GitHub Pages can't take a POST. Apple's ID token goes to Firebase
// instead (./cloud signInWithApple).
import { firebaseConfig, SITE_AUTH_DOMAIN } from "../firebase-config";

const SCRIPT_URL =
  "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";
const SERVICES_ID = "no.lindjo.stc.web";

interface AppleSignInResponse {
  authorization: { id_token: string };
}

interface AppleIdAuth {
  init(config: {
    clientId: string;
    scope: string;
    redirectURI: string;
    nonce: string;
    usePopup: boolean;
  }): void;
  signIn(): Promise<AppleSignInResponse>;
}

declare global {
  interface Window {
    AppleID?: { auth: AppleIdAuth };
  }
}

export interface AppleIdToken {
  idToken: string;
  rawNonce: string;
}

// The dev server signs in through firebaseapp.com, whose helper handles Apple.
export function usesAppleScript(providerId: string): boolean {
  return providerId === "apple.com" && firebaseConfig.authDomain === SITE_AUTH_DOMAIN;
}

let preparing: Promise<void> | null = null;
// Apple sends back its hash in the ID token; Firebase checks it against this.
let readyNonce: string | null = null;

// Loads Apple's script and sets up one attempt ahead of the click: the popup
// has to open inside the tap, or iOS blocks it.
export function prepareAppleSignIn(): void {
  if (readyNonce) return;
  preparing ??= (async () => {
    const auth = await loadAppleScript();
    const rawNonce = randomNonce();
    auth.init({
      clientId: SERVICES_ID,
      scope: "name email",
      redirectURI: `${location.origin}/__/auth/handler`,
      nonce: await sha256Hex(rawNonce),
      usePopup: true,
    });
    readyNonce = rawNonce;
  })()
    .catch(() => undefined)
    .finally(() => {
      preparing = null;
    });
}

// Call straight from the click handler, before anything is awaited.
export function startAppleSignIn(): Promise<AppleIdToken> {
  const rawNonce = readyNonce;
  const auth = window.AppleID?.auth;
  if (!rawNonce || !auth) {
    prepareAppleSignIn();
    return Promise.reject(new Error("Apple sign-in is still loading. Please try again."));
  }
  readyNonce = null;
  return auth
    .signIn()
    .then(
      (r) => ({ idToken: r.authorization.id_token, rawNonce }),
      (e: unknown) => {
        throw new Error(appleErrorMessage(e));
      },
    )
    .finally(prepareAppleSignIn);
}

// "" when the user closed Apple's window themselves: nothing to tell them.
export function appleErrorMessage(e: unknown): string {
  const error =
    typeof e === "object" && e !== null && "error" in e
      ? String((e as { error: unknown }).error)
      : "";
  if (error === "popup_closed_by_user" || error === "user_cancelled_authorize") return "";
  if (error === "popup_blocked_by_browser")
    return "Your browser blocked the Apple sign-in window. Allow pop-ups for this site and try again.";
  return "Apple sign-in failed. Please try again.";
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

let script: Promise<AppleIdAuth> | null = null;

function loadAppleScript(): Promise<AppleIdAuth> {
  script ??= new Promise<AppleIdAuth>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT_URL;
    tag.async = true;
    tag.onload = () =>
      window.AppleID ? resolve(window.AppleID.auth) : reject(new Error("AppleID missing"));
    tag.onerror = () => reject(new Error("Couldn't load Apple sign-in"));
    document.head.append(tag);
  }).catch((e: unknown) => {
    script = null;
    throw e;
  });
  return script;
}
