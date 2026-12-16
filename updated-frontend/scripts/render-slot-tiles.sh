#!/usr/bin/env bash
# Writes WebP (needs cwebp: brew install webp), a third the size of the old JPEGs.
# Renders the lobby tiles drawn in scripts/slot-tiles.jsx (the slot machines,
# Nova Plinko, Market Rush) into src/assets/lobby/covers at 666 x 900, and the
# Slots category icon into src/assets/lobby/categories/slots.png.
# Needs the dev server running and Google Chrome.
# Usage: scripts/render-slot-tiles.sh [game ...]
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://localhost:5173}"
OUT=src/assets/lobby/covers
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for game in hollowmanor blastshaft bayoubounty marshdecoy graveshift coldcontract contrabandcheck rumrunners ironcrawler outlawridge boomtownmarshal lockdownyard riotamp mudcatrun catacombkeys megamunch coincloudburst lodgehappyhour deeptorpedo heartbreakhavoc oddityshow staticward monsooncellblock tunnelbreakout lastmilerow boltcastle flaresevens cloverpyre crimsoncourt rubythrone dragongate frostfiresevens bamboobank beckoningcats duskwolf tripleblaze sparklersky prosperityspiral thunderclap safecracker carnivalheat overloadcircuit hexhat jadeelders northstar charmcauldron ironvow pumpkinpatch canyonstampede velvetbull bisoncoinrush sunfirepharaoh savannacoins goldenmane winterhowl starvault novaplinko marketrush carrierace snakesladderslive ludolive rummylive teenpattilive colourclash pokerlive chemmy baccaratlive callbreak rummytour blackjacktable carrom dealer-threecard dealer-uth dealer-casinoholdem dealer-caribbean dealer-letitride dealer-war dealer-paigow straightrummy ginrummy canasta handfoot klondike freecell spider twintiles cribbage crazyeights gofish oldmaid hearts spades euchre whist sergeantmajor pinochle ddpinochle bridge sheepshead twentynine; do
  if [ $# -gt 0 ] && [[ ! " $* " =~ " $game " ]]; then continue; fi
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size=666,900 --virtual-time-budget=8000 \
    --user-data-dir="$TMP/profile" --screenshot="$TMP/$game.png" \
    "$BASE/scripts/slot-tiles.html?game=$game" >/dev/null 2>&1
  sips -z 900 666 "$TMP/$game.png" --out "$TMP/$game-900.png" >/dev/null
  cwebp -quiet -q 85 -m 6 "$TMP/$game-900.png" -o "$OUT/$game.webp"
  echo "rendered $OUT/$game.webp"
done
if [ $# -eq 0 ] || [[ " $* " =~ " icon " ]]; then
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size=256,256 --virtual-time-budget=8000 --user-data-dir="$TMP/profile" --screenshot="$TMP/slots.png" \
    "$BASE/scripts/slot-tiles.html?icon=slots" >/dev/null 2>&1
  cp "$TMP/slots.png" src/assets/lobby/categories/slots.png
  echo "rendered src/assets/lobby/categories/slots.png"
fi
# The card-game category icons.
for kind in rummy solo classics tricks; do
  if [ $# -gt 0 ] && [[ ! " $* " =~ " icon-$kind " ]]; then continue; fi
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size=256,256 --virtual-time-budget=8000 --user-data-dir="$TMP/profile" --screenshot="$TMP/cards-$kind.png" \
    "$BASE/scripts/slot-tiles.html?icon=$kind" >/dev/null 2>&1
  cp "$TMP/cards-$kind.png" "src/assets/lobby/categories/cards-$kind.png"
  echo "rendered src/assets/lobby/categories/cards-$kind.png"
done
