#!/usr/bin/env bash
# Writes WebP (needs cwebp: brew install webp), a third the size of the old JPEGs.
# Renders the chess lobby tiles (scripts/chess-tiles.html) into
# src/assets/lobby/covers/<game>.webp at 666 x 900, and the Chess category icon
# into src/assets/lobby/categories/chess.png at 256 x 256. Needs Google Chrome.
# Usage: scripts/render-chess-tiles.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PAGE="file://$PWD/scripts/chess-tiles.html"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
shot() {
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --allow-file-access-from-files \
    --default-background-color=00000000 --window-size="$2" --virtual-time-budget=4000 \
    --user-data-dir="$TMP/profile" --screenshot="$TMP/$1.png" "$PAGE?$3" >/dev/null 2>&1
}
for game in chess chess960 threecheck kingofthehill atomic crazyhouse antichess horde racingkings; do
  shot "$game" 666,900 "game=$game"
  sips -z 900 666 "$TMP/$game.png" --out "$TMP/$game-900.png" >/dev/null
  cwebp -quiet -q 85 -m 6 "$TMP/$game-900.png" -o "src/assets/lobby/covers/$game.webp"
  echo "rendered src/assets/lobby/covers/$game.webp"
done
shot icon 256,256 "icon=1"
sips -z 256 256 "$TMP/icon.png" --out src/assets/lobby/categories/chess.png >/dev/null
echo "rendered src/assets/lobby/categories/chess.png"
