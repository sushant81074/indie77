#!/usr/bin/env bash
# Starts the whole platform locally with test accounts:
#   API (local test server)  http://localhost:5055   own MongoDB in .local-data, OTP 123456
#   Player site              http://localhost:5175
#   Admin panel              http://localhost:5174
# then prints the player and admin logins. Ctrl+C stops all three.
#
#   ./start-all.sh            start (first run creates the test accounts)
#   ./start-all.sh --reset    wipe the local data and create new accounts
#
# The player site and admin panel are expected next to this folder
# (../updated-frontend, ../updated-admin); set WEB_DIR / ADMIN_DIR to override.
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEB_DIR="${WEB_DIR:-$BACKEND_DIR/../updated-frontend}"
ADMIN_DIR="${ADMIN_DIR:-$BACKEND_DIR/../updated-admin}"
ACCOUNTS_FILE="$BACKEND_DIR/LOCAL-TEST-ACCOUNTS.md"
API_PORT=5055
DB_PORT=27030
WEB_PORT=5175
ADMIN_PORT=5174
START_TIMEOUT=120

RESET=""
for arg in "$@"; do
  case "$arg" in
    --reset) RESET="--reset" ;;
    -h | --help)
      sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (use --reset or --help)" >&2
      exit 1
      ;;
  esac
done

bold=$(printf '\033[1m'); dim=$(printf '\033[2m'); green=$(printf '\033[32m'); red=$(printf '\033[31m'); reset=$(printf '\033[0m')
fail() {
  echo "${red}✗ $*${reset}" >&2
  exit 1
}

# ---- checks ----
command -v node >/dev/null || fail "Node.js is not installed (needs 18 or newer)."
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ] || fail "Node.js $(node -v) is too old; install 18 or newer."
for dir in "$WEB_DIR" "$ADMIN_DIR"; do
  [ -f "$dir/package.json" ] || fail "Can't find $dir (set WEB_DIR / ADMIN_DIR)."
done
WEB_DIR="$(cd "$WEB_DIR" && pwd)"
ADMIN_DIR="$(cd "$ADMIN_DIR" && pwd)"

busy=""
lsof_args=""
for port in $API_PORT $DB_PORT $WEB_PORT $ADMIN_PORT; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    busy="$busy $port"
    lsof_args="$lsof_args -iTCP:$port"
  fi
done
if [ -n "$busy" ]; then
  fail "Port(s)$busy already in use: something (maybe an earlier run) is still running.
  Stop it first, e.g.: kill \$(lsof -t$lsof_args -sTCP:LISTEN)"
fi

for dir in "$BACKEND_DIR" "$WEB_DIR" "$ADMIN_DIR"; do
  if [ ! -d "$dir/node_modules" ]; then
    echo "${dim}Installing packages in $(basename "$dir")…${reset}"
    npm --prefix "$dir" install --no-audit --no-fund
  fi
done

# ---- run ----
# Every process started here shares this script's process group, so Ctrl+C
# (or any failure) stops them all.
stopping=""
cleanup() {
  [ -n "$stopping" ] && return
  stopping=1
  trap - INT TERM EXIT
  echo
  echo "${dim}Stopping API, player site and admin panel…${reset}"
  # Signal the whole group but not this script, then let them finish.
  trap '' TERM
  kill -TERM 0 2>/dev/null || true
  wait 2>/dev/null || true
  echo "${dim}Stopped.${reset}"
  exit 0
}
trap cleanup INT TERM EXIT

# Prefixes each output line with the service name.
label() { awk -v tag="$1" '{ print tag " " $0; fflush() }'; }

wait_for_port() {
  local port=$1 name=$2 waited=0
  until curl -s -o /dev/null "http://localhost:$port/"; do
    sleep 1
    waited=$((waited + 1))
    [ "$waited" -lt "$START_TIMEOUT" ] || fail "$name didn't start on port $port within ${START_TIMEOUT}s (see the [${name}] lines above)."
  done
}

echo "${bold}Starting the API…${reset}"
(cd "$BACKEND_DIR" && exec node scripts/local-server.js $RESET) 2>&1 | label "${dim}[api]${reset}  " &
wait_for_port $API_PORT api

echo "${bold}Starting the player site and admin panel…${reset}"
# Both talk to the API started above, whatever their .env files point at
# (e.g. .env.development.local aimed at a hosted test server): the logins
# printed below exist only in this API's database.
export VITE_API_ORIGIN="http://localhost:$API_PORT"
(cd "$WEB_DIR" && exec npx vite --port $WEB_PORT --strictPort) 2>&1 | label "${dim}[web]${reset}  " &
(cd "$ADMIN_DIR" && exec npx vite --port $ADMIN_PORT --strictPort) 2>&1 | label "${dim}[admin]${reset}" &
wait_for_port $WEB_PORT web
wait_for_port $ADMIN_PORT admin

# Logins from the accounts file the API writes on its first run.
account() { awk -F'`' -v who="$1" '$0 ~ "^\\| " who { print $2 "\t" $4; exit }' "$ACCOUNTS_FILE" 2>/dev/null; }
IFS=$'\t' read -r PLAYER_LOGIN PLAYER_PASSWORD <<<"$(account Player)" || true
IFS=$'\t' read -r ADMIN_LOGIN ADMIN_PASSWORD <<<"$(account Admin)" || true

cat <<EOF

${green}${bold}✓ Everything is running${reset}

  ${bold}Player site${reset}   http://localhost:$WEB_PORT
                mobile   ${PLAYER_LOGIN:-?}
                password ${PLAYER_PASSWORD:-?}
  ${bold}Admin panel${reset}   http://localhost:$ADMIN_PORT
                email    ${ADMIN_LOGIN:-?}
                password ${ADMIN_PASSWORD:-?}
  ${bold}API${reset}           http://localhost:$API_PORT/api/v1

  OTP codes (sign-up, password reset) are always ${bold}123456${reset}.
  Local test data only: the database in .env is never touched.
  ${dim}Logins are also in $ACCOUNTS_FILE; ./start-all.sh --reset makes new ones.${reset}

  Press ${bold}Ctrl+C${reset} to stop everything.

EOF

wait
