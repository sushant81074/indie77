const random = require("../../../core/random");
const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine } = require("./match-engine");
const rules = require("./poker.rules");

// Poker Sit & Go (no-limit Hold'em), on the shared match engine; each hand
// is played by poker.rules.js.
//
// Everyone pays the buy-in and starts with the same chips. Hands are dealt
// one after another, the button moving round; the blinds go up every few
// minutes. A player who runs out of chips is out and takes the next place
// down (players knocked out in the same hand: the one who started it with
// more chips places higher). The last player with chips wins; places are paid
// from the pool of buy-ins less the fee. Leaving (or missing too many turns)
// is going out: the chips in front of you stay in the pot, the rest leave
// the game. If the game's time runs out, places go by chips.
const KEY = "pokersng";
const GAME = "pokersng";
const LEVELS = [
  [10, 20],
  [15, 30],
  [25, 50],
  [50, 100],
  [75, 150],
  [100, 200],
  [150, 300],
  [200, 400],
  [300, 600],
  [400, 800],
  [600, 1200],
  [1000, 2000],
  [1500, 3000],
  [2000, 4000],
  [3000, 6000],
];
// The result of a hand stays on the table this long before the next is dealt.
const BETWEEN_MS = 4500;
const r2 = wallet.round2;

const TABLES = [
  { name: "Heads-up 50", entry: 50, seats: 2, level_minutes: 3, sort: 1 },
  { name: "Heads-up 200 Turbo", entry: 200, seats: 2, level_minutes: 2, sort: 2 },
  { name: "Six-max 50", entry: 50, seats: 6, prizes: [0.65, 0.35], level_minutes: 3, wait_seconds: 90, sort: 3 },
  { name: "Six-max 200 Turbo", entry: 200, seats: 6, prizes: [0.65, 0.35], level_minutes: 2, wait_seconds: 90, sort: 4 },
  // Pot-Limit Omaha.
  { name: "PLO Heads-up 50", variant: "omaha", entry: 50, seats: 2, level_minutes: 3, sort: 5, ensure: true },
  { name: "PLO Six-max 100", variant: "omaha", entry: 100, seats: 6, prizes: [0.65, 0.35], level_minutes: 3, wait_seconds: 90, sort: 6, ensure: true },
].map((t) => ({ chips: 1500, turn_seconds: 20, max_missed: 3, match_minutes: 60, wait_seconds: 60, ...t }));

const levelAt = (m, now) => {
  const ms = Math.max(0, now - new Date(m.started_at).getTime() - START_MS);
  return Math.min(LEVELS.length - 1, Math.floor(ms / ((m.level_minutes || 3) * 60000)));
};
const blindsOf = (level) => ({ small: LEVELS[level][0], big: LEVELS[level][1] });

/** Deals the next hand: the button moves to the next player with chips. */
const dealHand = (m, cs, now) => {
  const n = cs.stacks.length;
  let button = cs.button;
  if (cs.hand_no > 0) {
    for (let k = 1; k <= n; k += 1) {
      const p = (button + k) % n;
      if (cs.stacks[p] > 0) {
        button = p;
        break;
      }
    }
  }
  const level = levelAt(m, now);
  const hand = rules.newHand({ stacks: cs.stacks, button, blinds: blindsOf(level), game: m.variant === "omaha" ? "omaha" : "holdem" });
  return { ...cs, button: hand.button, level, hand, hand_no: cs.hand_no + 1, between: false, events: hand.events };
};

/**
 * The hand is over: stacks updated, players with no chips out (their places
 * by the chips they started it with), and the next hand a moment away.
 */
