const random = require("../../../core/random");
const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine, finishedCount } = require("./match-engine");
const rules = require("./clash.rules");

// Colour Clash, multiplayer, on the shared match engine (match-engine.js);
// the cards and every rule are in clash.rules.js.
//
// A table sets the rule set (Classic, Mayhem, Flip Side, All Wild) and how
// money works:
// - pool: everyone pays the entry; places are paid by the order players
//   empty their hands (the pool less the fee, split by the table's shares).
// - points: sitting down holds the most a hand can cost (max_points x the
//   point value). The first to go out wins; everyone else pays the points of
//   the cards left in their hand (at most max_points) and the winner takes it
//   all less the fee. Leaving, timing out or the mercy rule costs the most.
//
// Each player sees only their own hand. A move is sent with the card's place
// in the hand and its face, so a hand that changed in between (a catch, a
// swap) is refused rather than playing the wrong card. Calling "last card"
// and catching someone who didn't can be done at any moment. When a turn's
// time runs out the server makes a sensible move and counts a miss.
const KEY = "colourclash";
const GAME = "clash";
const NAMES = { classic: "Classic", mayhem: "Mayhem", flip: "Flip Side", allwild: "All Wild" };
const PLAY_MS = 650;
const TURN_ACTIONS = ["play", "draw", "keep", "colour", "roulette", "challenge"];
const r2 = wallet.round2;

const tablesFor = (variant, label, points) => [
  { name: `${label} Duel 20`, variant, money: "pool", entry: 20, seats: 2 },
  { name: `${label} Four 50`, variant, money: "pool", entry: 50, seats: 4, prizes: [0.7, 0.3] },
  { name: `${label} Points`, variant, money: "points", seats: 4, ...points },
];
const TABLES = [
  ...tablesFor("classic", "Classic", { point_value: 0.5, max_points: 200 }),
  ...tablesFor("mayhem", "Mayhem", { point_value: 0.25, max_points: 400 }),
  ...tablesFor("flip", "Flip Side", { point_value: 0.5, max_points: 200 }),
  ...tablesFor("allwild", "All Wild", { point_value: 0.25, max_points: 300 }),
]
  .map((t, i) => ({ turn_seconds: 20, match_minutes: 20, max_missed: 3, wait_seconds: 60, sort: i + 1, ...t }))
  .map((t) => (t.money === "points" ? { ...t, entry: r2(t.point_value * t.max_points), prizes: [1] } : t));

const strip = (s) => {
  const { events, ...rest } = s;
  return rest;
};
/** Events as everyone may see them (the face played, never a whole card or a drawn card). */
const publicEvents = (events) => events.map(({ card, ...e }) => e);

// ---- Points tables ----
const lossOf = (m, points) => r2(Math.min(m.entry, points * m.point_value));
const outWith = (p, m, points) => {
  p.points = points;
  p.net = -lossOf(m, points);
  p.payout = r2(m.entry - lossOf(m, points));
};
const settleOut = async (m, seat) => {
  const p = m.players[seat];
  if (m.money !== "points" || !p || p.points == null) return;
  await engine.closeEntry(p, {
    status: "lost",
    payout: p.payout,
    credits: [{ amount: p.payout, type: "bet_refund", withdrawable: false, note: `${m.table_name}: out, ${p.points} points` }],
  });
};

/**
 * Applies `action` for `seat` and saves it (retrying if another move got in
 * first). Players the rules put out become finished (in order) or removed (mercy).
 */
