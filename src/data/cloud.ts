// Firebase Auth + Firestore sync. Loaded lazily (see ./account), so signed-out
// visitors download the SDK only once they open the sign-in panel. One `users/{uid}` document holds the
// settings; access rules are in firestore.rules.
import { initializeApp } from "firebase/app";
import {
  type Auth,
  type AuthCredential,
  type AuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  FacebookAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  linkWithCredential,
  linkWithPopup,
  linkWithRedirect,
  OAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  type DocumentReference,
  type Firestore,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { firebaseConfig } from "../firebase-config";
import { type AccountUser, setSessionMarker } from "./account";
import type { AppleIdToken } from "./appleSignIn";
import { providerLabel } from "./authProviders";
import {
  reconcileOnSignIn,
  resolveCloudSnapshot,
  type SyncedSettings,
  toCloudDoc,
} from "./settings";
import { applyRemoteSettings, getSettings, setCloudSink } from "./settingsStore";

const WRITE_DEBOUNCE_MS = 500;

let auth: Auth;
let db: Firestore;
let stopSync: (() => Promise<void>) | null = null;
// A credential the user tried to sign in with whose email already belongs to
// an account on another provider: linked into that account once they sign in
// with the provider it uses.
let pendingLink: { credential: AuthCredential; providerId: string } | null =
  null;

interface Callbacks {
  onUser: (user: AccountUser | null) => void;
  onError: (message: string) => void;
}

export async function initCloud({ onUser, onError }: Callbacks) {
  const app = initializeApp(firebaseConfig);
  auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  db = getFirestore(app);

  onAuthStateChanged(auth, async (user) => {
    if (stopSync) {
      const stop = stopSync;
      stopSync = null;
      await stop();
    }
    if (user) {
      if (pendingLink) await linkPending(user).catch((e) => onError(describe(e)));
      stopSync = startSync(doc(db, "users", user.uid), onError);
    }
    onUser(user ? toAccountUser(user) : null);
  });

  // Surfaces errors from a sign-in that came back through a redirect.
  try {
    await getRedirectResult(auth);
  } catch (e) {
    rememberPendingLink(e);
    const message = describe(e);
    if (message) onError(message);
  }
}

function toAccountUser(user: User): AccountUser {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    providerIds: user.providerData.map((p) => p.providerId),
  };
}

function makeProvider(id: string): AuthProvider {
  if (id === "google.com") return new GoogleAuthProvider();
  if (id === "facebook.com") return new FacebookAuthProvider();
  const provider = new OAuthProvider(id);
  if (id === "apple.com") {
    provider.addScope("email");
    provider.addScope("name");
  }
  return provider;
}

// Popups fail in iOS home-screen web apps and where a blocker stops them; a
// full-page redirect works there.
function prefersRedirect(): boolean {
  return (navigator as { standalone?: boolean }).standalone === true;
}

function popupUnavailable(e: unknown): boolean {
  const code = errorCode(e);
  return (
    code === "auth/popup-blocked" ||
    code === "auth/operation-not-supported-in-this-environment"
  );
}

export async function signIn(providerId: string) {
  const provider = makeProvider(providerId);
  try {
    if (prefersRedirect()) return await redirect(() => signInWithRedirect(auth, provider));
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (popupUnavailable(e)) return await redirect(() => signInWithRedirect(auth, provider));
    rememberPendingLink(e);
    throwDescribed(e);
  }
}

export async function linkProvider(
  providerId: string,
): Promise<AccountUser | undefined> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in first.");
  const provider = makeProvider(providerId);
  try {
    if (prefersRedirect()) return await redirect(() => linkWithRedirect(user, provider));
    const { user: linked } = await linkWithPopup(user, provider);
    // onAuthStateChanged doesn't fire for a link, so hand back the new
    // provider list.
    return toAccountUser(linked);
  } catch (e) {
    if (popupUnavailable(e)) return await redirect(() => linkWithRedirect(user, provider));
    throwDescribed(e);
  }
}

function appleCredential({ idToken, rawNonce }: AppleIdToken): AuthCredential {
  return new OAuthProvider("apple.com").credential({ idToken, rawNonce });
}

