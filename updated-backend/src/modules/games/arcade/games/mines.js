const random = require("../../../../core/random");
const { choose } = require("../exact");

/**
 * Mines on a square grid (side 3, 5, 7 or 9, per game) with mines placed at
 * the bet. Opening k safe tiles of n with m mines pays
 * rtp x C(n, k) / C(n - m, k): each tile is at its fair odds and the house
 * edge is taken once, so collecting after any number of tiles returns
 * exactly `rtp`. Several tiles can be opened in one go (the same chance as
 * one by one). `grids`: { side: { min, max, default } mines }.
 */
const minesGame = ({ key, name, grids = { 5: { min: 1, max: 24, default: 3 } }, defaultSide = 5 }) => {
  const multiplierAfter = (mines, k, rtp, size = defaultSide * defaultSide) => (k === 0 ? 0 : (rtp * choose(size, k)) / choose(size - mines, k));
  const sizeOf = (state) => state.size ?? defaultSide * defaultSide;
  const base = grids[defaultSide];
  return {
    key,
    name,
    kind: "steps",
    info: (rtp) => ({
      grids: Object.fromEntries(Object.entries(grids).map(([side, g]) => [side, { ...g, size: side * side }])),
      default_side: defaultSide,
      // The default grid's ladders (each grid's pays are rtp x C(n,k) / C(n-m,k)).
      size: defaultSide * defaultSide,
      min_mines: base.min,
      max_mines: base.max,
      ladders: Object.fromEntries(
        Array.from({ length: base.max - base.min + 1 }, (_, i) => base.min + i).map((m) => [
          m,
          Array.from({ length: defaultSide * defaultSide - m }, (_, k) => multiplierAfter(m, k + 1, rtp)),
        ]),
      ),
    }),
    start: (body) => {
      const side = Number(body.side ?? defaultSide);
      const grid = grids[side];
      if (!grid) return { error: `Choose a ${Object.keys(grids).map((n) => `${n}x${n}`).join(", ")} grid.` };
      const mines = Number(body.mines);
      if (!Number.isInteger(mines) || mines < grid.min || mines > grid.max) return { error: `Choose ${grid.min} to ${grid.max} mines.` };
      const size = side * side;
      const tiles = Array.from({ length: size }, (_, i) => i);
      for (let i = tiles.length - 1; i > 0; i -= 1) {
        const j = random.integer(0, i);
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }
      return { state: { mines, size, side, layout: tiles.slice(0, mines).sort((a, b) => a - b), opened: [], hit: null } };
    },
    act: (state, body) => {
      const size = sizeOf(state);
      const tiles = (Array.isArray(body.tiles) ? body.tiles : [body.tile]).map(Number);
      if (!tiles.length || tiles.some((t) => !Number.isInteger(t) || t < 0 || t >= size)) return { error: "Pick tiles on the board." };
      if (new Set(tiles).size !== tiles.length || tiles.some((t) => state.opened.includes(t))) return { error: "Pick tiles not opened yet." };
      if (state.opened.length + tiles.length > size - state.mines) return { error: "That's more tiles than are safe." };
      const hit = tiles.find((t) => state.layout.includes(t));
      if (hit !== undefined) return { state: { ...state, opened: [...state.opened, ...tiles.filter((t) => !state.layout.includes(t))], hit }, lost: true };
      const opened = [...state.opened, ...tiles];
      return { state: { ...state, opened }, done: opened.length === size - state.mines };
    },
    // Tiles asked for this time count toward the maximum-win check.
    previewMultiplier: (state, body, rtp) => multiplierAfter(state.mines, state.opened.length + (Array.isArray(body.tiles) ? body.tiles.length : 1), rtp, sizeOf(state)),
    multiplier: (state, rtp) => multiplierAfter(state.mines, state.opened.length, rtp, sizeOf(state)),
    nextMultiplier: (state, rtp) => (state.opened.length < sizeOf(state) - state.mines ? multiplierAfter(state.mines, state.opened.length + 1, rtp, sizeOf(state)) : null),
    canCollect: (state) => state.opened.length > 0,
    view: (state, finished) => ({ mines: state.mines, opened: state.opened, hit: state.hit, layout: finished ? state.layout : null, size: sizeOf(state), side: state.side ?? defaultSide }),
    stepCount: (state) => state.opened.length,
    multiplierAfter,
  };
};

module.exports = { minesGame };
