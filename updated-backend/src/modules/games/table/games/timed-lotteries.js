const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// The timed lotteries, each run as rooms (a round every 30 s, 1 min, ...).
// A room's betting window is its period less the reveal and the pause
// between rounds, so a "1 Min" room draws once a minute.
const ROUND_OVERHEAD_S = 6;

// ---- Instant Lottery: one number 0-9 per round ----
// Colours: 1, 3, 7, 9 green; 2, 4, 6, 8 red; 0 red and violet; 5 green and
// violet. Big is 5-9, Small 0-4. Every bet pays rtp / its chance.
const COLOURS = { 0: ["red", "violet"], 1: ["green"], 2: ["red"], 3: ["green"], 4: ["red"], 5: ["green", "violet"], 6: ["red"], 7: ["green"], 8: ["red"], 9: ["green"] };
const lottoBets = [
  { key: "green", label: "Green", group: "colour" },
  { key: "violet", label: "Violet", group: "colour" },
  { key: "red", label: "Red", group: "colour" },
  ...Array.from({ length: 10 }, (_, n) => ({ key: `n${n}`, label: String(n), group: "number" })),
  { key: "big", label: "Big", group: "size" },
  { key: "small", label: "Small", group: "size" },
];
const lottoHit = (key, n) =>
  key.startsWith("n") ? Number(key.slice(1)) === n : key === "big" ? n >= 5 : key === "small" ? n <= 4 : COLOURS[n].includes(key);
const lottoSummary = (number) => ({ number, colours: COLOURS[number], size: number >= 5 ? "big" : "small", winner: `n${number}` });

const instantLottery = (seconds, label) => ({
  key: `instantlotto${seconds}`,
  name: `Instant Lottery ${label}`,
  group: "lottery",
  room: { family: "instantlotto", seconds, label },
  defaults: { betting_seconds: seconds - ROUND_OVERHEAD_S },
  bets: lottoBets,
  deal: () => lottoSummary(random.integer(0, 9)),
  settle: (key, result) => (lottoHit(key, result.number) ? "win" : "lose"),
  probabilities: () => tally(lottoBets, (key, r) => (lottoHit(key, r.number) ? "win" : "lose"), Array.from({ length: 10 }, (_, n) => ({ result: lottoSummary(n) }))),
  outcomes: Array.from({ length: 10 }, (_, n) => ({ key: `n${n}`, label: `Number ${n}`, test: (r) => r.number === n })),
  revealMs: () => 2500,
});

// ---- Quick 3D: three digits A, B, C per round ----
// Tickets: one position's digit (A, B or C: 1 in 10), two positions' digits
// (AB, AC or BC: 1 in 100) or all three (ABC: 1 in 1000). Each pays rtp /
// its chance: x9.30, x93 and x930 at 93%.
const POSITIONS = { A: [0], B: [1], C: [2], AB: [0, 1], AC: [0, 2], BC: [1, 2], ABC: [0, 1, 2] };
const parseQuick = (key) => {
  const m = /^(A|B|C|AB|AC|BC|ABC)-(\d+)$/.exec(String(key));
  if (!m || m[2].length !== m[1].length) return null;
  return { at: POSITIONS[m[1]], digits: m[2].split("").map(Number) };
};
const quickHit = (key, digits) => {
  const bet = parseQuick(key);
  return Boolean(bet) && bet.at.every((pos, i) => digits[pos] === bet.digits[i]);
};
const quickBets = [
  { key: "A-0", label: "Single digit", group: "single" },
  { key: "AB-00", label: "Double digit", group: "double" },
  { key: "ABC-000", label: "Triple digit", group: "triple" },
];

