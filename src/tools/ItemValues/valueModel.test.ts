import { describe, expect, it } from "vitest";
import { loadCommittedData } from "../../data/load";
import type { Blueprint } from "../../data/types";
import {
  buildRows,
  filterRows,
  formatCraftTime,
  goldPerHour,
  itemValue,
  sortRows,
  valueUpgradeMultiplier,
  type ItemFilters,
} from "./valueModel";

const blueprints = loadCommittedData().blueprints;
const byName = (name: string): Blueprint => {
  const bp = blueprints.find((b) => b.name === name);
  if (!bp) throw new Error(`missing blueprint ${name}`);
  return bp;
};

function bp(partial: Partial<Blueprint> & { name: string }): Blueprint {
  return {
    type: "Sword",
    tier: 1,
    value: 100,
    craftTimeSeconds: 60,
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
    ...partial,
  };
}

const ALL: ItemFilters = { search: "", type: "All", worker: "All", minTier: 1, maxTier: 99, craftableOnly: false };

describe("synced value fields", () => {
  it("reads Squire Sword's value, craft time and worker from the sheet", () => {
    const squire = byName("Squire Sword");
    expect(squire.value).toBe(50);
    expect(squire.craftTimeSeconds).toBe(15);
    expect(squire.requiredWorkers).toEqual([{ worker: "Blacksmith", level: 1 }]);
  });
});

describe("itemValue", () => {
  it("scales the base value by quality", () => {
    const squire = byName("Squire Sword");
    expect(itemValue(squire, "Common", false)).toBe(50);
    expect(itemValue(squire, "Superior", false)).toBe(62.5);
    expect(itemValue(squire, "Legendary", false)).toBe(150);
  });

  it("multiplies Squire Sword's x1.5 crafting and x1.25 Starforged value upgrades", () => {
    const squire = byName("Squire Sword");
    expect(valueUpgradeMultiplier(squire)).toBe(1.875);
    expect(itemValue(squire, "Common", true)).toBe(93.75);
  });

  it("ignores surcharge and other non-value upgrades", () => {
    const item = bp({
      name: "X",
      craftingUpgrades: ["+20% Surcharge Value", "Quality Chance x2", "x1.25 Value Increase"],
      ascensionUpgrades: ["x1.2 Value Increase"],
    });
    expect(valueUpgradeMultiplier(item)).toBe(1.5);
    expect(valueUpgradeMultiplier(bp({ name: "Y", craftingUpgrades: ["+20% Surcharge Value"] }))).toBe(1);
  });
});

describe("goldPerHour", () => {
  it("converts value per crafting second to per hour", () => {
    expect(goldPerHour(50, 15)).toBe(12000);
  });

  it("returns null when there is no crafting time", () => {
    expect(goldPerHour(50, 0)).toBeNull();
  });
});

describe("formatCraftTime", () => {
  it.each([
    [15, "15s"],
    [60, "1m"],
    [90, "1m 30s"],
    [3900, "1h 05m"],
    [7200, "2h"],
    [426000, "4d 22h 20m"],
    [86400 + 60, "1d 1m"],
    [0, "—"],
  ])("%i seconds → %s", (s, expected) => {
    expect(formatCraftTime(s)).toBe(expected);
  });
});

describe("filterRows", () => {
  const rows = buildRows(
    [
      bp({ name: "Iron Sword", tier: 2, requiredWorkers: [{ worker: "Blacksmith", level: 3 }] }),
      bp({
        name: "Elven Bow",
        type: "Bow",
        tier: 5,
        requiredWorkers: [
          { worker: "Carpenter", level: 8 },
          { worker: "Blacksmith", level: 4 },
        ],
      }),
      bp({ name: "Tea", type: "Herbal Medicine", tier: 9, requiredWorkers: [{ worker: "Herbalist", level: 10 }] }),
      bp({ name: "Pack Blade", tier: 9, premium: true }),
    ],
    "Common",
    false,
  );
  const names = (f: Partial<ItemFilters>) => filterRows(rows, { ...ALL, ...f }).map((r) => r.bp.name);

  it("searches names case-insensitively", () => {
    expect(names({ search: "  sWoRd " })).toEqual(["Iron Sword"]);
  });

  it("matches a worker in any of the item's worker slots", () => {
    expect(names({ worker: "Blacksmith" })).toEqual(["Iron Sword", "Elven Bow"]);
  });

  it("keeps both tier bounds inclusive", () => {
    expect(names({ minTier: 2, maxTier: 5 })).toEqual(["Iron Sword", "Elven Bow"]);
    expect(names({ minTier: 6 })).toEqual(["Tea", "Pack Blade"]);
  });

  it("hides premium items only when craftable-only is on", () => {
    expect(names({ craftableOnly: true })).toEqual(["Iron Sword", "Elven Bow", "Tea"]);
    expect(names({ craftableOnly: false })).toContain("Pack Blade");
  });

  it("filters by type", () => {
    expect(names({ type: "Bow" })).toEqual(["Elven Bow"]);
  });
});

describe("sortRows", () => {
  const rows = buildRows(
    [
      bp({ name: "Cheap", value: 10, craftTimeSeconds: 10 }),
      bp({ name: "Pricey", value: 1000, craftTimeSeconds: 3600 }),
      bp({ name: "Untimed", value: 500, craftTimeSeconds: 0 }),
      bp({ name: "Also Cheap", value: 10, craftTimeSeconds: 20 }),
    ],
    "Common",
    false,
  );
  const order = (key: Parameters<typeof sortRows>[1], dir: "asc" | "desc") =>
    sortRows(rows, key, dir).map((r) => r.bp.name);

  it("sorts by value with ties broken by name", () => {
    expect(order("value", "desc")).toEqual(["Pricey", "Untimed", "Also Cheap", "Cheap"]);
  });

  it("puts items without a gold-per-hour figure last in both directions", () => {
    expect(order("goldPerHour", "desc")).toEqual(["Cheap", "Also Cheap", "Pricey", "Untimed"]);
    expect(order("goldPerHour", "asc")).toEqual(["Pricey", "Also Cheap", "Cheap", "Untimed"]);
  });
});
