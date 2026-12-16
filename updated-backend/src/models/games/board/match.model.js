const mongoose = require("mongoose");

// A multiplayer match: its seats, whose turn it is and until when, and how
// it ended. Table settings are copied in when it opens, so editing a table
// never changes a match in play.
const PlayerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    entry: { type: mongoose.Schema.Types.ObjectId, ref: "BoardEntry", default: null },
    name: { type: String, default: "" },
    // Set when the match starts (by seat).
    color: { type: String, default: "" },
    // The entry is taken right after the seat is claimed; a match starts only with every seat paid.
    paid: { type: Boolean, default: false },
    joined_at: { type: Date, default: Date.now },
    pos: { type: Number, default: 0 },
    // When the token reached its square (earlier wins a tie when time runs out).
    reached_at: { type: Date, default: null },
    missed: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    // Ludo: each token's progress (0 in the yard … 57 home) and their sum.
    tokens: { type: [Number], default: undefined },
    score: { type: Number, default: 0 },
    // Rummy: the cards held (only their owner sees them), whether they have
    // drawn yet this deal (a later drop costs more), the points they lose by
    // and their hand as scored at the end, and what the deal won or lost them.
    hand: { type: [String], default: undefined },
    drawn: { type: Boolean, default: false },
    points: { type: Number, default: null },
    groups: { type: mongoose.Schema.Types.Mixed, default: undefined },
    wrong_show: { type: Boolean, default: false },
    // Colour Clash Mayhem: put out for holding 25 cards or more.
    mercy: { type: Boolean, default: false },
    // Poker Sit & Go: knocked out (ran out of chips).
    busted: { type: Boolean, default: false },
    net: { type: Number, default: null },
    // Teen Patti: whether they have looked at their cards (a seen player
    // bets double), what they have put in the pot, whether they packed, and
    // whether their cards were shown at the end.
    seen: { type: Boolean, default: false },
    staked: { type: Number, default: 0 },
    packed: { type: Boolean, default: false },
    shown: { type: Boolean, default: false },
    hand_name: { type: String, default: undefined },
    // dropped: Rummy, folded the hand (or declared wrongly).
    state: { type: String, enum: ["active", "finished", "left", "removed", "dropped"], default: "active" },
    rank: { type: Number, default: null },
    payout: { type: Number, default: 0 },
  },
  { _id: false }
);

const BoardMatchSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: "BoardTable", required: true },
    table_name: { type: String, default: "" },
    entry: { type: Number, required: true },
    seats: { type: Number, required: true },
    fee_pct: { type: Number, required: true },
    prizes: { type: [Number], default: [1] },
    turn_seconds: { type: Number, required: true },
    max_missed: { type: Number, required: true },
    match_seconds: { type: Number, required: true },
    // Ludo: tokens per player, and whether the player to act rolls or moves (with the die they rolled).
    tokens: { type: Number, default: undefined },
    phase: { type: String, enum: ["roll", "move", "draw", "discard", "bet", "sideshow"], default: "roll" },
    die: { type: Number, default: null },
    // Rummy: the value of a point (the entry held is the most a hand can lose),
    // the cut card that makes its rank wild, the open pile and the closed stock.
    point_value: { type: Number, default: undefined },
    cut: { type: String, default: undefined },
    discard: { type: [String], default: undefined },
    stock: { type: [String], default: undefined },
    // Teen Patti: the current (blind) stake, the table's limits, a sideshow
    // waiting for its answer ({ from, to }), the cards two players showed each
    // other in a sideshow ([{ viewer, seat }]), and how the hand was decided.
    stake: { type: Number, default: undefined },
    chaal_limit: { type: Number, default: undefined },
    pot_limit: { type: Number, default: undefined },
    sideshow: { type: mongoose.Schema.Types.Mixed, default: null },
    peeks: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    showdown: { type: mongoose.Schema.Types.Mixed, default: null },
    // Colour Clash: the rule set, how money works ("pool": entry and prizes by
    // place; "points": losers pay their cards' points x point_value, at most
    // max_points), and the whole game state (hands, piles, whose turn,
    // clash.rules.js); players only ever see their own hand.
    variant: { type: String, default: undefined },
    money: { type: String, enum: ["pool", "points"], default: undefined },
    max_points: { type: Number, default: undefined },
    cs: { type: mongoose.Schema.Types.Mixed, default: undefined },
    // Card games (cardgame.engine.js): the seat whose timed-out turn the server is finishing.
    autoing: { type: Number, default: null },
    // Poker Sit & Go: the chips everyone starts with and how long each blind level lasts.
    chips: { type: Number, default: undefined },
    level_minutes: { type: Number, default: undefined },
    // Chess: each side's minutes on the clock and the seconds added after each move.
    clock_minutes: { type: Number, default: undefined },
    clock_increment: { type: Number, default: undefined },
    status: { type: String, enum: ["waiting", "playing", "finished", "cancelled"], default: "waiting" },
    players: { type: [PlayerSchema], default: [] },
    wait_until: { type: Date, required: true },
    started_at: { type: Date, default: null },
    ends_at: { type: Date, default: null },
    finished_at: { type: Date, default: null },
    // Whose turn (an index into players), counted so each turn is played once.
    turn: { type: Number, default: 0 },
    turn_no: { type: Number, default: 0 },
    turn_ends_at: { type: Date, default: null },
    // The last roll, for the page to animate, and the whole match's rolls for the admin.
    last: { type: mongoose.Schema.Types.Mixed, default: null },
    log: { type: [mongoose.Schema.Types.Mixed], default: [] },
    reason: { type: String, default: "" },
    pot: { type: Number, default: 0 },
    fee: { type: Number, default: 0 },
    paid_out: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "board_matches" }
);
BoardMatchSchema.index({ status: 1, table: 1, createdAt: 1 });
BoardMatchSchema.index({ "players.user": 1, status: 1 });

module.exports = mongoose.model("BoardMatch", BoardMatchSchema);
