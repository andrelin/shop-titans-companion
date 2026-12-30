// Owned recipes: which blueprints the player has unlocked, the bulk ways to
// record them, and which blueprints arrived since the player last updated.
// Pure so the logic is unit-tested without React.
//
// Bulk actions ("everything craftable up to T5") expand to explicit names at
// the moment of clicking and only those names are stored, never the rule:
// Kabam adds blueprints at every tier, and a stored rule would silently mark
// later additions as owned.
import type { Blueprint } from "./types";

export interface OwnedState {
  owned: string[];
  seen: string[];
}

// The rows a tool should show: everything, or only owned ones in owned-only mode.
export function filterOwned<T>(
  items: T[],
  nameOf: (item: T) => string,
  owned: ReadonlySet<string>,
  ownedOnly: boolean,
): T[] {
  return ownedOnly ? items.filter((i) => owned.has(nameOf(i))) : items;
}

// Mark (`on`) or unmark `names`. Every name touched counts as reviewed; the
// first update ever also takes every blueprint that exists now (`allNames`) as
// the baseline, so only blueprints from later syncs show as new.
export function recordOwned(
  prev: OwnedState,
  names: Iterable<string>,
  on: boolean,
  allNames: Iterable<string>,
): OwnedState {
  const touched = [...names];
  const owned = new Set(prev.owned);
  for (const n of touched) {
    if (on) owned.add(n);
    else owned.delete(n);
  }
  const seen = new Set(prev.seen.length ? prev.seen : allNames);
  for (const n of touched) seen.add(n);
  return { owned: [...owned], seen: [...seen] };
}

// Dismiss new blueprints without marking them: they join the reviewed set.
export function markSeen(prev: OwnedState, names: Iterable<string>): OwnedState {
  return { owned: prev.owned, seen: [...new Set([...prev.seen, ...names])] };
}

// Blueprints that weren't there when the player last updated their list.
// Nothing is new for a player who has never recorded recipes.
export function newSinceUpdate(
  allNames: string[],
  seen: readonly string[],
): string[] {
  if (seen.length === 0) return [];
  const s = new Set(seen);
  return allNames.filter((n) => !s.has(n));
}

// Freely craftable blueprints: unlocked through research and worker levels, as
// opposed to a pack, pass, chest or the Antiques store (`premium` in the sheet).
export function isCraftable(bp: Blueprint): boolean {
  return !bp.premium;
}

// Names of the freely craftable blueprints up to `maxTier`, optionally of one
// item type ("All" for every type).
export function craftableUpToTier(
  blueprints: Blueprint[],
  maxTier: number,
  type = "All",
): string[] {
  return blueprints
    .filter(
      (b) =>
        isCraftable(b) && b.tier <= maxTier && (type === "All" || b.type === type),
    )
    .map((b) => b.name);
}

// How many distinct names in `names` are owned, for the "N of M" note.
export function countOwned(
  names: Iterable<string>,
  owned: ReadonlySet<string>,
): { owned: number; total: number } {
  const unique = new Set(names);
  let n = 0;
  for (const name of unique) if (owned.has(name)) n++;
  return { owned: n, total: unique.size };
}
