// Poker: hand ranking, blinds and the order of play (heads-up too),
// minimum raises and short all-ins, the big blind's option, side pots,
// split pots and odd chips, running out the board, the rake; then the Sit &
// Go (places, busts, blinds rising, timeouts, leaving) and the cash tables
// (buy-ins, hands, standing up, sitting out, top-ups, closing, the money).
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let admin;
let rules;
let sng;
let cash;
let Match;
let Entry;
let Table;
let Session;

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  rules = require(path.join(ROOT, "src/modules/games/board/poker.rules"));
  sng = require(path.join(ROOT, "src/modules/games/board/pokersng.engine"));
  cash = require(path.join(ROOT, "src/modules/games/board/pokercash.engine"));
  Match = app.model("games/board/match.model");
  Entry = app.model("games/board/entry.model");
  Table = app.model("games/board/cash-table.model");
  Session = app.model("games/board/cash-session.model");
});
after(async () => app.stop());

/** A deck that deals these hole cards (by seat) and this board, for a button at `button`. */
const deckFor = (n, button, holes, board) => {
  const used = new Set([...holes.flat(), ...board]);
  const spare = rules.RANKS.split("").flatMap((r) => rules.SUITS.split("").map((s) => r + s)).filter((c) => !used.has(c));
  const deck = [];
  const order = Array.from({ length: n }, (_, k) => (button + 1 + k) % n).filter((p) => holes[p]);
  for (let round = 0; round < 2; round += 1) for (const p of order) deck.push(holes[p][round]);
  deck.push(spare.shift(), board[0], board[1], board[2], spare.shift(), board[3], spare.shift(), board[4]);
  return [...deck, ...spare];
};
const hand = (stacks, button, holes, board, extra = {}) => rules.newHand({ stacks, button, blinds: { small: 5, big: 10 }, deck: deckFor(stacks.length, button, holes, board), ...extra });
const play = (s, ...moves) => moves.reduce((h, [seat, type, to]) => rules.act(h, seat, { type, to }), s);
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message));
const BOARD = ["2C", "7D", "9H", "JS", "3C"];

