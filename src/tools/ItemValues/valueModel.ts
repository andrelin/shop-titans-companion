// Pure logic behind the Item values tool: an item's gold value at a quality,
// optionally with its "xN Value Increase" upgrades, gold per hour of crafting,
// and the table's filtering and sorting.
import { QUALITY_MULTIPLIER, type Blueprint, type Quality } from "../../data/types";

const VALUE_INCREASE_RE = /^x(\d+(?:\.\d+)?)\s*Value Increase$/i;

// Product of every "xN Value Increase" line across the item's crafting upgrades,
// Starforged milestones and Ascension upgrades. Whether the game stacks them by
// multiplying is unverified; the UI flags the toggle as experimental.
export function valueUpgradeMultiplier(bp: Blueprint): number {
  let mult = 1;
  for (const line of [
    ...bp.craftingUpgrades,
    ...bp.starforgedMilestones,
    ...bp.ascensionUpgrades,
  ]) {
    const m = line.trim().match(VALUE_INCREASE_RE);
    if (m) mult *= Number(m[1]);
  }
  return mult;
}

export function itemValue(
  bp: Blueprint,
  quality: Quality,
  includeUpgrades: boolean,
): number {
  const upgrades = includeUpgrades ? valueUpgradeMultiplier(bp) : 1;
  return bp.value * QUALITY_MULTIPLIER[quality] * upgrades;
}

// Null when the sheet lists no crafting time, so such items sort last instead
// of dividing by zero.
export function goldPerHour(value: number, craftTimeSeconds: number): number | null {
  if (craftTimeSeconds <= 0) return null;
  return (value / craftTimeSeconds) * 3600;
}

// "15s", "1m", "1h 05m", "4d 22h 20m": the two or three largest units, like the
// game's own timers, dropping trailing zero units.
export function formatCraftTime(seconds: number): string {
  if (seconds <= 0) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return [`${d}d`, h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ");
  if (h > 0) return m ? `${h}h ${String(m).padStart(2, "0")}m` : `${h}h`;
  if (m > 0) return s ? `${m}m ${String(s).padStart(2, "0")}s` : `${m}m`;
  return `${s}s`;
}

export interface ItemRow {
  bp: Blueprint;
  value: number;
  goldPerHour: number | null;
}

export function buildRows(
  blueprints: Blueprint[],
  quality: Quality,
  includeUpgrades: boolean,
): ItemRow[] {
  return blueprints.map((bp) => {
    const value = itemValue(bp, quality, includeUpgrades);
    return { bp, value, goldPerHour: goldPerHour(value, bp.craftTimeSeconds) };
  });
}

export interface ItemFilters {
  search: string;
  type: string; // "All" or a blueprint type
  worker: string; // "All" or a worker name; matches any of the item's workers
  minTier: number;
  maxTier: number;
  craftableOnly: boolean; // hide premium, chest and Antiques items
}

export function filterRows(rows: ItemRow[], f: ItemFilters): ItemRow[] {
  const q = f.search.trim().toLowerCase();
  return rows.filter(({ bp }) => {
    if (f.craftableOnly && bp.premium) return false;
    if (q && !bp.name.toLowerCase().includes(q)) return false;
    if (f.type !== "All" && bp.type !== f.type) return false;
    if (f.worker !== "All" && !bp.requiredWorkers.some((w) => w.worker === f.worker)) {
      return false;
    }
    return bp.tier >= f.minTier && bp.tier <= f.maxTier;
  });
}

export type SortKey =
  | "name"
  | "type"
  | "tier"
  | "value"
  | "craftTime"
  | "goldPerHour"
  | "merchantXp"
  | "worker";

export type SortDir = "asc" | "desc";

function compare(a: ItemRow, b: ItemRow, key: SortKey): number {
  switch (key) {
    case "name":
      return a.bp.name.localeCompare(b.bp.name);
    case "type":
      return a.bp.type.localeCompare(b.bp.type);
    case "tier":
      return a.bp.tier - b.bp.tier;
    case "value":
      return a.value - b.value;
    case "craftTime":
      return a.bp.craftTimeSeconds - b.bp.craftTimeSeconds;
    case "goldPerHour":
      return (a.goldPerHour ?? 0) - (b.goldPerHour ?? 0);
    case "merchantXp":
      return a.bp.merchantXp - b.bp.merchantXp;
    case "worker": {
      const wa = a.bp.requiredWorkers[0];
      const wb = b.bp.requiredWorkers[0];
      return (
        (wa?.worker ?? "").localeCompare(wb?.worker ?? "") ||
        (wa?.level ?? 0) - (wb?.level ?? 0)
      );
    }
  }
}

// Items without a gold-per-hour figure always sort last, whichever direction.
// Ties fall back to name so the order is stable across re-renders.
export function sortRows(rows: ItemRow[], key: SortKey, dir: SortDir): ItemRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === "goldPerHour" && (a.goldPerHour === null) !== (b.goldPerHour === null)) {
      return a.goldPerHour === null ? 1 : -1;
    }
    return compare(a, b, key) * sign || a.bp.name.localeCompare(b.bp.name);
  });
}
