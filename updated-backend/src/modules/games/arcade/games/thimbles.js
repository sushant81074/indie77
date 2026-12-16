const random = require("../../../../core/random");

// Thimbles: three cups, one ball (or two in "two balls" mode) placed at
// random. Pick a cup: it wins if a ball is under it, 1 in 3 (or 2 in 3).
// Pays rtp / chance.
const CHOICES = {};
for (const balls of [1, 2]) for (let cup = 0; cup < 3; cup += 1) CHOICES[`b${balls}-c${cup}`] = { balls, cup };
const parse = (key) => CHOICES[key] ?? null;

module.exports = {
  key: "thimbles",
  name: "Thimbles",
  kind: "slip",
  maxBets: 1,
  choices: (rtp) =>
    Object.entries(CHOICES).map(([key, c]) => ({
      key,
      label: `Cup ${c.cup + 1} (${c.balls} ball${c.balls > 1 ? "s" : ""})`,
      chance: c.balls / 3,
      odds: (rtp * 3) / c.balls,
    })),
  validChoice: (key) => Boolean(parse(key)),
  odds: (key, rtp) => (rtp * 3) / parse(key).balls,
  // Both modes are drawn so one result settles either kind of pick.
  draw: () => {
    const one = random.integer(0, 2);
    const empty = random.integer(0, 2);
    return { one: [one], two: [0, 1, 2].filter((c) => c !== empty) };
  },
  hits: (key, result) => {
    const { balls, cup } = parse(key);
    return (balls === 1 ? result.one : result.two).includes(cup);
  },
  outcomes: () => {
    const list = [];
    for (let one = 0; one < 3; one += 1)
      for (let empty = 0; empty < 3; empty += 1) list.push({ result: { one: [one], two: [0, 1, 2].filter((c) => c !== empty) }, w: 1 });
    return list;
  },
};
