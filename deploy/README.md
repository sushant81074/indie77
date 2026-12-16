# Production deploys (indie.club)

**Not set up yet** (LAUNCH-PREP.md). Below, `indie.club`, `indie` and the storage names are filled in on launch day.

Production pulls from this repo: **a push to `main` goes live within about two minutes.**

- **What runs it:** on the production server, `client-deploy@indie.timer` checks `main` every minute (`/usr/local/sbin/client-deploy`, from `ops/provision/client-deploy.sh` in the workspace).
- **Access:** the server reads this repo with a read-only deploy key. Nothing in GitHub can reach the server.
- **What it deploys:** only the parts whose files changed.

  | Changed | Deployed to |
  |---|---|
  | `updated-backend/` | the API (`api.indie.club`) |
  | `updated-frontend/` or `updated-app/app.env` | the player site (`indie.club`) |
  | `updated-admin/` or `updated-admin-app/app.env` | the admin panel (`admin.indie.club`) |

- **Building:** the sites are built on the server against `https://api.indie.club`, with the brand from the app's `app.env`.
- **Safety:** the API is health-checked after the reload, and the previous code is put back if it doesn't answer. Sites are swapped in whole.
- **Not in the repo:** the server's `.env` (secrets) is never in the repo and is never touched by a deploy.
- **Images:** every upload (payment QR codes, deposit proofs, profile pictures, home banners) goes to S3, bucket `indie-app-updates-<account>`, folder `uploads/`, served at `https://<distribution>.cloudfront.net/uploads/...`. The server writes there through its AWS role (`site-uploads` policy, `uploads/*` only); the `UPLOADS_*` lines are in the server's `.env`. Banners are managed in the admin: Player site → Banners.

## Day to day
1. Change the main code (`../updated-frontend`, `../updated-admin`, `../updated-backend`).
2. Run `scripts/sync-site.sh` to bring it into this repo.
3. Review it with `git diff`.
4. Commit and push `main`.

## On the server
```bash
sudo client-deploy indie --status                         # what is live, and the last run
sudo journalctl -u client-deploy@indie -n 100 --no-pager  # deploy log
sudo systemctl start client-deploy@indie                  # deploy now instead of waiting
sudo client-deploy indie --force                          # rebuild and redeploy everything
```

## The apps (auto-update)
APKs are built from `updated-app` and `updated-admin-app`. They load the site from the phone, so a deploy updates the website and the API, not the apps already installed.

- **Builds:** `.github/workflows/apk.yml` builds and signs both apps on every push to `main` that touches the sites or wrappers. It also runs from Actions → "Client APKs" → Run workflow.
- **Publishing:** it publishes them to `https://<distribution>.cloudfront.net/indie/update.json`. That is the client's own storage in the client's AWS account: bucket `indie-app-updates-<account>` (eu-west-2) and CloudFront `<distribution id>`. Installed apps show an **Update** button:
  - a site-only change updates inside the app in seconds;
  - a native change installs the new APK from inside the app.
- **AWS access:** no keys. GitHub signs in as role `github-indie-app-updates`, which trusts only this repo's `main` and may only write `indie/*` and refresh that distribution.
- **Secrets it needs:** `CLIENT_KEYSTORE_BASE64` and `CLIENT_KEYSTORE_PASSWORD`.
