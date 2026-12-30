import { useCallback, useMemo, useSyncExternalStore } from "react";
import { markSeen, recordOwned } from "../data/owned";
import { clampLevel } from "../data/settings";
import {
  getSettings,
  subscribeSettings,
  updateSettings,
} from "../data/settingsStore";

// Player selections, shared by every tool: localStorage while signed out, and
// also synced to the player's Firestore document while signed in
// (src/data/cloud.ts). Callers don't see which backend is active.
export function useSettings() {
  const settings = useSyncExternalStore(subscribeSettings, getSettings);

  // Exposed as a Set for ergonomic .has()/.size at call sites.
  const starforged = useMemo(
    () => new Set(settings.starforged),
    [settings.starforged],
  );

  const toggleStarforged = useCallback((name: string) => {
    updateSettings((prev) => {
      const has = prev.starforged.includes(name);
      return {
        ...prev,
        starforged: has
          ? prev.starforged.filter((n) => n !== name)
          : [...prev.starforged, name],
      };
    });
  }, []);

  const setItemTranscendence = useCallback((name: string, level: number) => {
    updateSettings((prev) => {
      const next = { ...prev.transcendenceLevels };
      const n = clampLevel(level);
      if (n <= 0) delete next[name];
      else next[name] = n;
      return { ...prev, transcendenceLevels: next };
    });
  }, []);

  const owned = useMemo(() => new Set(settings.owned), [settings.owned]);

  // `allNames` is every blueprint in the current data: the baseline for
  // "new since you last updated" on the player's first recorded change.
  const setOwned = useCallback(
    (names: Iterable<string>, on: boolean, allNames: Iterable<string>) => {
      updateSettings((prev) => ({ ...prev, ...recordOwned(prev, names, on, allNames) }));
    },
    [],
  );

  const dismissNew = useCallback((names: Iterable<string>) => {
    updateSettings((prev) => ({ ...prev, ...markSeen(prev, names) }));
  }, []);

  const setOwnedOnly = useCallback((ownedOnly: boolean) => {
    updateSettings((prev) =>
      prev.ownedOnly === ownedOnly ? prev : { ...prev, ownedOnly },
    );
  }, []);

  return {
    owned,
    seen: settings.seen,
    ownedOnly: settings.ownedOnly,
    setOwned,
    dismissNew,
    setOwnedOnly,
    starforged,
    toggleStarforged,
    transcendenceLevels: settings.transcendenceLevels,
    setItemTranscendence,
  };
}
