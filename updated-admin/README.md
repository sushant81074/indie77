# Games admin panel

React 18 + Vite app for running the games platform: approve deposits and withdrawals, manage players and wallets, watch live rounds and override results, and configure games, payments and referral commission. It uses only the backend's admin APIs (`/api/v1/admin/*` and each game's `/<game>/admin/*`).

## Run

```bash
npm install
npm run dev
```

The dev server runs on http://localhost:5174. `.env.development.local` points it at the local test API (`npm run local` in the backend, http://localhost:5055), whose admin login is in the backend's `LOCAL-TEST-ACCOUNTS.md`. Without that file the API defaults to the production origin in `src/config/env.js`; override it with:

```
VITE_API_ORIGIN=https://api.example.com
```

The API must allow the panel's origin in `CORS_ORIGINS`.

## Build and host

```bash
npm run build
```

`dist/` uses relative paths, so it can be served from any folder. To serve it from the backend at `/admin`, copy `dist/` to the backend's `admin/` folder (or point `ADMIN_APP_DIR` at it).

## Screens

| Section | Screen | What it does |
| --- | --- | --- |
| Overview | Dashboard | Players, bets, pending money, deposit/withdrawal totals, house profit by day (per game, date range, table view), bets by game |
| Money | Deposit requests | Pending / approved / rejected, search, payment proof preview, approve (credits wallet, deposit bonus, first-deposit commission) or reject with a reason |
| | Withdrawal requests | Bank details to pay, approve after paying, or reject (refunds the held amount) |
| | Payment accounts | Bank, UPI and USDT accounts with QR images shown on the deposit page: add, show/hide, make default, remove |
| Players | Players | Search, open a player: wallets, KYC, block/unblock (signs them out), credit/debit, wallet ledger, Win Go and Mines bets, referrals and team stats |
| Live games | Win Go, K3, 5D, Dragon Tiger, Andar Bahar, 7 Up Down, Car/Zoo Roulette, Roulette, Fortune Wheel | Live round with countdown, exposure per option, every bet; set the result before bets close (for K3/5D, pick an option such as Sum 11, Big or "A 7" and the cheapest roll/draw hitting it is used); settled rounds with their bets |
| | Aviator | Live flight, set the next crash point, crash now, rounds with bets and cash-outs, scheduled flying windows |
| | Mines, Plinko | Board multipliers, reserve funds and on/off; recent bets and drops |
| | Lines, Crash Hi-Lo | Return to player, bet limits, maximum win, on/off; every bet and the return actually paid |
| Card tables | Andar Bahar, Teen Patti, Dragon Tiger Lion, Dragon Tiger, Baccarat, Blackjack | Live round with stakes per spot and what each main result would pay, set the round's result, return to player, limits, betting time, on/off, every round with its cards and bets |
| Multiplayer | Colour Clash, Ludo Live, Rummy Live, Snakes & Ladders Live, Teen Patti Live | Tables (entry, players, platform fee, prize split, timers, open/closed; tokens each for Ludo; point value and up to 6 players for Rummy; boot, chaal limit and pot limit for Teen Patti), live and finished matches with players, pot and fee, each match's move log (draws and discards for Rummy), calling a match off with refunds, on/off |
| Slots | Canyon Stampede, Velvet Bull, Bison Coin Rush, Sunfire Pharaoh, Savanna Coins, Golden Mane, Winter Howl, Ember Dragon, Live Wire Fruits, Panda Treasury, Clover Embers, Rocket Parade, Midnight Jewels, Solar Fruits, Moonlit Harvest, Jade Oracle, Storm Sevens, Lucky Paws, Prism Heist, Blazing Trio, Orchard Gold, Magnet Mine, Lantern Riches, Star Vault, Aurora Gems, Neon Sevens | Return to player, bet limits, maximum win, on/off; every spin with what it hit (lines, prize wheel, Hold & Win) and the return actually paid |
| Crash games | JetX, Football X, AviatorX, Blast Off, Crash Royale, 5X Aviator | Live flight with the crash point it is heading for, set the next crash point, crash now, return to player, limits, betting time, on/off, every round with its bets |
| Configuration | Games & settings | Enable/disable each game or room type, round timing, minimum bet, platform fee, several bets per round, referral bet commission, number series |
| | Payments & commission | Deposit/withdrawal limits, sign-up bonus, referral reward, referral commission levels, deposit bonus rules, deposit/winning commission plan |

The account menu (top right) changes the admin password (the current one is required) and signs out.

## Structure

| Path | Contents |
| --- | --- |
| `src/app` | Providers, router, confirm dialog, shell (sidebar, top bar) |
| `src/api` | HTTP client (adds the admin token, signs out on 401/403) and every admin endpoint |
| `src/config` | API origin, navigation, round-game catalogue, labels |
| `src/features` | Screens by area: `auth`, `account`, `dashboard`, `requests`, `players`, `rounds`, `aviator`, `instant`, `games`, `payments`, `settings` |
| `src/shared` | Page header, panels, stat cards, data table, table cells |
| `src/ui` | shadcn/ui primitives (Radix + Tailwind) |
| `src/lib` | Formatting, notifications, query client, paged-list hook |
# logo-admin
# logo-admin
# logo-admin
