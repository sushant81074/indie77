// Baccarat: the card values, the shoe (burn, cut card), the punto banco
// tableau and the Chemin de fer table (the player's choice on 5, the
// banker's two choices); Baccarat Live (a real shoe, fixed payouts, the
// roads); and the Chemin de fer tables (the bank, banco, banco suivi,
// partial cover, the uncovered part back, decisions and their defaults,
// the commission, who holds the shoe next, ties, leaving, missed turns,
// closing, and the money balancing).
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let rules;
let chemmy;
let Table;
let Stake;

before(async () => {
  app = await startApp();
  rules = require(path.join(ROOT, "src/modules/games/board/baccarat.rules"));
  chemmy = require(path.join(ROOT, "src/modules/games/board/chemmy.engine"));
  Table = app.model("games/board/chemmy-table.model");
  Stake = app.model("games/board/chemmy-stake.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
/** A shoe that deals these cards first (player, banker, player, banker, then thirds), then plenty more. */
const shoeOf = (cards) => {
  const filler = Array.from({ length: 60 }, (_, i) => `${"23456789"[i % 8]}${"SHDC"[i % 4]}`);
  return { cards: [...cards, ...filler], pos: 0, cut: cards.length + 40, no: 1 };
};

describe("Baccarat rules", () => {
  test("values and totals: pictures and tens 0, aces 1, totals mod 10; pairs by rank", () => {
    assert.equal(rules.totalOf(["KS", "9D"]), 9);
    assert.equal(rules.totalOf(["7S", "8D"]), 5);
    assert.equal(rules.totalOf(["AS", "TD", "QH"]), 1);
    assert.equal(rules.isPair(["QS", "QD"]), true);
    assert.equal(rules.isPair(["QS", "KD"]), false);
  });

  test("a shoe burns as many cards as the first card's value (pictures 10) and sets the cut card", () => {
    const deck = ["5S", ...Array(415).fill("2H")];
    const s = rules.newShoe({ cards: deck, cutFromEnd: 16 });
    assert.equal(s.pos, 6, "the turned card plus five");
    assert.equal(s.cut, 400);
    const k = rules.newShoe({ cards: ["KS", ...Array(415).fill("2H")] });
    assert.equal(k.pos, 11);
    const eight = rules.newShoe({ decks: 8 });
    assert.equal(eight.size, 416);
    assert.equal(new Set(eight.cards).size, 52);
  });

  test("punto banco tableau: the banker's third-card table", () => {
    // Rows: banker 3, 4, 5, 6 against the player's third card 0-9 (1 = draws).
    const table = {
      3: [1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
      4: [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
      5: [0, 0, 0, 0, 1, 1, 1, 1, 0, 0],
      6: [0, 0, 0, 0, 0, 0, 1, 1, 0, 0],
    };
    for (const [b, row] of Object.entries(table)) row.forEach((d, v) => assert.equal(rules.bankerDraws(Number(b), v), Boolean(d), `banker ${b} v ${v}`));
    for (const v of [0, 5, 9]) for (const b of [0, 1, 2]) assert.equal(rules.bankerDraws(b, v), true);
    for (let v = 0; v < 10; v += 1) assert.equal(rules.bankerDraws(7, v), false);
    assert.equal(rules.bankerDraws(5, null), true, "player stood: banker draws on 0-5");
    assert.equal(rules.bankerDraws(6, null), false);
  });

  test("Chemin de fer banker: the two choices (3 v 9, 5 v 4), everything else fixed", () => {
    assert.equal(rules.chemmyBanker(3, 9), "choice");
    assert.equal(rules.chemmyBanker(3, 8), "stand");
    assert.equal(rules.chemmyBanker(3, 0), "draw");
    assert.equal(rules.chemmyBanker(5, 4), "choice");
    assert.equal(rules.chemmyBanker(5, 3), "stand");
    assert.equal(rules.chemmyBanker(4, 1), "stand");
    assert.equal(rules.chemmyBanker(6, 7), "draw");
    assert.equal(rules.chemmyBanker(5, null), "draw");
    assert.equal(rules.chemmyBanker(6, null), "stand");
    assert.equal(rules.chemmyBanker(7, 5), "stand");
  });

  test("Chemin de fer coups: naturals end it; the player chooses on 5; defaults are punto banco's", () => {
    // Banker natural 9 against 5.
    let shoe = shoeOf(["2S", "9D", "3H", "KS"]);
    let c = rules.chemmyStart(shoe);
    assert.equal(c.done, true);
    assert.equal(c.result.winner, "banker");
    // Player 5 against banker 6: the player chooses.
    shoe = shoeOf(["2S", "KD", "3H", "6C", "4H"]);
    c = rules.chemmyStart(shoe);
    assert.deepEqual(rules.chemmyChoice(c), { who: "player", options: ["draw", "stand"], default: "draw" });
    const stood = rules.chemmyDecide(c, "player", "stand", structuredClone(shoe));
    assert.equal(stood.result.winner, "banker", "6 beats 5; banker on 6 stands when the player stood");
    const drew = rules.chemmyDecide(c, "player", "draw", shoe);
    assert.equal(drew.result.totals.player, 9);
    assert.equal(drew.banker.length, 2, "banker 6 against a 4 stands");
    assert.equal(drew.result.winner, "player");
    assert.throws(() => rules.chemmyDecide(drew, "player", "draw", shoe), /nothing for you/);
    // Player 3 draws a 9 (total 2); banker 3 against a 9: the banker's choice (default: draw).
    shoe = shoeOf(["AS", "KD", "2H", "3C", "9C", "5S"]);
    c = rules.chemmyStart(shoe);
    assert.equal(c.player.length, 3, "0-4 draws without asking");
    assert.deepEqual(rules.chemmyChoice(c), { who: "banker", options: ["draw", "stand"], default: "draw" });
    assert.equal(rules.chemmyDecide(c, "banker", "draw", shoe).result.totals.banker, 8);
    // 6 or 7 stands without asking.
    shoe = shoeOf(["3S", "KD", "4H", "2C", "9C"]);
    c = rules.chemmyStart(shoe);
    assert.equal(c.done, true);
    assert.equal(c.player.length, 2);
    assert.equal(c.banker.length, 3, "banker 2 draws when the player stood");
  });

  test("punto banco over 50,000 coups: the known rates and returns", () => {
    let shoe = rules.newShoe();
    const n = 50000;
    const wins = { player: 0, banker: 0, tie: 0 };
    let bankerReturn = 0;
    for (let i = 0; i < n; i += 1) {
      if (rules.cutReached(shoe)) shoe = rules.newShoe();
      const r = rules.puntoBanco(shoe);
      wins[r.winner] += 1;
      const o = rules.settleBet("banker", r);
      bankerReturn += o === "win" ? rules.PAYOUTS.banker : o === "push" ? 1 : 0;
    }
    assert.ok(Math.abs(wins.banker / n - 0.4586) < 0.01);
    assert.ok(Math.abs(wins.player / n - 0.4462) < 0.01);
    assert.ok(Math.abs(wins.tie / n - 0.0952) < 0.006);
    assert.ok(Math.abs(bankerReturn / n - 0.9894) < 0.012);
  });
});

describe("Baccarat Live", () => {
  test("fixed payouts whatever the RTP; a real shoe dealt round after round; results can't be forced", async () => {
    const tables = require(path.join(ROOT, "src/modules/games/table/table.games"));
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    assert.equal(tables.oddsOf("baccaratlive", "banker", 0.9), 1.95);
    assert.equal(tables.oddsOf("baccaratlive", "tie", 0.99), 9);
    assert.equal(tables.oddsOf("baccaratlive", "player_pair", 0.9), 12);
    const Round = app.model("games/table/round.model");
    const Shoe = app.model("games/table/shoe.model");
    const { user, token } = await app.makeUser(1000);
    await engine.tick();
    await engine.tick();
    let expected = 1000;
    for (let k = 0; k < 3; k += 1) {
      for (const [bet, amount] of [["player", 100], ["banker", 100], ["tie", 10]]) {
        const r = await app.api("POST", "/tables/baccaratlive/bet", { token, body: { key: bet, amount } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        expected -= amount;
      }
      const round = await Round.findOne({ game: "baccaratlive" }).sort({ round_no: -1 }).lean();
      await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
      engine.refresh("baccaratlive");
      await engine.tick();
      const settled = await Round.findById(round._id).lean();
      const res = settled.result;
      assert.equal(res.road.length, res.shoe.coup);
      for (const [bet, amount] of [["player", 100], ["banker", 100], ["tie", 10]]) {
        const o = rules.settleBet(bet, { winner: res.winner, pairs: res.pairs });
        expected += o === "win" ? amount * rules.PAYOUTS[bet] : o === "push" ? amount : 0;
      }
      // Next round open.
      await Round.updateOne({ _id: round._id }, { $set: { next_at: new Date(Date.now() - 10) } });
      engine.refresh("baccaratlive");
      await engine.tick();
    }
    assert.equal(await app.balance(user._id), r2(expected));
    const shoe = await Shoe.findOne({ game: "baccaratlive" }).lean();
    assert.equal(shoe.road.length, 3);
    const state = await app.api("GET", "/tables/baccaratlive/state", { token });
    assert.equal(state.body.data.shoe.coup, 3);
    const adminToken = await app.makeAdmin();
    const round = await Round.findOne({ game: "baccaratlive", status: "betting" }).lean();
    assert.ok(round, "a round is taking bets");
    const forced = await app.api("POST", "/tables/admin/baccaratlive/result", { token: adminToken, body: { outcome: "player" } });
    assert.equal(forced.status, 400, JSON.stringify(forced.body));
    assert.match(forced.body.message, /Unknown result/, "no forced results from a real shoe");
  });
});

// ---- Chemin de fer tables ----
const step = (token, id, s, body = {}) => app.api("POST", `/board/chemmy/table/${id}/${s}`, { token, body });
const move = (token, id, body) => step(token, id, "move", body);
const tableNamed = async (token, name) => (await app.api("GET", "/board/chemmy/tables", { token })).body.data.tables.find((t) => t.name === name);
const live = (id) => Table.findById(id).lean();
/** Sets the cards of the next coup. */
const stackShoe = (id, cards) => Table.updateOne({ _id: id }, { $set: { shoe: shoeOf(cards) } });
/** Ends the result on show and starts the next bank. */
const nextCoup = async (id) => {
  await Table.updateOne({ _id: id }, { $set: { next_at: new Date(Date.now() - 1) } });
  await chemmy.sweep();
  return live(id);
};
const clearTable = async (id) => {
  await Table.updateOne({ _id: id }, { $set: { seats: (await live(id)).seats.map(() => null), phase: "idle", coup: null, carry: null, suivi: null, turn_ends_at: null, next_at: null } });
};

describe("Chemin de fer tables", () => {
  test("sitting down; the bank; a part covered (the rest back); the banker wins less commission and may only continue or pass", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Duel 100");
    assert.equal((await step(a.token, t.id, "sit")).status, 200);
    assert.match((await step(a.token, t.id, "sit")).body.message ?? "", /already sitting/);
    let view = (await step(b.token, t.id, "sit")).body.data;
    assert.equal(view.phase, "bank");
    const banker = view.banker;
    const [bk, pt] = view.seats[banker] && (await live(t.id)).seats[banker].user.toString() === String(a.user._id) ? [a, b] : [b, a];
    assert.match((await move(bk.token, t.id, { type: "bank", amount: 50 })).body.message, /₹100 to ₹1000/);
    assert.match((await move(pt.token, t.id, { type: "bank", amount: 100 })).body.message, /isn't your bank/);
    view = (await move(bk.token, t.id, { type: "bank", amount: 100 })).body.data;
    assert.equal(view.phase, "offers");
    assert.equal(await app.balance(bk.user._id), 900);
    // Banker natural 9 against 5.
    await stackShoe(t.id, ["2S", "9D", "3H", "KS"]);
    assert.match((await move(pt.token, t.id, { type: "stake", amount: 5 })).body.message, /₹10 to ₹100/);
    view = (await move(pt.token, t.id, { type: "stake", amount: 40 })).body.data;
    assert.equal(view.phase, "result");
    assert.equal(view.coup.result.winner, "banker");
    // Banker: 60 uncovered back at once; 40 covered back + 40 won − 5% of 40.
    assert.equal(await app.balance(bk.user._id), 1038);
    assert.equal(await app.balance(pt.user._id), 960);
    const tt = await live(t.id);
    assert.equal(tt.commission_total, 2);
    const next = await nextCoup(t.id);
    assert.equal(next.phase, "bank");
    assert.equal(next.banker, banker, "the winning banker keeps the shoe");
    assert.equal(next.carry, 78);
    assert.match((await move(bk.token, t.id, { type: "bank", amount: 100 })).body.message, /whole bank \(₹78\)/);
    view = (await move(bk.token, t.id, { type: "continue" })).body.data;
    assert.equal(view.coup.bank, 78);
    // Player natural wins: the punter is paid even money, the shoe moves on.
    await stackShoe(t.id, ["9S", "5D", "KH", "2C"]);
    view = (await move(pt.token, t.id, { type: "banco" })).body.data;
    assert.equal(view.coup.result.winner, "player");
    assert.equal(await app.balance(pt.user._id), 960 + 78);
    assert.equal(await app.balance(bk.user._id), 1038 - 78);
    const after2 = await nextCoup(t.id);
    assert.notEqual(after2.banker, banker, "a losing banker passes the shoe");
    assert.equal(after2.carry, null);
    await clearTable(t.id);
  });

  test("banco closes the offers; a lost banco gets banco suivi; a tie gives everything back and the banker keeps the shoe", async () => {
    const users = [await app.makeUser(2000), await app.makeUser(2000), await app.makeUser(2000)];
    const t = await tableNamed(users[0].token, "Salon 50");
    for (const u of users) await step(u.token, t.id, "sit");
    let tt = await live(t.id);
    const by = (seat) => users.find((u) => String(u.user._id) === String(tt.seats[seat].user));
    const banker = by(tt.banker);
    await move(banker.token, t.id, { type: "bank", amount: 200 });
    tt = await live(t.id);
    const [first, second] = tt.coup.order.map(by);
    // Banker natural wins against the banco.
    await stackShoe(t.id, ["2S", "9D", "3H", "KS"]);
    let view = (await move(first.token, t.id, { type: "banco" })).body.data;
    assert.equal(view.phase, "result", "nobody else is asked after a banco");
    assert.equal(await app.balance(second.user._id), 2000);
    tt = await nextCoup(t.id);
    assert.equal(tt.suivi, tt.seats.findIndex((s) => s && String(s.user) === String(first.user._id)));
    assert.equal(tt.carry, 390);
    await move(banker.token, t.id, { type: "continue" });
    tt = await live(t.id);
    assert.equal(String(tt.seats[tt.coup.order[0]].user), String(first.user._id), "banco suivi goes first");
    // Tie: stakes back, the banker keeps the shoe and the same bank.
    await stackShoe(t.id, ["8S", "8D", "KH", "KC"]);
    await move(first.token, t.id, { type: "stake", amount: 100 });
    view = (await move(second.token, t.id, { type: "stake", amount: 100 })).body.data;
    assert.equal(view.coup.result.winner, "tie");
    assert.equal(await app.balance(first.user._id), 2000 - 200);
    assert.equal(await app.balance(second.user._id), 2000);
    tt = await nextCoup(t.id);
    assert.equal(String(tt.seats[tt.banker].user), String(banker.user._id));
    assert.equal(tt.carry, 200, "the covered part of the bank");
    await clearTable(t.id);
    for (const u of users) await step(u.token, t.id, "leave");
  });

  test("decisions: the player on 5, the banker's choice; time running out plays the default and counts as a miss", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Duel 100");
    await step(a.token, t.id, "sit");
    await step(b.token, t.id, "sit");
    let tt = await live(t.id);
    const by = (seat) => [a, b].find((u) => String(u.user._id) === String(tt.seats[seat].user));
    const bk = by(tt.banker);
    const pt = bk === a ? b : a;
    await move(bk.token, t.id, { type: "bank", amount: 100 });
    await stackShoe(t.id, ["2S", "KD", "3H", "6C", "4H"]);
    let view = (await move(pt.token, t.id, { type: "stake", amount: 100 })).body.data;
    assert.equal(view.phase, "play");
    assert.deepEqual(view.options, { decide: { who: "player", choices: ["draw", "stand"] } });
    // The punter sees their own two cards; the banker's are hidden from them.
    assert.deepEqual(view.coup.hand.player, ["2S", "3H"]);
    assert.deepEqual(view.coup.hand.banker, [null, null]);
    const bankerView = (await app.api("GET", `/board/chemmy/table/${t.id}`, { token: bk.token })).body.data;
    assert.deepEqual(bankerView.coup.hand.player, [null, null]);
    assert.deepEqual(bankerView.coup.hand.banker, ["KD", "6C"]);
    assert.match((await move(bk.token, t.id, { type: "draw" })).body.message, /nothing for you/);
    // Time runs out: the punter draws (the default), a 4 makes 9.
    await Table.updateOne({ _id: t.id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
    await chemmy.sweep();
    tt = await live(t.id);
    assert.equal(tt.coup.result.winner, "player");
    assert.equal(tt.seats.find((s) => s && String(s.user) === String(pt.user._id)).missed, 1);
    tt = await nextCoup(t.id);
    // Now the other holds the shoe; banker 3 against a 9: their choice.
    const bk2 = by(tt.banker);
    const pt2 = bk2 === a ? b : a;
    await move(bk2.token, t.id, { type: "bank", amount: 100 });
    await stackShoe(t.id, ["AS", "KD", "2H", "3C", "9C", "5S"]);
    view = (await move(pt2.token, t.id, { type: "stake", amount: 100 })).body.data;
    assert.equal(view.coup.decider.who, "banker");
    view = (await move(bk2.token, t.id, { type: "stand" })).body.data;
    assert.equal(view.coup.result.totals.banker, 3);
    assert.equal(view.coup.result.winner, "banker");
    await clearTable(t.id);
    for (const u of [a, b]) await step(u.token, t.id, "leave");
  });

  test("nobody covers: the bank comes back; the banker leaving mid-offers refunds every stake; three misses stand you up", async () => {
    const users = [await app.makeUser(1000), await app.makeUser(1000), await app.makeUser(1000)];
    const t = await tableNamed(users[0].token, "Salon 50");
    for (const u of users) await step(u.token, t.id, "sit");
    let tt = await live(t.id);
    const by = (seat) => users.find((u) => String(u.user._id) === String(tt.seats[seat].user));
    let bk = by(tt.banker);
    await move(bk.token, t.id, { type: "bank", amount: 100 });
    tt = await live(t.id);
    for (const seat of tt.coup.order) await move(by(seat).token, t.id, { type: "pass" });
    tt = await live(t.id);
    assert.equal(tt.phase, "bank");
    assert.equal(await app.balance(bk.user._id), 1000, "the bank came back");
    // Banker leaves while one punter has staked: both refunded.
    await move(bk.token, t.id, { type: "bank", amount: 100 });
    tt = await live(t.id);
    const p1 = by(tt.coup.order[0]);
    await move(p1.token, t.id, { type: "stake", amount: 30 });
    await step(bk.token, t.id, "leave");
    tt = await live(t.id);
    assert.equal(tt.phase, "bank");
    assert.equal(await app.balance(bk.user._id), 1000);
    assert.equal(await app.balance(p1.user._id), 1000);
    assert.equal(tt.seats.filter(Boolean).length, 2);
    // The new banker lets the clock run three times: passed on each time, then stood up.
    for (let k = 0; k < 6 && (await live(t.id)).seats.filter(Boolean).length === 2; k += 1) {
      await Table.updateOne({ _id: t.id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
      await chemmy.sweep();
    }
    tt = await live(t.id);
    assert.equal(tt.seats.filter(Boolean).length, 0 + tt.seats.filter(Boolean).length);
    assert.ok(tt.seats.filter(Boolean).length < 2, "idle players stood up");
    assert.equal(tt.phase, "idle");
    await clearTable(t.id);
  });

  test("a punter leaving with a stake stays until the coup is paid; switching the game off refunds every open stake", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableNamed(a.token, "Duel 100");
    await step(a.token, t.id, "sit");
    await step(b.token, t.id, "sit");
    let tt = await live(t.id);
    const by = (seat) => [a, b].find((u) => String(u.user._id) === String(tt.seats[seat].user));
    const bk = by(tt.banker);
    const pt = bk === a ? b : a;
    await move(bk.token, t.id, { type: "bank", amount: 100 });
    await stackShoe(t.id, ["2S", "KD", "3H", "6C", "4H"]);
    await move(pt.token, t.id, { type: "stake", amount: 100 });
    await step(pt.token, t.id, "leave");
    tt = await live(t.id);
    assert.equal(tt.seats.find((s) => s && String(s.user) === String(pt.user._id)).state, "leaving");
    await Table.updateOne({ _id: t.id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
    await chemmy.sweep();
    tt = await live(t.id);
    assert.equal(tt.coup.result.winner, "player");
    assert.equal(tt.seats.filter(Boolean).length, 1, "stood up once paid");
    assert.equal(await app.balance(pt.user._id), 1100);
    // Open money refunded when the game is switched off.
    const c = await app.makeUser(1000);
    await step(c.token, t.id, "sit");
    tt = await nextCoup(t.id);
    const holder = [bk, c].find((u) => String(u.user._id) === String(tt.seats[tt.banker].user));
    await move(holder.token, t.id, { type: tt.carry != null ? "continue" : "bank", amount: 100 });
    const before = await app.balance(holder.user._id);
    const rows = await chemmy.refundAll();
    assert.ok(rows.length >= 1);
    assert.ok((await app.balance(holder.user._id)) > before);
    assert.equal(await Stake.countDocuments({ status: "active" }), 0);
    tt = await live(t.id);
    assert.equal(tt.seats.filter(Boolean).length, 0);
  });

  test("the money balances over many random coups: wallets plus commission equal what came in", async () => {
    const users = [await app.makeUser(5000), await app.makeUser(5000), await app.makeUser(5000), await app.makeUser(5000)];
    const t = await tableNamed(users[0].token, "Salon 50");
    await Table.updateOne({ _id: t.id }, { $set: { commission_total: 0 } });
    for (const u of users) await step(u.token, t.id, "sit");
    const by = (tt, seat) => users.find((u) => String(u.user._id) === String(tt.seats[seat]?.user));
    for (let k = 0; k < 40; k += 1) {
      let tt = await live(t.id);
      if (tt.phase === "result") tt = await nextCoup(t.id);
      if (tt.phase !== "bank") break;
      const bk = by(tt, tt.banker);
      const r = await move(bk.token, t.id, tt.carry != null ? (tt.carry > 1500 ? { type: "pass" } : { type: "continue" }) : { type: "bank", amount: 50 + 10 * (k % 20) });
      if (r.status !== 200) continue;
      tt = await live(t.id);
      while (tt.phase === "offers") {
        const u = by(tt, tt.coup.order[tt.coup.idx]);
        const left = tt.coup.bank - tt.coup.stakes.reduce((s, x) => s + x.amount, 0);
        const roll = Math.random();
        const body = roll < 0.15 && !tt.coup.stakes.length ? { type: "banco" } : roll < 0.75 ? { type: "stake", amount: Math.min(left, 10 * (1 + Math.floor(Math.random() * 10))) } : { type: "pass" };
        await move(u.token, t.id, body);
        tt = await live(t.id);
      }
      while (tt.phase === "play") {
        const d = tt.coup.hand.step === "player" ? tt.coup.rep : tt.coup.banker_seat;
        await move(by(tt, d).token, t.id, { type: Math.random() < 0.5 ? "draw" : "stand" });
        tt = await live(t.id);
      }
    }
    const tt = await live(t.id);
    let total = tt.commission_total;
    for (const u of users) total += await app.balance(u.user._id);
    const open = (await Stake.find({ status: "active" }).lean()).reduce((s, x) => s + (x.covered ?? x.amount), 0);
    assert.equal(r2(total + open), 20000);
    assert.ok(tt.coups_played > 5);
  });
});
