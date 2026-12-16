const { fullDeck, shuffledDeck } = require("../cards");

// Teen Patti: Player A and Player B get three cards each from a fresh deck.
// Hands rank: trail (three of a kind) > pure sequence > sequence > colour
// (flush) > pair > high card; A-K-Q is the top sequence and A-2-3 the next.
// Equal hands tie, which refunds Player A and Player B bets.
const CLASSES = ["High card", "Pair", "Colour", "Sequence", "Pure sequence", "Trail"];
const bets = [
  { key: "a", label: "Player A", group: "main" },
  { key: "tie", label: "Tie", group: "main" },
  { key: "b", label: "Player B", group: "main" },
  { key: "a_pairplus", label: "A pair or better", group: "side" },
  { key: "b_pairplus", label: "B pair or better", group: "side" },
];

const high = (rank) => (rank === 1 ? 14 : rank);

/** Hand strength: a bigger number is a better hand; equal numbers tie. */
const evaluate = (cards) => {
  const ranks = cards.map((c) => high(c.rank)).sort((x, y) => y - x);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const trail = ranks[0] === ranks[2];
  const pair = !trail && (ranks[0] === ranks[1] || ranks[1] === ranks[2]);
  const a23 = ranks[0] === 14 && ranks[1] === 3 && ranks[2] === 2;
  const run = (ranks[0] - 1 === ranks[1] && ranks[1] - 1 === ranks[2]) || a23;
  // A-2-3 sits between A-K-Q and K-Q-J.
  const runTop = a23 ? 13.5 : ranks[0];
  let cls;
  let tie;
  if (trail) [cls, tie] = [5, ranks[0]];
  else if (run && flush) [cls, tie] = [4, runTop];
  else if (run) [cls, tie] = [3, runTop];
  else if (flush) [cls, tie] = [2, ranks[0] * 225 + ranks[1] * 15 + ranks[2]];
  else if (pair) {
    const pairRank = ranks[1];
    const kicker = ranks[0] === ranks[1] ? ranks[2] : ranks[0];
    [cls, tie] = [1, pairRank * 15 + kicker];
  } else [cls, tie] = [0, ranks[0] * 225 + ranks[1] * 15 + ranks[2]];
  return { cls, name: CLASSES[cls], score: cls * 10000 + tie };
};

const summarize = (a, b) => {
  const ha = evaluate(a);
  const hb = evaluate(b);
  return { cards: { a, b }, hands: { a: ha.name, b: hb.name }, classes: { a: ha.cls, b: hb.cls }, winner: ha.score > hb.score ? "a" : hb.score > ha.score ? "b" : "tie" };
};

const deal = () => {
  const deck = shuffledDeck();
  return summarize([deck[0], deck[2], deck[4]], [deck[1], deck[3], deck[5]]);
};

const settle = (key, result) => {
  if (key === "a" || key === "b") return result.winner === key ? "win" : result.winner === "tie" ? "push" : "lose";
  if (key === "tie") return result.winner === "tie" ? "win" : "lose";
  return result.classes[key[0]] >= 1 ? "win" : "lose";
};

// Exact counts over every hand A (22,100) against every hand B made of the
// other 49 cards (18,424 each): 407,170,400 deals. `countHands()` recounts
// them (about 3 seconds; the tests check these numbers).
const DEALS = 22100 * 18424;
const A_WINS = 203359936;
const TIES = 450528;
const PAIR_PLUS_HANDS = 5660;

const countHands = () => {
  const deck = fullDeck();
  const hands = [];
  for (let i = 0; i < 52; i += 1) for (let j = i + 1; j < 52; j += 1) for (let k = j + 1; k < 52; k += 1) hands.push([i, j, k]);
  const scores = hands.map((h) => evaluate(h.map((x) => deck[x])).score);
  const classes = hands.map((h) => evaluate(h.map((x) => deck[x])).cls);
  // How many hands score below / equal to each score, over all hands.
  const sorted = [...scores].sort((x, y) => x - y);
  const countBelow = (s) => {
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] < s) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const countEqualOrBelow = (s) => countBelow(s + 0.5);
  // Hands holding each card, to take out those overlapping hand A.
  const byCard = Array.from({ length: 52 }, () => []);
  hands.forEach((h, idx) => h.forEach((c) => byCard[c].push(idx)));
  let aWins = 0;
  let ties = 0;
  for (let idx = 0; idx < hands.length; idx += 1) {
    const s = scores[idx];
    let below = countBelow(s);
    let equal = countEqualOrBelow(s) - below;
    const [x, y, z] = hands[idx];
    const seen = new Set();
    for (const c of [x, y, z]) {
      for (const other of byCard[c]) {
        if (seen.has(other)) continue;
        seen.add(other);
        if (scores[other] < s) below -= 1;
        else if (scores[other] === s) equal -= 1;
      }
    }
    aWins += below;
    ties += equal;
  }
  return { deals: hands.length * 18424, aWins, ties, pairPlusHands: classes.filter((c) => c >= 1).length };
};

let cached;
const probabilities = () => {
  if (cached) return cached;
  const pWin = A_WINS / DEALS;
  const pTie = TIES / DEALS;
  const pPairPlus = PAIR_PLUS_HANDS / 22100;
  cached = {
    a: { win: pWin, push: pTie, half: 0 },
    b: { win: pWin, push: pTie, half: 0 },
    tie: { win: pTie, push: 0, half: 0 },
    a_pairplus: { win: pPairPlus, push: 0, half: 0 },
    b_pairplus: { win: pPairPlus, push: 0, half: 0 },
  };
  return cached;
};

module.exports = {
  key: "teenpatti",
  name: "Teen Patti",
  bets,
  deal,
  settle,
  probabilities,
  evaluate,
  countHands,
  outcomes: [
    { key: "a", label: "Player A", test: (r) => r.winner === "a" },
    { key: "b", label: "Player B", test: (r) => r.winner === "b" },
    { key: "tie", label: "Tie", test: (r) => r.winner === "tie" },
  ],
  revealMs: () => 5200,
};
