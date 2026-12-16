#!/usr/bin/env bash
# Renders scripts/category-icons.html into src/assets/lobby/categories/<icon>.png
# (256 x 256, transparent). Needs the dev server running and Google Chrome.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
BASE="${BASE:-http://localhost:5173}"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for icon in ${@:-mines instant}; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
    --window-size=256,256 --user-data-dir="$TMP/profile" --screenshot="$TMP/$icon.png" \
    "$BASE/scripts/category-icons.html?icon=$icon" >/dev/null 2>&1
  cp "$TMP/$icon.png" "src/assets/lobby/categories/$icon.png"
  echo "rendered src/assets/lobby/categories/$icon.png"
done
