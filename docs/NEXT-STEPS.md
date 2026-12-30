# Next steps (session pickup)

Where things stand, so work can resume on any machine. Last reviewed **2026-12-30**.
Detailed designs live in the linked plan docs; concrete work is tracked as GitHub issues.

## Live now

- **Site:** <https://andrelin.github.io/shop-titans-companion/>, deployed by `pages.yml` on every push to `main`.
  `di.lindjo.no` forwards to it (301). No custom domain yet.
- **Dragon Invasion item-power ranker**, the only tool so far: exact AP for nearly every verified reading (`docs/data-points.md`),
  acquisition badges (💎 / 🏺 / 🎁), per-item ★ Starforged and ✦ transcendence marks with an "investment" filter,
  experimental transcendence AP (opt-in, flagged), Aurasongs and Familiars excluded, and an About & legal footer.
- **Daily data sync** (`sync-data.yml`) runs green.
  The last data change was sheet **v26.11.0** on 2026-11-10 (+45 items, `docs/data-changelog.md`).
- Renovate keeps dependencies current; its dashboard is issue #3, never close it.

## Starting now (own plans, not planned here)

- **Item Value tool:** every craftable item, sortable by gold value (`docs/PLAN-item-value.md`).
- **Account sign-in for cross-device sync:** live with Google; Apple is being configured, Microsoft and Meta later (`docs/PLAN-cloud-sync.md`).

## Waiting on the owner

1. **Custom domain** (shop-titans-companion#32, Serve the app at stc.lindjo.no): `stc.lindjo.no` did not resolve on 2026-12-30.
   Add DNS `CNAME stc → andrelin.github.io` in the `lindjo.no` DNS panel (nameservers `ns*.hyp.net`).
   Then repo Settings → Pages → Custom domain `stc.lindjo.no`, wait for the green check, and tick Enforce HTTPS.
   The repo flip follows (`docs/PLAN-hosting.md`).
2. **Transcendence calibration reading** (shop-titans-companion#33, Calibrate transcendence AP from an in-game reading):
   only possible while a Dragon Invasion event runs.
   Transcend **Chapter Cauchemar slot 1** (`ATK +219`, 130 seals) and report its **Common** AP just before and just after, same enchants.
   The model predicts 2932 → 3107.
3. **Fan Kit decision** (see Parked): ask Kabam whether this free fan tool may use the Fan Kit art, or decide to stay text-only.
   The `fankit-icons` branch isn't on GitHub (checked 2026-12-30); if it matters, push it from the machine that has it.

## Ready to build, in priority order

1. **Owned-item marks** (shop-titans-companion#34, Let players mark which premium items they own):
   small, useful in the ranker today, and the load-bearing input for the recommender.
2. **Transcendence Seal Recommender v1** (shop-titans-companion#35, Transcendence Seal Recommender v1 (experimental)):
   fully designed in `docs/PLAN-transcendence.md` (Phase 6); ships flagged until #33 lands.
3. **Transcendence in the data changelog** (shop-titans-companion#36, Track transcendence changes in the data changelog):
   a small sync-script fix.

## Parked

- **Fan Kit icons:** a game-icon layer (item, affinity, type and chest art) was built on a `fankit-icons` branch but not shipped (2026-07-31).
  Kabam's ToS reserves rights and the Fan Kit README asks for permission before redistributing assets.
  So `main` stays text-only, sourced from the official public spreadsheet, until Kabam says yes.
- **`di.lindjo.no` direct route to the ranker:** it already forwards to the site, which opens on the ranker (`docs/PLAN-hosting.md`).
- **Other tools:** the menu in `docs/future-tools.md`; pick the next one once Item Value is live and in use.
