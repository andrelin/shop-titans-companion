import { describe, expect, it } from "vitest";
import {
  countOwned,
  craftableUpToTier,
  filterOwned,
  markSeen,
  newSinceUpdate,
  recordOwned,
} from "./owned";
import type { Blueprint } from "./types";

function bp(overrides: Partial<Blueprint>): Blueprint {
  return {
    name: "X",
    type: "Sword",
    tier: 1,
    value: 0,
    craftTimeSeconds: 0,
    merchantXp: 0,
    workerXp: 0,
    fusionXp: 0,
    favor: 0,
    requiredWorkers: [],
    components: [],
    airshipPower: 0,
    atk: 0,
    def: 0,
    hp: 0,
    eva: 0,
    crit: 0,
    manaShield: 0,
    elementalAffinity: [],
    spiritAffinity: [],
    builtInElement: [],
    builtInSpirit: [],
    craftingUpgrades: [],
    starforgedMilestones: [],
    ascensionUpgrades: [],
    hasAirshipPowerUpgrade: false,
    airshipPowerUpgradeBonus: 0,
    ...overrides,
  };
}

const BLUEPRINTS = [
  bp({ name: "Squire Sword", type: "Sword", tier: 1 }),
  bp({ name: "Arming Sword", type: "Sword", tier: 2 }),
  bp({ name: "Hunting Bow", type: "Bow", tier: 2 }),
  bp({ name: "Broadsword", type: "Sword", tier: 4 }),
  bp({ name: "Bard Lute", type: "Instrument", tier: 1, premium: true }),
];
const names = (list: Blueprint[]) => list.map((b) => b.name);
const EMPTY = { owned: [], seen: [] };

describe("filterOwned", () => {
  const owned = new Set(["Arming Sword"]);

  it("shows everything in show-all mode, owned or not", () => {
    expect(filterOwned(BLUEPRINTS, (b) => b.name, owned, false)).toEqual(BLUEPRINTS);
  });

  it("keeps only owned recipes in owned-only mode", () => {
    expect(names(filterOwned(BLUEPRINTS, (b) => b.name, owned, true))).toEqual([
      "Arming Sword",
    ]);
  });
});

describe("craftableUpToTier", () => {
  it("takes freely craftable recipes up to the tier and skips premium ones", () => {
    expect(craftableUpToTier(BLUEPRINTS, 2)).toEqual([
      "Squire Sword",
      "Arming Sword",
      "Hunting Bow",
    ]);
  });

  it("narrows to one item type", () => {
    expect(craftableUpToTier(BLUEPRINTS, 4, "Sword")).toEqual([
      "Squire Sword",
      "Arming Sword",
      "Broadsword",
    ]);
  });
});

describe("recordOwned", () => {
  it("stores the explicit names a bulk mark covers, not the rule behind it", () => {
    const state = recordOwned(EMPTY, craftableUpToTier(BLUEPRINTS, 2), true, names(BLUEPRINTS));
    expect(state.owned.sort()).toEqual(["Arming Sword", "Hunting Bow", "Squire Sword"]);
    expect(JSON.stringify(state)).not.toMatch(/tier/i);
  });

  it("unmarks names and leaves the others owned", () => {
    const marked = recordOwned(EMPTY, ["Squire Sword", "Hunting Bow"], true, names(BLUEPRINTS));
    const state = recordOwned(marked, ["Hunting Bow"], false, names(BLUEPRINTS));
    expect(state.owned).toEqual(["Squire Sword"]);
  });

  it("takes every blueprint that exists at the first update as already seen", () => {
    const state = recordOwned(EMPTY, ["Squire Sword"], true, names(BLUEPRINTS));
    expect(newSinceUpdate(names(BLUEPRINTS), state.seen)).toEqual([]);
  });

  it("leaves a blueprint added after a bulk mark unowned and new", () => {
    const state = recordOwned(EMPTY, craftableUpToTier(BLUEPRINTS, 2), true, names(BLUEPRINTS));
    const afterSync = [...BLUEPRINTS, bp({ name: "Wooden Shortsword", type: "Sword", tier: 1 })];

    expect(state.owned).not.toContain("Wooden Shortsword");
    expect(newSinceUpdate(names(afterSync), state.seen)).toEqual(["Wooden Shortsword"]);
  });

  it("clears a new blueprint once the player marks it", () => {
    const state = recordOwned(EMPTY, ["Squire Sword"], true, names(BLUEPRINTS));
    const afterSync = [...names(BLUEPRINTS), "Wooden Shortsword"];
    const marked = recordOwned(state, ["Wooden Shortsword"], true, afterSync);
    expect(marked.owned).toContain("Wooden Shortsword");
    expect(newSinceUpdate(afterSync, marked.seen)).toEqual([]);
  });
});

describe("markSeen", () => {
  it("dismisses new blueprints without marking them owned", () => {
    const state = recordOwned(EMPTY, ["Squire Sword"], true, names(BLUEPRINTS));
    const afterSync = [...names(BLUEPRINTS), "Wooden Shortsword"];
    const dismissed = markSeen(state, newSinceUpdate(afterSync, state.seen));
    expect(dismissed.owned).toEqual(["Squire Sword"]);
    expect(newSinceUpdate(afterSync, dismissed.seen)).toEqual([]);
  });
});

describe("newSinceUpdate", () => {
  it("reports nothing for a player who has never recorded recipes", () => {
    expect(newSinceUpdate(names(BLUEPRINTS), [])).toEqual([]);
  });
});

describe("countOwned", () => {
  it("counts each recipe once, however many quality rows it has", () => {
    expect(
      countOwned(["Squire Sword", "Squire Sword", "Hunting Bow"], new Set(["Squire Sword"])),
    ).toEqual({ owned: 1, total: 2 });
  });
});
