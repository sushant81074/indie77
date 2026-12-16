// Multiplayer Teen Patti: hand rankings, the boot and blind cards, blind and
// seen bets and raises, packing, the show, sideshows, the pot limit and time
// up, timers, leaving, the money at the end, the game switch and the admin.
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
  engine = require(path.join(ROOT, "src/modules/games/board/teenpatti.engine"));
  rules = require(path.join(ROOT, "src/modules/games/board/teenpatti.rules"));
  Match = app.model("games/board/match.model");
  Entry = app.model("games/board/entry.model");
});
after(async () => app.stop());

const lobby = async (token) => (await app.api("GET", "/board/teenpatti/lobby", { token })).body.data;
const tableNamed = async (token, name) => (await lobby(token)).tables.find((t) => t.name === name);
const join = (token, table) => app.api("POST", "/board/teenpatti/join", { token, body: { table } });
const state = async (token, id) => (await app.api("GET", `/board/teenpatti/match/${id}`, { token })).body.data;
const step = (token, id, name, body = {}) => app.api("POST", `/board/teenpatti/match/${id}/${name}`, { token, body });
const ready = (id) => Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
const expireTurn = async (id) => {
  await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
};
const seatUsers = async (id, users) => {
  const m = await Match.findById(id).lean();
  return m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user)));
};
/** A started hand at `name` with `n` players (a 5-seat table starts short when its wait runs out); users in seat order. */
const table = async (name, n, balance = 1000) => {
  const users = [];
  for (let i = 0; i < n; i += 1) users.push(await app.makeUser(balance));
  const t = await tableNamed(users[0].token, name);
  let id;
  for (const u of users) {
    const res = await join(u.token, t.id);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    id = res.body.data.id;
  }
  let m = await Match.findById(id).lean();
  if (m.status === "waiting") {
    await Match.updateOne({ _id: id }, { $set: { wait_until: new Date(Date.now() - 1) } });
    await engine.sweep();
    m = await Match.findById(id).lean();
  }
  assert.equal(m.status, "playing");
  await ready(id);
  return { id, users: await seatUsers(id, users), table: t };
};
/** Puts `seat` to act, with these hands (by seat). */
const setUp = (id, turn, hands, extra = {}) => Match.updateOne({ _id: id }, { $set: { turn, ...Object.fromEntries(hands.map((h, s) => [`players.${s}.hand`, h])), ...extra } });

const TRAIL = ["AS", "AH", "AD"];
const PAIR = ["9S", "9H", "4D"];
const HIGH = ["KS", "8H", "3D"];
const HIGH2 = ["KH", "8D", "3C"];

describe("Teen Patti rules", () => {
  test("trail > pure sequence > sequence > colour > pair > high card; A-K-Q, then A-2-3, then K-Q-J", () => {
    const order = [TRAIL, ["2S", "2H", "2D"], ["AS", "KS", "QS"], ["AH", "2H", "3H"], ["KD", "QD", "JD"], ["AC", "KD", "QH"], ["5H", "9H", "JH"], PAIR, ["9C", "9D", "2C"], HIGH];
    for (let i = 0; i + 1 < order.length; i += 1) assert.ok(rules.compare(order[i], order[i + 1]) > 0, `${order[i]} should beat ${order[i + 1]}`);
    assert.equal(rules.compare(HIGH, HIGH2), 0);
    assert.equal(rules.handOf(["4S", "3H", "2D"]).name, "Sequence");
    const hands = rules.deal(6);
    assert.equal(new Set(hands.flat()).size, 18);
  });
});

