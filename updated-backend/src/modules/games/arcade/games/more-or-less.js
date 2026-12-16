const random = require("../../../../core/random");

// More or Less: a number from 1 to 99 is showing. Call the next one (1-99,
// every number equally likely, the showing one included):
//   less / more   below / above the showing number
//   equal         the same number again (1 in 99)
//   even / odd    the next number is even (49 in 99) / odd (50 in 99)
// Each call pays rtp / chance. One click per call; the drawn number then
// shows for the next call (each player has their own).
const TOP = 99;
const CALLS = ["less", "equal", "more", "even", "odd"];

const chance = (call, current) =>
  ({
    less: (current - 1) / TOP,
    more: (TOP - current) / TOP,
    equal: 1 / TOP,
    even: Math.floor(TOP / 2) / TOP,
    odd: Math.ceil(TOP / 2) / TOP,
  })[call];

/** Pays for each call against `current` (null where it can't win). */
const paysFor = (current, rtp) => Object.fromEntries(CALLS.map((call) => [call, chance(call, current) > 0 ? rtp / chance(call, current) : null]));

const hit = (call, current, next) =>
  ({ less: next < current, more: next > current, equal: next === current, even: next % 2 === 0, odd: next % 2 === 1 })[call];

module.exports = {
  key: "moreorless",
  name: "More or Less",
  kind: "single",
  top: TOP,
  info: () => ({ top: TOP, calls: CALLS }),
  // The showing number: the last one this player drew. Before their first
  // call it is the one their screen shows (any number is fair: each call
  // pays rtp / its chance against it), else a fresh one.
  carry: (last, body = {}) => {
    if (Number.isInteger(last?.result?.draw?.next)) return last.result.draw.next;
    const shown = Number(body.current);
    return Number.isInteger(shown) && shown >= 1 && shown <= TOP ? shown : random.integer(1, TOP);
  },
  validate: (body) => {
    const call = String(body.call ?? "");
    if (!CALLS.includes(call)) return { error: "Call less, equal, more, even or odd." };
    return { params: { call } };
  },
  check: (params) => (chance(params.call, params.current) > 0 ? null : `Nothing is ${params.call === "less" ? "below 1" : "above 99"}.`),
  maxMultiplier: (params, rtp) => rtp / chance(params.call, params.current),
  draw: () => ({ next: random.integer(1, TOP) }),
  settle: (params, result, rtp) => {
    const won = hit(params.call, params.current, result.next);
    return { current: params.current, won, multiplier: won ? rtp / chance(params.call, params.current) : 0 };
  },
  paysFor,
  chance,
  CALLS,
};
