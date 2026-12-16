const random = require("../../../../core/random");
const { floor2 } = require("../../crash/crash.math");

/**
 * A hold game (Balloon, Football X): one player, one run. Pressing starts
 * the run (the stake is taken) and the multiplier grows from 1.00x as
 * e^(rate x seconds) on the server's clock; releasing collects the
 * multiplier at that moment. The run ends at its crash point, drawn at the
 * start as floor(100 x rtp / (1 - U)) / 100 (at least 1.00), so
 * P(crash >= m) = rtp / m exactly and collecting at any point returns
 * `rtp` on average. Reaching `max` (or the maximum win) collects at once.
 */
const hold = ({ key, name, rate, max }) => {
  const at = (ms) => Math.max(1, floor2(Math.exp((rate * ms) / 1000)));
  const timeTo = (m) => (m <= 1 ? 0 : (Math.log(m) / rate) * 1000);
  const elapsed = (state) => Date.now() - state.started;
  const top = (cap) => Math.max(1.01, Math.min(max, floor2(cap)));
  return {
    key,
    name,
    kind: "steps",
    hold: true,
    info: (rtp) => ({ rate, max, rtp }),
    start: (body, rtp) => {
      const crash = Math.max(1, Math.min(max, floor2(rtp / (1 - random.uniform()))));
      return { state: { started: Date.now(), crash } };
    },
    act: () => ({ error: "Release to collect." }),
    // What the run is worth now (never past its crash point).
    multiplier: (state) => Math.min(at(elapsed(state)), state.crash),
    nextMultiplier: () => 1.01,
    canCollect: () => true,
    /** null while the run is live; else how it ended (popped, or collected at the top). */
    settleNow: (state, rtp, cap = Infinity) => {
      const limit = top(cap);
      if (state.crash < limit && elapsed(state) >= timeTo(state.crash)) return { status: "lost", multiplier: 0 };
      if (elapsed(state) >= timeTo(limit)) return { status: "collected", multiplier: limit };
      return null;
    },
    view: (state, finished) => ({ elapsed: finished ? null : elapsed(state), rate, max, crash: finished ? state.crash : null }),
    stepCount: () => 0,
    at,
    timeTo,
  };
};

module.exports = { hold };
