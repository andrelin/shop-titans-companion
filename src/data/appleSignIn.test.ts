import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appleErrorMessage, sha256Hex } from "./appleSignIn";

// The module keeps the loaded script and the ready nonce: a fresh copy per test.
let prepareAppleSignIn: () => void;
let startAppleSignIn: () => Promise<{ idToken: string; rawNonce: string }>;

beforeEach(async () => {
  vi.resetModules();
  ({ prepareAppleSignIn, startAppleSignIn } = await import("./appleSignIn"));
});

afterEach(() => vi.unstubAllGlobals());

// A stand-in for Apple's script: records init's config, answers signIn.
function stubAppleScript(signIn: () => Promise<unknown>) {
  const inits: { nonce: string }[] = [];
  const auth = { init: (config: { nonce: string }) => inits.push(config), signIn };
  vi.stubGlobal("location", { origin: "https://stc.lindjo.no" });
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", {
    createElement: () => ({}),
    head: {
      append: (tag: { onload: () => void }) => {
        (window as { AppleID?: unknown }).AppleID = { auth };
        tag.onload();
      },
    },
  });
  return inits;
}

// Apple's script is set up once init has run with the hashed nonce.
const initialised = (inits: unknown[], count: number) =>
  vi.waitFor(() => expect(inits).toHaveLength(count));

describe("appleSignIn", () => {
  it("hashes the nonce it hands to Firebase into the one it gives Apple", async () => {
    const inits = stubAppleScript(() =>
      Promise.resolve({ authorization: { id_token: "apple-id-token" } }),
    );
    prepareAppleSignIn();
    await initialised(inits, 1);

    const token = await startAppleSignIn();

    expect(token.idToken).toBe("apple-id-token");
    expect(await sha256Hex(token.rawNonce)).toBe(inits[0].nonce);
  });

  it("uses a fresh nonce for the next attempt", async () => {
    const inits = stubAppleScript(() =>
      Promise.resolve({ authorization: { id_token: "t" } }),
    );
    prepareAppleSignIn();
    await initialised(inits, 1);
    const first = await startAppleSignIn();
    await initialised(inits, 2);
    const second = await startAppleSignIn();

    expect(second.rawNonce).not.toBe(first.rawNonce);
    expect(inits).toHaveLength(2);
  });

  it("says nothing when the user closes Apple's window", async () => {
    const inits = stubAppleScript(() => Promise.reject({ error: "popup_closed_by_user" }));
    prepareAppleSignIn();
    await initialised(inits, 1);

    await expect(startAppleSignIn()).rejects.toThrow(/^$/);
  });

  it("reports other Apple errors", () => {
    expect(appleErrorMessage({ error: "invalid_request" })).toBe(
      "Apple sign-in failed. Please try again.",
    );
    expect(appleErrorMessage({ error: "popup_blocked_by_browser" })).toMatch(/blocked/);
  });

  it("hashes like SHA-256", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
