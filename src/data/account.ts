// Account state for the header menu, without importing Firebase: the SDK is a
// separate chunk (./cloud) loaded when the sign-in panel first opens, or at
// startup only when this browser had a session last time.
import { prepareAppleSignIn, startAppleSignIn, usesAppleScript } from "./appleSignIn";
import { type AuthProviderInfo, ENABLED_PROVIDERS } from "./authProviders";

export interface AccountUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  providerIds: string[];
}

export interface AccountState {
  status: "signed-out" | "loading" | "signed-in";
  user: AccountUser | null;
  busy: boolean;
  error: string | null;
}

// Set while signed in, and just before a sign-in redirect, so the next page
// load knows to load Firebase and restore the session.
const SESSION_MARKER = "st-cloud-session";

function hasMarker(): boolean {
  try {
    return localStorage.getItem(SESSION_MARKER) === "1";
  } catch {
    return false;
  }
}

export function setSessionMarker(on: boolean) {
  try {
    if (on) localStorage.setItem(SESSION_MARKER, "1");
    else localStorage.removeItem(SESSION_MARKER);
  } catch {
    /* storage unavailable — the session is just not restored eagerly */
  }
}

let state: AccountState = {
  status: hasMarker() ? "loading" : "signed-out",
  user: null,
  busy: false,
  error: null,
};
const listeners = new Set<() => void>();

function set(patch: Partial<AccountState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function getAccount(): AccountState {
  return state;
}

export function subscribeAccount(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

type Cloud = typeof import("./cloud");
let cloud: Promise<Cloud> | null = null;

function loadCloud(): Promise<Cloud> {
  cloud ??= import("./cloud")
    .then(async (m) => {
      await m.initCloud({
        onUser: (user) => {
          setSessionMarker(user !== null);
          set({ status: user ? "signed-in" : "signed-out", user });
        },
        onError: (message) => set({ error: message }),
      });
      return m;
    })
    .catch((e: unknown) => {
      cloud = null;
      throw e;
    });
  return cloud;
}

async function run(action: (m: Cloud) => Promise<void>) {
  set({ busy: true, error: null });
  try {
    await action(await loadCloud());
  } catch (e) {
    set({
      error:
        e instanceof Error
          ? e.message || null
          : "Something went wrong. Please try again.",
    });
    if (state.status === "loading") set({ status: "signed-out" });
  } finally {
    set({ busy: false });
  }
}

export function resumeSession() {
  if (hasMarker()) void run(async () => {});
}

// Called when the sign-in panel opens, so the click can open its popup at
// once: iOS blocks one opened after a wait.
export function prepareSignIn() {
  if (ENABLED_PROVIDERS.some((p) => usesAppleScript(p.id))) prepareAppleSignIn();
  void loadCloud().catch(() => undefined);
}

export function signIn(provider: AuthProviderInfo) {
  if (usesAppleScript(provider.id)) {
    const token = startAppleSignIn();
    return run(async (m) => m.signInWithApple(await token));
  }
  return run((m) => m.signIn(provider.id));
}

export function linkProvider(provider: AuthProviderInfo) {
  const appleToken = usesAppleScript(provider.id) ? startAppleSignIn() : null;
  return run(async (m) => {
    const user = appleToken
      ? await m.linkWithApple(await appleToken)
      : await m.linkProvider(provider.id);
    if (user) set({ user });
  });
}

export function signOut() {
  return run((m) => m.signOutUser());
}

export function clearAccountError() {
  if (state.error) set({ error: null });
}
