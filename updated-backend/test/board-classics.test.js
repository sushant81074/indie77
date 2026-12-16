// The classics on cardgame.engine.js: Cribbage, Crazy Eights, Go Fish and
// Old Maid. Rules (scoring, legal plays, the end), then full games through
// the API with the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let Match;
let crib;
let C;
let games;

before(async () => {
  app = await startApp();
  const dir = path.join(ROOT, "src/modules/games/board");
  crib = require(path.join(dir, "cribbage.rules"));
  C = require(path.join(dir, "classics.rules"));
  games = require(path.join(dir, "cardgames")).GAMES;
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message), `expected ${re}`);

describe("Cribbage", () => {
  test("the show: fifteens, pairs, runs (each way), flushes, nobs; the best hand is 29", () => {
    assert.equal(crib.showOf(["5H", "5D", "5C", "JS"], "5S").points, 29);
    // 3-3-4-5 + K: 15s (3+3+4+5, K+5) 4, a pair 2, a double run of three 6.
    assert.equal(crib.showOf(["3H", "3D", "4C", "5S"], "KD").points, 12);
    // A four-card flush counts in the hand, not in the crib.
    assert.equal(crib.showOf(["2H", "4H", "6H", "8H"], "KS").points, 4);
    assert.equal(crib.showOf(["2H", "4H", "6H", "8H"], "KS", { crib: true }).points, 0);
    assert.equal(crib.showOf(["2H", "4H", "6H", "8H"], "KH", { crib: true }).points, 5);
    assert.deepEqual(crib.showOf(["JH", "2C", "7D", "9S"], "4H").parts.find((p) => p.name === "nobs"), { name: "nobs", points: 1 });
    assert.equal(crib.showOf(["JH", "2C", "7D", "9S"], "4S").parts.find((p) => p.name === "nobs"), undefined);
  });

  test("the play: 15 and 31 score 2; pairs 2/6/12; runs in any order; the count never passes 31", () => {
    assert.deepEqual(crib.peggingOf(["7H", "8D"], 15), [{ name: "fifteen", points: 2 }]);
    assert.deepEqual(crib.peggingOf(["9H", "9D", "9S"], 27), [{ name: "pair royal", points: 6 }]);
    assert.deepEqual(crib.peggingOf(["5H", "3D", "4C"], 12), [{ name: "run of 3", points: 3 }]);
    assert.deepEqual(crib.peggingOf(["5H", "3D", "KC", "4C"], 22), []);
    const s = { ...crib.newGame({ dealer: 0 }), phase: "play", hands: [["KH", "2C"], ["9S", "5D"]], count: 25, pile: ["TH", "TD", "5C"], turn: 1, held: [[], []], crib: [], starter: "AS" };
    throwsRule(() => crib.act(s, 1, { type: "play", card: "9S" }), /over 31/);
  });

  test("go: a player who can't play passes; the other plays on; the last card scores 1", () => {
    let s = { ...crib.newGame({ dealer: 0 }), phase: "play", hands: [["KH", "QC"], ["9S", "AD"]], count: 22, pile: ["TH", "8D", "4C"], played: [[], []], turn: 1, held: [["KH", "QC", "TH", "4C"], ["9S", "AD", "8D", "2C"]], crib: ["2H", "3H", "4H", "6H"], starter: "AS", totals: [0, 0] };
    s = crib.act(s, 1, { type: "play", card: "9S" });
    // 31: 2 for 31, count over; seat 0 (the other) leads the new count.
    assert.equal(s.totals[1], 2);
    assert.equal(s.count, 0);
    assert.equal(s.turn, 0);
    s = crib.act(s, 0, { type: "play", card: "KH" });
    s = crib.act(s, 1, { type: "play", card: "AD" });
    s = crib.act(s, 0, { type: "play", card: "QC" });
    // All cards out at 21: last card 1, then the show.
    assert.ok(s.phase === "between" || s.phase === "done");
  });

  test("a jack turned as the starter pays the dealer 2; reaching the target ends the game at once (capped at it)", () => {
    const s = crib.newGame({ dealer: 1 });
    const t = { ...s, totals: [0, 120], crib: ["2H", "3H"], stock: ["JD"], turn: 1, hands: [s.hands[0].slice(0, 4), s.hands[1]] };
    const done = crib.act(t, 1, { type: "crib", cards: t.hands[1].slice(0, 2) });
    assert.equal(done.phase, "done");
    assert.deepEqual(done.totals, [0, 121]);
    assert.equal(done.winner, 1);
  });
});

