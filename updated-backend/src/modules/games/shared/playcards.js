const Playcard = require("../../../models/playcard.model");

const shuffle = (items) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// The 52 ranked cards, shuffled.
const shuffledDeck = async () => shuffle(await Playcard.find({ rank: { $ne: null } }).select("-_id -__v").lean());

const sameRank = (a, b) => a.rank === b.rank;

module.exports = { shuffle, shuffledDeck, sameRank };
