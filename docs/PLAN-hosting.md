# Plan: custom domains (stc.lindjo.no + di.lindjo.no)

Host the app at **`stc.lindjo.no`**, and route **`di.lindjo.no`** to the Dragon Invasion power ranker.
Tracked in shop-titans-companion#32 (Serve the app at stc.lindjo.no).

Today the site is a GitHub Pages *project* page at `andrelin.github.io/shop-titans-companion/`, so Vite's `base` is `/shop-titans-companion/`.
A custom domain serves at the domain **root**, so `base` must become `/`.

> **Sequencing matters.** Flipping `base` to `/` and adding a CNAME *before* DNS and the Pages custom domain are live breaks the
> current site: assets 404 and github.io redirects to a domain that doesn't resolve yet. Do **DNS first**, confirm it resolves,
> then flip the repo config.

## Implementation status (checked 2026-12-30)

| Phase | Scope | Status |
| --- | --- | --- |
| 0. DNS + Pages (owner) | CNAME record; custom domain in repo Settings → Pages; enforce HTTPS | ⏳ Pending: `stc.lindjo.no` doesn't resolve, Pages has no custom domain |
| 1. Repo flip | `base` → `/` via `VITE_BASE`, add `public/CNAME`; push after DNS is live | ⏳ Blocked on 0 |
| 2. di.lindjo.no route | Redirect di.lindjo.no → the DI ranker | ⏸️ Parked: it already 301-forwards to the Pages site |

## stc.lindjo.no — the app

1. **DNS (owner):** in the `lindjo.no` DNS panel (nameservers `ns*.hyp.net`), add a CNAME record `stc` → `andrelin.github.io`.
   A subdomain is a clean CNAME; an apex would need A/ALIAS records.
2. **GitHub Pages (owner):** repo Settings → Pages → *Custom domain* → `stc.lindjo.no` → Save.
   Wait for the DNS check to go green, then tick **Enforce HTTPS**.
3. **Repo, after 1–2 are green:**
   - Set `VITE_BASE=/` in the build step of `pages.yml`; `vite.config.ts` already honours it (falls back to `/shop-titans-companion/`).
   - Add **`public/CNAME`** containing `stc.lindjo.no`, so the deployed artifact keeps the custom domain (Vite copies `public/` into `dist/`).
   - Push; the deploy publishes to `stc.lindjo.no`, and `github.io/shop-titans-companion/` then 301s to it.

## di.lindjo.no — route to the DI ranker (parked)

`di.lindjo.no` already 301-forwards to the Pages site, which opens on the DI ranker, so it needs no work now.
Once `stc.lindjo.no` is canonical the forward chains through to it.

GitHub Pages allows **one** custom domain per site and 301-redirects any other to it, so a second Pages domain can't serve a different route.
The DI tool lives at the hash route `#/dragon`. If a direct route is wanted later, options best first:

- **A. Redirect at the DNS host:** point the existing forward at `https://stc.lindjo.no/#/dragon`. No extra hosting.
- **B. Tiny redirect site:** a one-file Pages repo with `CNAME = di.lindjo.no` and an `index.html` doing
  `location.replace("https://stc.lindjo.no/#/dragon")`. One more repo to keep.
- **C. Hostname detection in the app:** only viable on a host without Pages' single-domain rule; the app would read `location.hostname`.

## Interactions

- **Cloud sync:** the sign-in providers need the final domain authorized; that step belongs to `docs/PLAN-cloud-sync.md`.
- **Data sync workflow:** unaffected; it commits data and dispatches the existing deploy.
