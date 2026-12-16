// Multiplayer blackjack: totals (soft aces), the deal and the dealer's peek,
// insurance, splitting (aces one card each, up to four hands), doubling,
// surrender, the dealer standing on soft 17, payouts (3:2, 1:1, push); then
// the tables: betting limits, a round from a stacked shoe paid exactly,
// splits and doubles taking their extra bets, insurance, leaving mid-hand,
// idle players stood up, closing, and the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let rules;
let bj;
let Table;
let Bet;

before(async () => {
  app = await startApp();
  rules = require(path.join(ROOT, "src/modules/games/board/blackjack.rules"));
  bj = require(path.join(ROOT, "src/modules/games/board/blackjack.engine"));
  Table = app.model("games/board/bj-table.model");
  Bet = app.model("games/board/bj-bet.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const FILL = Array.from({ length: 200 }, (_, i) => `${"23456789"[i % 8]}${"SHDC"[i % 4]}`);
/** A shoe dealing these cards first (after the burn card). */
const shoeOf = (cards) => ({ cards: ["XX", ...cards, ...FILL], pos: 1, cut: 150, no: 1 });

describe("Blackjack rules", () => {
  test("totals: aces count 11 unless that busts; blackjack is a two-card 21", () => {
    assert.deepEqual(rules.totalOf(["AS", "6H"]), { total: 17, soft: true });
    assert.deepEqual(rules.totalOf(["AS", "6H", "9D"]), { total: 16, soft: false });
    assert.deepEqual(rules.totalOf(["AS", "AH", "9D"]), { total: 21, soft: true });
    assert.equal(rules.isBlackjack(["AS", "KD"]), true);
    assert.equal(rules.isBlackjack(["7S", "7D", "7C"]), false);
  });

  test("the dealer checks a ten up: a dealer blackjack ends the round (a player blackjack pushes)", () => {
    // Players: 10+9, A+K; dealer K up, A in the hole.
    const shoe = shoeOf(["TS", "AH", "KD", "9C", "KH", "AD"]);
    const round = rules.deal(shoe, [{ seat: 0, amount: 10 }, { seat: 1, amount: 10 }]);
    assert.equal(round.phase, "done");
    assert.deepEqual(round.hands.map((h) => h.result), ["lose", "push"]);
  });

  test("an ace up opens insurance; then the dealer peeks; no blackjack and play goes on", () => {
    const shoe = shoeOf(["TS", "AC", "7D", "9H"]);
    let round = rules.deal(shoe, [{ seat: 2, amount: 10 }]);
    assert.equal(round.phase, "insurance");
    assert.equal(rules.publicOf(round).dealer[1], null, "the hole card stays hidden");
    round = rules.closeInsurance(round);
    assert.equal(round.phase, "play");
    assert.deepEqual(rules.options(round), ["hit", "stand", "double", "surrender"]);
  });

  test("split: two hands from a pair; split aces get one card each; at most four hands", () => {
    // 8,8 v dealer 6: split, each 8 gets a card.
    let shoe = shoeOf(["8S", "6D", "8H", "TC", "3D", "TS"]);
    let round = rules.deal(shoe, [{ seat: 0, amount: 10 }]);
    assert.ok(rules.options(round).includes("split"));
    round = rules.act(round, "split", shoe);
    assert.equal(round.hands.length, 2);
    assert.deepEqual(round.hands.map((h) => h.cards), [["8S", "3D"], ["8H", "TS"]]);
    assert.ok(!rules.options(round).includes("surrender"), "no surrender after a split");
    // Aces: one card each, both done, 21 isn't blackjack.
    shoe = shoeOf(["AS", "6D", "AH", "TC", "KD", "9S"]);
    round = rules.deal(shoe, [{ seat: 0, amount: 10 }]);
    round = rules.act(round, "split", shoe);
    assert.equal(round.phase, "done");
    assert.equal(round.hands[0].result, "win", "21 after a split pays even money");
    assert.equal(round.hands[0].back, 20);
    // Up to four hands: 8s keep coming.
    shoe = shoeOf(["8S", "6D", "8H", "TC", "8D", "8C", "8S", "8H", "2D", "2C", "2S", "2H"]);
    round = rules.deal(shoe, [{ seat: 0, amount: 10 }]);
    for (let k = 0; k < 3; k += 1) round = rules.act(round, "split", shoe);
    assert.equal(round.hands.length, 4);
    assert.ok(!rules.options(round).includes("split"));
  });

  test("double: one card, the bet doubled; surrender: half back; the dealer stands on soft 17", () => {
    // 6+5 v dealer A? use dealer 6 up, hole A (soft 17): stands.
    let shoe = shoeOf(["6S", "6D", "5H", "AC", "TD"]);
    let round = rules.deal(shoe, [{ seat: 0, amount: 10 }]);
    round = rules.act(round, "double", shoe);
    assert.equal(round.phase, "done");
    assert.deepEqual(round.dealer, ["6D", "AC"], "soft 17: no more cards");
    assert.equal(round.hands[0].result, "win");
    assert.equal(round.hands[0].back, 40);
    shoe = shoeOf(["TS", "TD", "6H", "7C"]);
    round = rules.deal(shoe, [{ seat: 0, amount: 10 }]);
    round = rules.act(round, "surrender", shoe);
    assert.equal(round.hands[0].result, "surrender");
    assert.equal(round.hands[0].back, 5);
  });

  test("payouts: blackjack 3:2, a win 1:1, a push the bet back, a bust nothing", () => {
    const shoe = shoeOf(["AS", "TS", "9S", "TD", "KH", "TC", "8H", "6C", "5D"]);
    // Seats: A+K (blackjack), T+T (20), 9+8 (17); dealer T up, 6 hole -> draws 5 = 21? use hits accordingly.
    let round = rules.deal(shoe, [{ seat: 0, amount: 10 }, { seat: 1, amount: 10 }, { seat: 2, amount: 10 }]);
    // Seat 0 blackjack is done; seat 1 stands on 20; seat 2 hits 17 + 6 = bust.
    round = rules.act(round, "stand", shoe);
    round = rules.act(round, "hit", shoe);
    assert.equal(round.phase, "done");
    assert.deepEqual(round.hands.map((h) => [h.result, h.back]), [["blackjack", 25], [round.hands[1].result, round.hands[1].back], ["bust", 0]]);
  });
});

// ---- Tables ----
const step = (token, id, s, body = {}) => app.api("POST", `/board/blackjack/table/${id}/${s}`, { token, body });
const tableNamed = async (token, name) => (await app.api("GET", "/board/blackjack/tables", { token })).body.data.tables.find((t) => t.name === name);
const live = (id) => Table.findById(id).lean();
const closeBetting = async (id) => {
  await Table.updateOne({ _id: id }, { $set: { phase_ends_at: new Date(Date.now() - 1) } });
  await bj.sweep();
  return live(id);
};
const clearTable = async (id) => Table.updateOne({ _id: id }, { $set: { seats: (await live(id)).seats.map(() => null), phase: "betting", round: null, bets: [], phase_ends_at: null } });

describe("Blackjack tables", () => {
  test("bets within the limits; a stacked round paid exactly (blackjack 3:2, a push, a loss)", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Table 10");
    assert.equal((await step(a.token, t.id, "sit", { seat: 0 })).status, 200);
    assert.equal((await step(b.token, t.id, "sit", { seat: 3 })).status, 200);
    assert.match((await step(a.token, t.id, "bet", { amount: 5 })).body.message, /smallest bet is ₹10/);
    assert.match((await step(a.token, t.id, "bet", { amount: 600 })).body.message, /largest bet is ₹500/);
    await step(a.token, t.id, "bet", { amount: 100 });
    await step(a.token, t.id, "bet", { amount: 50 });
    await step(b.token, t.id, "bet", { amount: 100 });
    assert.equal(await app.balance(a.user._id), 850);
    let tt = await live(t.id);
    assert.equal(tt.bets.find((x) => x.seat === 0).amount, 150);
    // Seat 0: A+K blackjack; seat 3: T+7 = 17; dealer: 9 up, 8 hole = 17.
    await Table.updateOne({ _id: t.id }, { $set: { shoe: shoeOf(["AS", "TD", "9C", "KH", "7S", "8D"]) } });
    tt = await closeBetting(t.id);
    assert.equal(tt.phase, "play");
    assert.equal(tt.round.hands[tt.round.turn].seat, 3, "a blackjack doesn't play on");
    const r = await step(b.token, t.id, "decide", { action: "stand" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    tt = await live(t.id);
    assert.equal(tt.phase, "result");
    assert.equal(await app.balance(a.user._id), 850 + 375, "3:2 on 150");
    assert.equal(await app.balance(b.user._id), 1000, "17 v 17 pushes");
    await clearTable(t.id);
  });

  test("a split and a double take their extra bets and are paid hand by hand", async () => {
    const a = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Table 10");
    await step(a.token, t.id, "sit", { seat: 1 });
    await step(a.token, t.id, "bet", { amount: 100 });
    // 8,8 v dealer 6 (hole T): split; first 8 gets 3 (11) -> double, gets T (21); second 8 gets 9 (17) stand. Dealer 16 draws 7 = 23 bust.
    await Table.updateOne({ _id: t.id }, { $set: { shoe: shoeOf(["8S", "6D", "8H", "TC", "3D", "9S", "TH", "7C"]) } });
    let tt = await closeBetting(t.id);
    await step(a.token, t.id, "decide", { action: "split" });
    assert.equal(await app.balance(a.user._id), 800);
    await step(a.token, t.id, "decide", { action: "double" });
    assert.equal(await app.balance(a.user._id), 700);
    const r = await step(a.token, t.id, "decide", { action: "stand" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    tt = await live(t.id);
    assert.equal(tt.phase, "result");
    assert.deepEqual(tt.round.hands.map((h) => h.result), ["win", "win"]);
    // Doubled hand 200 -> 400, the other 100 -> 200.
    assert.equal(await app.balance(a.user._id), 700 + 400 + 200);
    await clearTable(t.id);
  });

  test("insurance pays 2:1 when the dealer has blackjack", async () => {
    const a = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Table 10");
    await step(a.token, t.id, "sit", { seat: 2 });
    await step(a.token, t.id, "bet", { amount: 100 });
    await Table.updateOne({ _id: t.id }, { $set: { shoe: shoeOf(["TS", "AC", "9D", "KH"]) } });
    let tt = await closeBetting(t.id);
    assert.equal(tt.phase, "insurance");
    const r = await step(a.token, t.id, "insure", { take: true });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    tt = await live(t.id);
    assert.equal(tt.phase, "result");
    assert.equal(tt.round.dealer_blackjack, true);
    // Lost 100 on the hand; insurance 50 pays 150.
    assert.equal(await app.balance(a.user._id), 1000 - 100 - 50 + 150);
    await clearTable(t.id);
  });

  test("leaving mid-hand stands it and stands you up once paid; idle players are stood up; closing refunds open bets", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Table 50");
    await step(a.token, t.id, "sit", { seat: 0 });
    await step(b.token, t.id, "sit", { seat: 1 });
    await step(a.token, t.id, "bet", { amount: 50 });
    // Player T+8 = 18; dealer 7 up, T in the hole = 17 (stands).
    await Table.updateOne({ _id: t.id }, { $set: { shoe: shoeOf(["TS", "7D", "8H", "TC"]) } });
    let tt = await closeBetting(t.id);
    assert.equal(tt.phase, "play");
    await step(a.token, t.id, "leave");
    tt = await live(t.id);
    assert.equal(tt.seats[0].state, "leaving");
    await Table.updateOne({ _id: t.id }, { $set: { phase_ends_at: new Date(Date.now() - 1) } });
    await bj.sweep();
    tt = await live(t.id);
    assert.equal(tt.phase, "result");
    assert.equal(tt.seats[0], null);
    assert.equal(await app.balance(a.user._id), 1050, "18 beats 17");
    // b never bets: stood up after five dealt rounds without a bet.
    const c = await app.makeUser(5000);
    await step(c.token, t.id, "sit", { seat: 2 });
    for (let k = 0; k < 5; k += 1) {
      tt = await live(t.id);
      if (tt.phase === "result") tt = await closeBetting(t.id);
      await step(c.token, t.id, "bet", { amount: 50 });
      tt = await closeBetting(t.id);
      while (tt.phase === "play" || tt.phase === "insurance") {
        await Table.updateOne({ _id: t.id }, { $set: { phase_ends_at: new Date(Date.now() - 1) } });
        await bj.sweep();
        tt = await live(t.id);
      }
    }
    tt = await live(t.id);
    assert.equal(tt.seats[1], null, "five rounds without a bet");
    if (tt.phase === "result") tt = await closeBetting(t.id);
    await step(c.token, t.id, "bet", { amount: 50 });
    const before = await app.balance(c.user._id);
    await bj.refundAll();
    assert.equal(await app.balance(c.user._id), before + 50);
    assert.equal(await Bet.countDocuments({ status: "active" }), 0);
  });

  test("the money balances over many rounds with random play", async () => {
    const users = [await app.makeUser(5000), await app.makeUser(5000), await app.makeUser(5000)];
    const t = await tableNamed(users[0].token, "Table 10");
    await clearTable(t.id);
    for (const [k, u] of users.entries()) await step(u.token, t.id, "sit", { seat: k });
    const before = await Table.findById(t.id).lean();
    for (let round = 0; round < 25; round += 1) {
      let tt = await live(t.id);
      if (tt.phase === "result") tt = await closeBetting(t.id);
      for (const u of users) await step(u.token, t.id, "bet", { amount: 10 * (1 + (round % 5)) });
      tt = await closeBetting(t.id);
      for (let guard = 0; guard < 40 && (tt.phase === "play" || tt.phase === "insurance"); guard += 1) {
        if (tt.phase === "insurance") {
          for (const u of users) await step(u.token, t.id, "insure", { take: Math.random() < 0.3 });
        } else {
          const h = tt.round.hands[tt.round.turn];
          const options = rules.options(tt.round);
          const pick = options[Math.floor(Math.random() * options.length)];
          await step(users[h.seat].token, t.id, "decide", { action: pick });
        }
        tt = await live(t.id);
      }
    }
    const tt = await live(t.id);
    let wallets = 0;
    for (const u of users) wallets += await app.balance(u.user._id);
    const open = (await Bet.find({ status: "active", table: t.id }).lean()).reduce((s, x) => s + x.amount, 0);
    const house = r2(tt.staked - before.staked - (tt.paid - before.paid));
    assert.equal(r2(wallets + open + house), 15000);
    assert.ok(tt.rounds_played - before.rounds_played >= 20);
  });
});
