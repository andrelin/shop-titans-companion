import { describe, expect, it } from "vitest";
import {
  EMPTY_SETTINGS,
  loadSettings,
  mergeSettings,
  normalizeSettings,
  reconcileOnSignIn,
  resolveCloudSnapshot,
  sameSettings,
  type SyncedSettings,
  toCloudDoc,
} from "./settings";

// A fake storage getter over a plain map, for testing loadSettings without a DOM.
const fakeGet = (store: Record<string, string>) => (k: string) =>
  k in store ? store[k] : null;

describe("normalizeSettings", () => {
  it("returns empty settings for junk / missing input", () => {
    expect(normalizeSettings(null)).toEqual(EMPTY_SETTINGS);
    expect(normalizeSettings({})).toEqual(EMPTY_SETTINGS);
    expect(normalizeSettings("nonsense")).toEqual(EMPTY_SETTINGS);
  });

  it("keeps and dedupes string starforged entries", () => {
    const s = normalizeSettings({ starforged: ["A", "B", "A", 3, null] });
    expect(s.starforged.sort()).toEqual(["A", "B"]);
  });

  it("clamps transcendence levels to 1–3 and drops zero/invalid", () => {
    const s = normalizeSettings({
      transcendenceLevels: { A: 2, B: 5, C: 0, D: -1, E: "x", F: 3 },
    });
    expect(s.transcendenceLevels).toEqual({ A: 2, B: 3, F: 3 });
  });
});

describe("normalizeSettings: owned recipes", () => {
  it("dedupes owned and seen names and only accepts a literal true for ownedOnly", () => {
    const s = normalizeSettings({
      owned: ["A", "A", 1],
      seen: ["A", "B", "B"],
      ownedOnly: "yes",
    });
    expect(s.owned).toEqual(["A"]);
    expect(s.seen).toEqual(["A", "B"]);
    expect(s.ownedOnly).toBe(false);
    expect(normalizeSettings({ ownedOnly: true }).ownedOnly).toBe(true);
  });
});

describe("mergeSettings", () => {
  it("unions starforged and lets b win per-item transcendence", () => {
    const a: SyncedSettings = {
    ...EMPTY_SETTINGS,
      starforged: ["A", "B"],
      transcendenceLevels: { X: 1, Y: 2 },
    };
    const b: SyncedSettings = {
    ...EMPTY_SETTINGS,
      starforged: ["B", "C"],
      transcendenceLevels: { Y: 3, Z: 1 },
    };
    const m = mergeSettings(a, b);
    expect(m.starforged.sort()).toEqual(["A", "B", "C"]);
    expect(m.transcendenceLevels).toEqual({ X: 1, Y: 3, Z: 1 });
  });
});

describe("loadSettings", () => {
  it("returns empty when storage is empty", () => {
    expect(loadSettings(fakeGet({}))).toEqual(EMPTY_SETTINGS);
  });

  it("reads the combined blob when present", () => {
    const store = {
      "st-settings": JSON.stringify({
        starforged: ["A"],
        transcendenceLevels: { B: 2 },
      }),
    };
    expect(loadSettings(fakeGet(store))).toEqual({
      ...EMPTY_SETTINGS,
      starforged: ["A"],
      transcendenceLevels: { B: 2 },
    });
  });

  it("migrates the legacy per-feature keys when the blob is absent", () => {
    const store = {
      "sf-unlocked": JSON.stringify(["Sword A", "Shield B"]),
      "transcendence-levels": JSON.stringify({ "Sword A": 3 }),
    };
    const s = loadSettings(fakeGet(store));
    expect(s.starforged.sort()).toEqual(["Shield B", "Sword A"]);
    expect(s.transcendenceLevels).toEqual({ "Sword A": 3 });
  });

  it("prefers the combined blob over legacy keys", () => {
    const store = {
      "st-settings": JSON.stringify({ starforged: ["new"], transcendenceLevels: {} }),
      "sf-unlocked": JSON.stringify(["old"]),
    };
    expect(loadSettings(fakeGet(store)).starforged).toEqual(["new"]);
  });

  it("survives corrupt JSON", () => {
    expect(loadSettings(fakeGet({ "st-settings": "{not json" }))).toEqual(
      EMPTY_SETTINGS,
    );
  });
});

