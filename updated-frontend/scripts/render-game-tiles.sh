#!/usr/bin/env bash
# Writes WebP (needs cwebp: brew install webp), a third the size of the old JPEGs.
# Renders the lobby tiles drawn in scripts/game-tiles.html (the newer card
# tables, Banker's Deal, Goal and the arcade games) into
# src/assets/lobby/covers at 666 x 900.
# Needs the dev server running and Google Chrome.
# Usage: scripts/render-game-tiles.sh [game ...]
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://localhost:5173}"
OUT=src/assets/lobby/covers
# game key -> output file
declare -a GAMES=("lucky7:table-lucky7" "updown7:table-updown7" "aaa:table-aaa" "redblack:table-redblack" "muflis:table-muflis" "bankersdeal:bankersdeal" "goal:goal"
  "colorpredict:colorpredict" "instantlotto:instantlotto" "quick3d:quick3d" "bingostar:bingostar" "thimbles:thimbles" "fouraces:fouraces"
  "coinflip:coinflip" "redqueen:redqueen" "turbomines:turbomines" "cricketmines:cricketmines" "twentyone:twentyone"
  "mines:mines" "findthestone:findthestone" "moreorless:moreorless" "keno:keno")
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for entry in "${GAMES[@]}"; do
  game="${entry%%:*}"
  file="${entry##*:}"
  if [ $# -gt 0 ] && [[ ! " $* " =~ " $game " ]]; then continue; fi
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size=666,900 --virtual-time-budget=6000 \
    --user-data-dir="$TMP/profile" --screenshot="$TMP/$game.png" \
    "$BASE/scripts/game-tiles.html?game=$game" >/dev/null 2>&1
  sips -z 900 666 "$TMP/$game.png" --out "$TMP/$game-900.png" >/dev/null
  cwebp -quiet -q 85 -m 6 "$TMP/$game-900.png" -o "$OUT/$file.webp"
  echo "rendered $OUT/$file.webp"
done