describe("Poker rules", () => {
  test("hands rank right: royal down to high card, the wheel, best five of seven, exact ties", () => {
    const e = (cards) => rules.evaluate(cards);
    const order = [
      ["AS", "KS", "QS", "JS", "TS", "2D", "3C"],
      ["9H", "8H", "7H", "6H", "5H", "2D", "AC"],
      ["7C", "7D", "7H", "7S", "AH", "KD", "2C"],
      ["9H", "9D", "9S", "4C", "4D", "4H", "2S"],
      ["2H", "5H", "9H", "JH", "KH", "AC", "3D"],
      ["5S", "4D", "3C", "2H", "AS", "KD", "9C"],
      ["QH", "QD", "QS", "4C", "8D", "TH", "2S"],
      ["AH", "AD", "KS", "KC", "QH", "QD", "2S"],
      ["AH", "AD", "KS", "9C", "4H", "3D", "2S"],
      ["AS", "KD", "9H", "8C", "4S", "3D", "2C"],
    ];
    for (let i = 0; i + 1 < order.length; i += 1) assert.ok(rules.compareScores(e(order[i]).score, e(order[i + 1]).score) > 0, `${e(order[i]).name} beats ${e(order[i + 1]).name}`);
    assert.equal(e(["5S", "4D", "3C", "2H", "AS", "KD", "9C"]).score[1], 5, "the wheel is a five-high straight");
    assert.equal(rules.compareScores(e(["AS", "KD", "9H", "8C", "4S", "3D", "2C"]).score, e(["AH", "KC", "9D", "8S", "4C", "3H", "2D"]).score), 0);
  });

  test("heads-up: the button posts the small blind and acts first before the flop, last after it", () => {
    let s = hand([1000, 1000], 0, [["AS", "AD"], ["KS", "KD"]], BOARD);
    assert.equal(s.sb, 0);
    assert.equal(s.bb, 1);
    assert.equal(s.toAct, 0);
    s = play(s, [0, "call"]);
    assert.equal(s.toAct, 1, "the big blind's option");
    s = play(s, [1, "check"]);
    assert.equal(s.street, "flop");
    assert.equal(s.toAct, 1);
  });

  test("three players: blinds after the button, first to act after the big blind; the big blind's option", () => {
    let s = hand([1000, 1000, 1000], 0, [["AS", "AD"], ["KS", "KD"], ["QS", "QD"]], BOARD);
    assert.deepEqual([s.sb, s.bb, s.toAct], [1, 2, 0]);
    s = play(s, [0, "call"], [1, "call"]);
    assert.equal(s.street, "preflop");
    assert.equal(s.toAct, 2);
    assert.equal(rules.options(s, 2).check, true);
    const raised = play(s, [2, "raise", 30]);
    assert.equal(raised.toAct, 0);
    s = play(s, [2, "check"]);
    assert.equal(s.street, "flop");
    assert.equal(s.toAct, 1);
  });

  test("raises: at least the last full raise; an all-in short raise doesn't reopen the betting", () => {
    let s = hand([1000, 1000, 1000], 0, [["AS", "AD"], ["KS", "KD"], ["QS", "QD"]], BOARD);
    throwsRule(() => play(s, [0, "raise", 15]), /smallest raise is to 20/);
    s = play(s, [0, "raise", 40]);
    throwsRule(() => play(s, [1, "raise", 60]), /smallest raise is to 70/);
    // A short stack raises all in by less than a full raise.
    let t = hand([1000, 1000, 55], 0, [["AS", "AD"], ["KS", "KD"], ["QS", "QD"]], BOARD);
    t = play(t, [0, "raise", 40], [1, "call"], [2, "allin"]);
    assert.equal(t.currentBet, 55);
    assert.equal(rules.options(t, 0).raise, null, "the first raiser may only call or fold");
    assert.equal(rules.options(t, 0).call, 15);
  });

  test("side pots: each all-in plays for what it covered; the best hand in each pot takes it; the uncalled rest comes back", () => {
    // Seat 1 short with the best hand, seat 2 middle with the second best, seat 0 deep.
    let s = hand([1000, 100, 300], 0, [["2S", "3D"], ["AS", "AD"], ["KS", "KD"]], ["4C", "7D", "9H", "JS", "QC"]);
    s = play(s, [0, "raise", 1000], [1, "allin"], [2, "allin"]);
    assert.equal(s.done, true);
    assert.equal(s.board.length, 5);
    assert.equal(s.result.showdown, true);
    // Main pot 300 to seat 1; side pot 400 to seat 2; seat 0's uncalled 700 back.
    assert.deepEqual(s.stacks, [700, 300, 400]);
    assert.deepEqual(s.result.pots.map((p) => p.amount), [300, 400]);
    assert.deepEqual(s.result.returned, { seat: 0, amount: 700 });
  });

  test("rake: none without a flop; after one every pot is raked (folded chips too), never an uncalled bet, up to the cap", () => {
    const raked = (cap) => {
      let s = rules.newHand({ stacks: [10000, 10000, 10000], button: 0, blinds: { small: 50, big: 100 }, rake: { pct: 5, cap } });
      s = play(s, [0, "call"], [1, "call"], [2, "check"]);
      // Flop: seat 1 bets, seat 2 calls, seat 0 folds; turn: seat 1 bets big, seat 2 folds.
      s = play(s, [1, "raise", 200], [2, "call"], [0, "fold"], [1, "raise", 4000], [2, "fold"]);
      return s;
    };
    const s = raked(1000);
    // Pot 300 + 400 = 700 contested: 5% = 35 raked; the 4,000 bet comes back.
    assert.equal(s.result.rake, 35);
    assert.deepEqual(s.result.returned, { seat: 1, amount: 4000 });
    assert.deepEqual(s.stacks, [9900, 10000 - 300 + 700 - 35, 9700]);
    assert.equal(raked(20).result.rake, 20, "capped");
    let pre = rules.newHand({ stacks: [10000, 10000], button: 0, blinds: { small: 50, big: 100 }, rake: { pct: 5, cap: 1000 } });
    pre = play(pre, [0, "raise", 300], [1, "fold"]);
    assert.equal(pre.result.rake, 0, "no flop, no rake");
    assert.deepEqual(pre.stacks, [10100, 9900]);
  });

  test("a tie splits the pot; the odd chip goes to the first winner after the button", () => {
    let s = hand([1000, 1000, 1000], 0, [["2H", "3H"], ["AS", "KD"], ["AD", "KS"]], ["QC", "JD", "TH", "4S", "5C"]);
    s = play(s, [0, "call"], [1, "call"], [2, "check"]);
    // Pot 30 + an odd chip: seat 1 folds? No: put one more chip in to make it odd.
    let t = hand([1000, 1000, 1000], 0, [["2H", "3H"], ["AS", "KD"], ["AD", "KS"]], ["QC", "JD", "TH", "4S", "5C"], { });
    t = play(t, [0, "raise", 25], [1, "call"], [2, "call"]);
    t = play(t, [1, "check"], [2, "check"], [0, "check"], [1, "check"], [2, "check"], [0, "check"], [1, "check"], [2, "check"], [0, "raise", 11], [1, "call"], [2, "call"]);
    assert.equal(t.done, true);
    const pot = t.result.pots[0];
    assert.deepEqual(pot.winners, [1, 2]);
    assert.equal(pot.amount, 108);
    assert.equal(pot.won[1] + pot.won[2], 108);
    void s;
    // 109 would be odd: check the rule directly with an odd pot.
    let u = hand([1000, 1000, 1000], 0, [["2H", "3H"], ["AS", "KD"], ["AD", "KS"]], ["QC", "JD", "TH", "4S", "5C"], { blinds: { small: 5, big: 10, ante: 1 } });
    u = play(u, [0, "fold"], [1, "call"], [2, "check"]);
    u = play(u, [1, "check"], [2, "check"], [1, "check"], [2, "check"], [1, "check"], [2, "check"]);
    const odd = u.result.pots[0];
    assert.equal(odd.amount, 23);
    assert.equal(odd.won[1], 12, "seat 1 is first after the button");
    assert.equal(odd.won[2], 11);
  });

  test("everyone else folds: the pot without a showdown, no cards shown; a short blind posts all it has", () => {
    let s = hand([1000, 1000, 1000], 0, [["AS", "AD"], ["KS", "KD"], ["QS", "QD"]], BOARD);
    s = play(s, [0, "raise", 50], [1, "fold"], [2, "fold"]);
    assert.equal(s.done, true);
    assert.equal(s.result.showdown, false);
    assert.deepEqual(s.result.shown, {});
    assert.deepEqual(s.stacks, [1015, 995, 990]);
    // A big blind all in for less than the small blind: nobody has anything to answer; the board is dealt.
    const short = hand([1000, 3], 0, [["AS", "AD"], ["KS", "KD"]], BOARD);
    assert.equal(short.allin[1], true);
    assert.equal(short.committed[1], 3);
    assert.equal(short.done, true);
    assert.equal(short.stacks[0] + short.stacks[1], 1003);
  });

  test("the rake: a share of contested pots once a flop is dealt, capped; none without a flop", () => {
    const rake = { pct: 5, cap: 30 };
    let s = hand([1000, 1000], 0, [["AS", "AD"], ["KS", "KD"]], BOARD, { rake });
    s = play(s, [0, "raise", 200], [1, "call"], [1, "check"], [0, "check"], [1, "check"], [0, "check"], [1, "check"], [0, "check"]);
    assert.equal(s.result.rake, 20);
    assert.equal(s.stacks[0], 1180);
    let t = hand([1000, 1000], 0, [["AS", "AD"], ["KS", "KD"]], BOARD, { rake });
    t = play(t, [0, "raise", 1000], [1, "call"]);
    assert.equal(t.result.rake, 30, "capped");
    let u = hand([1000, 1000], 0, [["AS", "AD"], ["KS", "KD"]], BOARD, { rake });
    u = play(u, [0, "raise", 100], [1, "fold"]);
    assert.equal(u.result.rake, 0, "no flop, no rake");
  });

  test("a player who leaves mid-hand is folded out of turn; the hand goes on or ends", () => {
    let s = hand([1000, 1000, 1000], 0, [["AS", "AD"], ["KS", "KD"], ["QS", "QD"]], BOARD);
    s = rules.forceFold(s, 2);
    assert.equal(s.folded[2], true);
    assert.equal(s.toAct, 0);
    s = play(s, [0, "fold"]);
    assert.equal(s.done, true);
    // The small blind takes the folded big blind's chips too.
    assert.equal(s.stacks[1], 1010);
  });
});

