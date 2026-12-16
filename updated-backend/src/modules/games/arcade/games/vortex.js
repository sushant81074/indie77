const random = require("../../../../core/random");

// Vortex: three circles of sectors, Water (inner, 4), Earth (middle, 6)
// and Fire (outer, 8). Every spin is a bet of the game's stake and lands
// on one symbol:
//   Water / Earth / Fire  fills the next sector of that circle and adds the
//                         sector's multiplier to the game bank;
//                         filling the last Water sector pays x7.5 at once
//                         (the circle then steps back one), the last Earth
//                         sector x21 at once (back one), and the last Fire
//                         sector opens the bonus (x100-x500 at once; Fire
//                         resets to 0);
//   Wind                  nothing: the stake is lost, the circles and the
//                         bank stay as they are;
//   Skull                 every circle steps back one sector, and the bank
//                         loses what those sectors had added to it.
// Cash out pays the bank. The chance of each symbol depends on where the
// circles stand, set so that every spin returns exactly `rtp` on average
// (each element carries a fixed share of it, after what a Skull would take
// back), so no moment to bet is better than another and any way of
// playing returns exactly `rtp`.
const WATER = [1.6, 5.0, 10.5];
const EARTH = [2.5, 8, 16.5, 28.5, 45];
const FIRE = [4, 13, 28.5, 53, 88, 137.5, 205];
const WATER_FULL = 7.5;
const EARTH_FULL = 21;
const BONUS = [100, 200, 300, 400, 500];
const BONUS_MEAN = BONUS.reduce((a, b) => a + b, 0) / BONUS.length;
const SHARE = { water: 0.45, earth: 0.33, fire: 0.22 };
const SKULL_OF_REST = 0.3;
const MAX_SPINS = 1000;

// The last filled sector of each circle: what a Skull takes off the bank.
const lastSector = (values, filled) => (filled > 0 ? values[Math.min(filled, values.length) - 1] : 0);
const skullLoss = (state) => round1e6(lastSector(WATER, state.w) + lastSector(EARTH, state.e) + lastSector(FIRE, state.f));
const round1e6 = (x) => Math.round(x * 1e6) / 1e6;

/**
 * What each element pays from this position, and the chance of every symbol.
 * A spin returns  sum(p_k * pays_k) - p_skull * loss  on average; the element
 * chances are scaled so that this is exactly `rtp`:
 *   p_k = (rtp + q * loss) * share_k / pays_k,  q = p_skull
 *   q = s * (1 - sum p_k)  =>  q = s * (1 - rtp * A) / (1 + s * loss * A),
 * with s = SKULL_OF_REST and A = sum(share_k / pays_k).
 */
const odds = (state, rtp) => {
  const pays = {
    water: state.w < WATER.length ? WATER[state.w] : WATER_FULL,
    earth: state.e < EARTH.length ? EARTH[state.e] : EARTH_FULL,
    fire: state.f < FIRE.length ? FIRE[state.f] : BONUS_MEAN,
  };
  const loss = skullLoss(state);
  const A = Object.keys(SHARE).reduce((sum, k) => sum + SHARE[k] / pays[k], 0);
  const skull = (SKULL_OF_REST * (1 - rtp * A)) / (1 + SKULL_OF_REST * loss * A);
  const p = Object.fromEntries(Object.keys(SHARE).map((k) => [k, ((rtp + skull * loss) * SHARE[k]) / pays[k]]));
  const rest = 1 - p.water - p.earth - p.fire;
  return { pays, loss, p: { ...p, skull, wind: rest - skull } };
};

const pick = (p) => {
  let u = random.uniform();
  for (const k of ["water", "earth", "fire", "skull", "wind"]) {
    if (u < p[k]) return k;
    u -= p[k];
  }
  return "wind";
};

/** One spin from `state`: the symbol, the new state, the bank win and any instant pay. */
const spinFrom = (state, rtp, symbol = pick(odds(state, rtp).p)) => {
  const s = { ...state };
  let bank = 0;
  let now = 0;
  let bonus = null;
  if (symbol === "water") {
    if (s.w < WATER.length) bank = WATER[s.w++];
    else now = WATER_FULL; // full, then back one: it stays at the last step
  } else if (symbol === "earth") {
    if (s.e < EARTH.length) bank = EARTH[s.e++];
    else now = EARTH_FULL;
  } else if (symbol === "fire") {
    if (s.f < FIRE.length) bank = FIRE[s.f++];
    else {
      bonus = BONUS[random.integer(0, BONUS.length - 1)];
      now = bonus;
      s.f = 0;
    }
  } else if (symbol === "skull") {
    bank = -skullLoss(s);
    s.w = Math.max(0, s.w - 1);
    s.e = Math.max(0, s.e - 1);
    s.f = Math.max(0, s.f - 1);
  }
  return { symbol, state: s, bank, now, bonus };
};

module.exports = {
  key: "vortex",
  name: "Vortex",
  kind: "steps",
  info: () => ({ water: WATER, earth: EARTH, fire: FIRE, water_full: WATER_FULL, earth_full: EARTH_FULL, bonus: BONUS }),
  startCap: () => 1,
  start: () => ({ state: { w: 0, e: 0, f: 0, bank: 0, paid_now: 0, spins: [] } }),
  act: (state, body, rtp) => {
    if (!body.spin) return { error: "Spin or cash out." };
    if (state.spins.length >= MAX_SPINS) return { error: "Cash out to start a new game." };
    const r = spinFrom(state, rtp);
    const spins = [...state.spins, { symbol: r.symbol, bank: r.bank, now: r.now, bonus: r.bonus }].slice(-60);
    return {
      state: { ...r.state, bank: Math.max(0, round1e6(state.bank + r.bank)), paid_now: state.paid_now + r.now, spins, count: (state.count ?? 0) + 1 },
      // Every spin after the first is a new stake.
      extraStake: (state.count ?? 0) > 0 ? 1 : 0,
      payNow: r.now,
    };
  },
  multiplier: (state) => state.bank,
  canCollect: (state) => (state.count ?? 0) > 0,
  view: (state) => ({ w: state.w, e: state.e, f: state.f, bank: state.bank, paid_now: state.paid_now, spins: state.spins.slice(-20), count: state.count ?? 0 }),
  stepCount: (state) => state.count ?? 0,
  odds,
  skullLoss,
  spinFrom,
  WATER,
  EARTH,
  FIRE,
  BONUS_MEAN,
};
