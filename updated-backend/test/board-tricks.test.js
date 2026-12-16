// The trick-taking games: Hearts, Spades, Euchre, Whist, Sergeant Major,
// Pinochle, Double Deck Pinochle, Bridge, Sheepshead and Twenty-Nine. The
// rules each game is known by, then a full game of each through the API
// (Bridge's declarer playing the dummy) with the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let Match;
let T;
let T2;
let games;

before(async () => {
  app = await startApp();
  const dir = path.join(ROOT, "src/modules/games/board");
  T = require(path.join(dir, "tricks.rules"));
  T2 = require(path.join(dir, "tricks2.rules"));
  games = require(path.join(dir, "cardgames")).GAMES;
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message), `expected ${re}`);
const playing = (G, extra) => ({ ...G.newGame({ seats: extra.seats ?? 4, dealer: 3 }), phase: "play", trick: [], trick_no: 1, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], ...extra });

describe("Hearts", () => {
  test("the 2 of clubs leads; no points on the first trick; hearts not led until broken (unless nothing else)", () => {
    const H = T.hearts;
    const first = playing(H, { trick_no: 0, hands: [["2C", "AH"], ["QS", "3H", "KD"], [], []], turn: 0 });
    assert.deepEqual(H.legal(first, 0), ["2C"]);
    const t = H.act(first, 0, { type: "play", card: "2C" });
    assert.deepEqual(H.legal(t, 1).sort(), ["KD"], "void in clubs: no heart, no queen on the first trick");
    const lead = playing(H, { hands: [["4H", "9D"], [], [], []], turn: 0 });
    assert.deepEqual(H.legal(lead, 0), ["9D"]);
    assert.deepEqual(H.legal({ ...lead, hands: [["4H", "QS"], [], [], []] }, 0), ["QS"], "only hearts and the queen: lead the queen");
    assert.deepEqual(H.legal({ ...lead, broken: true }, 0).sort(), ["4H", "9D"]);
  });

  test("shooting the moon: 26 to everyone else (or 26 off your own score when that would cost you the lead)", () => {
    const H = T.hearts;
    const hearts = [..."23456789TJQKA"].map((r) => `${r}H`);
    const s = playing(H, { hands: [["AC"], ["2C"], ["3C"], ["4C"]], won_cards: [[...hearts, "QS"], [], [], []], turn: 0, totals: [0, 0, 0, 0] });
    let t = H.act(s, 0, { type: "play", card: "AC" });
    for (const p of [1, 2, 3]) t = H.act(t, p, { type: "play", card: t.hands[p][0] });
    assert.deepEqual(t.history.at(-1).scores, [0, 26, 26, 26]);
    const late = { ...s, totals: [90, 0, 0, 0] };
    let u = H.act(late, 0, { type: "play", card: "AC" });
    for (const p of [1, 2, 3]) u = H.act(u, p, { type: "play", card: u.hands[p][0] });
    assert.deepEqual(u.history.at(-1).scores, [-26, 0, 0, 0]);
  });

  test("passing: three cards each, all exchanged when everyone has chosen", () => {
    const H = T.hearts;
    let s = H.newGame({ dealer: 3 });
    assert.equal(s.pass, "left");
    for (let k = 0; k < 4; k += 1) s = H.act(s, s.turn, { type: "pass", cards: s.hands[s.turn].slice(0, 3) });
    assert.equal(s.phase, "play");
    assert.ok(s.hands.every((h) => h.length === 13));
    assert.ok(s.hands[s.turn].includes("2C"));
  });
});

describe("Spades", () => {
  test("bids add up per side; made: 10 a trick + bags; nil +100 / -100; ten bags cost 100", () => {
    const S = T.spades;
    const s = playing(S, { bids: [4, 0, 3, 2], hands: [["AS"], ["2D"], ["3D"], ["4D"]], turn: 0, tricks: [5, 0, 2, 3], bags: [9, 0], totals: [0, 0] });
    let t = S.act(s, 0, { type: "play", card: "AS" });
    for (const p of [1, 2, 3]) t = S.act(t, p, { type: "play", card: t.hands[p][0] });
    // Side 0: bid 7, took 8 (6+2): 71, one bag makes ten: -100. Side 1: nil made +100; bid 2 took 3: 21.
    assert.deepEqual(t.history.at(-1).scores, [71 - 100, 121]);
    assert.deepEqual(t.bags, [0, 1]);
  });

  test("no spade led until broken; none played on the first trick while you can play something else", () => {
    const S = T.spades;
    const s = playing(S, { hands: [["AS", "2H"], [], [], []], turn: 0 });
    assert.deepEqual(S.legal(s, 0), ["2H"]);
    const first = playing(S, { trick_no: 0, hands: [[], ["5S", "3C"], [], []], trick: [{ seat: 0, card: "4H" }], turn: 1 });
    assert.deepEqual(S.legal(first, 1), ["3C"]);
  });
});