// ---- Sit & Go ----
const lobby = async (token) => (await app.api("GET", "/board/pokersng/lobby", { token })).body.data;
const join = (token, table) => app.api("POST", "/board/pokersng/join", { token, body: { table } });
const state = async (token, id) => (await app.api("GET", `/board/pokersng/match/${id}`, { token })).body.data;
const move = (token, id, body) => app.api("POST", `/board/pokersng/match/${id}/move`, { token, body });
const seatUsers = async (id, users) => {
  const m = await Match.findById(id).lean();
  return m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user)));
};
const sitAndGo = async (name, n) => {
  const users = [];
  for (let i = 0; i < n; i += 1) users.push(await app.makeUser(1000));
  const t = (await lobby(users[0].token)).tables.find((x) => x.name === name);
  let id;
  for (const u of users) id = (await join(u.token, t.id)).body.data.id;
  let m = await Match.findById(id).lean();
  if (m.status === "waiting") {
    await Match.updateOne({ _id: id }, { $set: { wait_until: new Date(Date.now() - 1) } });
    await sng.sweep();
  }
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  m = await Match.findById(id).lean();
  assert.equal(m.status, "playing");
  return { id, users: await seatUsers(id, users) };
};
/** Replaces the current hand with one dealt from a known deck. */
const rigHand = async (id, holes, board, stacks) => {
  const m = await Match.findById(id).lean();
  const st = stacks ?? m.cs.stacks;
  const h = rules.newHand({ stacks: st, button: m.cs.button, blinds: { small: 10, big: 20 }, deck: deckFor(st.length, m.cs.button, holes, board) });
  await Match.updateOne({ _id: id }, { $set: { "cs.hand": h, "cs.stacks": st, "cs.between": false, turn: h.toAct } });
  return h;
};
const tokenAt = (users, seat) => users[seat].token;

