const random = require("../../../../core/random");

// Zombie Run: pick a difficulty and walk the zombie from crate to crate.
// A crate holds a bomb (as on the original, "the probability of losing is 3 in 25" on
// Medium) with the level's chance; open a crate safely and the win climbs to
// rtp / (chance of clearing every tile so far), so cashing out after any
// tile returns exactly `rtp`. Reaching the last tile cashes out.
const LEVELS = {
  easy: { tiles: 24, hit: 1 / 25 },
  medium: { tiles: 22, hit: 3 / 25 },
  hard: { tiles: 20, hit: 5 / 25 },
  hardcore: { tiles: 12, hit: 10 / 25 },
};
const multiplierAfter = (level, k, rtp) => (k === 0 ? 0 : rtp / (1 - LEVELS[level].hit) ** k);
const ladderOf = (level, rtp) => Array.from({ length: LEVELS[level].tiles }, (_, i) => multiplierAfter(level, i + 1, rtp));

module.exports = {
  key: "zombierun",
  name: "Zombie Run",
  kind: "steps",
  info: (rtp) => ({
    levels: Object.fromEntries(Object.entries(LEVELS).map(([k, l]) => [k, { ...l, ladder: ladderOf(k, rtp) }])),
    default_level: "medium",
  }),
  start: (body) => {
    const level = String(body.level ?? "medium");
    if (!LEVELS[level]) return { error: "Choose Easy, Medium, Hard or Hardcore." };
    return { state: { level, tile: 0, hit: null } };
  },
  act: (state) => {
    const { tiles, hit } = LEVELS[state.level];
    if (state.tile >= tiles) return { error: "The run is over; collect." };
    const tile = state.tile + 1;
    if (random.uniform() < hit) return { state: { ...state, hit: tile }, lost: true };
    return { state: { ...state, tile }, done: tile === tiles };
  },
  multiplier: (state, rtp) => multiplierAfter(state.level, state.tile, rtp),
  nextMultiplier: (state, rtp) => (state.tile < LEVELS[state.level].tiles ? multiplierAfter(state.level, state.tile + 1, rtp) : null),
  canCollect: (state) => state.tile > 0,
  view: (state) => ({ level: state.level, tile: state.tile, hit: state.hit, tiles: LEVELS[state.level].tiles }),
  stepCount: (state) => state.tile + (state.hit ? 1 : 0),
  LEVELS,
  multiplierAfter,
};