describe("Euchre", () => {
  test("the left bower is a trump; trumps rank right bower, left bower, A K Q 10 9", () => {
    const E = T.euchre;
    assert.equal(E.suitIn("H")("JD"), "H");
    assert.ok(E.valueIn("H")("JH") > E.valueIn("H")("JD"));
    assert.ok(E.valueIn("H")("JD") > E.valueIn("H")("AH"));
    const s = playing(E, { trump: "H", hands: [[], ["JD", "AD"], [], []], trick: [{ seat: 0, card: "9H" }], turn: 1 });
    assert.deepEqual(E.legal(s, 1), ["JD"], "a heart is led: the left bower must follow");
  });

  test("ordering up gives the dealer the up-card to discard; the dealer is stuck in the second round", () => {
    const E = T.euchre;
    let s = E.newGame({ dealer: 3 });
    s = E.act(s, 0, { type: "order" });
    assert.equal(s.phase, "discard");
    assert.equal(s.turn, 3);
    assert.equal(s.hands[3].length, 6);
    let t = E.newGame({ dealer: 3 });
    for (const p of [0, 1, 2, 3]) t = E.act(t, p, { type: "pass" });
    for (const p of [0, 1, 2]) t = E.act(t, p, { type: "pass" });
    throwsRule(() => E.act(t, 3, { type: "pass" }), /dealer must name/);
    throwsRule(() => E.act(t, 3, { type: "name", suit: t.up[1] }), /other than/);
  });

  test("scoring: 3-4 tricks 1, march 2, alone march 4, euchred 2 to the defenders", () => {
    const E = T.euchre;
    const finish = (extra) => {
      let s = playing(E, { trump: "S", maker: 0, hands: [["AS"], ["2D"], ["3D"], ["4D"]].map((h) => h.map((c) => c.replace("2D", "9D").replace("3D", "TD").replace("4D", "QD"))), turn: 0, totals: [0, 0], ...extra });
      s = E.act(s, 0, { type: "play", card: "AS" });
      for (const p of [1, 2, 3]) if (p !== s.out) s = E.act(s, p, { type: "play", card: s.hands[p][0] });
      return s.history.at(-1).scores;
    };
    assert.deepEqual(finish({ tricks: [2, 0, 0, 2] }), [1, 0]);
    assert.deepEqual(finish({ tricks: [2, 0, 2, 0] }), [2, 0]);
    assert.deepEqual(finish({ tricks: [4, 0, 0, 0], alone: 0, out: 2, hands: [["AS"], ["9D"], [], ["QD"]] }), [4, 0]);
    assert.deepEqual(finish({ tricks: [0, 2, 0, 2] }), [0, 2]);
  });
});

describe("Whist and Sergeant Major", () => {
  test("Whist: the dealer's last card is trumps; each trick over six scores 1", () => {
    const W = T.whist;
    const s = W.newGame({ dealer: 2 });
    assert.equal(s.trump, s.up[1]);
    assert.ok(s.hands[2].includes(s.up));
    let t = playing(W, { trump: "S", hands: [["AS"], ["2D"], ["3D"], ["4D"]], turn: 0, tricks: [5, 2, 3, 2], totals: [0, 0] });
    t = W.act(t, 0, { type: "play", card: "AS" });
    for (const p of [1, 2, 3]) t = W.act(t, p, { type: "play", card: t.hands[p][0] });
    assert.deepEqual(t.history.at(-1).scores, [3, 0]);
  });

  test("Sergeant Major: targets 8/5/3; over-trickers exchange with under-trickers, getting back the highest card of the suit", () => {
    const G = T.sergeant;
    assert.deepEqual(G.targetsFor(0), [8, 5, 3]);
    const s = G.newGame({ dealer: 0 });
    const t = { ...s, last_diff: [-2, 2, 0] };
    const next = G.act({ ...t, phase: "between" }, -1, { type: "next" });
    assert.equal(next.phase, "exchange");
    assert.deepEqual(next.exchanges.map((x) => [x.from, x.to, x.count]), [[1, 0, 2]]);
    const giver = next.exchanges[0].from;
    const card = next.hands[giver][0];
    const after = G.act(next, giver, { type: "give", card });
    const highest = [...next.hands[0], card].filter((c) => c[1] === card[1]).sort((a, b) => T.rankOf(b) - T.rankOf(a))[0];
    assert.ok(after.hands[giver].includes(highest));
    assert.ok(!after.hands[0].includes(highest));
  });
});