const step = async (matchId, seat, action, { auto = false, turnOnly = true } = {}) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const m = await BoardMatch.findById(matchId).lean();
    if (!m || m.status !== "playing") throw new BoardError("This game is over.");
    if (turnOnly && m.cs.turn !== seat) throw new BoardError("It isn't your turn.");
    let s;
    try {
      s = rules.act(m.cs, seat, action);
    } catch (error) {
      if (error.rule) throw new BoardError(error.message);
      throw error;
    }
    const now = Date.now();
    const players = m.players.map((p) => ({ ...p }));
    let placed = finishedCount(players);
    const mercied = [];
    for (let p = 0; p < players.length; p += 1) {
      if (!s.out[p] || m.cs.out[p] || players[p].state !== "active") continue;
      if (s.out[p] === "finished") Object.assign(players[p], { state: "finished", rank: (placed += 1), reached_at: new Date(now) });
      else if (s.out[p] === "mercy") {
        Object.assign(players[p], { state: "removed", mercy: true });
        if (m.money === "points") outWith(players[p], m, m.max_points);
        mercied.push(p);
      }
    }
    const turnMove = TURN_ACTIONS.includes(action.type);
    if (turnMove) players[seat].missed = auto ? players[seat].missed + 1 : 0;
    const last = { seat, type: action.type, auto, events: publicEvents(s.events), at: new Date(now), turn_no: m.turn_no };
    const set = { cs: strip(s), players, turn: s.turn, last };
    if (turnMove) set.turn_ends_at = new Date(now + PLAY_MS + m.turn_seconds * 1000);
    const done = await engine.commit(m, set, { ...last, events: s.events });
    if (!done) continue;
    for (const p of mercied) await settleOut(done, p);
    return done;
  }
  throw new BoardError("The table moved on; try again.");
};

/** Everyone left in the game, by how good their hand is (fewest points first). */
const scoreHands = (m, players) => {
  for (const [seat, p] of players.entries()) {
    if (p.state === "active") p.score = rules.handPoints(m.cs.hands[seat], m.variant, m.cs.side);
  }
};

