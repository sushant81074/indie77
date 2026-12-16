const random = require("../../../../core/random");

// Four Aces: the four aces lie face down in a random order. The player
// marks 1, 2 or 3 suits, then turns one card: it wins if that ace is one of
// the marked suits (chance n / 4) and pays rtp x 4 / n (so x3.72, x1.86 or
// x1.24 at 93%). One click: the stake is taken and settled as the card turns.
const SUITS = ["spades", "hearts", "clubs", "diamonds"];
const pays = (n, rtp) => (rtp * 4) / n;

const validate = (body) => {
  const suits = Array.isArray(body.suits) ? [...new Set(body.suits.map(String))] : [];
  if (suits.length < 1 || suits.length > 3 || suits.some((s) => !SUITS.includes(s))) return { error: "Choose 1 to 3 suits." };
  const card = Number(body.card);
  if (!Number.isInteger(card) || card < 0 || card > 3) return { error: "Pick one of the four cards." };
  return { params: { suits: SUITS.filter((s) => suits.includes(s)), card } };
};

const draw = () => {
  const order = [...SUITS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { order };
};

const settle = (params, result, rtp) => {
  const suit = result.order[params.card];
  const won = params.suits.includes(suit);
  return { suit, won, multiplier: won ? pays(params.suits.length, rtp) : 0 };
};

module.exports = {
  key: "fouraces",
  name: "Four Aces",
  kind: "single",
  info: (rtp) => ({ suits: SUITS, pays: { 1: pays(1, rtp), 2: pays(2, rtp), 3: pays(3, rtp) } }),
  validate,
  maxMultiplier: (params, rtp) => pays(params.suits.length, rtp),
  draw,
  settle,
  pays,
  SUITS,
};
