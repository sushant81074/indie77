const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine, activeSeats } = require("./match-engine");
const rules = require("./rummy.rules");

// Multiplayer 13-card Points Rummy (one deal), on the shared match engine
// (match-engine.js); the cards and scoring are in rummy.rules.js.
//
// Money: a table sets what a point is worth. Sitting down holds 80 points'
// worth (the most a hand can lose). At the end of the deal each loser pays
// their points x the point value, the winner takes the total less the
// platform's fee, and everyone gets the rest of their hold back. A player who
// drops (or leaves, or is put out for missed turns) loses 20 points if they
// hadn't drawn a card yet, 40 if they had, and gets the rest back at once.
// A wrong declaration costs 80.
//
// A turn: draw from the closed stock or take the open card (never a joker),
// then discard one card, or declare with it. A declaration is checked by the
// server: if the 13 cards left can be grouped (two sequences, one pure, the
// rest sets or sequences), the player wins the deal; the other hands are
// scored in their best arrangement. Each player sees only their own cards;
// every hand is shown when the deal ends.
//
// A table fills like the board games; when the wait runs out, two or more
// players start without the empty seats. When a turn's time runs out the
// server draws from the stock and lets go the card that helps least, and
// counts a missed turn. When the deal's time is up, the fewest points wins.
const KEY = "rummylive";
const GAME = "rummy";
const HOLD_POINTS = rules.MAX_POINTS;
// How long the page takes to show a discard before the next turn's timer starts.
const PASS_MS = 700;
// A player who draws late still has this long to discard.
const DISCARD_GRACE_MS = 6000;

const holdOf = (pointValue) => wallet.round2(pointValue * HOLD_POINTS);
const lossOf = (m, points) => wallet.round2(Math.min(m.entry, points * m.point_value));
const penaltyOf = (player) => (player.drawn ? rules.MIDDLE_DROP : rules.FIRST_DROP);

const TABLES = [
  { name: "Rookie", point_value: 0.25, seats: 2, sort: 1 },
  { name: "Points 1", point_value: 1, seats: 2, sort: 2 },
  { name: "Points 2", point_value: 2, seats: 2, sort: 3 },
  { name: "Points 5", point_value: 5, seats: 2, sort: 4 },
  { name: "Six Rookie", point_value: 0.25, seats: 6, wait_seconds: 45, sort: 5 },
  { name: "Six 1", point_value: 1, seats: 6, wait_seconds: 45, sort: 6 },
  { name: "Six 5", point_value: 5, seats: 6, wait_seconds: 45, sort: 7 },
].map((table) => ({ turn_seconds: 30, match_minutes: 20, max_missed: 3, wait_seconds: 60, ...table, entry: holdOf(table.point_value) }));

const NEW_TURN = { phase: "draw" };

/** A hand's points and groups as it stands: with 14 cards, after letting go of the card that helps least. */
const scoreOf = (hand, cut) => {
  if (hand.length > rules.HAND) {
    const out = rules.bestDiscard(hand, cut);
    return rules.scoreHand(rules.without(hand, out.card), cut);
  }
  return rules.scoreHand(hand, cut);
};

/** The open pile without its top card, shuffled into a new stock (the stock ran out). */
const restock = (m) => {
  const top = m.discard[m.discard.length - 1];
  return { stock: rules.shuffle(m.discard.slice(0, -1)), discard: top ? [top] : [] };
};

/** Takes a card: from the closed stock, or the open card. */
const drawCard = (m, from) => {
  let { stock, discard } = m;
  if (from === "open") {
    const card = discard[discard.length - 1];
    if (!card) throw new BoardError("There is no open card.");
    if (rules.isJoker(card, rules.wildRankOf(m.cut))) throw new BoardError("A joker can't be taken from the open pile.");
    return { card, stock, discard: discard.slice(0, -1) };
  }
  if (!stock.length) ({ stock, discard } = restock(m));
  if (!stock.length) throw new BoardError("No cards left to draw.");
  return { card: stock[0], stock: stock.slice(1), discard };
};

/** The turn passes to the next player in the deal. */
const passSet = (m, players, now) => ({ turn: engine.nextSeat(players, m.turn), turn_ends_at: new Date(now + PASS_MS + m.turn_seconds * 1000), ...NEW_TURN });

/** Settles a player who is out of the deal: their penalty, and the rest of their hold back now. */
const settleOut = async (m, seat) => {
  const p = m.players[seat];
  if (!p || p.points == null) return;
  const payout = wallet.round2(m.entry - lossOf(m, p.points));
  await engine.closeEntry(p, { status: "lost", payout, credits: [{ amount: payout, type: "bet_refund", withdrawable: false, note: `${m.table_name}: ${p.wrong_show ? "wrong declaration" : "dropped"}, ${p.points} points` }] });
};