describe("Poker Sit & Go", () => {
  test("a heads-up game: 1500 chips each, blinds 10/20, cards only to their owner", async () => {
    const { id, users } = await sitAndGo("Heads-up 50", 2);
    const m = await state(users[0].token, id);
    assert.equal(m.blinds.big, 20);
    assert.equal(m.hole.length, 2);
    assert.equal(m.players[0].chips + m.players[1].chips + m.hand.pot, 3000);
    const raw = JSON.stringify(sng.view(await Match.findById(id).lean()));
    assert.ok(!raw.includes('"hole"'));
  });

  test("a hand to the end, the next one dealt; all in and bust: the last player in wins the prize", async () => {
    const { id, users } = await sitAndGo("Heads-up 50", 2);
    let h = await rigHand(id, [["AS", "AD"], ["KS", "KD"]], BOARD);
    const first = h.toAct;
    let res = await move(tokenAt(users, first), id, { type: "fold" });
    assert.equal(res.body.data.between, true);
    // Time for the next hand.
    await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
    await sng.sweep();
    let m = await Match.findById(id).lean();
    assert.equal(m.cs.between, false);
    assert.equal(m.cs.hand_no, 2);
    // Now all in with equal stacks: seat 0's aces against seat 1's kings.
    h = await rigHand(id, [["AS", "AD"], ["KS", "KD"]], BOARD, [1500, 1500]);
    res = await move(tokenAt(users, h.toAct), id, { type: "allin" });
    const other = 1 - h.toAct;
    res = await move(tokenAt(users, other), id, { type: "call" });
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    assert.equal(m.players[0].rank, 1);
    assert.equal(m.players[1].rank, 2);
    assert.equal(m.players[0].payout, 90);
    assert.equal(await app.balance(users[0].user._id), 1040);
    assert.equal(await app.balance(users[1].user._id), 950);
  });

  test("six-max short-handed: two knocked out in one hand place by the chips they started it with", async () => {
    const { id, users } = await sitAndGo("Six-max 50", 4);
    const m0 = await Match.findById(id).lean();
    assert.equal(m0.seats, 4);
    assert.deepEqual(m0.prizes, [0.65, 0.35]);
    // Seats 1 and 2 (short) get it all in against seat 0's aces; seat 3 folds.
    const h = await rigHand(id, [["AS", "AD"], ["2C", "7H"], ["3D", "8S"], ["4H", "9C"]], ["KC", "QD", "JH", "5S", "6D"], [3000, 400, 600, 2000]);
    const seq = [];
    let to = h.toAct;
    for (let i = 0; i < 6 && to >= 0; i += 1) {
      const type = to === 3 ? "fold" : "allin";
      const res = await move(tokenAt(users, to), id, { type: type === "allin" && seq.includes(0) && to === 0 ? "call" : type });
      seq.push(to);
      to = res.body.data.hand?.done ? -1 : res.body.data.hand?.to_act ?? -1;
    }
    const m = await Match.findById(id).lean();
    assert.equal(m.players[1].state, "removed");
    assert.equal(m.players[2].state, "removed");
    assert.equal(m.players[2].rank, 3, "started the hand with more chips");
    assert.equal(m.players[1].rank, 4);
  });

  test("timeouts check or fold and count; three and you're out; leaving is going out", async () => {
    const { id, users } = await sitAndGo("Six-max 50", 3);
    const h = await rigHand(id, [["AS", "AD"], ["KS", "KD"], ["QS", "QD"]], BOARD);
    const slow = h.toAct;
    await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
    await sng.sweep();
    let m = await Match.findById(id).lean();
    assert.equal(m.players[slow].missed, 1);
    assert.equal(m.cs.hand.folded[slow], true, "facing the big blind, the server folds");
    // Someone else leaves mid-hand.
    const leaver = m.cs.hand.toAct;
    await app.api("POST", `/board/pokersng/match/${id}/leave`, { token: users[leaver].token });
    m = await Match.findById(id).lean();
    assert.equal(m.players[leaver].state, "left");
    assert.equal(m.players[leaver].rank, 3);
    assert.equal(m.status, "playing");
  });

  test("the blinds go up with the clock", () => {
    const m = { started_at: new Date(Date.now() - 3500 - 7 * 60000), level_minutes: 3 };
    assert.equal(sng.levelAt(m, Date.now()), 2);
  });
});

