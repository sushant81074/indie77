const random = require("../../../../core/random");

// Chicken Road: pick a difficulty and cross the road one lane at a time.
// Each lane a car hits the chicken with the level's chance; survive a lane
// and the win climbs to rtp / (chance of surviving every lane so far), so
// cashing out after any lane returns exactly `rtp`. Easy has 30 lanes,
// Medium 25, Hard 22 and Hardcore 18; reaching the far side cashes out.
const LEVELS = {
  easy: { lanes: 30, hit: 0.08 },
  medium: { lanes: 25, hit: 0.15 },
  hard: { lanes: 22, hit: 0.25 },
  hardcore: { lanes: 18, hit: 0.4 },
};
const multiplierAfter = (level, k, rtp) => (k === 0 ? 0 : rtp / (1 - LEVELS[level].hit) ** k);
const ladderOf = (level, rtp) => Array.from({ length: LEVELS[level].lanes }, (_, i) => multiplierAfter(level, i + 1, rtp));

module.exports = {
  key: "chickenroad",
  name: "Chicken Road",
  kind: "steps",
  info: (rtp) => ({
    levels: Object.fromEntries(Object.entries(LEVELS).map(([k, l]) => [k, { ...l, ladder: ladderOf(k, rtp) }])),
    default_level: "easy",
  }),
  start: (body) => {
    const level = String(body.level ?? "easy");
    if (!LEVELS[level]) return { error: "Choose Easy, Medium, Hard or Hardcore." };
    return { state: { level, lane: 0, hit: null } };
  },
  act: (state) => {
    const { lanes, hit } = LEVELS[state.level];
    if (state.lane >= lanes) return { error: "The road is crossed; collect." };
    const lane = state.lane + 1;
    if (random.uniform() < hit) return { state: { ...state, hit: lane }, lost: true };
    return { state: { ...state, lane }, done: lane === lanes };
  },
  multiplier: (state, rtp) => multiplierAfter(state.level, state.lane, rtp),
  nextMultiplier: (state, rtp) => (state.lane < LEVELS[state.level].lanes ? multiplierAfter(state.level, state.lane + 1, rtp) : null),
  canCollect: (state) => state.lane > 0,
  view: (state) => ({ level: state.level, lane: state.lane, hit: state.hit, lanes: LEVELS[state.level].lanes }),
  stepCount: (state) => state.lane + (state.hit ? 1 : 0),
  LEVELS,
  multiplierAfter,
};
