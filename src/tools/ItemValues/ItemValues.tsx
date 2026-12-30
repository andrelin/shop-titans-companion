import { useMemo, useState } from "react";
import { acquisitionBadge } from "../../data/acquisition";
import {
  QUALITY_COLOR,
  QUALITY_MULTIPLIER,
  QUALITY_ORDER,
  type GameData,
  type Quality,
} from "../../data/types";
import {
  buildRows,
  filterRows,
  formatCraftTime,
  sortRows,
  valueUpgradeMultiplier,
  type SortDir,
  type SortKey,
} from "./valueModel";

const PAGE_SIZE = 100;
const gold = (n: number) => Math.round(n).toLocaleString("en-US");

export function ItemValues({ data }: { data: GameData }) {
  const { blueprints } = data;
  const types = useMemo(
    () => [...new Set(blueprints.map((b) => b.type))].sort(),
    [blueprints],
  );
  const workers = useMemo(
    () =>
      [...new Set(blueprints.flatMap((b) => b.requiredWorkers.map((w) => w.worker)))].sort(),
    [blueprints],
  );
  const tiers = useMemo(
    () => [...new Set(blueprints.map((b) => b.tier))].sort((a, b) => a - b),
    [blueprints],
  );
  const upgradeCount = useMemo(
    () => blueprints.filter((b) => valueUpgradeMultiplier(b) > 1).length,
    [blueprints],
  );

  const [quality, setQuality] = useState<Quality>("Common");
  const [includeUpgrades, setIncludeUpgrades] = useState(false);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All");
  const [worker, setWorker] = useState("All");
  const [minTier, setMinTier] = useState(tiers[0] ?? 1);
  const [maxTier, setMaxTier] = useState(tiers[tiers.length - 1] ?? 1);
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({
    key: "value",
    dir: "desc",
  });
  const [craftableOnly, setCraftableOnly] = useState(false);
  const [shown, setShown] = useState(PAGE_SIZE);

  const rows = useMemo(() => {
    const all = buildRows(blueprints, quality, includeUpgrades);
    const filtered = filterRows(all, {
      search,
      type,
      worker,
      minTier,
      maxTier,
      craftableOnly,
    });
    return sortRows(filtered, sort.key, sort.dir);
  }, [
    blueprints,
    quality,
    includeUpgrades,
    search,
    type,
    worker,
    minTier,
    maxTier,
    craftableOnly,
    sort,
  ]);

  const setSortKey = (key: SortKey) => {
    setShown(PAGE_SIZE);
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "name" || key === "type" || key === "worker" ? "asc" : "desc" },
    );
  };
  const ariaSort = (key: SortKey) =>
    sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
  const header = (key: SortKey, label: string, cls?: string) => (
    <th className={cls} aria-sort={ariaSort(key)} onClick={() => setSortKey(key)}>
      {label}
    </th>
  );
  const resetPaging = <T,>(set: (v: T) => void) => (v: T) => {
    setShown(PAGE_SIZE);
    set(v);
  };

  return (
    <>
      <div className="controls">
        <div className="controls-row">
          <div className="quality-picker" role="radiogroup" aria-label="Quality">
            {QUALITY_ORDER.map((q) => (
              <label key={q} className="toggle" style={{ color: QUALITY_COLOR[q] }}>
                <input
                  type="radio"
                  name="iv-quality"
                  checked={quality === q}
                  onChange={() => setQuality(q)}
                />
                {q} ×{QUALITY_MULTIPLIER[q]}
              </label>
            ))}
          </div>
        </div>

        <div className="controls-row">
          <input
            type="search"
            placeholder="Search items…"
            value={search}
            onChange={(e) => resetPaging(setSearch)(e.target.value)}
            aria-label="Search by item name"
          />
          <select
            value={type}
            onChange={(e) => resetPaging(setType)(e.target.value)}
            aria-label="Item type"
          >
            <option value="All">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={worker}
            onChange={(e) => resetPaging(setWorker)(e.target.value)}
            aria-label="Required worker"
          >
            <option value="All">All workers</option>
            {workers.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
          <label className="toggle">
            Tier
            <select
              value={minTier}
              onChange={(e) => {
                const v = Number(e.target.value);
                resetPaging(setMinTier)(v);
                if (v > maxTier) setMaxTier(v);
              }}
              aria-label="Lowest tier"
            >
              {tiers.map((t) => (
                <option key={t} value={t}>
                  T{t}
                </option>
              ))}
            </select>
            to
            <select
              value={maxTier}
              onChange={(e) => {
                const v = Number(e.target.value);
                resetPaging(setMaxTier)(v);
                if (v < minTier) setMinTier(v);
              }}
              aria-label="Highest tier"
            >
              {tiers.map((t) => (
                <option key={t} value={t}>
                  T{t}
                </option>
              ))}
            </select>
          </label>
          <label
            className="toggle"
            title="Hide items you can't craft from a worker unlock alone: premium packs, chest drops and Antiques-store items."
          >
            <input
              type="checkbox"
              checked={craftableOnly}
              onChange={(e) => resetPaging(setCraftableOnly)(e.target.checked)}
            />
            Freely craftable only
          </label>
        </div>

        <div className="controls-row secondary experimental-row">
          <label
            className="toggle"
            title="Multiplies each item's value by every 'xN Value Increase' in its crafting upgrades, Starforged milestones and Ascension upgrades, as if all were unlocked. How the game stacks them is unverified."
          >
            <input
              type="checkbox"
              checked={includeUpgrades}
              onChange={(e) => setIncludeUpgrades(e.target.checked)}
            />
            🧪 Include value upgrades <span className="exp-flag">(experimental)</span>
          </label>
          <span className="controls-hint">
            {upgradeCount} items have an "xN Value Increase" upgrade
          </span>
        </div>
      </div>

      {includeUpgrades && (
        <div className="experimental-banner" role="status">
          <strong>⚠ Experimental:</strong> values assume every "xN Value Increase" upgrade
          is unlocked and that they <strong>multiply together</strong>. That stacking is{" "}
          <strong>not verified in-game</strong>, so treat these numbers as estimates.
        </div>
      )}

      <ExplainValues />

      <div className="category-header">
        <h2>Items</h2>
        <span className="count">
          {rows.length} item{rows.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="table-wrap iv-table-wrap">
        <table>
          <thead>
            <tr>
              <th className="col-center">#</th>
              {header("name", "Item")}
              {header("type", "Type")}
              {header("tier", "Tier", "num")}
              {header("value", "Value", "num")}
              {header("craftTime", "Craft time", "num")}
              {header("goldPerHour", "Gold / hour", "num")}
              {header("merchantXp", "Merchant XP", "num")}
              {header("worker", "Workers")}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((r, i) => {
              const acq = acquisitionBadge(r.bp);
              return (
                <tr key={r.bp.name}>
                  <td className="col-center">{i + 1}</td>
                  <td className="item-name">
                    <span className="item-name-text">{r.bp.name}</span>
                    {acq && (
                      <span className="item-bonuses">
                        <span className={acq.cls} title={acq.title}>
                          {acq.label}
                        </span>
                      </span>
                    )}
                  </td>
                  <td>{r.bp.type}</td>
                  <td className="num">T{r.bp.tier}</td>
                  <td className="num">{gold(r.value)}</td>
                  <td className="num">{formatCraftTime(r.bp.craftTimeSeconds)}</td>
                  <td className="num">{r.goldPerHour === null ? "—" : gold(r.goldPerHour)}</td>
                  <td className="num">{r.bp.merchantXp.toLocaleString("en-US")}</td>
                  <td>
                    {r.bp.requiredWorkers.length === 0
                      ? "—"
                      : r.bp.requiredWorkers.map((w) => `${w.worker} ${w.level}`).join(", ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > shown && (
        <p className="iv-more">
          <button onClick={() => setShown((n) => n + PAGE_SIZE)}>
            Show {Math.min(PAGE_SIZE, rows.length - shown)} more
          </button>{" "}
          <button onClick={() => setShown(rows.length)}>Show all {rows.length}</button>
        </p>
      )}
    </>
  );
}

function ExplainValues() {
  return (
    <details className="explain">
      <summary>How values are calculated</summary>
      <div className="explain-body">
        <p>
          <strong>Value</strong> is the item's gold value from the official data sheet at
          Common quality, times the quality multiplier you pick:{" "}
          {QUALITY_ORDER.map((q) => `${q} ×${QUALITY_MULTIPLIER[q]}`).join(", ")}. With{" "}
          <span className="exp-flag">🧪 Include value upgrades</span> on, it is also
          multiplied by every "xN Value Increase" listed in the item's crafting upgrades,
          Starforged milestones and Ascension upgrades (for example ×1.5 and ×1.25 give
          ×1.875). Surcharge upgrades and Shop Banner or other temporary boosts are not
          included.
        </p>
        <p>
          <strong>Gold / hour</strong> is that value divided by the sheet's base crafting
          time, times 3,600: what one crafting slot earns per hour crafting the item back to
          back. Craft-time upgrades, multicraft and resource costs are not counted.
        </p>
        <p>
          Merchant XP is the sheet's figure per craft and does not change with the
          quality picker. Gold figures are shown rounded to whole gold.
        </p>
      </div>
    </details>
  );
}
