import { useCallback, useMemo, useSyncExternalStore } from "react";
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

  return {
    starforged,
    toggleStarforged,
    transcendenceLevels: settings.transcendenceLevels,
    setItemTranscendence,
  };
}
