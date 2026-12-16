#!/usr/bin/env bash
# Removes other clients' pictures from this repo's copy of the main code, so the repo carries
# only this client's own logos and game banners. sync-site.sh runs it after every copy.
# The builds never shipped these files (scripts/vite-brand-assets.js already drops them),
# so the sites come out the same; the repo is just smaller.
#
#   public/brand/*                        only <PREFIX>-* (this client's logo, icon and mark)
#   src/assets/lobby/covers-*/            other clients' wide game banners (this client uses covers/, kept)
#   src/assets/auth/<other client>-*      another client's sign-in art
#   src/assets/banners/                   old home banners nothing uses (the home banners
#                                         are uploaded in the admin and stored in S3)
#   updated-backend/public/uploads/*      pictures uploaded on a developer's machine
#
# Prints what it removed. Usage: scripts/trim-client-assets.sh [--dry-run]
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
THEME="indie"        # the brand's "theme" (updated-app/app.env BRAND)
PREFIX="indie"         # the start of this client's file names in public/brand
DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1

gone=0
drop() {
  gone=$((gone + 1))
  if [ "$DRY" = 1 ]; then echo "would remove ${1#"$HERE"/}"; else rm -rf "$1"; fi
}

for site in updated-frontend updated-admin; do
  dir="$HERE/$site/public/brand"
  [ -d "$dir" ] || continue
  for f in "$dir"/*; do
    [ -e "$f" ] || continue
    case "$(basename "$f")" in "$PREFIX"-*) ;; *) drop "$f" ;; esac
  done
done

lobby="$HERE/updated-frontend/src/assets/lobby"
# This client has no banner set: its lobby shows the games' own portrait art (covers/), so all of that stays.
[ -n "$(ls "$lobby/covers" 2>/dev/null)" ] || { echo "No pictures in $lobby/covers: stopping"; exit 1; }
for d in "$lobby"/covers-*; do
  [ -d "$d" ] || continue
  [ "$(basename "$d")" = "covers-$THEME" ] || drop "$d"
done
for f in "$lobby"/covers/*; do
  [ -e "$f" ] || continue
  id="$(basename "$f")"; id="${id%.*}"
  [ -f "$lobby/covers-$THEME/$id.svg" ] && drop "$f"
done

for f in "$HERE"/updated-frontend/src/assets/auth/*; do
  [ -e "$f" ] || continue
  case "$(basename "$f")" in "$THEME"-* | "$PREFIX"-*) ;; fairplay-* | onexbt-* | reddyanna-* | royalwin-* | hyper*-* | saffron*-*) drop "$f" ;; esac
done
[ -d "$HERE/updated-frontend/src/assets/banners" ] && drop "$HERE/updated-frontend/src/assets/banners"

for f in "$HERE"/updated-backend/public/uploads/*; do
  [ -e "$f" ] || continue
  drop "$f"
done

grep -q KNOWN_CLIENTS "$HERE/updated-frontend/scripts/vite-brand-assets.js" ||
  echo "WARNING: updated-frontend/scripts/vite-brand-assets.js has no KNOWN_CLIENTS list; the build needs it once other clients' banner folders are gone"
echo "trim: $gone removed$([ "$DRY" = 1 ] && echo ' (dry run)')"
