const BoardEntry = require("../../../models/games/board/entry.model");
const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine } = require("./match-engine");
const rules = require("./teenpatti.rules");

// Multiplayer Teen Patti (one hand per table), on the shared match engine
// (match-engine.js); hand rankings are in teenpatti.rules.js.
//
// Sitting down pays the boot into the pot; the hand is dealt once every seat
// is taken (or, when the wait runs out, to the two or more seated). Each
// player starts blind: the server keeps their cards from them until they
// choose to see them. On their turn a blind player bets the stake (or twice
// it, a raise that doubles the stake); a seen player bets twice the stake (or
// four times, raising). Bets come out of the wallet as they are made.
//
// A player can pack (fold) on their turn; leaving or letting the turn's time
// run out packs too. A seen player can ask the seen player before them for a
// sideshow (paying a seen bet): if accepted, the two compare cards privately
// and the weaker packs (the asker, on a tie); the other has a short time to
// answer, and silence declines. With two players left either can ask for a
// show (paying their bet): the better hand wins (on a tie, the one who asked
// loses). When the pot reaches the table's pot limit, or the hand's time is
// up, every hand still in is shown and the best wins (equal best hands share).
// The last player in wins without showing.
//
// The winner takes the pot less the platform's fee on what they win from
// the others.
const KEY = "teenpattilive";
const GAME = "teenpatti";
const PASS_MS = 600;
const SIDESHOW_MS = 12000;

const TABLES = [
  { name: "Boot 1", entry: 1, seats: 5, sort: 1 },
  { name: "Boot 5", entry: 5, seats: 5, sort: 2 },
  { name: "Boot 10", entry: 10, seats: 5, sort: 3 },
  { name: "Boot 50", entry: 50, seats: 5, sort: 4 },
  { name: "Heads-up 10", entry: 10, seats: 2, wait_seconds: 60, sort: 5 },
  { name: "Heads-up 100", entry: 100, seats: 2, wait_seconds: 60, sort: 6 },
].map((table) => ({ turn_seconds: 20, match_minutes: 10, max_missed: 1, wait_seconds: 40, chaal_limit: table.entry * 128, pot_limit: table.entry * 1024, ...table }));

const NEW_TURN = { phase: "bet", sideshow: null };
const r2 = wallet.round2;
/** What the player bets at `stake`: the stake blind, twice it seen. */
const betOf = (p, stake) => r2(stake * (p.seen ? 2 : 1));
const inPlay = (players) => players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active");
/** The player still in before `seat`, going back round the table. */
const prevSeat = (players, seat) => {
  for (let k = 1; k < players.length; k += 1) {
    const s = (seat - k + players.length) % players.length;
    if (players[s].state === "active") return s;
  }
  return seat;
};
/** The best of the hands at `seats` (all of them on a tie). */
const bestOf = (players, seats) => {
  let best = [seats[0]];
  for (const s of seats.slice(1)) {
    const c = rules.compare(players[s].hand, players[best[0]].hand);
    if (c > 0) best = [s];
    else if (c === 0) best.push(s);
  }
  return best;
};

/** Takes a bet from the player's wallet onto their entry; gives back a way to undo it. */
const pay = async (m, seat, amount, what) => {
  const p = m.players[seat];
  const tags = engine.tagsOf(p.entry);
  const res = await wallet.debit(p.user, amount, "bet_amount", { ...tags, note: `${m.table_name}: ${what}` });
  if (!res.status) throw new BoardError(res.message === "Insufficient Balance." ? `You need ₹${amount} for that.` : res.message, "BALANCE");
  await BoardEntry.updateOne({ _id: p.entry }, { $inc: { amount } });
  return async () => {
    await wallet.credit(p.user, amount, "bet_refund", false, { ...tags, note: `${m.table_name}: bet returned` });
    await BoardEntry.updateOne({ _id: p.entry }, { $inc: { amount: -amount } });
  };
};