const quick3d = (seconds, label) => ({
  key: `quick3d${seconds}`,
  name: `Quick 3D ${label}`,
  group: "lottery",
  room: { family: "quick3d", seconds, label },
  defaults: { betting_seconds: seconds - ROUND_OVERHEAD_S },
  bets: quickBets,
  // Any ticket of the forms above, not just the three listed.
  validBet: (key) => Boolean(parseQuick(key)),
  chanceOf: (key) => 10 ** -parseQuick(key).at.length,
  deal: () => {
    const digits = [random.integer(0, 9), random.integer(0, 9), random.integer(0, 9)];
    return { digits, winner: digits.join("") };
  },
  settle: (key, result) => (quickHit(key, result.digits) ? "win" : "lose"),
  probabilities: () =>
    tally(quickBets, (key, r) => (quickHit(key, r.digits) ? "win" : "lose"), Array.from({ length: 1000 }, (_, i) => ({ result: { digits: [Math.floor(i / 100), Math.floor(i / 10) % 10, i % 10] } }))),
  outcomes: [],
  revealMs: () => 3200,
  parseQuick,
});

module.exports = {
  ROOMS: [
    instantLottery(30, "30s"),
    instantLottery(60, "1 Min"),
    instantLottery(180, "3 Min"),
    instantLottery(300, "5 Min"),
    quick3d(90, "1.5 Min"),
    quick3d(180, "3 Min"),
    quick3d(300, "5 Min"),
  ],
  lottoHit,
  quickHit,
  parseQuick,
};

// ---- Color Prediction: one number 0-9 a minute ----
// As the original: Green wins on 1, 3, 7, 9 and 5, Red on 2, 4, 6, 8 and 0,
// but on 5 / 0 (the violet numbers) a colour pays 0.8 of its usual odds
// (x2.0 or x1.6 in the original's terms); Violet wins on 0 and 5, each
// number on itself. Each bet's odds are set so it returns exactly rtp,
// counting the reduced pay: Green / Red rtp / (0.4 + 0.1 x 0.8).
const CP_COLOURS = { 0: ["red", "violet"], 1: ["green"], 2: ["red"], 3: ["green"], 4: ["red"], 5: ["green", "violet"], 6: ["red"], 7: ["green"], 8: ["red"], 9: ["green"] };
const REDUCED = 0.8;
const cpBets = [
  { key: "green", label: "Green", group: "colour" },
  { key: "violet", label: "Violet", group: "colour" },
  { key: "red", label: "Red", group: "colour" },
  ...Array.from({ length: 10 }, (_, n) => ({ key: `n${n}`, label: String(n), group: "number" })),
];
const cpHit = (key, n) => (key.startsWith("n") ? Number(key.slice(1)) === n : CP_COLOURS[n].includes(key));
const cpFactor = (key, n) => ((key === "green" || key === "red") && (n === 0 || n === 5) ? REDUCED : 1);
const cpSummary = (number) => ({ number, colours: CP_COLOURS[number], winner: `n${number}`, price: Number(`${random.integer(10000, 99999)}${number}`) });

module.exports.ROOMS.push({
  key: "colorpredict",
  name: "Color Prediction",
  group: "lottery",
  room: { family: "colorpredict", seconds: 60, label: "1 Min" },
  defaults: { betting_seconds: 54, min_bet: 10, max_bet: 200 },
  bets: cpBets,
  deal: () => cpSummary(random.integer(0, 9)),
  settle: (key, result) => (cpHit(key, result.number) ? "win" : "lose"),
  // A colour on a violet number pays this share of its odds.
  payFactor: (key, result) => cpFactor(key, result.number),
  // "win" here is the expected pay factor, so odds = rtp / it.
  probabilities: () =>
    Object.fromEntries(
      cpBets.map((b) => [b.key, { win: Array.from({ length: 10 }, (_, n) => (cpHit(b.key, n) ? cpFactor(b.key, n) : 0)).reduce((a, x) => a + x, 0) / 10, push: 0, half: 0 }]),
    ),
  outcomes: Array.from({ length: 10 }, (_, n) => ({ key: `n${n}`, label: `Number ${n}`, test: (r) => r.number === n })),
  revealMs: () => 3000,
});
module.exports.cpFactor = cpFactor;
