const { drawFresh } = require("../cards");

// Baccarat (punto banco): cards from an endless shoe. Card values: Ace 1,
// 2-9 face value, 10 and pictures 0; a hand counts its total mod 10. The
// standard third-card rules apply. A tie refunds Player and Banker bets.
// Player / Banker pair: the hand's first two cards share a rank.
const bets = [
  { key: "player", label: "Player", group: "main" },
  { key: "tie", label: "Tie", group: "main" },
  { key: "banker", label: "Banker", group: "main" },
  { key: "player_pair", label: "Player pair", group: "side" },
  { key: "banker_pair", label: "Banker pair", group: "side" },
];

const valueOf = (rank) => (rank >= 10 ? 0 : rank);
const total = (values) => values.reduce((sum, v) => sum + v, 0) % 10;

// Whether the banker draws, given its total and the player's third card (null if none).
const bankerDraws = (banker, playerThird) => {
  if (playerThird == null) return banker <= 5;
  if (banker <= 2) return true;
  if (banker === 3) return playerThird !== 8;
  if (banker === 4) return playerThird >= 2 && playerThird <= 7;
  if (banker === 5) return playerThird >= 4 && playerThird <= 7;
  if (banker === 6) return playerThird === 6 || playerThird === 7;
  return false;
};

/** Plays a coup from a card source; returns both hands and the winner. */
const play = (next) => {
  const player = [next(), next()];
  const banker = [next(), next()];
  const pv = () => total(player.map((c) => valueOf(c.rank)));
  const bv = () => total(banker.map((c) => valueOf(c.rank)));
  const natural = pv() >= 8 || bv() >= 8;
  let playerThird = null;
  if (!natural) {
    if (pv() <= 5) {
      player.push(next());
      playerThird = valueOf(player[2].rank);
    }
    if (bankerDraws(bv(), playerThird)) banker.push(next());
  }
  const p = pv();
  const b = bv();
  return {
    cards: { player, banker },
    totals: { player: p, banker: b },
    winner: p > b ? "player" : b > p ? "banker" : "tie",
    pairs: { player: player[0].rank === player[1].rank, banker: banker[0].rank === banker[1].rank },
  };
};

const deal = () => play(drawFresh);

const settle = (key, result) => {
  if (key === "player" || key === "banker") return result.winner === key ? "win" : result.winner === "tie" ? "push" : "lose";
  if (key === "tie") return result.winner === "tie" ? "win" : "lose";
  return result.pairs[key.split("_")[0]] ? "win" : "lose";
};

// Exact: every sequence of card values (0 has chance 4/13, 1-9 1/13 each).
const W = Array.from({ length: 10 }, (_, v) => (v === 0 ? 4 / 13 : 1 / 13));
let cached;
const probabilities = () => {
  if (cached) return cached;
  let player = 0;
  let banker = 0;
  let tie = 0;
  const add = (p, b, w) => {
    if (p > b) player += w;
    else if (b > p) banker += w;
    else tie += w;
  };
  for (let p1 = 0; p1 < 10; p1 += 1)
    for (let p2 = 0; p2 < 10; p2 += 1)
      for (let b1 = 0; b1 < 10; b1 += 1)
        for (let b2 = 0; b2 < 10; b2 += 1) {
          const w4 = W[p1] * W[p2] * W[b1] * W[b2];
          const p = (p1 + p2) % 10;
          const b = (b1 + b2) % 10;
          if (p >= 8 || b >= 8) {
            add(p, b, w4);
            continue;
          }
          const playerOptions = p <= 5 ? [...Array(10).keys()] : [null];
          for (const p3 of playerOptions) {
            const w5 = p3 == null ? w4 : w4 * W[p3];
            const pt = p3 == null ? p : (p + p3) % 10;
            if (bankerDraws(b, p3)) for (let b3 = 0; b3 < 10; b3 += 1) add(pt, (b + b3) % 10, w5 * W[b3]);
            else add(pt, b, w5);
          }
        }
  const pair = 1 / 13;
  cached = {
    player: { win: player, push: tie, half: 0 },
    banker: { win: banker, push: tie, half: 0 },
    tie: { win: tie, push: 0, half: 0 },
    player_pair: { win: pair, push: 0, half: 0 },
    banker_pair: { win: pair, push: 0, half: 0 },
  };
  return cached;
};

module.exports = {
  key: "baccarat",
  name: "Baccarat",
  bets,
  deal,
  settle,
  probabilities,
  outcomes: ["player", "banker", "tie"].map((winner) => ({ key: winner, label: winner[0].toUpperCase() + winner.slice(1), test: (r) => r.winner === winner })),
  revealMs: (result) => 1200 + (result.cards.player.length + result.cards.banker.length) * 750,
};