const outcome = (m, players) => {
  scoreHands(m, players);
  // Pool tables: the prize pool by place (those still in ranked by their hand).
  if (m.money !== "points") return null;
  const inPlay = players.filter((p) => p.state === "active");
  const winner = players.find((p) => p.state === "finished") ?? [...inPlay].sort((a, b) => a.score - b.score)[0] ?? null;
  for (const p of inPlay) if (p !== winner) p.points = Math.min(m.max_points, p.score);
  const losers = players.filter((p) => p !== winner);
  const pot = r2(losers.reduce((s, p) => s + lossOf(m, p.points ?? m.max_points), 0));
  const fee = winner ? r2((pot * m.fee_pct) / 100) : pot;
  const won = r2(pot - fee);
  const close = new Map();
  if (winner) {
    Object.assign(winner, { rank: 1, points: 0, net: won, payout: r2(m.entry + won) });
    close.set(winner, {
      status: "won",
      payout: winner.payout,
      rank: 1,
      credits: [
        { amount: m.entry, type: "bet_refund", withdrawable: false, note: `${m.table_name}: hold returned` },
        { amount: won, type: "winning_amount", withdrawable: true, note: `${m.table_name}: won the game` },
      ],
    });
  }
  const order = [...losers.filter((p) => p.state === "active").sort((a, b) => a.points - b.points), ...losers.filter((p) => p.state !== "active")];
  order.forEach((p, i) => {
    const loss = lossOf(m, p.points ?? m.max_points);
    Object.assign(p, { rank: i + 2, net: -loss, payout: r2(m.entry - loss) });
    close.set(p, { status: "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "bet_refund", withdrawable: false, note: `${m.table_name}: ${p.points} points left` }] });
  });
  return { close, pot, paid_out: won, fee };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Colour Clash",
  tables: TABLES,
  minPlayers: 2,
  fromTable: (table) => {
    const points = table.money === "points";
    return {
      variant: table.variant,
      money: table.money,
      max_points: table.max_points,
      point_value: table.point_value,
      ...(points ? { entry: r2(table.point_value * table.max_points), prizes: [1] } : {}),
    };
  },
  startSet: (match) => {
    const s = rules.deal(match.variant, match.seats, random.integer(0, match.seats - 1));
    return { cs: strip(s), turn: s.turn };
  },
  turnSet: {},
  viewPlayer: (p, m) => ({
    cards: m.cs?.hands?.[m.players.indexOf(p)]?.length,
    points: p.points ?? undefined,
    net: p.net ?? undefined,
    mercy: p.mercy || undefined,
  }),
  viewMatch: (m) => ({
    variant: m.variant,
    variant_name: NAMES[m.variant],
    money: m.money,
    point_value: m.point_value,
    max_points: m.max_points,
    ...(m.cs ? rules.publicOf(m.cs) : {}),
    // Every hand is shown when the game ends.
    ...(m.status === "finished" && m.cs ? { hands: m.cs.hands.map((h) => h.map((c) => rules.faceOf(c, m.cs.side))), scores: m.players.map((p) => p.score ?? null) } : {}),
  }),
  // A player's own hand, as faces (in Flip Side they never see their cards' other side).
  viewSeat: (m, seat) => {
    const s = m.cs;
    if (!s) return {};
    const hand = s.hands[seat] ?? [];
    return {
      hand: hand.map((c) => rules.faceOf(c, s.side)),
      drawn_index: s.phase === "drawn" && s.turn === seat ? hand.lastIndexOf(s.drawn) : null,
      playable: s.turn === seat && (s.phase === "play" || s.phase === "drawn") ? hand.map((c) => (s.phase === "drawn" ? c === s.drawn : rules.playable(s, c))) : [],
    };
  },
  rankStill: (a, b) => (a.score ?? 0) - (b.score ?? 0),
  autoPlay: async (m) => {
    const seat = m.cs.turn;
    try {
      return await step(m._id, seat, rules.autoAction(m.cs, seat), { auto: true });
    } catch {
      return step(m._id, seat, { type: "draw" }, { auto: true }).catch(() => null);
    }
  },
  // Leaving (or timing out for good): the cards go under the draw pile and the game moves on.
  outSet: (p, m, seat) => {
    if (m.money === "points") outWith(p, m, m.max_points);
    const s = structuredClone(m.cs);
    s.out[seat] = "left";
    s.draw.push(...s.hands[seat]);
    s.hands[seat] = [];
    if (s.vulnerable === seat) s.vulnerable = null;
    if (s.challenge?.from === seat) s.challenge = null;
    if (s.turn === seat || (s.phase === "challenge" && !s.challenge)) {
      s.phase = "play";
      s.pending = null;
      s.drawn = null;
      s.picker = null;
      s.challenge = null;
      s.turn = rules.after(s, seat);
    }
    return { cs: s, turn: s.turn };
  },
  afterOut: (m, seat) => settleOut(m, seat),
  outcome,
});

/**
 * A move by the player: { type: "play", index, face, colour?, target?, call? }
 * (the card at that place in their hand, which must still show that face),
 * "draw", "keep", { type: "colour" | "roulette", colour }, { type:
 * "challenge", challenge }, "call" (last card) or { type: "catch", target }.
 */
const move = async (matchId, userId, body = {}) => {
  const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
  if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
  if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The game hasn't started yet." : "This game is over.");
  const seat = m.players.findIndex((p) => String(p.user) === String(userId));
  if (m.players[seat].state !== "active") throw new BoardError("You're out of this game.");
  if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The game is about to start.");
  const type = String(body.type ?? "");
  const action = { type };
  if (type === "play") {
    const index = Number(body.index);
    const card = m.cs.hands[seat]?.[index];
    if (!card || rules.faceOf(card, m.cs.side) !== body.face) throw new BoardError("Your hand changed: pick the card again.");
    Object.assign(action, { card, colour: body.colour, target: body.target == null ? undefined : Number(body.target), call: Boolean(body.call) });
  } else if (type === "colour" || type === "roulette") action.colour = body.colour;
  else if (type === "challenge") action.challenge = Boolean(body.challenge);
  else if (type === "catch") action.target = Number(body.target);
  else if (!["draw", "keep", "call"].includes(type)) throw new BoardError("Unknown move.");
  return step(m._id, seat, action, { turnOnly: !["call", "catch"].includes(type) });
};

module.exports = { ...engine, BoardError, TABLES, NAMES, move, holdOf: (pv, max) => r2(pv * max) };