describe("Pinochle", () => {
  test("meld: runs, marriages, pinochles and arounds (the double deck's tables too)", () => {
    const m = T2.meldOf;
    assert.equal(m(["AH", "TH", "KH", "QH", "JH"], "H").points, 15);
    assert.equal(m(["KH", "QH", "KS", "QS"], "H").points, 4 + 2);
    assert.equal(m(["JD", "QS"], null).points, 4);
    assert.equal(m([..."SHDC"].map((x) => `A${x}`), null).points, 10);
    assert.equal(m([..."SHDC"].flatMap((x) => [`A${x}`, `A${x}`, `A${x}`]), null, { double: true }).points, 150);
    assert.equal(m(["AH", "TH", "KH", "QH", "JH", "AH", "TH", "KH", "QH", "JH"], "H", { double: true }).points, 150);
  });

  test("play: follow and beat the highest card if you can; void, trump (overtrump if you can)", () => {
    const P = T2.pinochle;
    const s = playing(P, { trump: "S", hands: [[], ["KH", "AH", "9H"], ["9S", "AS", "KD"], []], trick: [{ seat: 0, card: "TH" }], turn: 1 });
    assert.deepEqual(P.legal(s, 1), ["AH"]);
    const t = { ...s, hands: [[], [], ["9S", "AS", "KD"], []], trick: [{ seat: 0, card: "TH" }, { seat: 1, card: "KS" }], turn: 2 };
    assert.deepEqual(P.legal(t, 2), ["AS"]);
  });

  test("single deck: the partner passes four, the bidder four back; bid out of reach isn't played", () => {
    const P = T2.pinochle;
    let s = P.newGame({ dealer: 3 });
    s = P.act(s, 0, { type: "bid", bid: 25 });
    for (const p of [1, 2, 3]) s = P.act(s, p, { type: "pass" });
    assert.equal(s.phase, "trump");
    s = P.act(s, 0, { type: "trump", suit: "H" });
    assert.equal(s.phase, "pass_partner");
    assert.equal(s.turn, 2);
    s = P.act(s, 2, { type: "pass_cards", cards: s.hands[2].slice(0, 4) });
    assert.equal(s.hands[0].length, 16);
    s = P.act(s, 0, { type: "pass_cards", cards: s.hands[0].slice(0, 4) });
    assert.ok(s.phase === "play" || s.phase === "between");
    const big = P.newGame({ dealer: 3 });
    let u = P.act(big, 0, { type: "bid", bid: 100 });
    u = P.act(u, 0, { type: "trump", suit: "H" });
    u = P.act(u, 2, { type: "pass_cards", cards: u.hands[2].slice(0, 4) });
    u = P.act(u, 0, { type: "pass_cards", cards: u.hands[0].slice(0, 4) });
    if (u.meld.team[0] + 25 < 100) {
      assert.equal(u.phase, "between");
      assert.equal(u.history.at(-1).scores[0], -100);
    }
  });

  test("double deck: trumps need a marriage; under 20 meld the bidders are set", () => {
    const D = T2.ddpinochle;
    let s = D.newGame({ dealer: 3 });
    s = { ...s, hands: [["KH", "QH", ...s.hands[0].filter((c) => !["KH", "QH"].includes(c)).slice(0, 18)], s.hands[1], s.hands[2], s.hands[3]] };
    s = D.act(s, 0, { type: "bid", bid: 50 });
    for (const p of [1, 2, 3]) s = D.act(s, p, { type: "pass" });
    const noMarriage = s.hands[0].includes("KS") && s.hands[0].includes("QS") ? null : "S";
    if (noMarriage) throwsRule(() => D.act(s, 0, { type: "trump", suit: noMarriage }), /marriage/);
    const t = D.act(s, 0, { type: "trump", suit: "H" });
    if (t.meld.team[0] < 20) assert.equal(t.history.at(-1).scores[0], -50);
  });
});

