# Launch prep: Indie77 (prepared 16 Dec 2026, NOT deployed)

A copy of the Saffron folder with a new look: one player site, one admin, one backend (single panel). It follows the
standard in `../ops/CLIENT-LAUNCH.md`.

**Name and logo: INDIE77** (user, 16 Dec). The logo is our own drawing: `brand/make-logo.mjs` makes all four files.
**Placeholders until the client sends theirs:** the domain `indie.club` (not registered, not ours) and the app IDs
`com.indie.player` / `com.indie.admin`. This folder is **not a git repo yet** and has no remote. Nothing is deployed.

## 1. What's needed before launch day

| # | What | From | Used for |
|---|---|---|---|
| 1 | **Domain**, and a sign-in to the registrar that holds it | client | everything; replaces `indie.club` |
| 2 | ~~Brand name~~ Indie77. Still needed: the short **code** (2-29 lowercase letters, digits or dashes) | client | app names, `app.env`, provisioning |
| 3 | ~~Logo~~ INDIE77, done. Only if the client wants another: one for dark bars, one for light bars, an icon (512 px) | client | `public/brand/indie-{logo,logo-light,icon,mark}.png` in both sites |
| 4 | **App IDs**: final before the first app release; they can never change once players install the app | user | `app.env`, `capacitor.config.json` |
| 5 | **Server** (Ubuntu EC2, 2 GB RAM or more, 30 GB disk), its **pem** and **IP** | user / client | deploy |
| 6 | **AWS console** signed in, account verified | client | app updates, uploads, CloudFront |
| 7 | **Cloudflare** account for the domain | client | DNS, TLS, firewall |
| 8 | **Firebase** project on Blaze, Phone sign-in on | client | sign-up and login codes |
| 9 | **GitHub repo** (private, new) | user's OK | deploys and the app pipeline |
| 10 | **Owner admin email**, **help WhatsApp**, payment limits and account | client | admin first steps |

## 2. Already done here

- **Player site:** theme and layout `indie` (black and gold, phone first), every game, live cricket, Virtual Cricket,
  Fantasy, wallet, promotions, the sign-in and register pages, light and dark mode.
- **Phone view / full screen** switch on wide screens (`README.md`). It shows the site in a frame on its own address,
  so **never add `X-Frame-Options: DENY` or a `frame-ancestors 'none'` rule** to the player site (nginx or
  Cloudflare). `SAMEORIGIN` / `'self'` is fine. Our nginx templates set neither.
- **Admin:** the same panel in the same colours, on phones, tablets, laptops and wide screens.
- **Backend:** the same code as Saffron's plus the `indie` theme in `src/core/casino-themes.json`.
- Both `app.env`, both `capacitor.config.json`, `apk.yml`, `scripts/` and the readmes say Indie. What waits for the
  client's accounts says `SET_ME`; the workflow stops until it is filled.
- **Control panel:** the theme is in the main code (not committed yet). Before launch, commit it and redeploy the control
  panel (`updated-superadmin`), or its Brand tab won't list Indie. The sites don't need that: their brand is built in.
- Local preview: `indie-api` (5091), `indie-web` (5231), `indie-admin` (5232); sports needs a sportsbook on 4231 with
  `PLATFORM_URL=http://127.0.0.1:5091`.

## 3. Launch day, in order

Replace `indie.club`, `indie`, `<account>` etc. Back up the server `.env` before any edit (`.env.bak-<date>-<what>`).