describe("Crazy Eights", () => {
  const G = () => C.eights;
  const state = (hands, top = "7H", extra = {}) => ({ ...G().newGame({ seats: hands.length, dealer: hands.length - 1 }), hands, pile: [top], suit: top[1], stock: ["2C", "3C"], turn: 0, phase: "play", drawn: null, ...extra });

  test("match the suit or rank, or play an 8 and name the suit", () => {
    const s = state([["9H", "7S", "8C", "KD"], ["2D"]]);
    assert.deepEqual(G().legal(s, 0).sort(), ["7S", "8C", "9H"]);
    throwsRule(() => G().act(s, 0, { type: "play", card: "KD" }), /Match the suit/);
    throwsRule(() => G().act(s, 0, { type: "play", card: "8C" }), /Name the suit/);
    const t = G().act(s, 0, { type: "play", card: "8C", suit: "D" });
    assert.equal(t.suit, "D");
    assert.equal(t.turn, 1);
  });

  test("no play: draw one; a playable draw must be played, else the turn passes", () => {
    const s = state([["KD", "QC"], ["2D"]], "7H", { stock: ["9S", "7C"] });
    throwsRule(() => G().act(state([["9H"], ["2D"]]), 0, { type: "draw" }), /can play/);
    const t = G().act(s, 0, { type: "draw" });
    assert.equal(t.phase, "drawn");
    throwsRule(() => G().act(t, 0, { type: "play", card: "KD" }), /card you drew/);
    const u = G().act({ ...s, stock: ["9S"] }, 0, { type: "draw" });
    assert.equal(u.turn, 1, "an unplayable draw passes the turn");
  });

  test("the first out ends the round: the others score their cards (8s 50, court 10, aces 1); at the target the lowest total wins", () => {
    const s = state([["7S"], ["8D", "KC", "AH"]], "7H", { totals: [0, 40], target: 100 });
    const t = G().act(s, 0, { type: "play", card: "7S" });
    assert.deepEqual(t.history.at(-1).scores, [0, 61]);
    assert.equal(t.phase, "done");
    assert.deepEqual(G().scores(t), [-0, -101]);
  });
});

describe("Go Fish", () => {
  const G = () => C.gofish;
  const state = (hands, pond = ["2C", "3C"]) => ({ ...G().newGame({ seats: hands.length }), hands, pond, books: hands.map(() => []), turn: 0, phase: "ask", asks: [] });

  test("ask for a rank you hold: they hand all of it over and you go again; four make a book", () => {
    const s = state([["7H", "7D", "7S", "KC"], ["7C", "2D"], ["3S"]]);
    throwsRule(() => G().act(s, 0, { type: "ask", from: 1, rank: "2" }), /rank you hold/);
    const t = G().act(s, 0, { type: "ask", from: 1, rank: "7" });
    assert.deepEqual(t.books[0], ["7"]);
    assert.deepEqual(t.hands[0], ["KC"]);
    assert.equal(t.turn, 0);
  });

  test("go fish: draw; the rank asked for means ask again, else the turn passes; an empty hand ends the game", () => {
    const s = state([["7H", "KC"], ["2D"], ["3S"]], ["5C", "7S"]);
    const t = G().act(s, 0, { type: "ask", from: 1, rank: "7" });
    assert.equal(t.turn, 0, "fished the 7");
    const u = G().act({ ...s, pond: ["5C"] }, 0, { type: "ask", from: 1, rank: "7" });
    assert.equal(u.turn, 1);
    const v = G().act(state([["2H", "2S", "2D"], ["2C", "9D"], ["3S"]]), 0, { type: "ask", from: 1, rank: "2" });
    assert.equal(v.phase, "done", "the book empties the asker's hand");
  });
});