/** Marks the player out of the deal with `points` lost. */
const outWith = (p, m, points) => {
  p.points = points;
  p.net = -lossOf(m, points);
  p.payout = wallet.round2(m.entry - lossOf(m, points));
};

/**
 * A step by the player whose turn it is, or by the server for them (`auto`:
 * draw from the stock if they haven't, then let go of the card that helps least).
 */
const play = async (m, action) => {
  const now = Date.now();
  const seat = m.turn;
  const players = m.players.map((p) => ({ ...p }));
  const player = players[seat];
  const set = { players };
  const last = { seat, at: new Date(now), turn_no: m.turn_no };
  const log = { ...last };

  if (action.type === "auto") {
    let hand = player.hand;
    if (m.phase === "draw") {
      const drawn = drawCard(m, "stock");
      hand = [...hand, drawn.card];
      Object.assign(set, { stock: drawn.stock, discard: drawn.discard });
      Object.assign(last, { draw: "stock" });
      Object.assign(log, { draw: "stock", card: drawn.card });
      player.drawn = true;
    }
    const out = rules.bestDiscard(hand, m.cut).card;
    player.hand = rules.without(hand, out);
    player.missed += 1;
    set.discard = [...(set.discard ?? m.discard), out];
    Object.assign(last, { discard: out, auto: true });
    Object.assign(log, { discard: out, auto: true });
    return engine.commit(m, { ...set, ...passSet(m, players, now), last }, log);
  }

  if (action.type === "draw") {
    if (m.phase !== "draw") throw new BoardError("You have drawn already: discard a card.");
    const drawn = drawCard(m, action.from);
    player.hand = [...player.hand, drawn.card];
    player.drawn = true;
    Object.assign(set, { stock: drawn.stock, discard: drawn.discard, phase: "discard" });
    // The open card is seen by everyone; a card from the stock only by the player.
    Object.assign(last, { draw: action.from, ...(action.from === "open" ? { card: drawn.card } : {}) });
    Object.assign(log, { draw: action.from, card: drawn.card });
    const ends = new Date(m.turn_ends_at).getTime();
    if (ends - now < DISCARD_GRACE_MS) set.turn_ends_at = new Date(now + DISCARD_GRACE_MS);
    return engine.commit(m, { ...set, last }, log);
  }

  if (action.type === "drop") {
    if (m.phase !== "draw") throw new BoardError("You can only drop before you draw.");
    player.state = "dropped";
    player.missed = 0;
    outWith(player, m, penaltyOf(player));
    Object.assign(last, { dropped: true, points: player.points });
    const done = await engine.commit(m, { ...set, ...passSet(m, players, now), last }, { ...log, dropped: true, points: player.points });
    if (done) await settleOut(done, seat);
    return done;
  }

  // Discard, or declare with the card let go.
  if (m.phase !== "discard") throw new BoardError("Draw a card first.");
  const hand = rules.without(player.hand, action.card);
  if (!hand) throw new BoardError("That card isn't in your hand.");
  player.hand = hand;
  player.missed = 0;
  set.discard = [...m.discard, action.card];
  if (action.type === "discard") {
    Object.assign(last, { discard: action.card });
    return engine.commit(m, { ...set, ...passSet(m, players, now), last }, { ...log, discard: action.card });
  }
  const score = rules.scoreHand(hand, m.cut);
  Object.assign(last, { declared: true, valid: score.valid, card: action.card });
  if (score.valid) {
    player.state = "finished";
    player.rank = 1;
    player.groups = score.groups;
    player.points = 0;
    return engine.commit(m, { ...set, last }, { ...log, declared: true, valid: true, card: action.card, groups: score.groups });
  }
  player.state = "dropped";
  player.wrong_show = true;
  player.groups = score.groups;
  outWith(player, m, rules.WRONG_SHOW);
  const done = await engine.commit(m, { ...set, ...passSet(m, players, now), last }, { ...log, declared: true, valid: false, card: action.card, points: score.points });
  if (done) await settleOut(done, seat);
  return done;
};

/**
 * The end of the deal: the winner (a correct declaration, the last player
 * in, or with time up the fewest points) takes what the others lose, less the
 * fee; everyone else gets back their hold less their points.
 */