describe("Bridge", () => {
  test("the auction: bids must rise; double an opponent, redouble your side; three passes end it; the first to name the suit declares", () => {
    const B = T2.bridge;
    let s = B.newGame({ dealer: 0 });
    s = B.act(s, 0, { type: "bid", level: 1, denom: "H" });
    throwsRule(() => B.act(s, 1, { type: "bid", level: 1, denom: "D" }), /higher/);
    throwsRule(() => B.act(s, 1, { type: "redouble" }), /redouble/);
    s = B.act(s, 1, { type: "double" });
    s = B.act(s, 2, { type: "bid", level: 3, denom: "H" });
    s = B.act(s, 3, { type: "pass" });
    s = B.act(s, 0, { type: "pass" });
    s = B.act(s, 1, { type: "pass" });
    assert.equal(s.phase, "play");
    assert.deepEqual(s.contract, { level: 3, denom: "H", dbl: "" });
    assert.equal(s.declarer, 0, "North named hearts first");
    assert.equal(s.dummy, 2);
    assert.equal(s.turn, 1, "the player on declarer's left leads");
    assert.equal(B.actorOf({ ...s, turn: 2 }), 0, "declarer plays the dummy");
  });

  test("rubber scoring: below and above the line, games, slams, undertricks", () => {
    const B = T2.bridge;
    const run = (contract, declarer, taken, extra = {}) => {
      const base = { ...B.newGame({ dealer: 0 }), ...extra };
      let s = { ...base, phase: "play", contract, declarer, dummy: (declarer + 2) % 4, trump: contract.denom === "N" ? null : contract.denom, dealt: [[], [], [], []], hands: [["2C"], ["3C"], ["4C"], ["5C"]], trick: [], trick_no: 12, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], turn: 0 };
      s.tricks[declarer] = taken - 1;
      s.tricks[(declarer + 1) % 4] = 12 - (taken - 1);
      // The last trick goes to the declarer's side (5C by seat 3... arranged so seat `declarer` wins).
      s.hands[declarer] = ["AC"];
      for (let k = 0; k < 4; k += 1) s = B.act(s, B.actorOf(s), { type: "play", card: s.hands[s.turn][0] });
      return s;
    };
    const made = run({ level: 4, denom: "S", dbl: "" }, 0, 11);
    assert.deepEqual(made.games, [1, 0], "4S made: 120 below, a game");
    assert.equal(made.totals[0], 120 + 30);
    const nt = run({ level: 3, denom: "N", dbl: "x" }, 1, 9);
    assert.equal(nt.games[1], 1, "3NT doubled: 200 below");
    assert.equal(nt.totals[1], 200 + 50);
    const down = run({ level: 4, denom: "H", dbl: "x" }, 0, 7);
    assert.equal(down.totals[1], 100 + 200 + 200, "3 down doubled, not vulnerable");
    const slam = run({ level: 6, denom: "C", dbl: "" }, 0, 12, { games: [1, 0] });
    assert.equal(slam.rubber_over, true);
    assert.equal(slam.totals[0], 120 + 750 + 700, "small slam vulnerable, and the rubber won 2-0");
  });
});

