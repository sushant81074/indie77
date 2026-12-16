const { drawFresh } = require("../../table/cards");
const baccarat = require("../../table/games/baccarat");

// Baccarat Royale: single-player baccarat. Put chips on Player, Banker
// and/or Tie, then deal. Standard third-card rules from an endless shoe.
// Unlike the live table, a Tie loses Player and Banker bets (as on the
// original). Each bet pays rtp / its exact chance: Player x2.09, Banker
// x2.03, Tie x9.77 at 93%.
const CHOICES = ["player", "banker", "tie"];
const chance = (k) => {
  const p = baccarat.probabilities();
  return k === "tie" ? p.tie.win : p[k].win;
};

module.exports = {
  key: "baccaratroyale",
  name: "Baccarat Royale",
  kind: "slip",
  maxBets: 3,
  choices: (rtp) => CHOICES.map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1), chance: chance(k), odds: rtp / chance(k) })),
  validChoice: (k) => CHOICES.includes(k),
  odds: (k, rtp) => rtp / chance(k),
  draw: () => {
    const r = baccarat.deal();
    return { cards: r.cards, totals: r.totals, winner: r.winner };
  },
  hits: (k, d) => d.winner === k,
  chance,
  drawFresh,
};
