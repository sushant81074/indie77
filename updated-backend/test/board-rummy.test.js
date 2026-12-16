// Multiplayer Points Rummy: scoring a hand (sequences, sets, jokers, the
// 80-point cap), the deal and private hands, drawing and discarding,
// declaring (right and wrong), drops and their penalties, timers, tables
// that start short, the money at the end, the game switch and the admin.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let admin;
let engine;
let rules;
let Match;
let Entry;

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  engine = require(path.join(ROOT, "src/modules/games/board/rummy.engine"));
  rules = require(path.join(ROOT, "src/modules/games/board/rummy.rules"));
  Match = app.model("games/board/match.model");
  Entry = app.model("games/board/entry.model");
});
after(async () => app.stop());

const lobby = async (token) => (await app.api("GET", "/board/rummy/lobby", { token })).body.data;
const tableNamed = async (token, name) => (await lobby(token)).tables.find((t) => t.name === name);
const join = (token, table) => app.api("POST", "/board/rummy/join", { token, body: { table } });
const state = async (token, id) => (await app.api("GET", `/board/rummy/match/${id}`, { token })).body.data;
const step = (token, id, name, body = {}) => app.api("POST", `/board/rummy/match/${id}/${name}`, { token, body });
const leave = (token, id) => app.api("POST", `/board/rummy/match/${id}/leave`, { token });
const ready = (id) => Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
const expireTurn = async (id) => {
  await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
};
const seatUsers = async (id, users) => {
  const m = await Match.findById(id).lean();
  return m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user)));
};
/** A full 2-player table, started; `users` in seat order. */
const pair = async (name = "Points 1", balance = 1000) => {
  const a = await app.makeUser(balance);
  const b = await app.makeUser(balance);
  const table = await tableNamed(a.token, name);
  const first = await join(a.token, table.id);
  const second = await join(b.token, table.id);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(second.body.data.id, first.body.data.id);
  const id = first.body.data.id;
  await ready(id);
  return { table, id, users: await seatUsers(id, [a, b]) };
};

// Hands for set-ups (cut 2C: twos are wild).
const READY = ["3H", "4H", "5H", "9S", "TS", "JS", "7C", "7D", "7S", "KH", "KD", "KC", "2D"]; // 13 cards, all grouped
const MESSY = ["AS", "3D", "5C", "7H", "9C", "JD", "KS", "QH", "8S", "6D", "4C", "TH", "9H"]; // nothing grouped: 80 at most

describe("Rummy rules", () => {
  test("a hand is scored in its best arrangement: two sequences with one pure, the rest grouped", () => {
    const ready = rules.scoreHand(READY, "2C");
    assert.equal(ready.valid, true);
    assert.equal(ready.points, 0);
    assert.ok(ready.groups.some((g) => g.kind === "pure"));
    assert.equal(ready.groups.flatMap((g) => g.cards).length, 13);

    // Nothing grouped: every card counts, capped at 80.
    const messy = rules.scoreHand(MESSY, "2C");
    assert.equal(messy.valid, false);
    assert.equal(messy.points, 80);

    // A pure sequence but no second one: every card outside it counts.
    const pureOnly = rules.scoreHand(["3H", "4H", "5H", "9S", "9D", "KC", "KD", "AS", "2C", "4D", "6D", "8C", "TC"], "7S");
    assert.equal(pureOnly.points, 9 + 9 + 10 + 10 + 10 + 2 + 4 + 6 + 8 + 10);

    // Two sequences, one pure: only the loose cards count (sets count once two sequences are made).
    const twoSeq = rules.scoreHand(["3H", "4H", "5H", "9S", "JK", "JS", "KC", "KD", "KS", "AS", "4D", "8C", "TC"], "7S");
    assert.equal(twoSeq.points, 10 + 4 + 8 + 10);
  });

  test("aces go low or high; the cut card makes its rank wild (the aces, for a printed joker)", () => {
    assert.equal(rules.wildRankOf("7D"), 7);
    assert.equal(rules.wildRankOf("JK"), 1);
    assert.equal(rules.valueOf("KH", 7), 10);
    assert.equal(rules.valueOf("7H", 7), 0);
    assert.equal(rules.valueOf("JK", 7), 0);
    // Q-K-A and A-2-3 of spades, with 7s wild.
    const high = rules.scoreHand(["QS", "KS", "AS", "AD", "2D", "3D", "8C", "8H", "8S", "4C", "5C", "6C", "9H"], "7H");
    assert.equal(high.points, 9);
    // A wild card in its own place keeps a sequence pure.
    const own = rules.scoreHand(["5H", "6H", "7H", "9S", "TS", "7C", "KD", "KH", "KS", "2C", "3C", "4C", "8D"], "7D");
    assert.equal(own.points, 8);
    assert.ok(own.groups.some((g) => g.kind === "pure"));
    // With a printed joker cut, the aces stand in.
    const aces = rules.scoreHand(["5S", "6S", "AH", "9D", "TD", "JD", "2C", "2H", "2S", "4H", "4D", "4C", "QS"], "JK");
    assert.equal(aces.valid, false);
    assert.equal(aces.points, 10);
  });

  test("the deal: one deck for two, two decks for more; the server lets go of the card that helps least", () => {
    const two = rules.deal(2);
    assert.equal(two.hands.length, 2);
    assert.ok(two.hands.every((h) => h.length === 13));
    assert.equal(two.hands.flat().length + two.stock.length + two.discard.length + 1, 53);
    const six = rules.deal(6);
    assert.equal(six.hands.flat().length + six.stock.length + six.discard.length + 1, 106);
    // Holding a ready hand plus a stray king: let the king go.
    const out = rules.bestDiscard([...READY, "QD"], "2C");
    assert.equal(out.card, "QD");
    assert.equal(out.valid, true);
  });
});