describe("sameSettings", () => {
  const base: SyncedSettings = {
    ...EMPTY_SETTINGS,
    starforged: ["A", "B"],
    transcendenceLevels: { A: 2 },
  };

  it("ignores starforged order, so an echoed write is not a change", () => {
    expect(
      sameSettings(base, { ...base, starforged: ["B", "A"] }),
    ).toBe(true);
  });

  it("sees an added, removed or swapped starforged item", () => {
    expect(sameSettings(base, { ...base, starforged: ["A"] })).toBe(false);
    expect(sameSettings(base, { ...base, starforged: ["A", "B", "C"] })).toBe(
      false,
    );
    expect(sameSettings(base, { ...base, starforged: ["A", "C"] })).toBe(false);
  });

  it("ignores owned order but sees an owned, seen or mode change", () => {
    const withOwned = { ...base, owned: ["A", "B"], seen: ["A", "B"] };
    expect(sameSettings(withOwned, { ...withOwned, owned: ["B", "A"] })).toBe(true);
    expect(sameSettings(withOwned, { ...withOwned, owned: ["A"] })).toBe(false);
    expect(sameSettings(withOwned, { ...withOwned, seen: ["A"] })).toBe(false);
    expect(sameSettings(withOwned, { ...withOwned, ownedOnly: true })).toBe(false);
  });

  it("sees a changed, added or removed transcendence level", () => {
    expect(sameSettings(base, { ...base, transcendenceLevels: { A: 3 } })).toBe(
      false,
    );
    expect(
      sameSettings(base, { ...base, transcendenceLevels: { A: 2, B: 1 } }),
    ).toBe(false);
    expect(sameSettings(base, { ...base, transcendenceLevels: {} })).toBe(
      false,
    );
  });
});

describe("resolveCloudSnapshot", () => {
  const local: SyncedSettings = {
    ...EMPTY_SETTINGS,
    starforged: ["Local Sword"],
    transcendenceLevels: { "Local Sword": 1 },
  };

  it("seeds the cloud from this device when no document exists yet", () => {
    expect(resolveCloudSnapshot(local, undefined)).toEqual({
      settings: local,
      upload: true,
    });
  });

  it("takes the cloud over local once a document exists, even an empty one", () => {
    const remote = { starforged: ["Cloud Bow"], transcendenceLevels: {} };
    expect(resolveCloudSnapshot(local, remote)).toEqual({
      settings: { ...EMPTY_SETTINGS, starforged: ["Cloud Bow"] },
      upload: false,
    });
    expect(resolveCloudSnapshot(local, {})).toEqual({
      settings: EMPTY_SETTINGS,
      upload: false,
    });
  });

  it("normalizes a cloud document that holds junk", () => {
    const remote = {
      starforged: ["A", "A", 7],
      transcendenceLevels: { A: 9, B: 0 },
      updatedAt: { seconds: 1 },
    };
    expect(resolveCloudSnapshot(local, remote).settings).toEqual({
      ...EMPTY_SETTINGS,
      starforged: ["A"],
      transcendenceLevels: { A: 3 },
    });
  });

  it("reads back what toCloudDoc writes", () => {
    const doc = toCloudDoc(local);
    expect(resolveCloudSnapshot(EMPTY_SETTINGS, doc).settings).toEqual(local);
  });
});

describe("reconcileOnSignIn", () => {
  const local: SyncedSettings = {
    starforged: ["Local Sword"],
    transcendenceLevels: { "Local Sword": 2 },
    owned: ["Local Sword", "Shared Axe"],
    seen: ["Local Sword", "Shared Axe", "Local Only"],
    ownedOnly: true,
  };
  const remote = toCloudDoc({
    starforged: ["Cloud Bow"],
    transcendenceLevels: { "Cloud Bow": 1 },
    owned: ["Cloud Bow", "Shared Axe"],
    seen: ["Cloud Bow", "Shared Axe"],
    ownedOnly: false,
  });

  it("seeds the cloud from this device when no document exists yet", () => {
    expect(reconcileOnSignIn(local, undefined)).toEqual({
      settings: local,
      upload: true,
    });
  });

  it("combines owned and seen, takes every other field from the cloud, and writes back", () => {
    const { settings, upload } = reconcileOnSignIn(local, remote);
    expect(new Set(settings.owned)).toEqual(
      new Set(["Cloud Bow", "Shared Axe", "Local Sword"]),
    );
    expect(new Set(settings.seen)).toEqual(
      new Set(["Cloud Bow", "Shared Axe", "Local Sword", "Local Only"]),
    );
    expect(settings.starforged).toEqual(["Cloud Bow"]);
    expect(settings.transcendenceLevels).toEqual({ "Cloud Bow": 1 });
    expect(settings.ownedOnly).toBe(false);
    expect(upload).toBe(true);
  });

  it("doesn't write back when local adds no recipes the cloud lacks", () => {
    const subset: SyncedSettings = {
      ...local,
      owned: ["Shared Axe"],
      seen: ["Cloud Bow"],
    };
    expect(reconcileOnSignIn(subset, remote)).toEqual({
      settings: resolveCloudSnapshot(subset, remote).settings,
      upload: false,
    });
  });

  it("fills in owned and seen for an old document without those fields", () => {
    const old = { starforged: ["Cloud Bow"], transcendenceLevels: {}, schemaVersion: 1 };
    const { settings, upload } = reconcileOnSignIn(local, old);
    expect(settings).toEqual({
      ...EMPTY_SETTINGS,
      starforged: ["Cloud Bow"],
      owned: local.owned,
      seen: local.seen,
    });
    expect(upload).toBe(true);
  });

  it("leaves an old document alone when this device has no recipes either", () => {
    const old = { starforged: ["Cloud Bow"], transcendenceLevels: {} };
    expect(reconcileOnSignIn(EMPTY_SETTINGS, old).upload).toBe(false);
  });
});
