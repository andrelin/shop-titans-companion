// One shared store for the player's selections, so every tool and the cloud
// sync see the same state. localStorage is always written (it is the offline
// cache, and the only backend while signed out); when signed in, the cloud
// module registers a sink that receives each local change.
import {
  loadSettings,
  sameSettings,
  SETTINGS_KEY,
  type SyncedSettings,
} from "./settings";

let current: SyncedSettings = loadSettings((k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
});
const listeners = new Set<() => void>();
let cloudSink: ((s: SyncedSettings) => void) | null = null;

function commit(next: SyncedSettings) {
  current = next;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable — selection just won't persist this session */
  }
  for (const l of listeners) l();
}

export function getSettings(): SyncedSettings {
  return current;
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// A change made on this device: persisted locally and passed to the cloud.
export function updateSettings(
  update: (prev: SyncedSettings) => SyncedSettings,
) {
  const next = update(current);
  if (next === current) return;
  commit(next);
  cloudSink?.(next);
}

// A change that came from the cloud: persisted locally, never echoed back.
export function applyRemoteSettings(next: SyncedSettings) {
  if (!sameSettings(next, current)) commit(next);
}

export function setCloudSink(sink: ((s: SyncedSettings) => void) | null) {
  cloudSink = sink;
}
