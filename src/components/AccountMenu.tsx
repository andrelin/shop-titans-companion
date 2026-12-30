import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  clearAccountError,
  getAccount,
  linkProvider,
  prepareSignIn,
  resumeSession,
  signIn,
  signOut,
  subscribeAccount,
} from "../data/account";
import { ENABLED_PROVIDERS } from "../data/authProviders";

// Header control: "Sign in" opens a small panel of providers; signed in, the
// avatar opens one with the account, Link <provider> and Sign out. Signing in
// is optional — it only syncs the player's selections across devices.
export function AccountMenu() {
  const account = useSyncExternalStore(subscribeAccount, getAccount);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => resumeSession(), []);

  useEffect(() => {
    if (open) prepareSignIn();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (ENABLED_PROVIDERS.length === 0) return null;

  const { status, user, busy, error } = account;
  const name = user?.displayName || user?.email || "Account";
  const unlinked = ENABLED_PROVIDERS.filter(
    (p) => !user?.providerIds.includes(p.id),
  );

  const toggle = () => {
    if (open) clearAccountError();
    setOpen(!open);
  };

  return (
    <div className="account" ref={rootRef}>
      <button
        ref={buttonRef}
        className="account-button"
        aria-expanded={open}
        aria-controls={panelId}
        disabled={status === "loading"}
        onClick={toggle}
      >
        {status === "signed-in" && user ? (
          <>
            <Avatar photoURL={user.photoURL} name={name} />
            <span className="account-name">{name}</span>
          </>
        ) : status === "loading" ? (
          "Signing in…"
        ) : (
          "Sign in"
        )}
      </button>

      {open ? (
        <div className="account-panel" id={panelId}>
          {status === "signed-in" && user ? (
            <>
              <p className="account-who">
                <strong>{user.displayName || "Signed in"}</strong>
                {user.email ? <span>{user.email}</span> : null}
              </p>
              <p className="account-note">
                Your selections sync across devices signed in to this account.
              </p>
              {unlinked.map((p) => (
                <button
                  key={p.id}
                  disabled={busy}
                  onClick={() => void linkProvider(p)}
                >
                  Link {p.label}
                </button>
              ))}
              <button
                disabled={busy}
                onClick={() => void signOut().then(() => setOpen(false))}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <p className="account-note">
                Optional: sign in to sync your Starforged and transcendence
                selections across devices. Without it they stay on this
                device.
              </p>
              {ENABLED_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  disabled={busy}
                  onClick={() => void signIn(p)}
                >
                  Continue with {p.label}
                </button>
              ))}
            </>
          )}
          {error ? (
            <p className="account-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Avatar({ photoURL, name }: { photoURL: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (photoURL && !failed) {
    return (
      <img
        className="account-avatar"
        src={photoURL}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="account-avatar" aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
