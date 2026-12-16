const random = require("../../../../core/random");

/**
 * A tower game (Fury Stairs, Boom Basket): rows of tiles climbed one row at
 * a time; each row hides `traps` hazards (the player's choice of risk). A
 * safe pick in a row of n tiles with t traps has chance (n - t) / n, so
 * after k rows the win is rtp x the product of n / (n - t) over those rows:
 * every row at its fair odds and the house edge taken once, so collecting
 * after any row returns exactly `rtp`. Reaching the top collects at once.
 * `rows`: tiles per row, bottom first. `levels`: { name: traps }, where
 * traps is one count for every row or a list with a count per row (Fruit
 * Tower's risk rises as it climbs).
 */
const tower = ({ key, name, rows, levels, defaultLevel }) => {
  const trapsAt = (traps, i) => (Array.isArray(traps) ? traps[i] : traps);
  const multiplierAfter = (traps, k, rtp) => (k === 0 ? 0 : rtp * rows.slice(0, k).reduce((m, n, i) => m * (n / (n - trapsAt(traps, i))), 1));
  const ladderOf = (traps, rtp) => rows.map((_, i) => multiplierAfter(traps, i + 1, rtp));
  return {
    key,
    name,
    kind: "steps",
    info: (rtp) => ({ rows, levels, default_level: defaultLevel, ladders: Object.fromEntries(Object.entries(levels).map(([lv, t]) => [lv, ladderOf(t, rtp)])) }),
    start: (body) => {
      const level = String(body.level ?? defaultLevel);
      if (!(level in levels)) return { error: `Choose ${Object.keys(levels).join(", ")}.` };
      const traps = levels[level];
      // Every row's traps are placed now (hidden until the game ends).
      const layout = rows.map((n, row) => {
        const tiles = Array.from({ length: n }, (_, i) => i);
        for (let i = n - 1; i > 0; i -= 1) {
          const j = random.integer(0, i);
          [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
        }
        return tiles.slice(0, trapsAt(traps, row)).sort((a, b) => a - b);
      });
      return { state: { level, traps, layout, picks: [], hit: null } };
    },
    act: (state, body) => {
      const row = state.picks.length;
      if (row >= rows.length) return { error: "The top is reached; collect." };
      const tile = Number(body.tile);
      if (!Number.isInteger(tile) || tile < 0 || tile >= rows[row]) return { error: "Pick a tile in the next row." };
      const picks = [...state.picks, tile];
      if (state.layout[row].includes(tile)) return { state: { ...state, picks, hit: row }, lost: true };
      return { state: { ...state, picks }, done: picks.length === rows.length };
    },
    multiplier: (state, rtp) => multiplierAfter(state.traps, state.picks.length, rtp),
    nextMultiplier: (state, rtp) => (state.picks.length < rows.length ? multiplierAfter(state.traps, state.picks.length + 1, rtp) : null),
    canCollect: (state) => state.picks.length > 0,
    view: (state, finished) => ({ level: state.level, traps: state.traps, picks: state.picks, hit: state.hit, rows, layout: finished ? state.layout : null }),
    stepCount: (state) => state.picks.length,
    multiplierAfter,
    rows,
  };
};

module.exports = { tower };