/** Writes the turn; a bet is taken first and given back if the turn was already played. */
const commit = async (m, set, last, bet) => {
  const undo = bet ? await pay(m, last.seat, bet, last.action) : null;
  const done = await engine.commit(m, { ...set, last }, last);
  if (!done && undo) await undo();
  return done;
};

/** The turn passes on from `after`. */
const passFrom = (m, players, after, now) => ({ turn: engine.nextSeat(players, after), turn_ends_at: new Date(now + PASS_MS + m.turn_seconds * 1000), ...NEW_TURN });

/** A bet (blind or chaal), raising or not; at the pot limit every hand still in is shown. */
const bet = (m, seat, raise) => {
  const now = Date.now();
  const p = m.players[seat];
  const stake = raise ? r2(m.stake * 2) : m.stake;
  if (raise && stake > m.chaal_limit) throw new BoardError("The stake is at this table's limit.");
  const amount = betOf(p, stake);
  const pot = r2(m.pot + amount);
  const last = { seat, action: raise ? "raise" : p.seen ? "chaal" : "blind", amount, stake, at: new Date(now), turn_no: m.turn_no };
  const set = { [`players.${seat}.staked`]: r2((p.staked || 0) + amount), [`players.${seat}.missed`]: 0, pot, stake };
  if (pot >= m.pot_limit) {
    const seats = inPlay(m.players).map(({ seat: s }) => s);
    const winners = bestOf(m.players, seats);
    for (const w of winners) Object.assign(set, { [`players.${w}.state`]: "finished", [`players.${w}.rank`]: 1 });
    set.showdown = { reason: "pot_limit", seats, winners };
    last.showdown = set.showdown;
  } else Object.assign(set, passFrom(m, m.players, seat, now));
  return commit(m, set, last, amount);
};

/** Folds the hand (`auto`: the turn's time ran out). */
const pack = (m, seat, { auto = false } = {}) => {
  const now = Date.now();
  const players = m.players.map((p, s) => (s === seat ? { ...p, state: "dropped" } : p));
  const last = { seat, action: "pack", auto, at: new Date(now), turn_no: m.turn_no };
  return commit(m, { [`players.${seat}.state`]: "dropped", [`players.${seat}.packed`]: true, ...passFrom(m, players, seat, now) }, last);
};

/** With two left: the player pays their bet and both hands are shown; on a tie the one who asked loses. */
const show = (m, seat) => {
  const now = Date.now();
  const left = inPlay(m.players);
  if (left.length !== 2) throw new BoardError("A show is only for the last two players.");
  const p = m.players[seat];
  const other = left.find(({ seat: s }) => s !== seat).seat;
  const amount = betOf(p, m.stake);
  const winner = rules.compare(p.hand, m.players[other].hand) > 0 ? seat : other;
  const showdown = { reason: "show", seats: [seat, other], winners: [winner], by: seat };
  const last = { seat, action: "show", amount, showdown, at: new Date(now), turn_no: m.turn_no };
  return commit(
    m,
    { [`players.${seat}.staked`]: r2((p.staked || 0) + amount), pot: r2(m.pot + amount), [`players.${winner}.state`]: "finished", [`players.${winner}.rank`]: 1, showdown },
    last,
    amount
  );
};

/** A seen player asks the seen player before them to compare cards, paying a seen bet. */
const sideshow = (m, seat) => {
  const now = Date.now();
  const p = m.players[seat];
  if (!p.seen) throw new BoardError("See your cards before asking for a sideshow.");
  if (inPlay(m.players).length < 3) throw new BoardError("With two players left, ask for a show.");
  const to = prevSeat(m.players, seat);
  if (!m.players[to].seen) throw new BoardError(`${m.players[to].name} is playing blind: no sideshow.`);
  const amount = betOf(p, m.stake);
  const last = { seat, action: "sideshow", to, amount, at: new Date(now), turn_no: m.turn_no };
  const set = { [`players.${seat}.staked`]: r2((p.staked || 0) + amount), [`players.${seat}.missed`]: 0, pot: r2(m.pot + amount), phase: "sideshow", sideshow: { from: seat, to }, turn: to, turn_ends_at: new Date(now + SIDESHOW_MS) };
  return commit(m, set, last, amount);
};