export async function signInWithApple(token: AppleIdToken) {
  try {
    await signInWithCredential(auth, appleCredential(token));
  } catch (e) {
    rememberPendingLink(e);
    throwDescribed(e);
  }
}

export async function linkWithApple(token: AppleIdToken): Promise<AccountUser> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in first.");
  try {
    const { user: linked } = await linkWithCredential(user, appleCredential(token));
    return toAccountUser(linked);
  } catch (e) {
    throwDescribed(e);
  }
}

export async function signOutUser() {
  if (stopSync) {
    const stop = stopSync;
    stopSync = null;
    await stop();
  }
  await signOut(auth);
}

async function redirect(go: () => Promise<never>): Promise<undefined> {
  // The page unloads; ./account restores the session on the next load.
  setSessionMarker(true);
  await go();
}

async function linkPending(user: User) {
  const pending = pendingLink;
  pendingLink = null;
  if (pending) await linkWithCredential(user, pending.credential);
}

function rememberPendingLink(e: unknown) {
  if (errorCode(e) !== "auth/account-exists-with-different-credential") return;
  const credential =
    GoogleAuthProvider.credentialFromError(e as never) ??
    FacebookAuthProvider.credentialFromError(e as never) ??
    OAuthProvider.credentialFromError(e as never);
  if (credential) pendingLink = { credential, providerId: credential.providerId };
}

// Live two-way sync of one user's document. Returns a stop function that
// flushes any write still waiting on the debounce.
function startSync(
  ref: DocumentReference,
  onError: (message: string) => void,
): () => Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: SyncedSettings | null = null;
  let inFlight: Promise<void> = Promise.resolve();
  let signingIn = true;

  const write = (s: SyncedSettings) => {
    inFlight = setDoc(ref, { ...toCloudDoc(s), updatedAt: serverTimestamp() }).catch(
      (e) => onError(`Couldn't save to the cloud: ${describe(e) || "unknown error"}`),
    );
    return inFlight;
  };
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    const s = pending;
    pending = null;
    if (s) void write(s);
  };

  setCloudSink((s) => {
    pending = s;
    clearTimeout(timer);
    timer = setTimeout(flush, WRITE_DEBOUNCE_MS);
  });

  const unsubscribe = onSnapshot(
    ref,
    (snap) => {
      // Our own unacknowledged write, or a local change still waiting to be
      // written: the local state is newer, so last write wins.
      if (snap.metadata.hasPendingWrites || pending) return;
      const resolve = signingIn ? reconcileOnSignIn : resolveCloudSnapshot;
      signingIn = false;
      const { settings, upload } = resolve(
        getSettings(),
        snap.exists() ? snap.data() : undefined,
      );
      applyRemoteSettings(settings);
      if (upload) void write(settings);
    },
    (e) => onError(`Cloud sync stopped: ${describe(e) || "unknown error"}`),
  );

  return async () => {
    setCloudSink(null);
    flush();
    unsubscribe();
    // Bounded, so an offline sign-out doesn't hang.
    await Promise.race([inFlight, new Promise((r) => setTimeout(r, 3000))]);
  };
}

function errorCode(e: unknown): string | undefined {
  return typeof e === "object" && e !== null && "code" in e
    ? String((e as { code: unknown }).code)
    : undefined;
}

// A message for the menu, or "" when there is nothing to tell the user (they
// closed the popup themselves).
function describe(e: unknown): string {
  switch (errorCode(e)) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
    case "auth/user-cancelled":
      return "";
    case "auth/account-exists-with-different-credential":
      return pendingLink
        ? `This email already has an account with another provider. Sign in with that one and ${providerLabel(pendingLink.providerId)} will be linked to it.`
        : "This email already has an account with another provider. Sign in with that one, then use Link.";
    case "auth/credential-already-in-use":
    case "auth/provider-already-linked":
      return "That sign-in is already linked to an account.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    default:
      return e instanceof Error ? e.message : String(e);
  }
}

// An empty message means the user cancelled: ./account shows nothing for it.
function throwDescribed(e: unknown): never {
  throw new Error(describe(e));
}