const afterHand = (m, cs, players, now) => {
  const h = cs.hand;
  const stacks = h.stacks.map((c, p) => (players[p].state === "active" ? c : 0));
  const before = cs.stacks;
  const busted = stacks.map((c, p) => (players[p].state === "active" && c === 0 ? p : -1)).filter((p) => p >= 0);
  const stillIn = stacks.filter((c, p) => c > 0 && players[p].state === "active").length;
  busted.sort((a, b) => before[b] - before[a]);
  busted.forEach((p, i) => Object.assign(players[p], { state: "removed", busted: true, rank: stillIn + 1 + i }));
  return { ...cs, stacks, between: true, next_at: now + BETWEEN_MS, last_result: h.result, last_board: h.board, events: [...(cs.events ?? []), ...busted.map((p) => ({ type: "busted", seat: p }))] };
};

/** Saves a step: an action in the hand, or dealing the next one. */
const save = async (m, cs, players, { seat, auto, type }) => {
  const now = Date.now();
  const set = { cs, players };
  if (cs.between) {
    set.turn = players.findIndex((p) => p.state === "active");
    set.turn_ends_at = new Date(cs.next_at);
  } else {
    set.turn = cs.hand.toAct;
    set.turn_ends_at = new Date(now + 700 + m.turn_seconds * 1000);
  }
  const last = { seat, type, auto, events: cs.events ?? [], hand_no: cs.hand_no, at: new Date(now), turn_no: m.turn_no };
  set.last = last;
  return engine.commit(m, set, last);
};

/** One action by the player whose turn it is (retried if another step got in first). */
const step = async (matchId, seat, action, { auto = false } = {}) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const m = await BoardMatch.findById(matchId).lean();
    if (!m || m.status !== "playing") throw new BoardError("This game is over.");
    const cs = m.cs;
    if (cs.between || !cs.hand || cs.hand.toAct !== seat) throw new BoardError("It isn't your turn.");
    let hand;
    try {
      hand = rules.act(cs.hand, seat, action);
    } catch (error) {
      if (error.rule) throw new BoardError(error.message);
      throw error;
    }
    const players = m.players.map((p) => ({ ...p }));
    players[seat].missed = auto ? players[seat].missed + 1 : 0;
    let next = { ...cs, hand, events: hand.events };
    if (hand.done) next = afterHand(m, next, players, Date.now());
    const done = await save(m, next, players, { seat, auto, type: action.type });
    if (done) return done;
  }
  throw new BoardError("The table moved on; try again.");
};

