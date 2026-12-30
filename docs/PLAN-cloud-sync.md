# Plan: cloud sync of per-user selections

Sync the player's per-user state — Starforged unlocks (`sf-unlocked`), per-item transcendence levels
(`transcendence-levels`), and any future preferences — across their **iPhone, iPad, and Mac**, with minimal login.
Chosen approach: **Firebase Auth (Google + Apple) + Cloud Firestore**, client-side only (the app stays a static GitHub Pages
SPA — no server to run).

The user already has an **Apple Developer Program** membership (used for their app *Planechaser*), so native "Sign in with
Apple" is viable at no extra cost — it just needs a Service ID + key configured for this web app.

## Principles

- **Opt-in and non-breaking.** Signed out, the app behaves exactly as today (localStorage, offline-capable). Signing in turns
  on cloud sync; signing out returns to localStorage. No account is ever required to use the tool.
- **Keep it a static site.** Everything runs in the browser via the Firebase JS SDK. Firebase web config keys are *public by
  design* (security comes from Firestore rules + Auth), so they can live in the committed bundle.
- **Small, single-user data.** One Firestore document per user holds a small settings blob; last-write-wins is fine (a single
  person across their own devices, not concurrent editors).

## Implementation status

| Phase | Scope | Status |
| --- | --- | --- |
| 0. Setup | Firebase project, providers, web app, Firestore, rules, account linking, authorized domains | ✅ DONE for Google and Apple; Microsoft and Meta later |
| 1. Firebase init + auth | SDK, config module, lazy auth, sign-in/out + link UI | ✅ DONE — `src/data/cloud.ts`, `src/data/account.ts`, `src/components/AccountMenu.tsx` |
| 2. Settings store | One shared store; localStorage always, Firestore while signed in | ✅ DONE — `src/data/settingsStore.ts`, `useSettings` |
| 3. Wire existing state | Route `sf-unlocked` + `transcendence-levels` through the synced store | ✅ DONE — legacy keys migrated into `st-settings` |
| 4. Rules + tests | Firestore security rules; unit tests for the merge/serialize logic | ✅ DONE — `firestore.rules`, `settings.test.ts`, `settingsStore.test.ts` |
| 5. More providers | Apple, then Microsoft and Meta | ✅ Apple live; ⏳ Microsoft and Meta: flip `enabled` in `src/data/authProviders.ts` once each is enabled in the Firebase console |

Verified by hand: Google and Apple sign-in work on iPhone (2026-12-30), and sign-in works on the Mac.
Cross-device sync verified by hand the same day: a Starforged mark set on the Mac showed up on the iPhone.

## Data model

Firestore, one document per user:

```
users/{uid} = {
  starforged: string[],                    // item names with Starforged unlocked
  transcendenceLevels: { [name]: number }, // item name → 0–3
  schemaVersion: 1,
  updatedAt: <server timestamp>,
}
```

Security rules (a user can only touch their own doc):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

## Sync behaviour

- **Signed out:** read/write `localStorage` exactly as now.
- **On first sign-in (no cloud doc yet):** upload the current localStorage selections to the user's new doc (so the device you
  sign in from seeds the cloud). Keep writing localStorage too, as an offline cache.
- **On sign-in (cloud doc exists):** the cloud is the source of truth — load it into state and mirror to localStorage.
  The exception is owned recipes: `owned` and `seen` become the union of this device's and the cloud's lists, so recipes marked while signed out are kept.
  If that adds anything, the combined result is written back to the cloud once.
  The trade-off: a recipe unmarked on one device can come back when another device that still has it signs in.
- **On change while signed in:** write to Firestore (debounced ~500 ms) and to localStorage.
- **Live updates:** subscribe to the doc so a change on the iPad shows on the Mac without a reload.
- **On sign-out:** stop syncing; keep the last localStorage snapshot so nothing is lost.

## Account linking (either provider opens the same account)

Requirement: signing in with **both** Google and Apple must thereafter open the **same** account and data — not two separate
ones. Firebase creates a distinct `uid` per provider by default, so this needs handling:

- **Firebase setting:** Authentication → Settings → *User account linking* → **"Link accounts that use the same email
  address."** With this on, Google and Apple sign-ins that share the same verified email resolve to one `uid`, so the
  `users/{uid}` doc is shared automatically.