const outcome = (m, players) => {
  const scores = new Map();
  for (const p of players) {
    if (p.state !== "active") continue;
    const s = scoreOf(p.hand ?? [], m.cut);
    scores.set(p, s);
    p.points = s.points;
    p.groups = s.groups;
  }
  const inPlay = players.filter((p) => p.state === "active");
  const winner = players.find((p) => p.state === "finished") ?? [...inPlay].sort((a, b) => a.points - b.points)[0] ?? null;
  const losers = players.filter((p) => p !== winner);
  const pot = wallet.round2(losers.reduce((s, p) => s + lossOf(m, p.points ?? HOLD_POINTS), 0));
  const fee = winner ? wallet.round2((pot * m.fee_pct) / 100) : pot;
  const won = wallet.round2(pot - fee);
  const close = new Map();
  if (winner) {
    winner.rank = 1;
    winner.points = 0;
    winner.net = won;
    winner.payout = wallet.round2(m.entry + won);
    close.set(winner, {
      status: "won",
      payout: winner.payout,
      rank: 1,
      credits: [
        { amount: m.entry, type: "bet_refund", withdrawable: false, note: `${m.table_name}: hold returned` },
        { amount: won, type: "winning_amount", withdrawable: true, note: `${m.table_name}: won the deal` },
      ],
    });
  }
  // Losers in play by their points, then those already out.
  const order = [...losers.filter((p) => p.state === "active").sort((a, b) => a.points - b.points), ...losers.filter((p) => p.state !== "active")];
  order.forEach((p, i) => {
    p.rank = i + 2;
    const loss = lossOf(m, p.points ?? HOLD_POINTS);
    p.net = -loss;
    p.payout = wallet.round2(m.entry - loss);
    close.set(p, { status: "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "bet_refund", withdrawable: false, note: `${m.table_name}: lost ${p.points} points` }] });
  });
  return { close, pot, paid_out: won, fee };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Rummy",
  tables: TABLES,
  minPlayers: 2,
  fromTable: (table) => ({ point_value: table.point_value, entry: holdOf(table.point_value) }),
  startSet: (match) => {
    const { hands, cut, discard, stock } = rules.deal(match.seats);
    return {
      ...NEW_TURN,
      cut,
      discard,
      stock,
      ...Object.fromEntries(match.players.slice(0, match.seats).flatMap((_, seat) => [[`players.${seat}.hand`, hands[seat]], [`players.${seat}.drawn`, false]])),
    };
  },
  turnSet: NEW_TURN,
  viewPlayer: (p, m) => {
    const over = m.status === "finished";
    return {
      cards: p.hand?.length ?? 0,
      // Whether a drop now costs the first-drop or the middle-drop points.
      drawn: Boolean(p.drawn),
      points: p.points,
      net: p.net,
      wrong_show: p.wrong_show || undefined,
      // Every hand is shown when the deal is over.
      ...(over ? { hand: p.hand, groups: p.groups } : p.state === "finished" ? { groups: p.groups } : {}),
    };
  },
  viewMatch: (m) => ({
    phase: m.phase,
    point_value: m.point_value,
    max_points: HOLD_POINTS,
    cut: m.cut,
    wild_rank: m.cut ? rules.RANKS[rules.wildRankOf(m.cut) - 1] : null,
    // The open pile's last few cards (the top one last), and how many are in each pile.
    open: (m.discard ?? []).slice(-4),
    open_count: m.discard?.length ?? 0,
    stock_count: m.stock?.length ?? 0,
  }),
  viewSeat: (m, seat) => ({ hand: m.players[seat].hand ?? [] }),
  rankStill: (a, b) => (a.points ?? 0) - (b.points ?? 0),
  autoPlay: (m) => play(m, { type: "auto" }),
  outSet: (p, m) => outWith(p, m, penaltyOf(p)),
  afterOut: (m, seat) => settleOut(m, seat),
  outcome,
});

const act = async (matchId, userId, action) => {
  const m = await engine.myTurn(matchId, userId);
  const done = await play(m, action);
  if (!done) throw new BoardError("That turn has already been played.");
  return done;
};

/** Draws a card: `from` "stock" (closed) or "open" (the top of the open pile). */
const draw = (matchId, userId, from) => act(matchId, userId, { type: "draw", from: from === "open" ? "open" : "stock" });
/** Lets go of `card` (after drawing). */
const discard = (matchId, userId, card) => act(matchId, userId, { type: "discard", card });
/** Declares, letting go of `card`; a hand that can't be grouped loses 80 points. */
const declare = (matchId, userId, card) => act(matchId, userId, { type: "declare", card });
/** Folds the hand before drawing: 20 points in the first round, 40 after. */
const drop = (matchId, userId) => act(matchId, userId, { type: "drop" });

module.exports = { ...engine, BoardError, START_MS, draw, discard, declare, drop, TABLES, holdOf, lossOf, activeSeats };
