// Fair odds for the older round games (Win Go, K3, 5D, Fortune Wheel,
// Dragon Tiger, Andar Bahar, 7 Up Down, Car / Zoo / Number Roulette).
//
// Every round's result is drawn at random with its true chances (secure
// random numbers): no longer the cheapest result for the house. Each bet
// pays rtp / its chance of winning (or, for bets whose payout depends on
// the result, its usual shape scaled so it returns exactly `rtp`), on the
// full amount the player paid, platform fee included. So every bet returns
// exactly `rtp` (93% by default) of what was paid. An admin's chosen result
// is honoured by drawing among the results that give it.
const random = require("../../../core/random");
const { configOf } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { payoutTable } = require("./color-wheel");

/** The game's return to player (game-config, default 93%). */
const rtpOf = async (key) => (await configOf(`fair-${key}`)).rtp;

/** One item drawn by weight (`weightOf`), only among those passing `filter` when given. */
const drawWeighted = (items, weightOf = () => 1, filter = null) => {
  let pool = filter ? items.filter(filter) : items;
  if (!pool.length) pool = items;
  const total = pool.reduce((s, item) => s + weightOf(item), 0);
  let r = random.uniform() * total;
  for (const item of pool) {
    r -= weightOf(item);
    if (r < 0) return item;
  }
  return pool[pool.length - 1];
};

/** What a bet cost the player: its stake plus any platform fee taken from it. */
const paidIn = (bet) => wallet.round2((Number(bet.bet_amount) || 0) + (Number(bet.platform_service_amt) || 0));

// ---- Win Go and Fortune Wheel: numbers 0-9, each 1 in 10 ----
/**
 * Fair payout tables from the usual shapes (numbers 9x, colours 2x with
 * 1.5x on two-colour numbers, violet 4.5x, sizes 2x), each option scaled so
 * it returns exactly `rtp`. Returns `{ table(numberOption), scale }`.
 */
const wheelOdds = (numberOptions, rtp, { withSizes = false } = {}) => {
  const expected = new Map();
  for (const option of numberOptions) {
    for (const [optionId, times] of payoutTable(option, { withSizes })) expected.set(optionId, (expected.get(optionId) ?? 0) + times / numberOptions.length);
  }
  const scale = new Map([...expected].map(([optionId, ev]) => [optionId, rtp / ev]));
  const table = (numberOption) => new Map([...payoutTable(numberOption, { withSizes })].map(([optionId, times]) => [optionId, times * scale.get(optionId)]));
  return { table, scale };
};

// ---- Dragon Tiger: two cards from a fresh deck ----
const DT_CHANCES = { 1: 24 / 51, 2: 24 / 51, 3: 3 / 51 };

// ---- Andar Bahar: the first card matching the joker's rank among the
// other 51 (3 of them match); Andar is dealt first (even positions). ----
const choose = (n, k) => {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i += 1) r = (r * (n - i + 1)) / i;
  return r;
};
const firstMatchAt = (i) => choose(50 - i, 2) / choose(51, 3);
const AB_ANDAR = Array.from({ length: 49 }, (_, i) => i)
  .filter((i) => i % 2 === 0)
  .reduce((s, i) => s + firstMatchAt(i), 0);
const AB_CHANCES = { 1: AB_ANDAR, 2: 1 - AB_ANDAR };

// ---- 7 Up 7 Down: two dice ----
const SEVEN_CHANCES = { 1: 15 / 36, 2: 15 / 36, 3: 6 / 36 };

// ---- Car Roulette: each car wins with chance 1 / its multiplier (they add
// up to exactly 1) and pays rtp x that multiplier. ----
const CAR_MULTIPLIERS = { 1: 10, 2: 10, 3: 5, 4: 5, 5: 20, 6: 10, 7: 5, 8: 20 };

// ---- Zoo Roulette: animals 1-9 weighted by 1 / their classic multiplier
// (8x each, the shark 24x); beasts (5-9) and birds (1-4) are group bets.
// Fixed here: the options' displayed `times` are the fair figures. ----
const ZOO_GROUPS = { 10: [5, 6, 7, 8, 9], 11: [1, 2, 3, 4] };
const ZOO_BASE_TIMES = { 1: 8, 2: 8, 3: 8, 4: 8, 5: 8, 6: 8, 7: 8, 8: 8, 9: 24 };
const ZOO_CHANCES = (() => {
  const animals = Object.keys(ZOO_BASE_TIMES).map(Number);
  const total = animals.reduce((s, a) => s + 1 / ZOO_BASE_TIMES[a], 0);
  const chance = Object.fromEntries(animals.map((a) => [a, 1 / ZOO_BASE_TIMES[a] / total]));
  for (const [group, members] of Object.entries(ZOO_GROUPS)) chance[group] = members.reduce((s, a) => s + chance[a], 0);
  return chance;
})();

// ---- Number Roulette: 37 pockets, a bet covering k numbers ----
const ROULETTE_POCKETS = 37;
const rouletteMultiplier = (rtp, covered) => (rtp * ROULETTE_POCKETS) / Math.max(1, covered);

module.exports = {
  rtpOf,
  drawWeighted,
  paidIn,
  wheelOdds,
  DT_CHANCES,
  AB_CHANCES,
  SEVEN_CHANCES,
  CAR_MULTIPLIERS,
  ZOO_GROUPS,
  ZOO_CHANCES,
  ROULETTE_POCKETS,
  rouletteMultiplier,
  firstMatchAt,
};