/** Places and prizes: the last player in (or most chips at time up) first, then by when players went out. */
const outcome = (m, players) => {
  const cs = m.cs;
  const chipsOf = (p) => (cs.hand && !cs.between ? cs.hand.stacks[p] + cs.hand.committed[p] : cs.stacks[p]);
  const inPlay = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active");
  inPlay.sort((a, b) => chipsOf(b.seat) - chipsOf(a.seat));
  inPlay.forEach(({ p }, i) => (p.rank = i + 1));
  // Players who left without a place yet take the places below.
  let next = inPlay.length + players.filter((p) => p.state !== "active" && p.rank).length + 1;
  for (const p of players) if (p.state !== "active" && !p.rank) p.rank = next++;
  const pot = r2(m.entry * m.seats);
  const prize = r2(pot * (1 - m.fee_pct / 100));
  const close = new Map();
  for (const p of players) {
    const share = m.prizes[p.rank - 1] ?? 0;
    p.payout = r2(prize * share);
    close.set(p, { status: p.payout > 0 ? "won" : "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "winning_amount", withdrawable: true, note: `${m.table_name}: place ${p.rank}` }] });
  }
  const paidOut = r2(players.reduce((s, p) => s + (p.payout || 0), 0));
  return { close, pot, paid_out: paidOut, fee: r2(pot - paidOut) };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Poker Sit & Go",
  tables: TABLES,
  minPlayers: 2,
  fromTable: (table) => ({ chips: table.chips || 1500, level_minutes: table.level_minutes || 3, variant: table.variant === "omaha" ? "omaha" : "holdem" }),
  startSet: (match) => {
    const seats = match.seats;
    const cs = { stacks: Array(seats).fill(match.chips || 1500), button: random.integer(0, seats - 1), hand_no: 0, level: 0 };
    const now = Date.now();
    const dealt = dealHand({ ...match, started_at: new Date(now) }, cs, now);
    return { cs: dealt, turn: dealt.hand.toAct };
  },
  turnSet: {},
  viewPlayer: (p, m) => {
    const seat = m.players.indexOf(p);
    const h = m.cs?.hand;
    return {
      chips: m.cs ? (h && !m.cs.between ? h.stacks[seat] : m.cs.stacks[seat]) : 0,
      busted: p.busted || undefined,
    };
  },
  viewMatch: (m) => {
    const cs = m.cs;
    const game = m.variant === "omaha" ? "omaha" : "holdem";
    if (!cs) return { chips: m.chips, level_minutes: m.level_minutes, game };
    const level = cs.level ?? 0;
    return {
      chips: m.chips,
      level_minutes: m.level_minutes,
      game,
      level: level + 1,
      blinds: blindsOf(level),
      next_blinds: LEVELS[level + 1] ? blindsOf(level + 1) : null,
      hand_no: cs.hand_no,
      between: Boolean(cs.between),
      next_at: cs.between ? cs.next_at : null,
      hand: rules.publicOf(cs.hand),
      // At a showdown everyone sees the hands that were shown.
      shown: cs.hand?.done ? cs.hand.result?.shown ?? {} : {},
    };
  },
  viewSeat: (m, seat) => {
    const h = m.cs?.hand;
    if (!h) return {};
    const mine = h.dealt[seat] ? h.hole[seat] : [];
    return { hole: mine, options: !m.cs.between && h.toAct === seat ? rules.options(h, seat) : null };
  },
  rankStill: () => 0,
  alwaysAuto: (m) => Boolean(m.cs?.between),
  autoPlay: async (m) => {
    // Between hands: deal the next one (no one missed anything).
    if (m.cs.between) {
      const next = dealHand(m, m.cs, Date.now());
      return save(m, next, m.players.map((p) => ({ ...p })), { seat: -1, auto: true, type: "deal" });
    }
    const seat = m.cs.hand.toAct;
    return step(m._id, seat, rules.autoAction(m.cs.hand, seat), { auto: true });
  },
  // Leaving or timing out for good: folded out of the hand, chips gone, the next place down.
  outSet: (p, m, seat) => {
    const cs = structuredClone(m.cs);
    const stillIn = m.players.filter((q, i) => i !== seat && q.state === "active").length;
    p.rank = stillIn + 1;
    let fields = {};
    if (cs.hand && !cs.between) {
      cs.hand = rules.forceFold(cs.hand, seat);
      cs.hand.stacks[seat] = 0;
      cs.events = cs.hand.events;
      if (cs.hand.done) {
        const players = m.players.map((q, i) => (i === seat ? p : { ...q }));
        const after = afterHand(m, cs, players, Date.now());
        return { cs: after, turn: players.findIndex((q, i) => i !== seat && q.state === "active"), turn_ends_at: new Date(after.next_at), players };
      }
      fields = { turn: cs.hand.toAct, turn_ends_at: new Date(Date.now() + 700 + m.turn_seconds * 1000) };
    }
    cs.stacks[seat] = 0;
    return { cs, ...fields };
  },
  outcome,
});

/** A player's action: { type: "fold" | "check" | "call" | "allin" } or { type: "raise", to }. */
const move = async (matchId, userId, body = {}) => {
  const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
  if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
  if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The game hasn't started yet." : "This game is over.");
  const seat = m.players.findIndex((p) => String(p.user) === String(userId));
  if (m.players[seat].state !== "active") throw new BoardError("You're out of this game.");
  if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The game is about to start.");
  const type = String(body.type ?? "");
  if (!["fold", "check", "call", "raise", "allin"].includes(type)) throw new BoardError("Unknown action.");
  return step(m._id, seat, type === "raise" ? { type, to: Number(body.to) } : { type });
};

module.exports = { ...engine, BoardError, TABLES, LEVELS, move, levelAt };
