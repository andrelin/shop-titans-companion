# Next steps (session pickup)

Where things stand, so work can resume on any machine. Last reviewed **2026-12-30**.
Detailed designs live in the linked plan docs; concrete work is tracked as GitHub issues.

## Live now

- **Site:** <https://stc.lindjo.no/> (the old github.io URL redirects there), deployed by `pages.yml` on every push to `main`.
  `di.lindjo.no` forwards to <https://stc.lindjo.no/dragon-invasion/>, which opens the Dragon Invasion ranker.
- **Dragon Invasion item-power ranker**, the only tool so far: exact AP for nearly every verified reading (`docs/data-points.md`),
  acquisition badges (💎 / 🏺 / 🎁), per-item ★ Starforged and ✦ transcendence marks with an "investment" filter,
  experimental transcendence AP (opt-in, flagged), Aurasongs and Familiars excluded, and an About & legal footer.
- **Owned recipes:** a global "Show all recipes" (default) / "Only recipes I have" switch above both tools, a **Have** checkbox per row in Item values, and bulk marks (every row in the table, or every freely craftable recipe of a type up to a tier).
  Bulk marks store the names they cover at that moment, never the rule, because Kabam adds blueprints at every tier.
  Blueprints added by later syncs show as **New since you last updated**, with Review (Item values filtered to them) and Dismiss.
  Next slice once it's in use: a per-row Have toggle in Dragon Invasion, and a bulk mark by pack or chest (`unlockPrerequisite`).
- **Daily data sync** (`sync-data.yml`) runs green.
  The last data change was sheet **v26.11.0** on 2026-11-10 (+45 items, `docs/data-changelog.md`).
- Renovate keeps dependencies current; its dashboard is issue #3, never close it.

## Starting now (own plans, not planned here)

- **Item Value tool:** every craftable item, sortable by gold value (`docs/PLAN-item-value.md`).
- **Account sign-in for cross-device sync:** live with Google and Apple; Microsoft and Meta later (`docs/PLAN-cloud-sync.md`).
  Google and Apple sign-in verified on iPhone 2026-12-30 and sign-in works on the Mac; cross-device sync verified the same day (a Starforged mark set on the Mac showed up on the iPhone).

## Waiting on the owner

1. **Transcendence calibration reading** (shop-titans-companion#33, Calibrate transcendence AP from an in-game reading):
   only possible while a Dragon Invasion event runs.
   Transcend **Chapter Cauchemar slot 1** (`ATK +219`, 130 seals) and report its **Common** AP just before and just after, same enchants.
   The model predicts 2932 → 3107.
2. **Fan Kit permission** (see Parked): send Kabam the permission request for the Fan Kit icons.
   The `fankit-icons` branch isn't on GitHub (checked 2026-12-30); if it matters, push it from the machine that has it.

## Ready to build, in priority order

1. **Owned-item marks** (shop-titans-companion#34, Let players mark which premium items they own):
   small, useful in the ranker today, and the load-bearing input for the recommender.
2. **Transcendence Seal Recommender v1** (shop-titans-companion#35, Transcendence Seal Recommender v1 (experimental)):
   fully designed in `docs/PLAN-transcendence.md` (Phase 6); ships flagged until #33 lands.
3. **Transcendence in the data changelog** (shop-titans-companion#36, Track transcendence changes in the data changelog):
   a small sync-script fix.

## Parked

- **Fan Kit icons:** the old `fankit-icons` branch is lost (it only existed on a wiped machine); the owner wants icons back.
  The Fan Kit README (kit linked from the playshoptitans.com footer, updated 2026-11-06) allows Shop Titans fan projects,
  but forbids redistributing assets or monetizing without Kabam's direct permission, so ask first.
  Route: a community manager on the official Discord, an in-game support ticket, or the Kabam Creator Program form.
  Rebuild once allowed: kit item files are named by internal ID (`t16sword.png` = Plutonium Blade), and Kabam's Blueprint
  Browser pages on playshoptitans.com map ID to English name, so a sync step can build the lookup from first-party data.
  Commit only the icons the app shows, as small WebP, with a footer credit "Shop Titans art © Kabam, not affiliated".
- **Have toggle in the Dragon Invasion ranker:** a **Have** checkbox per row in `src/tools/DragonInvasion/`,
  so recipes can be marked there too, not only in Item values.
  Status: not started; wait until the owner wants it after using recipe tracking.
- **Bulk marking by pack or chest:** mark every recipe from one pack or chest at once, keyed on the synced `unlockPrerequisite` field.
  It holds about 450 distinct values, mostly pack, chest and offer names (Platinum Chest, Crafty Engineer Pack),
  plus content passes, crafter names and a few typos (`Jurassic Mega Parck`).
  Status: not started; wait until the owner wants it after using recipe tracking.
- **Path-based URLs:** tools use hash routes (`#/dragon`, `#/values`); `/dragon-invasion/` is a static redirect page in `public/`.
  Real paths per tool would need a router plus GitHub Pages' `404.html` fallback.
- **Other tools:** the menu in `docs/future-tools.md`; pick the next one once Item Value is live and in use.
