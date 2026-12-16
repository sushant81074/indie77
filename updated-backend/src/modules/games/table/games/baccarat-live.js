const TableShoe = require("../../../../models/games/table/shoe.model");
const rules = require("../../board/baccarat.rules");

// Baccarat Live: punto banco at one shared table, dealt from a real 8-deck
// shoe that everyone watches go down. The first card of each shoe is turned
// and as many burned; the cut card sits 16 cards from the end, and the coup
// it comes out in is the shoe's last. Fixed payouts: Player 1:1, Banker 1:1
// less 5%, Tie 8:1 (Player and Banker bets returned), Player / Banker Pair
// 11:1. Results can't be chosen by the admin: the cards come out of the shoe.
const KEY = "baccaratlive";
const SUIT = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
const toCard = (code) => ({ rank: rules.RANKS.indexOf(code[0]) + 1, suit: SUIT[code[1]], code });

const bets = [
  { key: "player", label: "Player", group: "main" },
  { key: "tie", label: "Tie", group: "main" },
  { key: "banker", label: "Banker", group: "main" },
  { key: "player_pair", label: "Player pair", group: "side" },
  { key: "banker_pair", label: "Banker pair", group: "side" },
];

/** The shoe being dealt, or a new one (numbered on from the last). */
const activeShoe = async () => {
  const shoe = await TableShoe.findOne({ game: KEY, status: "active" }).lean();
  if (shoe) return shoe;
  const last = await TableShoe.findOne({ game: KEY }).sort({ shoe_no: -1 }).select("shoe_no").lean();
  const fresh = rules.newShoe({ decks: 8, cutFromEnd: 16 });
  try {
    return (await TableShoe.create({ game: KEY, shoe_no: (last?.shoe_no ?? 0) + 1, cards: fresh.cards, pos: fresh.pos, cut: fresh.cut, burned: fresh.burned })).toObject();
  } catch (error) {
    if (error.code === 11000) return TableShoe.findOne({ game: KEY, status: "active" }).lean();
    throw error;
  }
};

/** Deals the round's coup from the shoe (the shoe's position moves on only if nobody else dealt from it first). */
const dealRound = async () => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const doc = await activeShoe();
    const shoe = { cards: doc.cards, pos: doc.pos, cut: doc.cut };
    const r = rules.puntoBanco(shoe);
    const last = rules.cutReached(shoe);
    const entry = { w: r.winner[0], pp: r.pairs.player || undefined, bp: r.pairs.banker || undefined, p: r.totals.player, b: r.totals.banker, n: r.natural || undefined };
    const saved = await TableShoe.findOneAndUpdate(
      { _id: doc._id, pos: doc.pos, status: "active" },
      { $set: { pos: shoe.pos, ...(last ? { status: "done" } : {}) }, $push: { road: entry } },
      { new: true }
    ).lean();
    if (!saved) continue;
    return {
      cards: { player: r.cards.player.map(toCard), banker: r.cards.banker.map(toCard) },
      totals: r.totals,
      winner: r.winner,
      pairs: r.pairs,
      natural: r.natural,
      shoe: { no: saved.shoe_no, coup: saved.road.length, left: saved.cards.length - saved.pos, size: saved.cards.length, last, burned: doc.road.length === 0 ? saved.burned.map(toCard) : undefined },
      road: saved.road,
    };
  }
  throw new Error("The shoe is busy.");
};

/** Where the shoe stands, for players arriving between coups. */
const shoeState = async () => {
  const doc = await TableShoe.findOne({ game: KEY }).sort({ shoe_no: -1 }).lean();
  if (!doc) return null;
  return { no: doc.shoe_no, coup: doc.road.length, left: doc.cards.length - doc.pos, size: doc.cards.length, last: doc.status === "done", road: doc.road };
};

module.exports = {
  key: KEY,
  name: "Baccarat Live",
  bets,
  dealRound,
  shoeState,
  fixedOdds: rules.PAYOUTS,
  settle: (key, result) => rules.settleBet(key, result),
  // Exact chances aren't used for the payouts (fixed), only shown: an 8-deck shoe's.
  probabilities: () => ({
    player: { win: 0.446247, push: 0.095156, half: 0 },
    banker: { win: 0.458597, push: 0.095156, half: 0 },
    tie: { win: 0.095156, push: 0, half: 0 },
    player_pair: { win: 0.074699, push: 0, half: 0 },
    banker_pair: { win: 0.074699, push: 0, half: 0 },
  }),
  outcomes: [],
  noForce: true,
  revealMs: (result) => 1200 + (result.cards.player.length + result.cards.banker.length) * 750,
};