1. **Brand.** `updated-app/app.env` and `updated-admin-app/app.env`: `DOMAIN`, `APP_ID`, `APP_NAME`, `APK_NAME`, the BRAND `name`/`short_name`/`domain`, logos (`logo_url`, `favicon_url`; files in `updated-frontend/public/brand` and `updated-admin/public/brand`). `README.md` and `deploy/README.md`: the domain and code.
2. **GitHub repo** (after the user's OK): `git init`, create a private repo, commit, push `main`. The first push runs the APK workflow, which stops at "Check settings" until step 6.
3. **AWS (client account, console):**
   - S3 bucket `indie-app-updates-<account>` (eu-west-2, private, public access blocked).
   - CloudFront in front of it: OAC, Managed-CachingOptimized, Managed-CORS-With-Preflight; bucket policy lets only that distribution read.
   - GitHub OIDC provider `token.actions.githubusercontent.com` (audience `sts.amazonaws.com`).
   - Role `github-indie-app-updates`: trust `repo:sushant81074/<repo>:ref:refs/heads/main` **and** the ID form `repo:sushant81074@128797349/<repo>@<repo id>:ref:refs/heads/main` (repo id from the repo page's `octolytics-dimension-repository_id`); inline policy: `s3:PutObject` + `s3:GetObject` on `<bucket>/indie/*`, `cloudfront:CreateInvalidation` on the distribution.
   - Server role (instance profile) with `s3:PutObject` + `s3:DeleteObject` on `<bucket>/uploads/*`, attached to the EC2 instance.
   - Grow the disk to 30 GB if it's 8 GB.
4. **Server + control panel:**
   - `ops/provision/prepare-server.sh ubuntu@<ip> --ssh-key <pem>`.
   - Control panel (super admin) → Clients → Add client: code `indie`, Games, API origin `https://api.indie.club`. Copy the platform key (shown once).
   - `node ops/provision/provision.js --code indie --product games --player-domain indie.club --admin-domain admin.indie.club --api-domain api.indie.club --platform-key '<key>' --edge cloudflare --www --mongo-replset rs0 --brand-from indie --app-name '<Name>' --admin-email <owner email>`.
   - `ops/out/indie/build-sites.sh`, then `ops/out/indie/apply.sh ubuntu@<ip>` (dry run), then `--yes --seed`.
   - `ops/provision/install-client-deploy.sh ubuntu@<ip> --code indie --repo git@github.com:sushant81074/<repo>.git --api-origin https://api.indie.club --player-domain indie.club --api-port <port from CHECKLIST> --app-user cl-indie --process indie-api`; add the printed key as a read-only deploy key; `systemctl enable --now client-deploy@indie.timer`.
5. **Cloudflare:** add the zone, switch nameservers at the registrar, A records (proxied) for `indie.club`, `www`, `admin`, `api`. Origin CA certificate from the server's CSR → `/etc/ssl/clients/indie.crt`; SSL **Full (strict)**; "Block empty user agent" rule; login/OTP rate limit. `ops/provision/cloudflare-ranges.sh` on the server (443 from Cloudflare only). **Speed** (`ops/CLIENT-LAUNCH.md` §3): the Cache Rule "Sites at the edge" for `indie.club`, `www`, `admin`, not `/api/`, `/socket.io/`, `/sports-socket/`, `/uploads/` or `/playcards/`; Browser Cache TTL "Respect Existing Headers"; Smart Tiered Cache; HTTP/3; Early Hints; Rocket Loader off. CloudFront for uploads: PriceClass_200, so India's edges are used.
6. **Pipeline:** fill the `SET_ME` values in `.github/workflows/apk.yml` (`https://api.indie.club`, bucket, CloudFront domain + ID, role ARN, folder `indie`, alias `indie`). Make the release key:
   ```bash
   mkdir -p signing-keys/indie && cd signing-keys/indie
   P=$(openssl rand -base64 24 | tr -d '/+=') ; printf 'storePassword=%s\nkeyPassword=%s\nkeyAlias=indie\n' "$P" "$P" > keystore.properties; chmod 600 keystore.properties; cp keystore.properties keystore.properties.backup; chmod 400 keystore.properties.backup
   keytool -genkeypair -keystore indie-release.jks -storetype PKCS12 -alias indie -keyalg RSA -keysize 4096 -validity 36500 -storepass "$P" -keypass "$P" -dname "CN=indie.club"
   base64 -i indie-release.jks | tr -d '\n' > github-secret-CLIENT_KEYSTORE_BASE64.txt; printf %s "$P" > github-secret-CLIENT_KEYSTORE_PASSWORD.txt; unset P
   ```
   The user adds `CLIENT_KEYSTORE_BASE64` and `CLIENT_KEYSTORE_PASSWORD` (repo → Settings → Secrets → Actions). Back the key up: a lost key means every player reinstalls. Set `UPDATE_FEED` isn't needed in `app.env`: the workflow passes it.
7. **Server `.env`** (backup first): `UPLOADS_S3_BUCKET`, `UPLOADS_S3_REGION=eu-west-2`, `UPLOADS_S3_PREFIX=uploads`, `UPLOADS_PUBLIC_URL=https://<distribution>.cloudfront.net`; `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_APP_ID`. Firebase: authorised domains `indie.club` (and `localhost`), SMS region India only, budget alerts. Sports: tenant `indie` on the sportsbook (as 11xbet / reddyanna77). Live cricket, **after the pages are up**: `PATCH /provider/tenants/indie {"live_enabled": true, "live_sports": ["CRICKET"]}` (`x-provider-key`, `x-actor-name`). Always through this call, never by editing the database: the running service keeps the switch in memory and would push no prices. Football and tennis stay off until the user's LOGO test; then also change the `notice` line in both `app.env` BRANDs.
8. **Checks:** `https://api.indie.club/healthz`; `/api/v1/common/site` shows `phone_verify.provider: "firebase"`; the sites load through Cloudflare; a QR upload lands on CloudFront; the first pipeline run publishes `<CDN>/indie/update.json` and the share links; the APKs are signed with the new key, pages on `https://indie.club`, **no server IP** anywhere; real-phone sign-up on the site and in the app; control panel *Check* shows Live; backups timer on.
9. **Admin first steps** (`../ops/CLIENT-LAUNCH.md` §7): payment limits, payment account + QR (active, default), help WhatsApp, banners, commissions.
10. Update `../HANDOVER.md` §9 and `../ROADMAP.md`.
