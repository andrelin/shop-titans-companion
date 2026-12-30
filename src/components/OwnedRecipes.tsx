import { useMemo } from "react";
import { newSinceUpdate } from "../data/owned";
import { useSettings } from "../hooks/useSettings";

// The global "which recipes do I see" switch, shared by every tool, plus the
// notice for blueprints added by data syncs since the player last updated.
export function OwnedModeBar({
  allNames,
  onReviewNew,
}: {
  allNames: string[];
  onReviewNew: () => void;
}) {
  const { owned, seen, ownedOnly, setOwnedOnly, dismissNew } = useSettings();
  const fresh = useMemo(() => newSinceUpdate(allNames, seen), [allNames, seen]);

  return (
    <div className="owned-bar">
      <div className="owned-mode" role="radiogroup" aria-label="Which recipes to show">
        <label className="toggle">
          <input
            type="radio"
            name="owned-mode"
            checked={!ownedOnly}
            onChange={() => setOwnedOnly(false)}
          />
          Show all recipes
        </label>
        <label className="toggle">
          <input
            type="radio"
            name="owned-mode"
            checked={ownedOnly}
            onChange={() => setOwnedOnly(true)}
          />
          Only recipes I have
        </label>
        <span className="controls-hint">
          {owned.size === 0
            ? "No recipes marked yet: mark them in Item values."
            : `${owned.size} recipe${owned.size === 1 ? "" : "s"} marked as owned`}
        </span>
      </div>
      {fresh.length > 0 && (
        <div className="owned-new" role="status">
          <span>
            <span className="owned-new-chip">New</span> since you last updated:{" "}
            <strong>{fresh.length}</strong> recipe{fresh.length === 1 ? "" : "s"}
          </span>
          <button onClick={onReviewNew}>Review</button>
          <button onClick={() => dismissNew(fresh)}>Dismiss</button>
        </div>
      )}
    </div>
  );
}

// "Showing N of M recipes you own" — only while the owned-only mode is on.
export function OwnedNote({ shown, total }: { shown: number; total: number }) {
  return (
    <p className="owned-note" role="status">
      Showing {shown} of {total} recipes: only the ones you own.
    </p>
  );
}