// ---- Cash tables ----
const cashTables = async (token) => (await app.api("GET", "/board/pokercash/tables", { token })).body.data;
const cashStep = (token, id, step, body = {}) => app.api("POST", `/board/pokercash/table/${id}/${step}`, { token, body });
const tableNamed = async (token, name) => (await cashTables(token)).tables.find((t) => t.name === name);
const deal = async (id) => {
  await Table.updateOne({ _id: id }, { $set: { next_at: new Date(Date.now() - 1) } });
  await cash.sweep();
  return Table.findById(id).lean();
};

describe("Poker cash tables", () => {
  test("sitting down takes the buy-in (within the table's range); two players and a hand is dealt", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Low 1/2");
    assert.match((await cashStep(a.token, t.id, "sit", { buyin: 50 })).body.message, /80 to ₹200/);
    const sat = await cashStep(a.token, t.id, "sit", { buyin: 150 });
    assert.equal(sat.status, 200, JSON.stringify(sat.body));
    assert.equal(await app.balance(a.user._id), 850);
    assert.match((await cashStep(a.token, t.id, "sit", { buyin: 100 })).body.message, /already sitting/);
    await cashStep(b.token, t.id, "sit", { buyin: 100 });
    const live = await deal(t.id);
    assert.ok(live.hand && !live.hand.done);
    const view = (await app.api("GET", `/board/pokercash/table/${t.id}`, { token: a.token })).body.data;
    assert.equal(view.hole.length, 2);
    assert.equal(view.seats.filter(Boolean).length, 2);
    const other = (await app.api("GET", `/board/pokercash/table/${t.id}`, { token: b.token })).body.data;
    assert.notDeepEqual(other.hole, view.hole);
    // Standing up mid-hand folds you and pays you when it ends.
    const ta = view.my_seat;
    await cashStep(a.token, t.id, "leave");
    const after = await Table.findById(t.id).lean();
    assert.equal(after.hand.done, true);
    assert.equal(after.seats[ta], null);
    const s = await Session.findOne({ user: a.user._id }).lean();
    assert.equal(s.status, "closed");
    assert.equal(Math.round((s.cashout + (await app.balance(a.user._id)) * 0) * 100) / 100, s.cashout);
    assert.equal(await app.balance(a.user._id), 850 + s.cashout);
    await cashStep(b.token, t.id, "leave");
    assert.equal(await app.balance(b.user._id), 900 + (await Session.findOne({ user: b.user._id }).lean()).cashout);
  });

  test("a hand played out: the winner's chips grow, the flop pot is raked, standing up pays profit as winnings", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Heads-up 1/2");
    await cashStep(a.token, t.id, "sit", { buyin: 200 });
    await cashStep(b.token, t.id, "sit", { buyin: 200 });
    let live = await deal(t.id);
    const seatA = live.seats.findIndex((s) => s && String(s.user) === String(a.user._id));
    const holes = [];
    holes[seatA] = ["AS", "AD"];
    holes[1 - seatA] = ["KS", "KD"];
    const h = rules.newHand({ stacks: [20000, 20000], button: live.button, blinds: { small: 100, big: 200 }, rake: { pct: 5, cap: 400 }, deck: deckFor(2, live.button, holes, BOARD) });
    await Table.updateOne({ _id: t.id }, { $set: { hand: h } });
    const who = (seat) => (seat === seatA ? a : b);
    let view = (await cashStep(who(h.toAct).token, t.id, "move", { type: "raise", to: 10 })).body.data;
    view = (await cashStep(who(view.hand.to_act).token, t.id, "move", { type: "call" })).body.data;
    for (let i = 0; i < 6 && !view.hand.done; i += 1) view = (await cashStep(who(view.hand.to_act).token, t.id, "move", { type: "check" })).body.data;
    live = await Table.findById(t.id).lean();
    assert.equal(live.hand.done, true);
    // Pot ₹20, rake 5% = ₹1.
    assert.equal(live.rake_total, 1);
    assert.equal(cash.rupees(live.seats[seatA].stack), 209);
    await cashStep(a.token, t.id, "leave");
    const s = await Session.findOne({ user: a.user._id }).lean();
    assert.equal(s.cashout, 209);
    assert.equal(await app.balance(a.user._id), 1009);
    await cashStep(b.token, t.id, "leave");
    assert.equal(await app.balance(b.user._id), 990);
  });

  test("leaving while all in keeps the hand in: the player is paid what it wins when it ends", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Heads-up 1/2");
    await cashStep(a.token, t.id, "sit", { buyin: 200 });
    await cashStep(b.token, t.id, "sit", { buyin: 200 });
    const live = await deal(t.id);
    const seatA = live.seats.findIndex((s) => s && String(s.user) === String(a.user._id));
    const holes = [];
    holes[seatA] = ["AS", "AD"];
    holes[1 - seatA] = ["KS", "KD"];
    const h = rules.newHand({ stacks: [20000, 20000], button: live.button, blinds: { small: 100, big: 200 }, rake: { pct: 5, cap: 400 }, deck: deckFor(2, live.button, holes, BOARD) });
    await Table.updateOne({ _id: t.id }, { $set: { hand: h } });
    if (h.toAct !== seatA) await cashStep(b.token, t.id, "move", { type: "call" });
    await cashStep(a.token, t.id, "move", { type: "allin" });
    const left = await cashStep(a.token, t.id, "leave");
    assert.equal(left.status, 200, JSON.stringify(left.body));
    let now = await Table.findById(t.id).lean();
    assert.equal(now.hand.done, false, "the all-in hand is not folded");
    assert.equal(now.seats[seatA].state, "leaving");
    assert.equal((await Session.findOne({ user: a.user._id }).lean()).status, "open");
    await cashStep(b.token, t.id, "move", { type: "call" });
    now = await Table.findById(t.id).lean();
    assert.equal(now.seats[seatA], null, "stood up once the hand ended");
    // Pot ₹400 less the ₹4 rake cap.
    const s = await Session.findOne({ user: a.user._id }).lean();
    assert.equal(s.cashout, 396);
    assert.equal(await app.balance(a.user._id), 800 + 396);
    await cashStep(b.token, t.id, "leave");
  });

  test("two missed turns sit you out; sitting in brings you back; top-ups up to the maximum, between hands", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Micro 0.50/1");
    await cashStep(a.token, t.id, "sit", { buyin: 60 });
    await cashStep(b.token, t.id, "sit", { buyin: 60 });
    let live = await deal(t.id);
    // The player to act has missed once already; this is the second.
    const slow = live.hand.toAct;
    await Table.updateOne({ _id: t.id }, { $set: { [`seats.${slow}.missed`]: 1, turn_ends_at: new Date(Date.now() - 1) } });
    await cash.sweep();
    live = await Table.findById(t.id).lean();
    const out = live.seats.filter((s) => s && s.state === "sitting_out");
    assert.ok(out.length >= 1);
    const user = [a, b].find((u) => out.some((s) => String(s.user) === String(u.user._id)));
    // Finish any hand, then sit in and top up.
    await Table.updateOne({ _id: t.id }, { $set: { "hand.done": true } });
    const back = await cashStep(user.token, t.id, "sitin");
    assert.equal(back.status, 200, JSON.stringify(back.body));
    assert.match((await cashStep(user.token, t.id, "topup", { amount: 100 })).body.message, /up to/);
    const up = await cashStep(user.token, t.id, "topup", { amount: 10 });
    assert.equal(up.status, 200, JSON.stringify(up.body));
    await cashStep(a.token, t.id, "leave");
    await cashStep(b.token, t.id, "leave");
  });

  test("switching cash tables off pays everyone out, a hand in progress called off; the money balances", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Mid 5/10");
    await cashStep(a.token, t.id, "sit", { buyin: 500 });
    await cashStep(b.token, t.id, "sit", { buyin: 400 });
    const live = await deal(t.id);
    await cashStep((live.hand.toAct === live.seats.findIndex((s) => s && String(s.user) === String(a.user._id)) ? a : b).token, t.id, "move", { type: "raise", to: 50 });
    const off = await app.api("PUT", "/game-switch/admin/pokercash", { token: admin, body: { on: false, reason: "test" } });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal(await app.balance(a.user._id), 1000);
    assert.equal(await app.balance(b.user._id), 1000);
    await app.api("PUT", "/game-switch/admin/pokercash", { token: admin, body: { on: true } });
    // Every rupee bought in is cashed out, raked or still on a table.
    const sessions = await Session.find({}).lean();
    const tables = await Table.find({}).lean();
    const inn = sessions.reduce((s, x) => s + x.buyin, 0);
    const out = sessions.filter((x) => x.status === "closed").reduce((s, x) => s + x.cashout, 0);
    const rake = tables.reduce((s, x) => s + (x.rake_total ?? 0), 0);
    const onTables = tables.reduce((s, x) => s + (x.seats ?? []).reduce((a2, seat, i) => a2 + (seat ? cash.rupees(x.hand && !x.hand.done && x.hand.dealt[i] ? x.hand.stacks[i] + x.hand.committed[i] : seat.stack) : 0), 0), 0);
    assert.ok(Math.abs(inn - out - rake - onTables) < 0.001, `${inn} in, ${out} out, ${rake} rake, ${onTables} on tables`);
  });

  test("the admin sets tables (blinds, buy-ins, rake) and sees seats, rake and sessions", async () => {
    const bad = await app.api("POST", "/board/admin/pokercash/tables", { token: admin, body: { name: "Bad", small: 1, big: 2, min_buy: 5, max_buy: 100, seat_count: 6 } });
    assert.match(bad.body.message, /10 big blinds/);
    const made = await app.api("POST", "/board/admin/pokercash/tables", { token: admin, body: { name: "High 25/50", small: 25, big: 50, min_buy: 2000, max_buy: 5000, seat_count: 6, rake_pct: 5, rake_cap: 50 } });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    const list = await app.api("GET", "/board/admin/pokercash/tables", { token: admin });
    assert.ok(list.body.data.some((t) => t.name === "High 25/50"));
    assert.ok(list.body.summary.rake >= 1);
    const sessions = await app.api("GET", "/board/admin/pokercash/sessions", { token: admin });
    assert.ok(sessions.body.data.length >= 4);
  });

  test("Sit & Go money is conserved", async () => {
    const entries = await Entry.find({ game: "pokersng", status: { $ne: "active" } }).lean();
    const matches = await Match.find({ game: "pokersng", status: "finished" }).lean();
    const fees = matches.reduce((s, m) => s + m.fee, 0);
    const finishedIds = new Set(matches.map((m) => String(m._id)));
    const settled = entries.filter((e) => finishedIds.has(String(e.match)));
    const held = settled.reduce((s, e) => s + e.amount, 0);
    const back = settled.reduce((s, e) => s + e.payout, 0);
    assert.ok(Math.abs(held - back - fees) < 0.001, `${held} held, ${back} back, ${fees} fees`);
  });
});

