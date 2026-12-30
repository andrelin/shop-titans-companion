import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyRemoteSettings,
  getSettings,
  setCloudSink,
  updateSettings,
} from "./settingsStore";
import { EMPTY_SETTINGS } from "./settings";

afterEach(() => setCloudSink(null));

describe("settingsStore", () => {
  it("passes a local change to the cloud sink", () => {
    const sink = vi.fn();
    setCloudSink(sink);
    updateSettings((prev) => ({ ...prev, starforged: ["Local Sword"] }));
    expect(sink).toHaveBeenCalledWith(
      expect.objectContaining({ starforged: ["Local Sword"] }),
    );
  });

  it("applies a cloud change without echoing it back to the cloud", () => {
    const sink = vi.fn();
    setCloudSink(sink);
    const remote = {
      ...EMPTY_SETTINGS,
      starforged: ["Cloud Bow"],
      transcendenceLevels: { X: 2 },
    };
    applyRemoteSettings(remote);
    expect(getSettings()).toEqual(remote);
    expect(sink).not.toHaveBeenCalled();
  });

  it("keeps the current object when the cloud sends the same selections reordered", () => {
    applyRemoteSettings({ ...EMPTY_SETTINGS, starforged: ["A", "B"] });
    const before = getSettings();
    applyRemoteSettings({ ...EMPTY_SETTINGS, starforged: ["B", "A"] });
    expect(getSettings()).toBe(before);
  });

  it("skips the sink when an update returns the same object", () => {
    const sink = vi.fn();
    setCloudSink(sink);
    updateSettings((prev) => prev);
    expect(sink).not.toHaveBeenCalled();
  });
});