describe("Sheepshead and Twenty-Nine", () => {
  test("Sheepshead: queens, jacks and diamonds are one trump suit; 120 card points; the picker buries four and calls an ace", () => {
    const S = T2.sheepshead;
    assert.ok(S.isTrump("QH") && S.isTrump("JS") && S.isTrump("7D") && !S.isTrump("AH"));
    assert.equal(S.points([..."SHDC"].flatMap((x) => [..."789TJQKA"].map((r) => r + x))), 120);
    let s = S.newGame({ dealer: 3 });
    s = S.act(s, 0, { type: "pick" });
    assert.equal(s.hands[0].length, 11);
    s = S.act(s, 0, { type: "bury", cards: s.hands[0].slice(-4) });
    assert.ok(s.phase === "call" || s.phase === "play");
  });

  test("Twenty-Nine: J 9 A 10 rank and score; 29 points with the last trick; trumps hidden until someone can't follow", () => {
    const N = T2.twentynine;
    assert.equal(N.points([..."SHDC"].flatMap((x) => [..."789TJQKA"].map((r) => r + x))) + 1, 29);
    let s = N.newGame({ dealer: 3 });
    s = N.act(s, 0, { type: "bid", bid: 16 });
    for (const p of [1, 2, 3]) s = N.act(s, p, { type: "pass" });
    s = N.act(s, 0, { type: "trump", suit: "H" });
    assert.equal(N.publicOf(s).trump, null);
    assert.equal(N.seatView(s, 0).my_trump, "H");
    assert.ok(s.hands.every((h) => h.length === 8));
  });
});

// ---- Full games through the API ----
const lobby = async (game, token) => (await app.api("GET", `/board/${game}/lobby`, { token })).body.data;
const sit = async (game, name) => {
  const t0 = (await lobby(game, (await app.makeUser(10)).token)).tables.find((x) => x.name === name);
  const users = [];
  for (let i = 0; i < t0.seats; i += 1) users.push(await app.makeUser(1000));
  let id;
  for (const u of users) id = (await app.api("POST", `/board/${game}/join`, { token: u.token, body: { table: t0.id } })).body.data.id;
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000), ends_at: new Date(Date.now() + 3600000) } });
  const m = await Match.findById(id).lean();
  return { id, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
const playOut = async (game, id, users, limit = 9000) => {
  const engine = games[game];
  const actor = (s) => (engine.rules.actorOf ? engine.rules.actorOf(s) : s.turn);
  for (let guard = 0; guard < limit; guard += 1) {
    const m = await Match.findById(id).lean();
    if (m.status !== "playing") return m;
    const s = m.cs;
    const who = actor(s);
    if (s.phase === "between" || m.players[who]?.state !== "active" || m.autoing === who) {
      await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
      await engine.sweep();
      continue;
    }
    const res = await app.api("POST", `/board/${game}/match/${id}/move`, { token: users[who].token, body: engine.rules.autoAction(s, who) });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }
  throw new Error("didn't finish");
};

describe("Trick-taking tables", () => {
  for (const [game, name, seats] of [
    ["hearts", "Quick ₹20", 4],
    ["spades", "Quick ₹20", 4],
    ["euchre", "Quick ₹20", 4],
    ["whist", "Quick ₹20", 4],
    ["pinochle", "Quick ₹20", 4],
    ["ddpinochle", "Quick ₹20", 4],
    ["sheepshead", "Two hands ₹20", 4],
    ["bridge", "Rubber ₹20", 4],
  ]) {
    test(`${game}: a full game through the API; money balances`, async () => {
      const { id, users } = await sit(game, name);
      const done = await playOut(game, id, users);
      assert.equal(done.status, "finished");
      assert.ok(done.players.some((p) => p.payout > 0));
      let total = 0;
      for (const u of users) total += await app.balance(u.user._id);
      assert.equal(r2(total + done.fee), seats * 1000);
    });
  }

  test("sergeant major and twenty-nine: a game runs on the clock; time up settles by score", async () => {
    for (const [game, name] of [
      ["sergeantmajor", "Three players ₹20"],
      ["twentynine", "Quick ₹20"],
    ]) {
      const { id, users } = await sit(game, name);
      // Play a while, then the bell.
      for (let k = 0; k < 60; k += 1) {
        const m = await Match.findById(id).lean();
        const s = m.cs;
        if (m.status !== "playing") break;
        if (s.phase === "between") {
          await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
          await games[game].sweep();
          continue;
        }
        await app.api("POST", `/board/${game}/match/${id}/move`, { token: users[s.turn].token, body: games[game].rules.autoAction(s, s.turn) });
      }
      await Match.updateOne({ _id: id }, { $set: { ends_at: new Date(Date.now() - 1) } });
      await games[game].sweep();
      const done = await Match.findById(id).lean();
      assert.equal(done.status, "finished");
      let total = 0;
      for (const u of users) total += await app.balance(u.user._id);
      assert.equal(r2(total + done.fee), users.length * 1000);
    }
  });
});
