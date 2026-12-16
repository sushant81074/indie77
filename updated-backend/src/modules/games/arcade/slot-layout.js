// Paylines and reel strips shared by the slot machines.

// Five reels of three rows: ten lines.
const LINES_5X3 = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
];

// Five reels of four rows: twenty lines.
const LINES_5X4 = [
  [0, 0, 0, 0, 0],
  [1, 1, 1, 1, 1],
  [2, 2, 2, 2, 2],
  [3, 3, 3, 3, 3],
  [0, 1, 2, 1, 0],
  [1, 2, 3, 2, 1],
  [3, 2, 1, 2, 3],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [1, 1, 2, 1, 1],
  [2, 2, 3, 2, 2],
  [3, 3, 2, 3, 3],
  [2, 2, 1, 2, 2],
  [1, 1, 0, 1, 1],
  [0, 1, 1, 1, 0],
  [1, 2, 2, 2, 1],
  [2, 3, 3, 3, 2],
  [3, 2, 2, 2, 3],
  [2, 1, 1, 1, 2],
  [1, 0, 0, 0, 1],
];

// Five reels of five rows: twenty-five lines.
const LINES_5X5 = [
  [0, 0, 0, 0, 0],
  [1, 1, 1, 1, 1],
  [2, 2, 2, 2, 2],
  [3, 3, 3, 3, 3],
  [4, 4, 4, 4, 4],
  [0, 1, 2, 1, 0],
  [1, 2, 3, 2, 1],
  [2, 3, 4, 3, 2],
  [4, 3, 2, 3, 4],
  [3, 2, 1, 2, 3],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [1, 1, 2, 1, 1],
  [2, 2, 3, 2, 2],
  [3, 3, 4, 3, 3],
  [4, 4, 3, 4, 4],
  [3, 3, 2, 3, 3],
  [2, 2, 1, 2, 2],
  [1, 1, 0, 1, 1],
  [0, 1, 1, 1, 0],
  [1, 2, 2, 2, 1],
  [2, 3, 3, 3, 2],
  [3, 4, 4, 4, 3],
  [4, 3, 3, 3, 4],
  [3, 2, 2, 2, 3],
];

// Three reels of three rows: the rows and both diagonals.
const LINES_3X3 = [
  [1, 1, 1],
  [0, 0, 0],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
];

/**
 * A reel strip from its contents: `parts` is [[symbol, how many, stack]],
 * e.g. ["W", 2, 3] is two stacks of three wilds. The stacks are laid out by
 * a shuffle fixed by `seed`, so a machine's strips are the same every time
 * (and so are its odds).
 */
const strip = (seed, parts) => {
  const units = [];
  for (const [id, count, stack = 1] of parts) for (let i = 0; i < count; i += 1) units.push(Array(stack).fill(id));
  let s = seed >>> 0;
  const next = () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = units.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [units[i], units[j]] = [units[j], units[i]];
  }
  return units.flat();
};

/**
 * Five strips with the same contents, each laid out on its own. A part may
 * name the reels it is on as a fourth item (["C", 1, 3, [0, 2, 4]]), and
 * `only` does it by symbol: { W: [1, 2, 3] } keeps wilds on the middle reels.
 */
const strips = (seed, parts, only = {}, count = 5) =>
  Array.from({ length: count }, (_, reel) =>
    strip(
      seed + reel * 7919,
      parts.filter(([id, , , on]) => (!on || on.includes(reel)) && (!only[id] || only[id].includes(reel))),
    ),
  );

/**
 * Hold & Win modes for three boosters that may light together: each mix of
 * them is a mode keyed "a+b", its weight from how many are lit (`weights`
 * for one, two and all three) and its effects merged (respins and collect
 * chance taken from the boosters that set them, extra coins and boosts added,
 * multipliers from the one that has them).
 */
const boosterModes = (boosters, weights) => {
  const mixes = [];
  for (let mask = 1; mask < 8; mask += 1) {
    const lit = boosters.filter((_, i) => mask & (1 << i));
    const mode = { key: lit.map((b) => b.key).join("+"), name: lit.map((b) => b.name).join(" + "), w: weights[lit.length - 1] };
    for (const b of lit) {
      if (b.respins) mode.respins = b.respins;
      if (b.collect) mode.collect = b.collect;
      if (b.multipliers) mode.multipliers = b.multipliers;
      if (b.extra) mode.extra = (mode.extra ?? 0) + b.extra;
      if (b.boost) mode.boost = (mode.boost ?? 0) + b.boost;
    }
    mixes.push(mode);
  }
  return mixes;
};

module.exports = { LINES_5X3, LINES_5X4, LINES_5X5, LINES_3X3, strip, strips, boosterModes };