describe("Teen Patti tables", () => {
  test("the boot goes into the pot; cards stay hidden, even from their owner, until they choose to see them", async () => {
    const { id, users } = await table("Heads-up 10", 2);
    const [a, b] = users;
    assert.equal(await app.balance(a.user._id), 990);
    const mine = await state(a.token, id);
    assert.equal(mine.pot, 20);
    assert.equal(mine.stake, 10);
    assert.equal(mine.hand, null);
    assert.equal(mine.players[0].seen, false);
    const seen = (await step(a.token, id, "see")).body.data;
    assert.equal(seen.hand.length, 3);
    assert.ok(seen.hand_name);
    assert.equal(seen.players[0].seen, true);
    // The other player sees that they looked, not what they hold.
    const theirs = await state(b.token, id);
    assert.equal(theirs.players[0].seen, true);
    assert.equal(theirs.players[0].hand, undefined);
    assert.equal(theirs.hand, null);
    const m = await Match.findById(id).lean();
    assert.ok(!JSON.stringify(engine.view(m)).includes('"hand"'));
  });

  test("bets: blind pays the stake, seen twice it; a raise doubles the stake; out of turn and over the limit are refused", async () => {
    const { id, users } = await table("Boot 10", 3);
    await setUp(id, 0, [PAIR, HIGH, HIGH2]);
    assert.equal((await step(users[1].token, id, "bet")).status, 400);
    // Seat 0 blind, raising: pays 20, the stake is now 20.
    let m = (await step(users[0].token, id, "bet", { raise: true })).body.data;
    assert.equal(m.stake, 20);
    assert.equal(m.pot, 50);
    assert.equal(m.players[0].staked, 30);
    assert.equal(m.turn, 1);
    assert.equal(await app.balance(users[0].user._id), 970);
    // Seat 1 sees, then chaals: twice the stake.
    await step(users[1].token, id, "see");
    m = (await step(users[1].token, id, "bet")).body.data;
    assert.equal(m.players[1].staked, 50);
    assert.equal(m.last.action, "chaal");
    // Seat 2 blind at the limit can't raise.
    await Match.updateOne({ _id: id }, { $set: { stake: 1280 } });
    assert.match((await step(users[2].token, id, "bet", { raise: true })).body.message, /limit/);
    // Not enough money: refused, nothing taken.
    const poor = (await step(users[2].token, id, "bet")).body;
    assert.match(poor.message, /You need ₹1280/);
    assert.equal(await app.balance(users[2].user._id), 990);
    assert.equal((await Entry.findOne({ match: id, user: users[2].user._id }).lean()).amount, 10);
  });

  test("packing: the last player in wins the pot, less the fee on what came from the others", async () => {
    const { id, users } = await table("Boot 10", 3);
    await setUp(id, 0, [PAIR, HIGH, HIGH2]);
    await step(users[0].token, id, "bet");
    let m = (await step(users[1].token, id, "pack")).body.data;
    assert.equal(m.players[1].state, "dropped");
    assert.equal(m.players[1].packed, true);
    assert.equal(m.turn, 2);
    m = (await step(users[2].token, id, "pack")).body.data;
    assert.equal(m.status, "finished");
    assert.equal(m.reason, "last_player");
    // Pot 40: 20 from seat 0, 20 from the others; fee 10% of 20.
    assert.equal(m.players[0].payout, 38);
    assert.equal(m.players[0].net, 18);
    // Nobody's cards are shown when everyone else packs.
    assert.equal(m.players[0].hand, undefined);
    assert.equal(await app.balance(users[0].user._id), 1018);
    assert.equal(await app.balance(users[1].user._id), 990);
    assert.equal((await Match.findById(id).lean()).fee, 2);
  });

  test("a show with two left: the better hand wins; on a tie the player who asked loses", async () => {
    const won = await table("Heads-up 10", 2);
    await setUp(won.id, 0, [PAIR, HIGH]);
    await step(won.users[0].token, won.id, "see");
    const m = (await step(won.users[0].token, won.id, "show")).body.data;
    assert.equal(m.status, "finished");
    assert.equal(m.showdown.reason, "show");
    assert.equal(m.players[0].rank, 1);
    assert.equal(m.players[1].hand_name, "High card");
    assert.deepEqual(m.players[1].hand, HIGH);
    // Seen show costs 20: pot 40, the winner gets 40 less 10% of 10.
    assert.equal(m.players[0].payout, 39);

    const tie = await table("Heads-up 10", 2);
    await setUp(tie.id, 1, [HIGH, HIGH2]);
    const t = (await step(tie.users[1].token, tie.id, "show")).body.data;
    assert.equal(t.players[0].rank, 1);
    assert.equal(t.players[1].rank, 2);
  });

  test("sideshow: seen players only; accepted, the weaker hand packs and the two saw each other's cards; silence declines", async () => {
    const { id, users } = await table("Boot 10", 3);
    await setUp(id, 1, [HIGH, PAIR, HIGH2]);
    assert.match((await step(users[1].token, id, "sideshow")).body.message, /See your cards/);
    await step(users[1].token, id, "see");
    assert.match((await step(users[1].token, id, "sideshow")).body.message, /blind/);
    await step(users[0].token, id, "see");
    let m = (await step(users[1].token, id, "sideshow")).body.data;
    assert.equal(m.phase, "sideshow");
    assert.deepEqual(m.sideshow, { from: 1, to: 0 });
    assert.equal(m.turn, 0);
    assert.equal(m.players[1].staked, 30);
    assert.match((await step(users[0].token, id, "bet")).body.message, /sideshow/);
    m = (await step(users[0].token, id, "answer", { accept: true })).body.data;
    assert.equal(m.players[0].state, "dropped");
    assert.equal(m.turn, 2);
    assert.deepEqual(m.peeks, { 1: PAIR });
    assert.deepEqual((await state(users[1].token, id)).peeks, { 0: HIGH });
    assert.deepEqual((await state(users[2].token, id)).peeks, {});

    // A sideshow nobody answers is declined.
    const second = await table("Boot 10", 3);
    await setUp(second.id, 1, [HIGH, PAIR, HIGH2], { "players.0.seen": true, "players.1.seen": true });
    await step(second.users[1].token, second.id, "sideshow");
    await expireTurn(second.id);
    const after = await Match.findById(second.id).lean();
    assert.equal(after.last.action, "decline");
    assert.equal(after.last.auto, true);
    assert.equal(after.players[0].state, "active");
    assert.equal(after.turn, 2);
  });

  test("a turn that times out packs; leaving packs; the pot limit shows every hand still in", async () => {
    const { id, users } = await table("Boot 10", 3);
    await setUp(id, 0, [HIGH, PAIR, HIGH2]);
    await expireTurn(id);
    let m = await Match.findById(id).lean();
    assert.equal(m.players[0].state, "dropped");
    assert.equal(m.last.auto, true);
    assert.equal(m.turn, 1);
    // Seat 0 is free to sit elsewhere.
    assert.equal((await lobby(users[0].token)).current, null);
    // Seat 2 leaves: packed, and seat 1 wins.
    await app.api("POST", `/board/teenpatti/match/${id}/leave`, { token: users[2].token });
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    assert.equal(m.players[1].rank, 1);

    const limit = await table("Boot 10", 3);
    await setUp(limit.id, 0, [HIGH, PAIR, HIGH2], { pot: 10230 });
    const done = (await step(limit.users[0].token, limit.id, "bet")).body.data;
    assert.equal(done.status, "finished");
    assert.equal(done.showdown.reason, "pot_limit");
    assert.equal(done.players[1].rank, 1);
    assert.equal(done.players[0].hand_name, "High card");
  });

  test("time up: every hand still in is shown; equal best hands share the pot", async () => {
    const { id, users } = await table("Boot 10", 3);
    await setUp(id, 0, [HIGH, HIGH2, ["QS", "8C", "2H"]], { ends_at: new Date(Date.now() - 1) });
    await engine.sweep();
    const m = await state(users[0].token, id);
    assert.equal(m.reason, "time");
    assert.deepEqual(m.showdown.winners, [0, 1]);
    // Pot 30; the fee is 10% of the 10 they win from the third: 1; 29 shared.
    assert.equal(m.players[0].payout, 14.5);
    assert.equal(m.players[1].payout, 14.5);
    assert.equal(await app.balance(users[2].user._id), 990);
  });

  test("money is conserved: everything bet = paid back + fees", async () => {
    const entries = await Entry.find({ game: "teenpattilive", status: { $ne: "active" } }).lean();
    const matches = await Match.find({ game: "teenpatti", status: "finished" }).lean();
    const bet = entries.reduce((s, e) => s + e.amount, 0);
    const back = entries.reduce((s, e) => s + e.payout, 0);
    const fees = matches.reduce((s, m) => s + m.fee, 0);
    assert.ok(Math.abs(bet - back - fees) < 0.001, `${bet} bet, ${back} back, ${fees} fees`);
  });

  test("switching Teen Patti off refunds every bet of open hands; the admin sets the boot and limits", async () => {
    const { id, users } = await table("Heads-up 10", 2);
    const m = await Match.findById(id).lean();
    await step(users[m.turn].token, id, "bet", { raise: true });
    const off = await app.api("PUT", "/game-switch/admin/teenpattilive", { token: admin, body: { on: false, reason: "test" } });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal(await app.balance(users[0].user._id), 1000);
    assert.equal(await app.balance(users[1].user._id), 1000);
    await app.api("PUT", "/game-switch/admin/teenpattilive", { token: admin, body: { on: true } });

    const bad = await app.api("POST", "/board/admin/teenpatti/tables", { token: admin, body: { name: "Bad", entry: 10, seats: 5, chaal_limit: 15 } });
    assert.match(bad.body.message, /chaal limit/);
    const made = await app.api("POST", "/board/admin/teenpatti/tables", { token: admin, body: { name: "Six 2", entry: 2, seats: 6, chaal_limit: 64, pot_limit: 512 } });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    assert.equal(made.body.data.pot_limit, 512);
  });
});
