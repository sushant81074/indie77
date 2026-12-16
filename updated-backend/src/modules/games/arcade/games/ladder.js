const random = require("../../../../core/random");

/**
 * A ladder game: each step the player calls one of `choices`; a right call
 * (chance `1 / choices.length`) multiplies the win by its fair odds, a wrong
 * one loses it. After k right calls the win is rtp x (fair odds)^k: the
 * house edge is taken once, so collecting at any point returns exactly
 * `rtp`. At most `maxSteps` steps.
 */
const ladder = ({ key, name, choices, maxSteps, label, reveal, modes }) => {
  const odds = choices.length;
  const multiplierAfter = (k, rtp) => (k === 0 ? 0 : rtp * odds ** k);
  return {
    key,
    name,
    kind: "steps",
    info: (rtp) => ({ choices, max_steps: maxSteps, ladder: Array.from({ length: maxSteps }, (_, i) => multiplierAfter(i + 1, rtp)) }),
    // `modes` (optional): { name: steps } e.g. instant play is a single call.
    start: (body = {}) => {
      if (!modes) return { state: { steps: [], won: 0 } };
      const mode = String(body.mode ?? Object.keys(modes)[0]);
      if (!modes[mode]) return { error: `Choose ${Object.keys(modes).join(" or ")}.` };
      return { state: { steps: [], won: 0, mode, max: modes[mode] } };
    },
    act: (state, body) => {
      const call = String(body.call ?? "");
      if (!choices.includes(call)) return { error: `Choose ${choices.join(" or ")}.` };
      const limit = state.max ?? maxSteps;
      if (state.won >= limit) return { error: "No more steps; collect." };
      const outcome = choices[random.integer(0, odds - 1)];
      const right = outcome === call;
      const steps = [...state.steps, { call, outcome, right, ...(reveal ? reveal(outcome) : {}) }];
      return { state: { ...state, steps, won: state.won + (right ? 1 : 0) }, lost: !right, done: right && state.won + 1 >= limit };
    },
    multiplier: (state, rtp) => multiplierAfter(state.won, rtp),
    nextMultiplier: (state, rtp) => (state.won < (state.max ?? maxSteps) ? multiplierAfter(state.won + 1, rtp) : null),
    canCollect: (state) => state.won > 0,
    view: (state) => ({ steps: state.steps, won: state.won, mode: state.mode ?? null, max: state.max ?? maxSteps }),
    stepCount: (state) => state.steps.length,
    label,
    multiplierAfter,
  };
};

module.exports = { ladder };