- **Apple "Hide My Email" caveat:** Apple can issue a private relay address that won't match the Google email, defeating
  email-based linking. Mitigations:
  - Sign in with Apple using **"Share My Email"** (not "Hide"), so both providers carry the same address — simplest for a
    personal account.
  - **Explicit linking** for full robustness: when already signed in, offer *Link Google / Link Apple* which calls
    `linkWithPopup(auth.currentUser, provider)` — attaching the second credential to the current `uid` regardless of email.
    Also catch `auth/account-exists-with-different-credential` on sign-in and link the pending credential into the existing
    account. This guarantees the requirement even when emails differ.
- Data is keyed by `uid` throughout, so once the two providers share a `uid` (via either mechanism) sync is automatic.

## Setup (done in the consoles)

- Firebase project `shop-titans-companion` (Spark plan), Firestore in `eur3`, rules as above (copy in `firestore.rules`).
- Web config committed as `src/firebase-config.ts` (public by design); provider secrets stay in the Firebase console.
- Authentication: Google and Apple enabled (Apple via Services ID `no.lindjo.stc.web` and a key in the Apple Developer account).
- *User account linking* → "Link accounts that use the same email address" is on.
- Authorized domains: `localhost`, `andrelin.github.io`, `stc.lindjo.no`.
- Redirect URI `https://stc.lindjo.no/__/auth/handler` is registered on the Google web OAuth client and, with domain `stc.lindjo.no`, on the Apple Services ID, beside the firebaseapp.com ones.
- Turning a provider on: enable it in the Firebase console, then set `enabled: true` in `src/data/authProviders.ts`.
  Meta also needs a public privacy-policy page and data-deletion instructions before its app can go live.

## How it is built

- `src/data/account.ts` holds the account state for the header without importing Firebase.
  It loads `src/data/cloud.ts` (a separate chunk) when the sign-in panel opens,
  or at startup only when the `st-cloud-session` marker says this browser had a session.
- `cloud.ts` signs in with `signInWithPopup`, falling back to `signInWithRedirect` where popups are blocked
  and using redirect directly in iOS home-screen web apps.
- The live site's `authDomain` is `stc.lindjo.no`, serving Firebase's sign-in helper from `public/__/auth/` (Firebase's redirect best practices, option 4).
  With the firebaseapp.com default, iOS browsers and Safari partition storage, so a redirect came back signed out.
  Refresh those files with `scripts/sync-auth-helpers.sh`; the dev server keeps the firebaseapp.com domain.
- Option 4 can't do Apple: Apple posts its answer to the helper, and GitHub Pages can't take a POST.
  On the live site Apple goes through Apple's own script in a popup (`src/data/appleSignIn.ts`), and its ID token and nonce go to `signInWithCredential`.
  The popup must open inside the tap, so the script and a nonce are prepared when the panel opens.
  Explicit linking: `linkWithPopup` from the menu's *Link <provider>*,
  and a pending credential from `auth/account-exists-with-different-credential` is linked after the next sign-in
  (kept in memory, so it is lost across a redirect).
- Sync: the first snapshot with no document uploads local settings; an existing document wins and is mirrored to localStorage,
  except that the first snapshot after sign-in combines local and cloud `owned` and `seen` (`reconcileOnSignIn`) and writes the result back if it changed;
  local changes write after a 500 ms debounce; snapshots are ignored while a local write is pending (last write wins);
  sign-out flushes the pending write (waiting at most 3 s), then stops syncing and keeps the local copy.
- The pure helpers (`toCloudDoc`, `resolveCloudSnapshot`, `reconcileOnSignIn`, `sameSettings`) live in `src/data/settings.ts` and are unit-tested.

## Notes / trade-offs

- Adds the Firebase SDK (about 173 kB gzipped for Auth + Firestore), the app's first runtime dependency.
  It is a lazy chunk: signed-out visitors download it only once they open the sign-in panel, and the initial bundle grew by about 2.6 kB gzipped.
- Offline: Firestore's local cache keeps it working offline while signed in; our localStorage mirror is the extra safety net.
- This is independent of the Dragon Invasion event, so no event-timing pressure.
