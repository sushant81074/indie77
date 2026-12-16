#!/usr/bin/env bash
# Copies the current main code (../updated-frontend, ../updated-admin, ../updated-backend next to
# this repo, on the developer's Mac) into this repo's own copies. CI builds the APKs from the two
# sites; production (London) deploys all three from this repo's main branch (deploy/README.md).
# Takes the files git would see there (tracked + new, not ignored), never .env files or
# node_modules, then drops other clients' pictures (scripts/trim-client-assets.sh). Review with `git status` / `git diff`, then commit and push to release.
#
# One part only:  APPS="updated-frontend updated-admin" scripts/sync-site.sh
# This client is a single panel: the backend is never taken from a multi-panel checkout.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
MAIN="$(cd "$HERE/.." && pwd)"
# The indie layout was written in this repo. Until the main code has it, a copy would delete it.
grep -q '"indie"' "$MAIN/updated-frontend/src/config/casino-skins.js" && [ -f "$MAIN/updated-frontend/src/app/view/phone-view.js" ] ||
  { echo "The main code has no indie layout yet: bring it there first (README.md). Nothing copied."; exit 1; }
# This client's own versions of shared files (tab title and icon, a cover without the LOGO wording): put back after the copy.
KEEP="updated-frontend/index.html updated-admin/index.html updated-frontend/src/assets/lobby/covers/cricketx.webp"
kept="$(mktemp -d)"
for f in $KEEP; do mkdir -p "$kept/$(dirname "$f")"; cp "$HERE/$f" "$kept/$f"; done
for app in ${APPS:-updated-frontend updated-admin updated-backend}; do
  src="$MAIN/$app"
  [ -d "$src/.git" ] || { echo "No $src (a git checkout of the main $app)"; exit 1; }
  [ "$(git -C "$src" branch --show-current)" != multi-panel ] ||
    { echo "$src is on the multi-panel branch; this client is a single panel. Check out main there, or leave it out with APPS=..."; exit 1; }
  list="$(mktemp)"
  # Files that exist now (git still lists a deleted file until the deletion is committed).
  (cd "$src" && git ls-files -co --exclude-standard | grep -vE '(^|/)\.DS_Store$|^\.env|^\.claude/|(^|/)LOCAL-[^/]*\.md$|(^|/)SERVER-TEST-ACCOUNTS\.md$|(^|/)\.local-data' | while read -r f; do [ -f "$f" ] && printf '%s\n' "$f"; done > "$list")
  # Remove files that are gone from the main code, keep this copy's ignored build folders.
  mkdir -p "$HERE/$app"
  (cd "$HERE/$app" && git ls-files) | while read -r f; do grep -qxF "$f" "$list" || rm -f "$HERE/$app/$f"; done
  (cd "$src" && tar cf - -T "$list") | (cd "$HERE/$app" && tar xf -)
  rm -f "$list"
  echo "$app: $(cd "$HERE" && git status --short -- "$app" | wc -l | tr -d ' ') files changed"
done
for f in $KEEP; do cp "$kept/$f" "$HERE/$f"; done
rm -rf "$kept"
# Keep only this client's own pictures (other clients' logos and banners come with the main code).
"$HERE/scripts/trim-client-assets.sh"
