// Call Break: following suit and having to win when you can, trumping and
// overtrumping with spades, who wins a trick, bidding and leading order,
// scores (tenths for extra tricks, minus the bid for a miss), five rounds;
// then the tables: pool (places, ties sharing), points (paying the gap to the
// average, capped at the hold), a player leaving (their seat played on by the
// server, placed last), missed turns, and the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let rules;
let engine;
let Match;

before(async () => {
  app = await startApp();
  rules = require(path.join(ROOT, "src/modules/games/board/callbreak.rules"));
  engine = require(path.join(ROOT, "src/modules/games/board/callbreak.engine"));
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message));
/** A state in play: these hands, this trick so far, `turn` to play. */
const inPlay = (hands, trick = [], turn = trick.length ? (trick.at(-1).seat + 1) % 4 : 0) => {
  const s = rules.newGame({ dealer: 3 });
  return { ...s, phase: "play", bids: [1, 1, 1, 1], hands, trick: { lead: trick[0]?.seat ?? turn, cards: trick }, turn };
};

describe("Call Break rules", () => {
  test("following: you must beat the highest card of the suit if you can; once trumped, any card of the suit", () => {
    const s = inPlay([["2S"], ["9H", "QH", "3H", "AS"], [], []], [{ seat: 0, card: "TH" }], 1);
    assert.deepEqual(rules.legal(s, 1).sort(), ["QH"]);
    throwsRule(() => rules.act(s, 1, { type: "play", card: "3H" }), /beat the highest/);
    // Nothing higher: any heart (not the spade).
    const low = inPlay([[], ["9H", "3H", "AS"], [], []], [{ seat: 0, card: "KH" }], 1);
    assert.deepEqual(rules.legal(low, 1).sort(), ["3H", "9H"]);
    // The trick has been trumped: any heart will do.
    const trumped = inPlay([[], [], ["9H", "3H", "AH"], []], [{ seat: 0, card: "KH" }, { seat: 1, card: "2S" }], 2);
    assert.deepEqual(rules.legal(trumped, 2).sort(), ["3H", "9H", "AH"]);
  });

  test("void in the suit: you must trump, over a spade already played if you can; if you can't win, anything", () => {
    const s = inPlay([[], ["4S", "9S", "2D"], [], []], [{ seat: 0, card: "KH" }], 1);
    assert.deepEqual(rules.legal(s, 1).sort(), ["4S", "9S"]);
    const over = inPlay([[], [], ["4S", "9S", "2D"], []], [{ seat: 0, card: "KH" }, { seat: 1, card: "6S" }], 2);
    assert.deepEqual(rules.legal(over, 2), ["9S"]);
    const under = inPlay([[], [], ["4S", "2D"], []], [{ seat: 0, card: "KH" }, { seat: 1, card: "6S" }], 2);
    assert.deepEqual(rules.legal(under, 2).sort(), ["2D", "4S"]);
    throwsRule(() => rules.act(over, 2, { type: "play", card: "2D" }), /win with a spade/);
    // No spades at all: anything.
    const none = inPlay([[], ["2D", "3C"], [], []], [{ seat: 0, card: "KH" }], 1);
    assert.deepEqual(rules.legal(none, 1).sort(), ["2D", "3C"]);
  });

  test("tricks: the highest spade wins, else the highest of the suit led; the winner leads next", () => {
    assert.equal(rules.winnerOf([{ seat: 0, card: "KH" }, { seat: 1, card: "AH" }, { seat: 2, card: "2S" }, { seat: 3, card: "AD" }]).seat, 2);
    assert.equal(rules.winnerOf([{ seat: 0, card: "5C" }, { seat: 1, card: "AH" }, { seat: 2, card: "9C" }, { seat: 3, card: "KD" }]).seat, 2);
    let s = inPlay([["5C", "2H"], ["AH", "3H"], ["9C", "4H"], ["KD", "5H"]]);
    for (const [seat, card] of [[0, "5C"], [1, "AH"], [2, "9C"], [3, "KD"]]) s = rules.act(s, seat, { type: "play", card });
    assert.equal(s.turn, 2);
    assert.deepEqual(s.tricks, [0, 0, 1, 0]);
  });

  test("scores in tenths: bid made and extras add 0.1 each; short loses the bid", () => {
    assert.equal(rules.scoreOf(3, 3), 30);
    assert.equal(rules.scoreOf(3, 5), 32);
    assert.equal(rules.scoreOf(3, 2), -30);
    assert.equal(rules.scoreOf(13, 13), 130);
  });

  test("bidding: from the dealer's next seat, 1 to 13; the first bidder leads; five rounds, the deal moving on", () => {
    let s = rules.newGame({ dealer: 2 });
    assert.equal(s.turn, 3);
    throwsRule(() => rules.act(s, 3, { type: "bid", bid: 0 }), /1 to 13/);
    throwsRule(() => rules.act(s, 0, { type: "bid", bid: 2 }), /isn't your turn/);
    for (const seat of [3, 0, 1, 2]) s = rules.act(s, seat, { type: "bid", bid: 2 });
    assert.equal(s.phase, "play");
    assert.equal(s.turn, 3);
    while (s.phase !== "done") {
      if (s.phase === "between") {
        const dealer = s.dealer;
        s = rules.act(s, -1, { type: "next" });
        assert.equal(s.dealer, (dealer + 1) % 4);
        continue;
      }
      s = rules.act(s, s.turn, rules.autoAction(s, s.turn));
    }
    assert.equal(s.history.length, 5);
    for (const h of s.history) assert.equal(h.tricks.reduce((a, b) => a + b, 0), 13);
  });

  test("a deal gives every player a spade (else it is dealt again)", () => {
    for (let i = 0; i < 300; i += 1) {
      const { hands } = rules.dealRound(i % 4);
      for (const h of hands) assert.ok(h.some((c) => c[1] === "S"));
      assert.equal(new Set(hands.flat()).size, 52);
    }
  });
});

// ---- Tables ----
const lobby = async (token) => (await app.api("GET", "/board/callbreak/lobby", { token })).body.data;
const join = (token, table) => app.api("POST", "/board/callbreak/join", { token, body: { table } });
const move = (token, id, body) => app.api("POST", `/board/callbreak/match/${id}/move`, { token, body });
const table = async (name, balance = 1000) => {
  const users = [];
  for (let i = 0; i < 4; i += 1) users.push(await app.makeUser(balance));
  const t = (await lobby(users[0].token)).tables.find((x) => x.name === name);
  let id;
  for (const u of users) {
    const res = await join(u.token, t.id);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    id = res.body.data.id;
  }
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  const m = await Match.findById(id).lean();
  assert.equal(m.status, "playing");
  return { id, t, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
/** Plays the match to the end: each player through the API, the server for those out and between rounds. */
const playOut = async (id, users, { skip = () => false } = {}) => {
  for (let guard = 0; guard < 800; guard += 1) {
    const m = await Match.findById(id).lean();
    if (m.status !== "playing") return m;
    const s = m.cs;
    if (s.phase === "between" || m.players[s.turn]?.state !== "active" || skip(m)) {
      await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
      await engine.sweep();
      continue;
    }
    const res = await move(users[s.turn].token, id, rules.autoAction(s, s.turn));
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }
  throw new Error("The game didn't finish.");
};

describe("Call Break tables", () => {
  test("the lobby: pool and points tables, four seats; points tables hold max_points x the point value", async () => {
    const { token } = await app.makeUser(100);
    const data = await lobby(token);
    assert.equal(data.tables.length, 5);
    for (const t of data.tables) assert.equal(t.seats, 4);
    const points = data.tables.find((t) => t.name === "Points 1");
    assert.equal(points.money, "points");
    assert.equal(points.entry, 40);
  });

  test("a pool game played to the end: places by total, the pool less the fee; each player sees only their hand", async () => {
    const { id, users } = await table("Table 20");
    const view = (await app.api("GET", `/board/callbreak/match/${id}`, { token: users[0].token })).body.data;
    assert.equal(view.hand.length, 13);
    assert.equal(view.hands, undefined);
    assert.deepEqual(view.counts, [13, 13, 13, 13]);
    assert.match((await move(users[(view.turn + 1) % 4].token, id, { type: "bid", bid: 3 })).body.message, /isn't your turn/);
    const done = await playOut(id, users);
    assert.equal(done.status, "finished");
    assert.equal(done.cs.history.length, 5);
    const pot = 80;
    assert.equal(done.pot, pot);
    const winners = done.players.filter((p) => p.payout > 0);
    const best = Math.max(...done.cs.totals);
    assert.ok(winners.every((p) => done.cs.totals[done.players.indexOf(p)] === best), "the best total wins (ties share)");
    assert.equal(r2(winners.reduce((s, p) => s + p.payout, 0)), 72);
    let total = 0;
    for (const u of users) total += await app.balance(u.user._id);
    assert.equal(r2(total), r2(4000 - pot + 72));
  });

  test("ties share the places they cover", () => {
    const m = { entry: 50, seats: 4, fee_pct: 10, prizes: [0.7, 0.3], table_name: "T", cs: { totals: [52, 52, 10, -30] } };
    const players = [0, 1, 2, 3].map((i) => ({ state: "finished", rank: i + 1 }));
    const out = engine.poolOutcome(m, players);
    assert.deepEqual(players.map((p) => p.payout), [90, 90, 0, 0]);
    assert.equal(out.fee, 20);
  });

  test("points: the gap to the average x the point value, capped at the hold; winners share in proportion, less the fee", () => {
    const m = { entry: 40, point_value: 1, fee_pct: 10, table_name: "P", cs: { totals: [250, 100, 50, -400] } };
    const players = [0, 1, 2, 3].map(() => ({ state: "finished" }));
    const out = engine.pointsOutcome(m, players);
    // Average 0: seat 3 is 40 points below (capped at the 40 hold); seats 0-2 above.
    assert.deepEqual(players.map((p) => p.net), [r2(36 * 25 / 40), r2(36 * 10 / 40), r2(36 - r2(36 * 25 / 40) - r2(36 * 10 / 40)), -40]);
    assert.equal(out.pot, 40);
    assert.equal(out.fee, 4);
    assert.equal(r2(players.reduce((s, p) => s + p.payout, 0)), 160 - 4);
  });

  test("leaving mid-game: the seat is played by the server to the end, the leaver places last (points: the hold is lost at once)", async () => {
    const { id, users } = await table("Points 1");
    const before = await Promise.all(users.map((u) => app.balance(u.user._id)));
    assert.deepEqual(before, [960, 960, 960, 960]);
    const res = await app.api("POST", `/board/callbreak/match/${id}/leave`, { token: users[2].token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    let m = await Match.findById(id).lean();
    assert.equal(m.players[2].state, "left");
    assert.equal(m.status, "playing", "the others play on");
    const done = await playOut(id, users);
    assert.equal(done.status, "finished");
    assert.equal(done.players[2].rank, 4);
    assert.equal(done.players[2].payout, 0);
    assert.equal(await app.balance(users[2].user._id), 960);
    let total = 0;
    for (const u of users) total += await app.balance(u.user._id);
    assert.equal(r2(total + done.fee), 4000);
    m = done;
    assert.ok(m.cs.history.length === 5);
  });

  test("three missed turns put a player out; the server plays their seat; the others finish", async () => {
    const { id, users } = await table("Table 50");
    const slow = (await Match.findById(id).lean()).cs.turn;
    const done = await playOut(id, users, { skip: (m) => m.cs.turn === slow && m.players[slow].state === "active" });
    assert.equal(done.players[slow].state, "removed");
    assert.equal(done.players[slow].rank, 4);
    assert.equal(done.players[slow].payout, 0);
    assert.equal(done.cs.history.length, 5);
    let total = 0;
    for (const u of users) total += await app.balance(u.user._id);
    assert.equal(r2(total + done.fee), 4000);
  });
});