describe("Old Maid", () => {
  const G = () => C.oldmaid;
  test("51 cards, pairs laid down at the deal; only one queen can never pair", () => {
    const s = G().newGame({ seats: 4, dealer: 0 });
    const cards = s.hands.flat();
    for (const r of "A23456789TJK") assert.ok(cards.filter((c) => c[0] === r).length % 2 === 0, `${r} pairs`);
    assert.equal(cards.filter((c) => c[0] === "Q").length % 2, 1, "three queens: one can never pair");
    for (const h of s.hands) assert.equal(new Set(h.map((c) => c[0])).size, h.length, "no pairs left in a hand");
  });

  test("drawing a match lays the pair down; the one left with the Old Maid loses", () => {
    const s = { ...G().newGame({ seats: 2, dealer: 1 }), hands: [["5H", "QS"], ["5D"]], turn: 1, phase: "draw" };
    const t = G().act(s, 1, { type: "draw", index: s.hands[0].indexOf("5H") });
    assert.equal(t.phase, "done");
    assert.equal(t.loser, 0);
    assert.deepEqual(G().scores(t), [-1, 0]);
  });
});

// ---- Through the API ----
const lobby = async (game, token) => (await app.api("GET", `/board/${game}/lobby`, { token })).body.data;
const sit = async (game, name) => {
  const t0 = (await lobby(game, (await app.makeUser(10)).token)).tables.find((x) => x.name === name);
  const users = [];
  for (let i = 0; i < t0.seats; i += 1) users.push(await app.makeUser(1000));
  let id;
  for (const u of users) id = (await app.api("POST", `/board/${game}/join`, { token: u.token, body: { table: t0.id } })).body.data.id;
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  const m = await Match.findById(id).lean();
  return { id, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
const playOut = async (game, id, users) => {
  const engine = games[game];
  for (let guard = 0; guard < 4000; guard += 1) {
    const m = await Match.findById(id).lean();
    if (m.status !== "playing") return m;
    const s = m.cs;
    if (s.phase === "between" || m.players[s.turn]?.state !== "active" || m.autoing === s.turn) {
      await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
      await engine.sweep();
      continue;
    }
    const res = await app.api("POST", `/board/${game}/match/${id}/move`, { token: users[s.turn].token, body: engine.rules.autoAction(s, s.turn) });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }
  throw new Error("didn't finish");
};
const balanced = async (users, done, start) => {
  let t = 0;
  for (const u of users) t += await app.balance(u.user._id);
  assert.equal(r2(t + done.fee), start);
};

describe("Classics tables", () => {
  for (const [game, name, seats] of [
    ["cribbage", "Quick to 61 ₹20", 2],
    ["crazyeights", "Four players ₹20", 4],
    ["gofish", "Four players ₹10", 4],
    ["oldmaid", "Four players ₹10", 4],
  ]) {
    test(`${game}: a full game through the API; hands hidden; money balances`, async () => {
      const { id, users } = await sit(game, name);
      const view = (await app.api("GET", `/board/${game}/match/${id}`, { token: users[0].token })).body.data;
      assert.ok(Array.isArray(view.hand));
      assert.equal(view.hands, undefined);
      const done = await playOut(game, id, users);
      assert.equal(done.status, "finished");
      assert.ok(done.players.some((p) => p.payout > 0));
      await balanced(users, done, seats * 1000);
    });
  }

  test("Old Maid: everyone but the loser shares the pool", async () => {
    const { id, users } = await sit("oldmaid", "Four players ₹10");
    const done = await playOut("oldmaid", id, users);
    const loser = done.cs.loser;
    done.players.forEach((p, i) => (i === loser ? assert.equal(p.payout, 0) : assert.equal(p.payout, 12)));
  });
});