describe("Rummy tables", () => {
  test("the lobby lists tables by point value; sitting down holds 80 points' worth", async () => {
    const { token } = await app.makeUser(1000);
    const data = await lobby(token);
    const points1 = data.tables.find((t) => t.name === "Points 1");
    assert.equal(points1.point_value, 1);
    assert.equal(points1.entry, 80);
    assert.equal(data.tables.find((t) => t.name === "Rookie").entry, 20);
    assert.equal(data.board.max_points, 80);
    const poor = await app.makeUser(50);
    const refused = await join(poor.token, points1.id);
    assert.equal(refused.status, 400);
    assert.match(refused.body.message, /₹80/);
  });

  test("a deal starts with 13 cards each; a player sees only their own hand", async () => {
    const { id, users } = await pair();
    const [a, b] = users;
    const mine = await state(a.token, id);
    assert.equal(mine.status, "playing");
    assert.equal(mine.hand.length, 13);
    assert.equal(mine.phase, "draw");
    assert.ok(mine.cut);
    assert.equal(mine.open.length, 1);
    assert.equal(mine.stock_count, 53 - 26 - 2);
    // The other player's cards are a count, never the cards.
    assert.equal(mine.players[1].cards, 13);
    assert.equal(mine.players[1].hand, undefined);
    const theirs = await state(b.token, id);
    assert.notDeepEqual(theirs.hand, mine.hand);
    // What the room is sent carries no hand and no stock.
    const m = await Match.findById(id).lean();
    const shared = JSON.stringify(engine.view(m));
    assert.ok(!shared.includes('"hand"'));
    assert.ok(!shared.includes('"stock"'));
    assert.equal(await app.balance(a.user._id), 920);
  });

  test("a turn: draw (stock or the open card, never a joker), then discard; out of turn is refused", async () => {
    const { id, users } = await pair();
    const m = await Match.findById(id).lean();
    const me = users[m.turn];
    const other = users[1 - m.turn];
    assert.equal((await step(other.token, id, "draw")).status, 400);
    assert.match((await step(me.token, id, "discard", { card: m.players[m.turn].hand[0] })).body.message, /Draw a card first/);

    // A joker on the open pile can't be taken.
    await Match.updateOne({ _id: id }, { $set: { cut: "2C", discard: ["5H", "JK"] } });
    assert.match((await step(me.token, id, "draw", { from: "open" })).body.message, /joker/);
    await Match.updateOne({ _id: id }, { $set: { discard: ["5H", "9D"] } });
    const drew = (await step(me.token, id, "draw", { from: "open" })).body.data;
    assert.equal(drew.hand.length, 14);
    assert.ok(drew.hand.includes("9D"));
    assert.equal(drew.phase, "discard");
    assert.equal(drew.last.card, "9D");
    assert.match((await step(me.token, id, "draw")).body.message, /drawn already/);
    assert.match((await step(me.token, id, "discard", { card: "ZZ" })).body.message, /Choose a card/);

    const gone = drew.hand.find((c) => c !== "9D");
    const after = (await step(me.token, id, "discard", { card: gone })).body.data;
    assert.equal(after.hand.length, 13);
    assert.equal(after.open[after.open.length - 1], gone);
    assert.equal(after.turn, 1 - m.turn);
    assert.equal(after.phase, "draw");

    // From the stock: the others see that a card was drawn, not which.
    const second = (await step(other.token, id, "draw", { from: "stock" })).body.data;
    assert.equal(second.hand.length, 14);
    const seen = await state(me.token, id);
    assert.equal(seen.last.draw, "stock");
    assert.equal(seen.last.card, undefined);
    assert.equal(seen.players[1 - m.turn].cards, 14);
  });

  test("a correct declaration wins: the loser pays their points, the winner takes them less the fee", async () => {
    const { id, users } = await pair("Points 2");
    const m = await Match.findById(id).lean();
    const w = m.turn;
    await Match.updateOne(
      { _id: id },
      { $set: { cut: "2C", phase: "discard", [`players.${w}.hand`]: [...READY, "QD"], [`players.${w}.drawn`]: true, [`players.${1 - w}.hand`]: ["3S", "4S", "5S", "6D", "6H", "6C", "9D", "TD", "KS", "QH", "AC", "8H", "4D"] } }
    );
    const done = (await step(users[w].token, id, "declare", { card: "QD" })).body.data;
    assert.equal(done.status, "finished");
    assert.equal(done.reason, "finished");
    const winner = done.players[w];
    const loser = done.players[1 - w];
    // The loser's best: 3-4-5♠ pure, the 6s a set (counted: two sequences aren't made), so all but the pure run.
    assert.equal(loser.points, 6 + 6 + 6 + 9 + 10 + 10 + 10 + 10 + 8 + 4);
    const loss = Math.min(160, loser.points * 2);
    assert.equal(loser.net, -loss);
    const won = Math.round(loss * 90) / 100;
    assert.equal(winner.net, won);
    // Every hand is shown at the end.
    assert.ok(loser.groups.length > 0);
    assert.equal(loser.hand.length, 13);
    assert.equal(await app.balance(users[w].user._id), 1000 + won);
    assert.equal(await app.balance(users[1 - w].user._id), 1000 - loss);
    const saved = await Match.findById(id).lean();
    assert.equal(saved.fee, Math.round((loss - won) * 100) / 100);
    assert.equal(saved.pot, loss);
  });

  test("a wrong declaration costs 80 points and the other player wins", async () => {
    const { id, users } = await pair();
    const m = await Match.findById(id).lean();
    const w = m.turn;
    await Match.updateOne({ _id: id }, { $set: { cut: "2C", phase: "discard", [`players.${w}.hand`]: [...MESSY, "QD"], [`players.${w}.drawn`]: true } });
    const done = (await step(users[w].token, id, "declare", { card: "QD" })).body.data;
    assert.equal(done.status, "finished");
    assert.equal(done.reason, "last_player");
    assert.equal(done.players[w].wrong_show, true);
    assert.equal(done.players[w].points, 80);
    assert.equal(done.players[1 - w].rank, 1);
    assert.equal(await app.balance(users[w].user._id), 920);
    assert.equal(await app.balance(users[1 - w].user._id), 1000 + 72);
  });

  test("dropping: 20 points before the first draw, 40 after; the rest of the hold comes back at once", async () => {
    const table = await tableNamed((await app.makeUser(10)).token, "Six 1");
    const players = [await app.makeUser(1000), await app.makeUser(1000), await app.makeUser(1000)];
    let id;
    for (const p of players) id = (await join(p.token, table.id)).body.data.id;
    // The wait runs out with three of six seats taken: they play on their own.
    await Match.updateOne({ _id: id }, { $set: { wait_until: new Date(Date.now() - 1) } });
    await engine.sweep();
    let m = await Match.findById(id).lean();
    assert.equal(m.status, "playing");
    assert.equal(m.seats, 3);
    assert.equal(m.stock.length, 106 - 39 - 2);
    await ready(id);
    const users = await seatUsers(id, players);

    // First player drops before ever drawing: 20 points.
    const first = m.turn;
    const dropped = (await step(users[first].token, id, "drop")).body.data;
    assert.equal(dropped.players[first].state, "dropped");
    assert.equal(dropped.players[first].points, 20);
    assert.equal(await app.balance(users[first].user._id), 980);
    // Free to sit at another table straight away.
    assert.equal((await lobby(users[first].token)).current, null);

    // The next draws, discards; then on their next turn drops: 40 points.
    m = await Match.findById(id).lean();
    const second = m.turn;
    const drew = (await step(users[second].token, id, "draw")).body.data;
    await step(users[second].token, id, "discard", { card: drew.hand[0] });
    m = await Match.findById(id).lean();
    const third = m.turn;
    assert.equal((await step(users[third].token, id, "draw")).status, 200);
    const t = (await state(users[third].token, id)).hand[0];
    await step(users[third].token, id, "discard", { card: t });
    const out = (await step(users[second].token, id, "drop")).body.data;
    assert.equal(out.players[second].points, 40);
    // Two of three out: the last one in wins what they lost, less the fee.
    assert.equal(out.status, "finished");
    assert.equal(out.players[third].rank, 1);
    assert.equal(out.players[third].net, (20 + 40) * 0.9);
    assert.equal(await app.balance(users[second].user._id), 960);
    assert.equal(await app.balance(users[third].user._id), 1054);
  });

  test("timers: the server draws and discards for a player who runs out of time; three misses put them out", async () => {
    const { id, users } = await pair();
    let m = await Match.findById(id).lean();
    const slow = m.turn;
    const quick = 1 - slow;
    await expireTurn(id);
    m = await Match.findById(id).lean();
    assert.equal(m.players[slow].missed, 1);
    assert.equal(m.players[slow].hand.length, 13);
    assert.equal(m.last.auto, true);
    assert.equal(m.last.draw, "stock");
    assert.equal(m.turn, quick);
    for (let k = 0; k < 2; k += 1) {
      const drew = (await step(users[quick].token, id, "draw")).body.data;
      await step(users[quick].token, id, "discard", { card: drew.hand[0] });
      await expireTurn(id);
    }
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    assert.equal(m.players[slow].state, "removed");
    // They had drawn (the server drew for them): a middle drop.
    assert.equal(m.players[slow].points, 40);
    assert.equal(await app.balance(users[slow].user._id), 960);
    assert.equal(await app.balance(users[quick].user._id), 1036);
  });

  test("leaving mid-deal is a drop; time up, the fewest points wins", async () => {
    const left = await pair();
    const leaver = left.users[0];
    const res = await leave(leaver.token, left.id);
    assert.equal(res.body.data.status, "finished");
    assert.equal(res.body.data.players[0].points, 20);
    assert.equal(await app.balance(leaver.user._id), 980);

    const { id, users } = await pair();
    await Match.updateOne({ _id: id }, { $set: { cut: "2C", "players.0.hand": READY.map((c) => (c === "2D" ? "8H" : c)), "players.1.hand": MESSY, ends_at: new Date(Date.now() - 1) } });
    await engine.sweep();
    const m = await Match.findById(id).lean();
    assert.equal(m.reason, "time");
    // Seat 0 is one card off: just the eight counts against them, but they win.
    assert.equal(m.players[0].rank, 1);
    assert.equal(m.players[1].points, 80);
    assert.equal(await app.balance(users[0].user._id), 1072);
    assert.equal(await app.balance(users[1].user._id), 920);
  });

  test("money is conserved: holds in = refunds + winnings + fees", async () => {
    const entries = await Entry.find({ game: "rummylive", status: { $ne: "active" } }).lean();
    const matches = await Match.find({ game: "rummy", status: "finished" }).lean();
    const held = entries.reduce((s, e) => s + e.amount, 0);
    const back = entries.reduce((s, e) => s + e.payout, 0);
    const fees = matches.reduce((s, m) => s + m.fee, 0);
    assert.ok(Math.abs(held - back - fees) < 0.001, `${held} held, ${back} back, ${fees} fees`);
  });

  test("switching Rummy off refunds its open tables; the admin sets point values and seats up to six", async () => {
    const a = await app.makeUser(1000);
    const table = await tableNamed(a.token, "Points 5");
    await join(a.token, table.id);
    assert.equal(await app.balance(a.user._id), 600);
    const off = await app.api("PUT", "/game-switch/admin/rummylive", { token: admin, body: { on: false, reason: "test" } });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal(await app.balance(a.user._id), 1000);
    assert.equal((await join(a.token, table.id)).body.code, "GAME_OFF");
    await app.api("PUT", "/game-switch/admin/rummylive", { token: admin, body: { on: true } });

    const bad = await app.api("POST", "/board/admin/rummy/tables", { token: admin, body: { name: "Bad", point_value: 0.01, seats: 2 } });
    assert.equal(bad.status, 400);
    const made = await app.api("POST", "/board/admin/rummy/tables", { token: admin, body: { name: "Half", point_value: 0.5, seats: 6 } });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    assert.equal(made.body.data.entry, 40);
    assert.equal(made.body.data.seats, 6);
    const ludoSix = await app.api("POST", "/board/admin/ludo/tables", { token: admin, body: { name: "Six", entry: 10, seats: 6 } });
    assert.equal(ludoSix.status, 400);
  });
});
