const random = require("../../../../core/random");

// Red Queen (find the lady): three cards face down, one of them the Queen
// of Hearts, the others two black kings. Turn one: the queen pays rtp x 3
// (x2.79 at 93%). One click.
const validate = (body) => {
  const card = Number(body.card);
  if (!Number.isInteger(card) || card < 0 || card > 2) return { error: "Pick one of the three cards." };
  return { params: { card } };
};

module.exports = {
  key: "redqueen",
  name: "Red Queen",
  kind: "single",
  info: (rtp) => ({ cards: 3, pays: rtp * 3 }),
  validate,
  maxMultiplier: (params, rtp) => rtp * 3,
  draw: () => {
    const queen = random.integer(0, 2);
    const kings = random.integer(0, 1) ? ["spades", "clubs"] : ["clubs", "spades"];
    let k = 0;
    return { queen, cards: [0, 1, 2].map((i) => (i === queen ? { rank: 12, suit: "hearts" } : { rank: 13, suit: kings[k++] })) };
  },
  settle: (params, result, rtp) => {
    const won = result.queen === params.card;
    return { won, multiplier: won ? rtp * 3 : 0 };
  },
};
