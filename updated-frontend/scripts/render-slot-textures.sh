#!/usr/bin/env bash
# Slots V2: renders each machine's symbols (scripts/slot-textures.jsx) into a
# transparent WebP sheet at src/assets/slots-v2/<game>/symbols.webp, and the
# frame map into src/assets/slots-v2/<game>/assets_v2.json. A designer's own
# textures can replace the sheet later under the same names (SLOTS-V2-PLAN.md).
# Needs the dev server running, Google Chrome and cwebp.
# Usage: BASE=http://localhost:5173 scripts/render-slot-textures.sh [game ...]
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://localhost:5173}"
CELL="${CELL:-320}"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
dump() {
  "$CHROME" --headless=new --disable-gpu --virtual-time-budget=8000 --user-data-dir="$TMP/profile" \
    --dump-dom "$1" 2>/dev/null | sed -n 's:.*<pre id="meta"[^>]*>\(.*\)</pre>.*:\1:p' | sed 's/&quot;/"/g;s/&amp;/\&/g'
}
if [ $# -gt 0 ]; then games="$*"; else
  games=$(dump "$BASE/scripts/slot-textures.html?list=1" | python3 -c 'import json,sys; print(" ".join(json.load(sys.stdin)))')
fi
for game in $games; do
  url="$BASE/scripts/slot-textures.html?game=$game&cell=$CELL"
  meta=$(dump "$url")
  [ -n "$meta" ] || { echo "no symbols for $game" >&2; continue; }
  size=$(printf '%s' "$meta" | python3 -c 'import json,sys; m=json.load(sys.stdin); print(str(m["width"]) + "," + str(m["height"]))')
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size="$size" --virtual-time-budget=8000 --user-data-dir="$TMP/profile" \
    --screenshot="$TMP/$game.png" "$url" >/dev/null 2>&1
  out="src/assets/slots-v2/$game"
  mkdir -p "$out"
  cwebp -quiet -q 86 -alpha_q 90 -m 6 "$TMP/$game.png" -o "$out/symbols.webp"
  printf '%s' "$meta" | python3 -c '
import json, sys
m = json.load(sys.stdin)
pack = {"version": 2, "game": m["game"], "symbols": {"sheet": "symbols.webp", "cell": m["cell"], "cols": m["cols"], "rows": m["rows"], "frames": m["frames"]}}
try:  # keep the texture list of a supplied pack across re-renders
    old = json.load(open(sys.argv[1]))
    for key in ("note", "textures"):
        if key in old:
            pack[key] = old[key]
except (OSError, ValueError):
    pass
json.dump(pack, open(sys.argv[1], "w"), indent=2)
open(sys.argv[1], "a").write("\n")' "$out/assets_v2.json"
  echo "rendered $out ($(du -k "$out/symbols.webp" | cut -f1) KB)"
done
