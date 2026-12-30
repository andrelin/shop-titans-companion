# Plan: Item values tool

**User and need:** a Shop Titans player who wants to see every craftable item and answer "what is worth the most gold?"
and "what earns the most gold per hour of crafting?" without scrolling the official sheet.

**Process:** first release, so one short plan and one review pass.

## Scope of the first slice (shipped)

- `#/values` tool (`src/tools/ItemValues/`): one sortable table of all blueprints.
  Columns: name with acquisition badge, type, tier, gold value, crafting time, gold per hour, merchant XP, and required workers with levels.
- Controls: name search, type, worker, tier range, "freely craftable only", and a quality picker that scales value.
- Experimental toggle (amber, dashed): multiply by every `xN Value Increase` in the item's crafting upgrades, Starforged milestones and Ascension upgrades.
- Default sort: value, highest first.
- Pure logic and its tests live in `src/tools/ItemValues/valueModel.ts`.

## Data fields

Synced from the Blueprints tab by `scripts/sync-data.ts`, with a header assertion on each column:

| Field | Column | Header |
| --- | --- | --- |
| `value` | 6 | Value |
| `craftTimeSeconds` | 7 | Crafting Time (seconds) |
| `merchantXp` | 10 | Merchant XP |
| `workerXp` / `fusionXp` / `favor` | 12 / 13 / 14 | Worker XP / Fusion XP / Favor |
| `requiredWorkers` | 17–22 | Required Worker + Worker Level (×3) |
| `components` | 37–42 | Component + Component Quality + Amount Needed (×2) |
| `manaShield` | 49 | Mana Shield (data only; the power model doesn't read it yet) |

Not synced: the resource amounts in columns 23–35.
Their header cells are blank (the sheet labels them with icons), so there is no text to assert against, and a guessed column order would be fabricated data.

## Open questions

- **Quality value multipliers.** The tool uses Common 1, Superior 1.25, Flawless 1.5, Epic 2, Legendary 3, the multipliers the app already uses for stats.
  The sheet's Legend / Key tab lists no value multipliers, so these are unconfirmed for gold value.
  One in-game check settles it: the sell value of a Superior and a Legendary Squire Sword (model: 63 and 150 gold, from 50 at Common).
- **Upgrade stacking.** Whether several `xN Value Increase` upgrades multiply or add is unverified.
  Check: a Common Squire Sword with both its x1.5 crafting upgrade and x1.25 Starforged milestone unlocked (multiply: 94 gold; add: 88 gold).
- **In-game rounding** of fractional values (62.5 gold for a Superior Squire Sword) is unknown; the tool rounds for display only.
- **Shop Banner boosts (release 26.10.0)** and other temporary value boosts are not modelled.

## Next slices (each waits for feedback on the first)

1. Value per resource spent, once the resource columns can be labelled from a reliable source.
2. Craft-time upgrades (`-25% Craft Time Reduction`) in gold per hour, as a second experimental toggle.
3. Surcharge value and merchant XP per hour.
4. Remember the tool's filters through `useSettings` so they sync with the rest of the per-user settings.
