const { drawFresh } = require("../cards");

// Lobby blackjack: a Player hand and a Dealer hand, both played by the
// dealer's rule (draw to 17, stand on all 17s) from an endless shoe.
// A two-card 21 (blackjack) beats any other 21. A busted Player loses even
// if the Dealer busts too. Equal totals push, refunding Player and Dealer
// bets. Side bets: Player blackjack, Dealer blackjack.
const bets = [
  { key: "player", label: "Player", group: "main" },
  { key: "push", label: "Push", group: "main" },
  { key: "dealer", label: "Dealer", group: "main" },
  { key: "player_bj", label: "Player blackjack", group: "side" },
  { key: "dealer_bj", label: "Dealer blackjack", group: "side" },
];

const cardValue = (rank) => (rank === 1 ? 1 : Math.min(rank, 10));
/** Best total (an Ace counts 11 when that doesn't bust). */
const best = (cards) => {
  const hard = cards.reduce((sum, c) => sum + cardValue(c.rank), 0);
  return cards.some((c) => c.rank === 1) && hard + 10 <= 21 ? hard + 10 : hard;
};

const playHand = (next) => {
  const cards = [next(), next()];
  while (best(cards) < 17) cards.push(next());
  const value = best(cards);
  return { cards, total: value, blackjack: cards.length === 2 && value === 21, bust: value > 21 };
};

const compare = (p, d) => {
  if (p.blackjack || d.blackjack) return p.blackjack && d.blackjack ? "push" : p.blackjack ? "player" : "dealer";
  if (p.bust) return "dealer";
  if (d.bust) return "player";
  return p.total > d.total ? "player" : d.total > p.total ? "dealer" : "push";
};

const deal = () => {
  const player = playHand(drawFresh);
  const dealer = playHand(drawFresh);
  return {
    cards: { player: player.cards, dealer: dealer.cards },
    totals: { player: player.total, dealer: dealer.total },
    blackjack: { player: player.blackjack, dealer: dealer.blackjack },
    winner: compare(player, dealer),
  };
};

const settle = (key, result) => {
  if (key === "player" || key === "dealer") return result.winner === key ? "win" : result.winner === "push" ? "push" : "lose";
  if (key === "push") return result.winner === "push" ? "win" : "lose";
  return result.blackjack[key.split("_")[0]] ? "win" : "lose";
};

// Exact: the distribution of how one hand ends (blackjack, 17-21, bust),
// card by card; the two hands are independent with an endless shoe.
const RANK_P = 1 / 13;
const finals = () => {
  const out = { blackjack: 0, bust: 0, 17: 0, 18: 0, 19: 0, 20: 0, 21: 0 };
  const memo = new Map();
  // From a hand with hard total `hard` (aces as 1) and whether it holds an ace.
  const from = (hard, ace) => {
    const key = `${hard}|${ace}`;
    if (memo.has(key)) return memo.get(key);
    const total = ace && hard + 10 <= 21 ? hard + 10 : hard;
    let dist;
    if (hard > 21) dist = { bust: 1 };
    else if (total >= 17) dist = { [total]: 1 };
    else {
      dist = {};
      for (let rank = 1; rank <= 13; rank += 1) {
        const next = from(hard + cardValue(rank), ace || rank === 1);
        for (const [k, p] of Object.entries(next)) dist[k] = (dist[k] ?? 0) + p * RANK_P;
      }
    }
    memo.set(key, dist);
    return dist;
  };
  for (let r1 = 1; r1 <= 13; r1 += 1)
    for (let r2 = 1; r2 <= 13; r2 += 1) {
      const hard = cardValue(r1) + cardValue(r2);
      const ace = r1 === 1 || r2 === 1;
      const w = RANK_P * RANK_P;
      if (ace && hard === 11) {
        out.blackjack += w;
        continue;
      }
      for (const [k, p] of Object.entries(from(hard, ace))) out[k] += w * p;
    }
  return out;
};

let cached;
const probabilities = () => {
  if (cached) return cached;
  const f = finals();
  const totals = [17, 18, 19, 20, 21];
  let player = 0;
  let dealer = 0;
  let push = 0;
  // Player blackjack: wins unless the dealer has one too.
  player += f.blackjack * (1 - f.blackjack);
  push += f.blackjack * f.blackjack;
  dealer += (1 - f.blackjack) * f.blackjack;
  // Neither has blackjack.
  const pNo = 1 - f.blackjack;
  dealer += f.bust * pNo;
  for (const pt of totals) {
    player += f[pt] * f.bust;
    for (const dt of totals) {
      if (pt > dt) player += f[pt] * f[dt];
      else if (dt > pt) dealer += f[pt] * f[dt];
      else push += f[pt] * f[dt];
    }
  }
  cached = {
    player: { win: player, push, half: 0 },
    dealer: { win: dealer, push, half: 0 },
    push: { win: push, push: 0, half: 0 },
    player_bj: { win: f.blackjack, push: 0, half: 0 },
    dealer_bj: { win: f.blackjack, push: 0, half: 0 },
  };
  return cached;
};

module.exports = {
  key: "blackjack",
  name: "Blackjack",
  bets,
  deal,
  settle,
  probabilities,
  finals,
  outcomes: [
    { key: "player", label: "Player", test: (r) => r.winner === "player" },
    { key: "dealer", label: "Dealer", test: (r) => r.winner === "dealer" },
    { key: "push", label: "Push", test: (r) => r.winner === "push" },
  ],
  revealMs: (result) => 1200 + (result.cards.player.length + result.cards.dealer.length) * 700,
};