/** The asked player accepts (the weaker hand packs, the asker on a tie) or declines; play goes on after the asker. */
const answer = (m, seat, accept, { auto = false } = {}) => {
  const now = Date.now();
  const { from } = m.sideshow;
  const last = { seat, action: accept ? "accept" : "decline", from, auto, at: new Date(now), turn_no: m.turn_no };
  const set = {};
  let players = m.players;
  if (accept && m.players[from].state === "active") {
    const loser = rules.compare(m.players[from].hand, m.players[seat].hand) > 0 ? seat : from;
    last.loser = loser;
    players = m.players.map((p, s) => (s === loser ? { ...p, state: "dropped" } : p));
    Object.assign(set, { [`players.${loser}.state`]: "dropped", [`players.${loser}.packed`]: true, peeks: [...(m.peeks ?? []), { viewer: from, seat }, { viewer: seat, seat: from }] });
  }
  return commit(m, { ...set, ...passFrom(m, players, from, now) }, last);
};

/** The end: the winner(s) take the pot less the fee on what they win; hands that were shown stay shown. */
const outcome = (m, players) => {
  let winners = players.filter((p) => p.state === "finished");
  let showdown = m.showdown;
  const still = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active");
  if (!winners.length && still.length === 1) winners = [still[0].p];
  else if (!winners.length && still.length > 1) {
    // Time up: every hand still in is shown.
    const seats = still.map(({ seat }) => seat);
    const best = bestOf(players, seats);
    winners = best.map((s) => players[s]);
    showdown = { reason: "time", seats, winners: best };
  }
  for (const s of showdown?.seats ?? []) {
    players[s].shown = true;
    players[s].hand_name = rules.handOf(players[s].hand).name;
  }
  const pot = r2(players.reduce((sum, p) => sum + (p.staked || 0), 0));
  const theirs = winners.reduce((sum, p) => sum + (p.staked || 0), 0);
  const k = Math.max(1, winners.length);
  const share = Math.floor(((pot - r2(((pot - theirs) * m.fee_pct) / 100)) / k) * 100) / 100;
  const paidOut = r2(share * winners.length);
  const close = new Map();
  for (const p of players) {
    if (winners.includes(p)) {
      const back = Math.min(p.staked || 0, share);
      Object.assign(p, { rank: 1, payout: share, net: r2(share - (p.staked || 0)) });
      close.set(p, {
        status: "won",
        payout: share,
        rank: 1,
        credits: [
          { amount: r2(back), type: "bet_refund", withdrawable: false, note: `${m.table_name}: your bets back` },
          { amount: r2(share - back), type: "winning_amount", withdrawable: true, note: `${m.table_name}: won the pot` },
        ],
      });
    } else {
      Object.assign(p, { rank: 2, payout: 0, net: -(p.staked || 0) });
      close.set(p, { status: "lost", payout: 0, rank: 2, credits: [] });
    }
  }
  return { close, pot, paid_out: paidOut, fee: r2(pot - paidOut), set: { showdown } };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Teen Patti",
  tables: TABLES,
  minPlayers: 2,
  fromTable: (table) => ({ chaal_limit: table.chaal_limit ?? table.entry * 128, pot_limit: table.pot_limit ?? table.entry * 1024 }),
  startSet: (match) => {
    const hands = rules.deal(match.seats);
    return {
      ...NEW_TURN,
      stake: match.entry,
      peeks: [],
      showdown: null,
      ...Object.fromEntries(match.players.slice(0, match.seats).flatMap((_, seat) => [[`players.${seat}.hand`, hands[seat]], [`players.${seat}.seen`, false], [`players.${seat}.staked`, match.entry]])),
    };
  },
  turnSet: NEW_TURN,
  viewPlayer: (p, m) => {
    const over = m.status === "finished";
    return {
      seen: Boolean(p.seen),
      staked: p.staked ?? 0,
      packed: p.packed || undefined,
      net: p.net,
      // Cards are shown only at a show, the pot limit or time up.
      ...(over && p.shown ? { hand: p.hand, hand_name: p.hand_name } : {}),
    };
  },
  viewMatch: (m) => ({ phase: m.phase, boot: m.entry, stake: m.stake, chaal_limit: m.chaal_limit, pot_limit: m.pot_limit, pot: m.pot, sideshow: m.sideshow, showdown: m.showdown }),
  // A player sees their own cards once they choose to (and when the hand is over),
  // and the cards of anyone they compared with in a sideshow.
  viewSeat: (m, seat) => {
    const p = m.players[seat];
    const open = p.seen || m.status === "finished";
    const peeks = Object.fromEntries((m.peeks ?? []).filter((k) => k.viewer === seat).map((k) => [k.seat, m.players[k.seat].hand]));
    return { hand: open ? p.hand : null, hand_name: open && p.hand ? rules.handOf(p.hand).name : null, peeks };
  },
  rankStill: () => 0,
  alwaysAuto: () => true,
  autoPlay: (m) => (m.phase === "sideshow" ? answer(m, m.turn, false, { auto: true }) : pack(m, m.turn, { auto: true })),
  outSet: (p) => {
    p.packed = true;
  },
  outcome,
});

