# Future tools roadmap

A menu of player-facing tools the Shop Titans Companion could grow into, beside the shipped Dragon Invasion item-power ranker.
Nothing below "Now" is committed; reviewed 2026-12-30.
Per the product focus, the next tool is picked once the current one is live and players use it.

## Priorities

| Priority | Tool | State |
| --- | --- | --- |
| Shipped | Dragon Invasion item-power ranker | Live |
| Now | Item Value (all craftable items by gold value) | Being built; own plan `docs/PLAN-item-value.md` |
| Shipped | Account sign-in for cross-device sync | Live with Google and Apple; Microsoft and Meta later (`docs/PLAN-cloud-sync.md`) |
| Next | Transcendence Seal Recommender | Designed, issue shop-titans-companion#35; needs owned-item marks (#34) |
| Next | Crafting value tools that extend Item Value: upgrade ROI, recycle vs sell, surcharge strategy | Ideas; reuse Item Value's gold data |
| Next | Worker XP per crafting time | Idea; small once craft time and XP are synced |
| Later | Best-in-Slot heroes (merged with the hero loadout planner) | Idea; needs a combat-stat model |
| Later | Everything else below | Ideas |

## Crafting & production

### Item Value — in progress

Lists every craftable item with its gold value, sortable, to answer "what is the most valuable item I can craft?".
Built in parallel with this review; its scope and design live in `docs/PLAN-item-value.md`.
The crafting tools below build on its synced value data rather than each parsing it again.

### Crafting value tools (extend Item Value)

Three ideas that share Item Value's data and are better as views or modes of it than as separate tools; decide once Item Value is in use.

- **Crafting upgrade ROI:** the cost (gold, components, time) of pushing a blueprint to the next quality against the gain in value,
  power and surcharge ceiling. Players second-guess whether to spend rare components reworking an item or to hoard them.
- **Recycle vs sell:** for items in the shop or inventory, the gold and component yield from recycling against selling at surcharge.
  Removes the guesswork around clearing space during crafting sprees.
- **Surcharge and discount energy strategy:** when to spend customer energy on surcharging versus discounting, by shop tier and item mix,
  with a gold-per-energy curve. The surcharge ceiling math is opaque in-game; "discount this, surcharge that" is immediately actionable.

### Worker XP per crafting time

Ranks blueprints by the worker XP each delivers per minute of craft time for a given worker, and surfaces the best levelling craft at the
current shop tier. Saves spreadsheet work when grinding a lagging worker to the next perk threshold.
Needs craft time and worker XP from the Blueprints tab, which Item Value may already sync.

### Transcendence Seal Recommender — next

