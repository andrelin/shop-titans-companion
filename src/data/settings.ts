// Per-user selections that follow the player across devices — their Starforged
// unlocks, per-item transcendence levels, owned recipes and the owned-only view. Kept as one plain blob
// that maps 1:1 to the player's Firestore document; localStorage and Firestore
// both round-trip this shape.
//
// This module is pure (no localStorage / no React) so the normalize + merge
// logic is unit-tested in isolation.

export interface SyncedSettings {
  starforged: string[]; // item names with Starforged unlocked
  transcendenceLevels: Record<string, number>; // item name → 1–3 (0/absent = none)
  owned: string[]; // blueprint names the player has unlocked
  // Blueprint names that existed (or the player reviewed) when they last
  // updated `owned`; any blueprint outside it arrived in a later data sync and
  // is shown as new. Empty = the player has never recorded recipes.
  seen: string[];
  ownedOnly: boolean; // true = every tool shows only owned recipes
}

export const EMPTY_SETTINGS: SyncedSettings = {
  starforged: [],
  transcendenceLevels: {},
  owned: [],
  seen: [],
  ownedOnly: false,
};

// The number of transcendence slots an item can have. Levels are clamped to
// this; bump it here (one place) if the game ever adds a fourth slot.
export const MAX_TRANSCENDENCE_LEVEL = 3;

// Clamp a raw level to the valid 0..MAX range (0 = none/invalid). Shared by the
// store's normalize step and the per-item setter so they can never disagree.
export function clampLevel(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(MAX_TRANSCENDENCE_LEVEL, n);
}

// localStorage keys: the combined blob, plus the two legacy per-feature keys
// migrated in once so existing selections survive the switch.
export const SETTINGS_KEY = "st-settings";
export const LEGACY_STARFORGED_KEY = "sf-unlocked";
export const LEGACY_TRANSCENDENCE_KEY = "transcendence-levels";

// Load settings from a storage getter (localStorage.getItem, or a fake in
// tests). Prefers the combined blob; on its first absence, migrates the two
// legacy keys. Pure and never throws, so the migration is unit-testable without
// a DOM.
export function loadSettings(
  getItem: (key: string) => string | null,
): SyncedSettings {
  try {
    const raw = getItem(SETTINGS_KEY);
    if (raw) return normalizeSettings(JSON.parse(raw));
    const sf = getItem(LEGACY_STARFORGED_KEY);
    const tl = getItem(LEGACY_TRANSCENDENCE_KEY);
    if (sf || tl) {
      return normalizeSettings({
        starforged: sf ? JSON.parse(sf) : [],
        transcendenceLevels: tl ? JSON.parse(tl) : {},
      });
    }
  } catch {
    /* corrupt/unavailable storage — fall through to empty */
  }
  return EMPTY_SETTINGS;
}

// Coerce arbitrary parsed JSON (localStorage or a Firestore doc) into a valid,
// deduped SyncedSettings — dropping junk, clamping levels to 1–3, and discarding
// zero/absent levels. Never throws.
function uniqueStrings(v: unknown): string[] {
  return Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === "string"))]
    : [];
}

export function normalizeSettings(raw: unknown): SyncedSettings {
  const r = (raw ?? {}) as Partial<SyncedSettings>;
  const starforged = uniqueStrings(r.starforged);
  const transcendenceLevels: Record<string, number> = {};
  if (r.transcendenceLevels && typeof r.transcendenceLevels === "object") {
    for (const [name, v] of Object.entries(r.transcendenceLevels)) {
      const n = clampLevel(v);
      if (n > 0) transcendenceLevels[name] = n;
    }
  }
  return {
    starforged,
    transcendenceLevels,
    owned: uniqueStrings(r.owned),
    seen: uniqueStrings(r.seen),
    ownedOnly: r.ownedOnly === true,
  };
}

// Union two settings blobs — used for the first-sign-in migration (seed the
// cloud from the device's local selections) once cloud sync exists. On a
// per-item conflict `b` wins, so pass the authoritative side as `b`.
export function mergeSettings(
  a: SyncedSettings,
  b: SyncedSettings,
): SyncedSettings {
  return {
    starforged: [...new Set([...a.starforged, ...b.starforged])],
    transcendenceLevels: { ...a.transcendenceLevels, ...b.transcendenceLevels },
    owned: [...new Set([...a.owned, ...b.owned])],
    seen: [...new Set([...a.seen, ...b.seen])],
    ownedOnly: b.ownedOnly,
  };
}

// Bumped when the Firestore document shape changes incompatibly.
export const CLOUD_SCHEMA_VERSION = 1;

// The fields of a `users/{uid}` Firestore document this app owns; the cloud
// module adds the server-side `updatedAt` timestamp on write.
export interface CloudSettingsDoc extends SyncedSettings {
  schemaVersion: number;
}

export function toCloudDoc(s: SyncedSettings): CloudSettingsDoc {
  return {
    starforged: [...s.starforged],
    transcendenceLevels: { ...s.transcendenceLevels },
    owned: [...s.owned],
    seen: [...s.seen],
    ownedOnly: s.ownedOnly,
    schemaVersion: CLOUD_SCHEMA_VERSION,
  };
}

// Order-insensitive equality, so an echo of our own write (or a reordered
// array) is not treated as a change.
function sameNames(a: string[], b: string[]): boolean {
  const sa = new Set(a);
  return sa.size === new Set(b).size && b.every((n) => sa.has(n));
}

export function sameSettings(a: SyncedSettings, b: SyncedSettings): boolean {
  if (!sameNames(a.starforged, b.starforged)) return false;
  if (!sameNames(a.owned, b.owned)) return false;
  if (!sameNames(a.seen, b.seen)) return false;
  if (a.ownedOnly !== b.ownedOnly) return false;
  const ka = Object.keys(a.transcendenceLevels);
  if (ka.length !== Object.keys(b.transcendenceLevels).length) return false;
  return ka.every((k) => a.transcendenceLevels[k] === b.transcendenceLevels[k]);
}

// What to do with a snapshot of the user's cloud document: with no document
// yet (first sign-in), this device's selections seed the cloud; once one
// exists, the cloud is the source of truth.
export function resolveCloudSnapshot(
  local: SyncedSettings,
  remote: unknown,
): { settings: SyncedSettings; upload: boolean } {
  if (remote == null) return { settings: local, upload: true };
  return { settings: normalizeSettings(remote), upload: false };
}

// The first snapshot after sign-in: like resolveCloudSnapshot, but recipes
// marked on this device while signed out join the cloud's instead of being
// dropped. Only `owned` and `seen` are combined; every other field takes the
// cloud's value. A recipe unmarked on one device can come back this way, which
// the owner accepted over losing marks.
export function reconcileOnSignIn(
  local: SyncedSettings,
  remote: unknown,
): { settings: SyncedSettings; upload: boolean } {
  if (remote == null) return { settings: local, upload: true };
  const cloud = normalizeSettings(remote);
  const settings: SyncedSettings = {
    ...cloud,
    owned: [...new Set([...cloud.owned, ...local.owned])],
    seen: [...new Set([...cloud.seen, ...local.seen])],
  };
  return { settings, upload: !sameSettings(settings, cloud) };
}