const act = async (matchId, userId, step) => {
  const m = await engine.myTurn(matchId, userId);
  const seat = m.turn;
  if (step === "answer" ? m.phase !== "sideshow" : m.phase !== "bet") throw new BoardError(m.phase === "sideshow" ? "Waiting for the sideshow answer." : "Nothing to answer.");
  return { m, seat };
};
const done = (match) => {
  if (!match) throw new BoardError("That turn has already been played.");
  return match;
};

/** Bets the stake (blind) or twice it (seen); `raise` doubles the stake first. */
const placeBet = async (matchId, userId, raise) => {
  const { m, seat } = await act(matchId, userId, "bet");
  return done(await bet(m, seat, Boolean(raise)));
};
const packHand = async (matchId, userId) => {
  const { m, seat } = await act(matchId, userId, "bet");
  return done(await pack(m, seat));
};
const askShow = async (matchId, userId) => {
  const { m, seat } = await act(matchId, userId, "bet");
  return done(await show(m, seat));
};
const askSideshow = async (matchId, userId) => {
  const { m, seat } = await act(matchId, userId, "bet");
  return done(await sideshow(m, seat));
};
const answerSideshow = async (matchId, userId, accept) => {
  const { m, seat } = await act(matchId, userId, "answer");
  return done(await answer(m, seat, Boolean(accept)));
};

/** The player looks at their cards (any time while they are in): from then on they bet as seen. */
const see = async (matchId, userId) => {
  const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
  if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
  const seat = m.players.findIndex((p) => String(p.user) === String(userId));
  if (m.status !== "playing" || m.players[seat].state !== "active") throw new BoardError("You're not in this hand.");
  if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The hand is about to be dealt.");
  if (m.players[seat].seen) return m;
  const after = await BoardMatch.findOneAndUpdate({ _id: m._id, status: "playing", [`players.${seat}.state`]: "active" }, { $set: { [`players.${seat}.seen`]: true } }, { new: true }).lean();
  if (!after) throw new BoardError("You're not in this hand.");
  engine.emit(after);
  return after;
};

module.exports = { ...engine, BoardError, TABLES, see, bet: placeBet, pack: packHand, show: askShow, sideshow: askSideshow, answer: answerSideshow, betOf, prevSeat };