Ranks which item and slot to transcend next for the most airship power per Transcendence Seal: net lineup gain against the free category
leader, then AP per seal, since seals are very rare.
Designed in `docs/PLAN-transcendence.md` (Phase 6), tracked in shop-titans-companion#35; ships flagged as experimental until the
transcendence model is calibrated (#33).

### Starforged milestone planner

Tracks Starforged progress per blueprint and shows which item is closest to its next milestone and what that milestone unlocks
(surcharge, multicraft, value, quality chance or the +25% stats).
Data is synced (`Blueprint.starforgedMilestones`); per-item state would need milestone progress, not just today's binary ★ mark.

### Blueprint research and unlock sequencer

Suggests an order for researching blueprints from upcoming quest demand, surcharge value and worker XP needs.
Useful when a new tier opens a dozen research paths with no clear priority. Depends on the crafting value tools and worker XP.

## Heroes & quests

### Best-in-Slot heroes, personalized (merged with the hero gear loadout planner)

A per-slot best-in-slot gear list by hero class, like [ST Central Hub's BiS Heroes tool](https://stcentral-hub.github.io/tools/bis-heroes/),
but ranked against the player's *actual* items: it reads the per-item ★ Starforged and ✦ transcendence marks already in `st-settings`.
The player picks a class (and skill or promotion variant); the tool outputs the best item per slot with element, spirit and quality.
A later mode pins one hero for current quest content and adds talent points, which was the separate loadout-planner idea.

**Key design fork:** BiS ranks on **combat stats** (ATK/DEF/HP against hero stat thresholds and skill compatibility), not airship power.
It reuses the data layer (blueprints, enchant tables, quality and Starforged math) but needs its own ranking function, not `computePower`.
ST Central leans on curated stat-threshold rules and skill-compatibility caveats, so part of the work is deciding how much to compute
and how much to encode as curated rules.
**Open data question:** whether class → slot → stat-threshold rules live in the canonical sheet or need manual encoding.
Fan Kit icons would suit this tool, but they wait on Kabam's permission (`docs/NEXT-STEPS.md`, Parked).

### Element and spirit affinity finder

Looks up the best craftable item for a hero or quest given affinity multipliers, including the Spellknight chest-item edge cases.
Players hand-roll affinity charts today. Could fold into Best-in-Slot as a filter rather than ship alone.

### Quest planner

Picks the best quest for a goal: gold per energy, XP per energy, hunting a specific component, or guaranteed chest unlocks.
Replaces the in-game quest list, which sorts by level, not by goal. Needs the Quests tabs synced first.

### Champion ascension planner

Projects the tokens, gold and time to take each champion to the next ascension, and ranks champions by post-ascension utility.

## Events

### Dragon Invasion item-power ranker — shipped

Ranks craftable items by airship power for Dragon Invasion, replacing the stale community sheet.

### Boss fights loadout helper

The Best-in-Slot ranking tuned to a current Boss Fight's resistances and affinity modifiers, with hero picks.
Comes after Best-in-Slot, which it reuses.

### King's Bounty helper

Recommends which bounty contracts to accept and how to allocate heroes across them, with projected token yield.
Check that the event still runs in this form before investing.

### Generic event reward ROI

Ranks event reward tracks (currency per energy, per time) so players know when an event is worth pushing.
Open question: how much event data reaches the canonical sheet versus needing manual entry per event.

## Personal tracking (needs user-entered state)

These need inventory the player enters by hand; with account sign-in they can sync across devices, but entry effort is the real cost.

- **Pet level and Full Moon Fusion planner:** projects level-up costs and fusion paths, warning before an irreversible fusion.
- **Collection Book completion planner:** surfaces gaps and the cheapest crafts to fill them, with the qualities and enchants each needs.
- **Achievement progress tracker:** ranks the achievements closest to a meaningful reward (gems, talent points, titles).
- **Antique rotation tracker:** flags components a player needs in the rotating antique offers. The sheet already carries antique dates
  (`antiqueFrom`), which the Dragon Invasion 🏺 badge uses.

### Screenshot import of in-game data — idea, not started

Kabam offers no public API or data export, and reading the game's private servers or traffic would breach the terms of service, so the app
cannot connect to a Kabam account.
Instead the player uploads a screenshot (inventory, hero or item-detail screen) and client-side OCR (Tesseract.js, loaded lazily) reads the values.
The result pre-fills their selections (Starforged unlocks, transcendence levels, owned items), with a review step before saving because OCR can misread numbers.
Open questions: which screens give the most value first, whether OCR is reliable on the game's font, and mapping recognised item names to blueprints.

## Dropped ideas

- **Daily energy budgeter:** needs a play schedule and weekly goals entered by hand for a vague recommendation; the surcharge strategy view
  covers the part with clear value.
- **Guild perk and boost optimizer:** a weekly vote few players control; revisit only if guild leaders ask.

## Cross-cutting building blocks

What exists, so new tools reuse it:

- **Shared parsed-data layer:** `scripts/sync-data.ts` writes typed JSON to `data/`, synced daily and imported statically; new tools add
  fields there, never parse the sheet themselves.
- **Changelog:** the sync writes `docs/data-changelog.md` for power-relevant fields; extend `DIFF_FIELDS` when a tool starts relying on a field.
- **Enchant, quality and Starforged math:** `src/data/enchant.ts`, calibrated; combat-stat tools need their own model on top of the same tables.
- **Categories and acquisition:** `src/data/categories.ts` and `src/data/acquisition.ts`, shared by the ranker and planned tools.
- **User state:** one `st-settings` blob through `useSettings` (`src/data/settings.ts`), which the sign-in work syncs across devices.

## Game mechanics worth knowing across tools

Notes on game systems that affect more than one tool, captured so the knowledge isn't re-learned per feature.
In-game reference screenshots live in [`game-reference/`](game-reference/).

### Starforging

Starforging is a **per-item late-game unlock**, completed milestone by milestone, so most players have only a handful of items fully
starforged. Tools that assume "everything is starforged" mislead; prefer per-item state, with an "assume all" shortcut.

- Each starforgeable item has **5 Starforged milestones**, completed in order (parsed into `Blueprint.starforgedMilestones`).
- In-game states: not mastered → mastered → starforging (milestones in progress) → **fully starforged**, shown as **3 gold stars and an
  iridescent border** (see `game-reference/starforged-milestones-crafting.png` and `starforged-border-inventory.png`).
- Only the **"+25% Base ATK, DEF and HP"** milestone affects airship power and displayed stats.
  It is the **final** milestone for ~850 items, but the **4th of 5** for ~9 artifact-skill items (Wyrmbane Cannon, Kiku-Ichimonji,
  Backfire Hammer, Grimar's Collection, Binder of Memories), so "has the +25% boost" is not strictly "fully starforged".
- In airship power (see `data-points.md` and `src/data/enchant.ts`) the +25% multiplies the **base + enchant** total as a second rounding
  step, `round(round(quality·base + enchant) × 1.25)`, not a base-only boost.
  The other four milestones (surcharge value and cost, multicraft chance, value increase, quality chance) don't touch airship power but
  feed the economy tools.
