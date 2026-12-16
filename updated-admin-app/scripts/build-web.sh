#!/usr/bin/env bash
# Builds the player site for the app, pointed at $LOGO_API_ORIGIN, into ./www.
# The site's code stays in ../updated-frontend and is never changed: each build
# copies it into ./.site (with its own packages) and builds that copy.
set -euo pipefail
source "$(dirname "$0")/env.sh"
WORK="$APP_DIR/.site"
echo "Copying the player site from $SITE_DIR"
mkdir -p "$WORK"
rsync -a --delete --exclude node_modules --exclude dist --exclude .DS_Store --exclude '.env*.local' "$SITE_DIR/" "$WORK/"
cd "$WORK"
# Install the site's packages once, and again whenever its lock file changes.
LOCK_SUM="$(shasum package-lock.json | cut -d' ' -f1)"
if [ ! -d node_modules ] || [ "$(cat node_modules/.lock-sum 2>/dev/null)" != "$LOCK_SUM" ]; then
  echo "Installing the site's packages"
  npm ci --no-audit --no-fund --loglevel error
  echo "$LOCK_SUM" > node_modules/.lock-sum
fi
echo "Building the site"
# The update check (src/app/AppUpdate.jsx in the site): where to look for a newer APK, and
# which file of the release is this app.
# VITE_APP_CODE / VITE_APP_NAME: this build's version, so a site updated inside the app knows
# which version it is (the APK's own number stays that of the APK).
VERSION_CODE="${VERSION_CODE:-$(( $(date +%s) / 60 ))}"
VERSION_NAME="${VERSION_NAME:-$(date +%Y.%m.%d-%H%M)}"
export VERSION_CODE VERSION_NAME
VITE_APP_CODE="$VERSION_CODE" VITE_APP_NAME="$VERSION_NAME" \
VITE_UPDATE_FEED="${UPDATE_FEED:-}" VITE_UPDATE_ASSET="${DOMAIN:-app}-${ROLE:-app}.apk" \
  VITE_API_ORIGIN="$LOGO_API_ORIGIN" VITE_BRAND="${BRAND:-}" npx vite build --outDir "$APP_DIR/www" --emptyOutDir --logLevel warn
node "$APP_DIR/scripts/write-config.js"
