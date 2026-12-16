#!/usr/bin/env bash
# Writes WebP (needs cwebp: brew install webp), a third the size of the old JPEGs.
# Renders the crash game lobby tiles from scripts/crash-tiles.html (the
# games' own scenes) into src/assets/lobby/covers/<game>.webp at 666 x 900.
# Needs the dev server running (npm run dev, or ./start-all.sh in the backend)
# and Google Chrome. Usage: scripts/render-crash-tiles.sh [game ...]
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://localhost:5173}"
OUT=src/assets/lobby/covers
GAMES=("${@:-jetx footballx aviatorx blastoff crashroyale aviator5x rider cricketx balloonx}")
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for game in ${GAMES[@]}; do
  # Drawn at 2x, then scaled down for clean edges.
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size=666,900 --virtual-time-budget=12000 \
    --user-data-dir="$TMP/profile" --screenshot="$TMP/$game.png" \
    "$BASE/scripts/crash-tiles.html?game=$game" >/dev/null 2>&1
  sips -z 900 666 "$TMP/$game.png" --out "$TMP/$game-900.png" >/dev/null
  cwebp -quiet -q 85 -m 6 "$TMP/$game-900.png" -o "$OUT/$game.webp"
  echo "rendered $OUT/$game.webp"
done
