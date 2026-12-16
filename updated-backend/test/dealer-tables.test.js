// Casino tables against the dealer: each game's rules and paytables on stacked
// decks (Three Card Poker, Ultimate Texas Hold'em, Casino Hold'em, Caribbean
// Stud, Let It Ride, Casino War, Pai Gow Poker); then the tables: spots taken
// with the Ante, decision bets taken when chosen, timeouts taking the free
// choice, leaving mid-round, switching a game off, and the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let G;
let wp;
let engine;
let Table;
let Bet;

before(async () => {
  app = await startApp();
  G = require(path.join(ROOT, "src/modules/games/dealer/games/poker-tables"));
  wp = require(path.join(ROOT, "src/modules/games/dealer/games/war-paigow"));
  engine = require(path.join(ROOT, "src/modules/games/dealer/dealer.engine"));
  Table = app.model("games/dealer/table.model");
  Bet = app.model("games/dealer/bet.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const FILL = ["2C", "3D", "4H", "5S", "7C", "8D", "9H", "JS", "QC", "KD", "6H", "TS", "2D", "3H", "4S", "5C", "7D", "8H", "9S", "JC"];
/** Plays one seat through a game: deal this deck, these choices in order, settle. */
const play = (game, deck, bets, choices = []) => {
  let r = game.deal([...deck, ...FILL], [{ seat: 0, bets: game.expand(bets) }]);
  for (const c of choices) {
    if (!r.step) break;
    if (game.choices(r, 0)) game.choose(r, 0, c);
    r = game.advance(r);
  }
  while (r.step) {
    if (game.choices(r, 0)) game.choose(r, 0, game.auto(r, 0));
    r = game.advance(r);
  }
  return game.settle(r).players[0];
};

describe("Dealer-table rules", () => {
  test("Three Card Poker: dealer without Queen high pays the Ante, pushes the Play; Ante Bonus and Pair Plus pay; a fold loses both", () => {
    // Deal order p, d, p, d, p, d. Player 5-6-7 straight; dealer J-9-4 (no queen).
    let p = play(G.threecard, ["5S", "JD", "6H", "9C", "7D", "4S"], { ante: 10, pairplus: 10 }, ["play"]);
    assert.equal(p.outcome, "dealer doesn't qualify");
    assert.equal(p.back.ante, 20 + 10, "ante 1:1 plus the straight's 1:1 bonus");
    assert.equal(p.back.play, 10);
    assert.equal(p.back.pairplus, 70, "straight 6:1");
    // Dealer qualifies with Q-high and beats a lower hand.
    p = play(G.threecard, ["2S", "QD", "5H", "9C", "8D", "4S"], { ante: 10 }, ["play"]);
    assert.equal(p.outcome, "lose");
    assert.deepEqual([p.back.ante, p.back.play], [0, 0]);
    p = play(G.threecard, ["AS", "QD", "AH", "9C", "AD", "4S"], { ante: 10, pairplus: 10 }, ["fold"]);
    assert.deepEqual([p.back.ante, p.back.pairplus], [0, 0], "fold forfeits Pair Plus too");
  });

  test("Ultimate Texas Hold'em: the Blind pays by its table on a straight or better; no dealer pair pushes the Ante; Trips pays", () => {
    // p p d d board: player 9-T with board J-Q-K 2 3 = straight; dealer 4-5 (no pair from 4,5,J,Q,K,2,3).
    let p = play(G.uth, ["9S", "TH", "4C", "5D", "JD", "QS", "KC", "2H", "3S"], { ante: 10, trips: 10 }, ["bet4"]);
    assert.equal(p.hand.name, "Straight");
    assert.equal(p.bets.play, 40);
    assert.deepEqual([p.back.play, p.back.ante, p.back.blind, p.back.trips], [80, 10, 20, 50], "play 1:1, ante push (no dealer pair), blind 1:1, trips 4:1");
    // Check to the river and fold: Ante and Blind lost, Trips forfeited.
    p = play(G.uth, ["2S", "7H", "AC", "AD", "JD", "QS", "KC", "4H", "9S"], { ante: 10, trips: 10 }, ["check", "check", "fold"]);
    assert.deepEqual([p.back.ante, p.back.blind, p.back.trips ?? 0], [0, 0, 0]);
  });

  test("Casino Hold'em: the dealer needs a pair of fours; the Ante pays by the table", () => {
    // Player flush; dealer pair of threes (doesn't qualify): ante 2:1, call pushes.
    let p = play(G.casinoholdem, ["AH", "KH", "3C", "3D", "2H", "7H", "9H", "QS", "JD"], { ante: 10 }, ["call"]);
    assert.equal(p.hand.name, "Flush");
    assert.deepEqual([p.back.ante, p.back.call, p.outcome], [30, 20, "dealer doesn't qualify"]);
    // Dealer pair of fours qualifies and wins against ace high.
    p = play(G.casinoholdem, ["AS", "8C", "4C", "4D", "2H", "7H", "9D", "QS", "JD"], { ante: 10 }, ["call"]);
    assert.equal(p.outcome, "lose");
  });

  test("Caribbean Stud: A-K qualifies; the Raise pays by the table; no qualifier pays the Ante only", () => {
    // Player two pair; dealer A-K high: qualifies, player wins: ante 1:1, raise 2:1.
    let p = play(G.caribbean, ["9S", "9D", "5C", "5H", "2D", "AS", "KH", "8C", "6D", "3S"], { ante: 10 }, ["raise"]);
    assert.deepEqual([p.back.ante, p.back.raise], [20, 60]);
    // Dealer A-Q high: doesn't qualify.
    p = play(G.caribbean, ["9S", "9D", "5C", "5H", "2D", "AS", "QH", "8C", "6D", "3S"], { ante: 10 }, ["raise"]);
    assert.deepEqual([p.back.ante, p.back.raise, p.outcome], [20, 20, "dealer doesn't qualify"]);
  });

  test("Let It Ride: pulled bets come back; the rest pay on tens or better", () => {
    // Player J-J-4, board 9-2: pair of jacks pays 1:1 on what rides.
    let p = play(G.letitride, ["JS", "JD", "4C", "9H", "2S"], { bet: 10 }, ["ride", "pull"]);
    assert.deepEqual([p.back.bet1, p.back.bet2, p.back.bet3], [20, 10, 20]);
    // A pair of nines doesn't pay.
    p = play(G.letitride, ["9S", "9D", "4C", "KH", "2S"], { bet: 10 }, ["ride", "ride"]);
    assert.deepEqual([p.back.bet1, p.back.bet2, p.back.bet3], [0, 0, 0]);
  });

  test("Casino War: higher wins; a tie goes to war (win: the war bet 1:1, the first bet pushes) or surrender (half back); the tie bet pays 10:1", () => {
    assert.equal(play(wp.war, ["KS", "9D"], { bet: 10 }).back.bet, 20);
    // Tie: 8 v 8; war: burn 3, player Q, dealer 5.
    let p = play(wp.war, ["8S", "8D", "2C", "3C", "4C", "QH", "5S"], { bet: 10, tie: 5 }, ["war"]);
    assert.deepEqual([p.back.bet, p.back.war, p.back.tie], [10, 20, 55]);
    p = play(wp.war, ["8S", "8D"], { bet: 10 }, ["surrender"]);
    assert.equal(p.back.bet, 5);
  });

  test("Pai Gow: the house way always sets a legal hand; copies go to the dealer; winning both pays 1:1 less 5%", () => {
    const { newDeck } = require(path.join(ROOT, "src/modules/games/dealer/cards"));
    for (let i = 0; i < 1500; i += 1) {
      const seven = newDeck(1, 1).slice(0, 7);
      const s = wp.houseWay(seven);
      assert.equal(s.high.length + s.low.length, 7);
      assert.ok(wp.validSet(s.high, s.low), seven.join(" "));
    }
    // A set where the two-card hand outranks the five-card one is refused.
    const g = wp.paigow;
    const r = g.deal(["AS", "AD", "2C", "5H", "7S", "9D", "JC", "KS", "QH", "8D", "6C", "4S", "3H", "TD", ...FILL], [{ seat: 0, bets: { bet: 10 } }]);
    assert.throws(() => g.choose(r, 0, "set:AS,AD"), /must rank higher/);
    // Both hands better: 10 + 9.50.
    // Player three pairs (A, K, Q); dealer 2-3-5-7-8-9-J, no straight or flush.
    const won = play(g, ["AS", "AD", "KC", "KH", "QS", "QD", "JC", "2C", "3D", "5H", "7S", "8C", "9D", "JD"], { bet: 10 }, ["house"]);
    assert.equal(won.back.bet, 19.5);
    assert.equal(wp.best5(["JK", "AS", "AD", "AH", "KC"]).name, "Four of a kind", "the joker counts as an ace");
    assert.equal(wp.best5(["JK", "2S", "3S", "4S", "5S"]).name, "Straight flush", "or completes a straight flush");
  });
});

// ---- Tables ----
const api = (method, url, token, body) => app.api(method, url, { token, body });
const tableFor = async (token, game, idx = 0) => (await api("GET", `/board/dealer/${game}/tables`, token)).body.data.tables[idx];
const step = (token, game, id, s, body = {}) => api("POST", `/board/dealer/${game}/table/${id}/${s}`, token, body);
const live = (id) => Table.findById(id).lean();
const expire = async (id) => {
  await Table.updateOne({ _id: id }, { $set: { phase_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
  return live(id);
};
const clearTable = async (id) => Table.updateOne({ _id: id }, { $set: { seats: (await live(id)).seats.map(() => null), phase: "betting", round: null, bets: [], phase_ends_at: null } });

describe("Dealer tables", () => {
  test("Ultimate Texas Hold'em at a table: the Ante takes the Blind with it; a Play bet is taken when chosen; time up checks then folds", async () => {
    const a = await app.makeUser(1000);
    const t = await tableFor(a.token, "uth");
    assert.equal((await step(a.token, "uth", t.id, "sit", { seat: 0 })).status, 200);
    assert.match((await step(a.token, "uth", t.id, "bet", { spot: "trips", amount: 10 })).body.message, /Ante/);
    assert.match((await step(a.token, "uth", t.id, "bet", { spot: "ante", amount: 5 })).body.message, /smallest/);
    await step(a.token, "uth", t.id, "bet", { spot: "ante", amount: 10 });
    await step(a.token, "uth", t.id, "bet", { spot: "trips", amount: 10 });
    assert.equal(await app.balance(a.user._id), 970, "ante, blind and trips");
    let tt = await expire(t.id);
    assert.equal(tt.phase, "decide");
    const view = (await api("GET", `/board/dealer/uth/table/${t.id}`, a.token)).body.data;
    assert.deepEqual(view.options.choices.map((c) => c.key), ["bet4", "bet3", "check"]);
    assert.equal(view.round.dealer.cards[0], null, "the dealer's cards are hidden");
    const r = await step(a.token, "uth", t.id, "decide", { choice: "bet3" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    tt = await live(t.id);
    assert.equal(tt.phase, "result", "the only player bet: straight to the showdown");
    const p = tt.round.players[0];
    const back = Object.values(p.back).reduce((s, v) => s + v, 0);
    assert.equal(await app.balance(a.user._id), r2(970 - 30 + back));
    await clearTable(t.id);
  });

  test("timeouts take the free choice; leaving mid-round plays the free way; switching a game off refunds open bets", async () => {
    const a = await app.makeUser(1000);
    const b = await app.makeUser(1000);
    const t = await tableFor(a.token, "threecard");
    await step(a.token, "threecard", t.id, "sit", { seat: 0 });
    await step(b.token, "threecard", t.id, "sit", { seat: 1 });
    await step(a.token, "threecard", t.id, "bet", { spot: "ante", amount: 20 });
    await step(b.token, "threecard", t.id, "bet", { spot: "ante", amount: 20 });
    let tt = await expire(t.id);
    assert.equal(tt.phase, "decide");
    await step(b.token, "threecard", t.id, "leave");
    tt = await live(t.id);
    assert.equal(tt.round.players[1].choice, "fold");
    tt = await expire(t.id);
    assert.equal(tt.phase, "result");
    assert.equal(tt.round.players[0].choice, "fold", "a timed-out decision folds");
    assert.equal(tt.seats[1], null);
    assert.equal(await app.balance(a.user._id), 980);
    assert.equal(await app.balance(b.user._id), 980);
    tt = await expire(t.id);
    await step(a.token, "threecard", t.id, "bet", { spot: "ante", amount: 20 });
    await engine.refundAll("threecard");
    assert.equal(await app.balance(a.user._id), 980);
    assert.equal(await Bet.countDocuments({ status: "active", game: "threecard" }), 0);
  });

  test("the money balances over random rounds of every game", async () => {
    for (const game of Object.keys(engine.GAMES)) {
      const users = [await app.makeUser(20000), await app.makeUser(20000)];
      const t = await tableFor(users[0].token, game, 1);
      await clearTable(t.id);
      for (const [k, u] of users.entries()) await step(u.token, game, t.id, "sit", { seat: k });
      const before = await live(t.id);
      for (let round = 0; round < 8; round += 1) {
        let tt = await live(t.id);
        if (tt.phase === "result") tt = await expire(t.id);
        for (const u of users) {
          const main = engine.GAMES[game].spots.find((s) => s.main).key;
          await step(u.token, game, t.id, "bet", { spot: main, amount: 100 * (1 + (round % 3)) });
          const side = engine.GAMES[game].spots.find((s) => !s.main);
          if (side && round % 2) await step(u.token, game, t.id, "bet", { spot: side.key, amount: 100 });
        }
        tt = await expire(t.id);
        for (let guard = 0; guard < 10 && tt.phase === "decide"; guard += 1) {
          for (const u of users) {
            const v = (await api("GET", `/board/dealer/${game}/table/${t.id}`, u.token)).body.data;
            const choices = v.options?.choices;
            if (choices) await step(u.token, game, t.id, "decide", { choice: choices[Math.floor(Math.random() * choices.length)].key.replace(/^set$/, "house") });
          }
          tt = await live(t.id);
          if (tt.phase === "decide") tt = await expire(t.id);
        }
      }
      const tt = await live(t.id);
      let wallets = 0;
      for (const u of users) wallets += await app.balance(u.user._id);
      const open = (await Bet.find({ status: "active", table: t.id }).lean()).reduce((s, x) => s + x.amount, 0);
      const house = r2(tt.staked - before.staked - (tt.paid - before.paid));
      assert.equal(r2(wallets + open + house), 40000, game);
      assert.ok(tt.rounds_played - before.rounds_played >= 6, `${game} rounds`);
      await clearTable(t.id);
    }
  });
});
