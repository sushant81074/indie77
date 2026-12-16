# Indie77 client (single panel)

Prepared 16 Dec 2026 from the Saffron folder (`../saffron`): one player site, one admin and one backend, in a
black and gold, phone-first look of our own. **Not live: the domain (`indie.club`) and the app IDs are
placeholders until the client sends theirs. See `LAUNCH-PREP.md`.**

- **Look:** theme `indie` and layout `indie` (player and admin). The colours are in
  `updated-frontend/scripts/casino-palettes.mjs` (then `node scripts/make-casino-skins.mjs`); the player site's
  frame is `src/app/layout/skins/IndieShell.jsx`, its home `src/features/home/IndieHome.jsx`.
- **Phone view / full screen:** on wide screens the player site opens as a phone-width column and a switch shows it
  over the whole window instead; the choice is kept per device (`src/app/view/phone-view.js`). Phones and the app
  never see the switch. The admin has no phone column: it is a web panel that fits every screen.
- **The layout is in the main code too** (16 Dec 2026), so `scripts/sync-site.sh` brings later fixes here safely. It keeps
  this client's own `index.html` files and Cricket X cover.
- **Our own art only:** nothing is copied from the reference site. The INDIE77 logo is our own drawing:
  `brand/make-logo.mjs` writes `indie-{logo,logo-light,icon,mark}.png` into both sites' `public/brand/`.
- **Download strip:** shown on phones at the top of the home page once the brand has an `app_url`.
- **Production:** the server pulls `main` through `client-deploy@indie.timer` (`deploy/README.md`).
- **APKs:** `updated-app` and `updated-admin-app` wrap the two sites (`{DOMAIN}-{ROLE}.apk`), built and published by
  `.github/workflows/apk.yml`. Never put the server's IP or port in an app. Build only when asked.
- **Locally:** launch configs `indie-api` (5091), `indie-web` (5231) and `indie-admin` (5232).
# indie77
# indie77
# indie77