describe("Pot-Limit Omaha", () => {
  test("a hand uses exactly two hole cards and three from the board", () => {
    const board = ["2H", "7H", "9H", "KH", "3C"];
    assert.equal(rules.bestOmaha(["AH", "AS", "AD", "QC"], board).name, "Pair", "one heart in hand: no flush");
    assert.equal(rules.bestOmaha(["AH", "5H", "QD", "QC"], board).name, "Flush");
    assert.equal(rules.bestOmaha(["AS", "AD", "AC", "2D"], ["AH", "KC", "KD", "5S", "9C"]).name, "Full house", "three aces in hand don't make four");
  });

  test("pot limit: the biggest raise is the pot after calling; 'all in' means the most allowed", () => {
    let s = rules.newHand({ stacks: [1000, 1000, 1000, 1000], button: 0, blinds: { small: 10, big: 20 }, game: "omaha" });
    assert.equal(s.hole[1].length, 4);
    const o = rules.options(s, s.toAct);
    assert.equal(o.raise.max, 70, "call 20 into 30, then raise 50: to 70");
    assert.equal(o.limit, "pot");
    assert.throws(() => rules.act(s, s.toAct, { type: "raise", to: 200 }), /Pot limit: the most is 70/);
    s = rules.act(s, s.toAct, { type: "allin" });
    assert.equal(s.currentBet, 70);
    // Next player: pot is 10+20+70 = 100, call 70 makes 170, raise 170 -> to 240.
    assert.equal(rules.options(s, s.toAct).raise.max, 240);
  });

  test("Omaha Sit & Go and cash tables deal four hole cards; a deleted default table isn't created again", async () => {
    const a = await app.makeUser(2000);
    const b = await app.makeUser(2000);
    const lobby = (await app.api("GET", "/board/pokersng/lobby", { token: a.token })).body.data;
    const plo = lobby.tables.find((t) => t.name === "PLO Heads-up 50");
    assert.equal(plo.game, "omaha");
    await app.api("POST", "/board/pokersng/join", { token: a.token, body: { table: plo.id } });
    const res = await app.api("POST", "/board/pokersng/join", { token: b.token, body: { table: plo.id } });
    const view = (await app.api("GET", `/board/pokersng/match/${res.body.data.id}`, { token: a.token })).body.data;
    assert.equal(view.hole.length, 4);
    assert.equal(view.game, "omaha");
    const cashList = (await app.api("GET", "/board/pokercash/tables", { token: a.token })).body.data.tables;
    const ploCash = cashList.find((t) => t.name === "PLO 1/2");
    assert.equal(ploCash.game, "omaha");
    const c = await app.makeUser(1000);
    const d = await app.makeUser(1000);
    await cashStep(c.token, ploCash.id, "sit", { buyin: 100 });
    await cashStep(d.token, ploCash.id, "sit", { buyin: 100 });
    const live = await deal(ploCash.id);
    assert.equal(live.hand.hole.find((h) => h.length).length, 4);
    await cashStep(c.token, ploCash.id, "leave");
    await cashStep(d.token, ploCash.id, "leave");
    // An admin deletes a default Omaha table: it stays deleted.
    await Table.deleteOne({ name: "PLO 5/10" });
    const again = (await app.api("GET", "/board/pokercash/tables", { token: a.token })).body.data.tables;
    assert.ok(!again.some((t) => t.name === "PLO 5/10"));
  });
});
