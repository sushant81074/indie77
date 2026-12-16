// Colour Clash: every rule set's rules (matching, the deal's first card,
// challenges, last-card calls and catches, reshuffles, stacking, mercy, 7 and
// 0, roulette, flipping, all-wild actions) on exact hands, then the
// multiplayer game: private hands, pool and points tables, timeouts,
// leaving, short tables, the money and the admin.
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
  engine = require(path.join(ROOT, "src/modules/games/board/clash.engine"));
  rules = require(path.join(ROOT, "src/modules/games/board/clash.rules"));
  Match = app.model("games/board/match.model");
  Entry = app.model("games/board/entry.model");
});
after(async () => app.stop());

/** A game in progress with exactly these hands, top card and draw pile. */
const game = (variant, hands, { top, colour, draw = [], turn = 0, side = "light", dir = 1 } = {}) => {
  const s = rules.deal(variant, hands.length, 0);
  Object.assign(s, {
    hands: hands.map((h) => [...h]),
    discard: [top],
    colour: colour ?? rules.colourOf(rules.faceOf(top, side)),
    draw: [...draw],
    turn,
    side,
    dir,
    phase: "play",
    out: hands.map(() => false),
    uno: hands.map(() => false),
    pending: null,
    challenge: null,
    vulnerable: null,
    drawn: null,
  });
  return s;
};
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message));
const FILL = Array.from({ length: 30 }, (_, i) => `y:${(i % 9) + 1}`);

describe("Colour Clash rules: Classic", () => {
  test("the decks: 108 Classic, 112 Flip Side (two faces each), 112 All Wild", () => {
    assert.equal(rules.DECKS.classic().length, 108);
    assert.equal(rules.DECKS.classic().filter((c) => c === "w:wd4").length, 4);
    assert.equal(rules.DECKS.flip().length, 112);
    assert.ok(rules.DECKS.flip().every((c) => c.includes("/")));
    assert.equal(rules.DECKS.allwild().length, 112);
    assert.ok(rules.DECKS.allwild().every((c) => c.startsWith("w:")));
  });

  test("the deal: seven each; a Wild Draw Four turned up goes back; a Wild lets the first player name the colour", () => {
    const hands = Array(14).fill("r:5");
    let s = rules.deal("classic", 2, 1, [...hands, "w:wd4", "g:3", ...FILL]);
    assert.ok(s.hands.every((h) => h.length === 7));
    assert.notEqual(rules.kindOf(s.discard[0]), "wd4");
    s = rules.deal("classic", 2, 1, [...hands, "w:w", ...FILL]);
    assert.equal(s.phase, "colour");
    assert.equal(s.turn, 1);
    s = rules.act(s, 1, { type: "colour", colour: "b" });
    assert.equal(s.colour, "b");
    assert.equal(s.turn, 1, "the first player then plays");
  });

  test("the first card acts: Skip skips, Draw Two draws two and skips, Reverse lets the dealer lead the other way", () => {
    const hands = Array(21).fill("r:5");
    let s = rules.deal("classic", 3, 0, [...hands, "g:skip", ...FILL]);
    assert.equal(s.turn, 1);
    s = rules.deal("classic", 3, 0, [...hands, "g:d2", ...FILL]);
    assert.equal(s.hands[0].length, 9);
    assert.equal(s.turn, 1);
    s = rules.deal("classic", 3, 0, [...hands, "g:rev", ...FILL]);
    assert.equal(s.dir, -1);
    assert.equal(s.turn, 2);
  });

  test("match the colour or the symbol; wilds go on anything; anything else is refused", () => {
    const s = game("classic", [["r:3", "b:7", "g:9", "w:w"], ["y:1"]], { top: "g:7" });
    throwsRule(() => rules.act(s, 0, { type: "play", card: "r:3" }), /match/);
    assert.equal(rules.act(s, 0, { type: "play", card: "b:7" }).colour, "b");
    assert.equal(rules.act(s, 0, { type: "play", card: "g:9" }).turn, 1);
    throwsRule(() => rules.act(s, 0, { type: "play", card: "w:w" }), /colour/);
    assert.equal(rules.act(s, 0, { type: "play", card: "w:w", colour: "y" }).colour, "y");
    throwsRule(() => rules.act(s, 1, { type: "play", card: "y:1" }), /turn/);
  });

  test("with two players Reverse and Skip both mean you go again", () => {
    const s = game("classic", [["r:rev", "r:skip", "r:1"], ["y:1"]], { top: "r:5" });
    assert.equal(rules.act(s, 0, { type: "play", card: "r:rev" }).turn, 0);
    assert.equal(rules.act(s, 0, { type: "play", card: "r:skip" }).turn, 0);
    const three = game("classic", [["r:rev", "r:1"], ["y:1"], ["y:2"]], { top: "r:5" });
    const after = rules.act(three, 0, { type: "play", card: "r:rev" });
    assert.equal(after.dir, -1);
    assert.equal(after.turn, 2);
  });

  test("Wild Draw Four: unchallenged draws 4; a challenged bluff costs the bluffer 4; a challenged honest one costs the challenger 6", () => {
    // Honest: no red in hand.
    const honest = game("classic", [["w:wd4", "b:1", "g:2"], ["y:1"]], { top: "r:5", draw: FILL });
    let s = rules.act(honest, 0, { type: "play", card: "w:wd4", colour: "b" });
    assert.equal(s.phase, "challenge");
    assert.equal(s.turn, 1);
    let a = rules.act(s, 1, { type: "challenge", challenge: false });
    assert.equal(a.hands[1].length, 5);
    assert.equal(a.turn, 0);
    a = rules.act(s, 1, { type: "challenge", challenge: true });
    assert.equal(a.hands[1].length, 7);
    assert.equal(a.turn, 0);
    // Bluff: holding a red.
    const bluff = game("classic", [["w:wd4", "r:1", "g:2"], ["y:1"]], { top: "r:5", draw: FILL });
    s = rules.act(bluff, 0, { type: "play", card: "w:wd4", colour: "b" });
    a = rules.act(s, 1, { type: "challenge", challenge: true });
    assert.equal(a.hands[0].length, 6);
    assert.equal(a.hands[1].length, 1);
    assert.equal(a.turn, 1, "the challenger plays on");
    assert.equal(a.phase, "play");
  });

  test("drawing: one card; a playable one may be played at once (only that one) or kept", () => {
    const s = game("classic", [["b:1", "g:2"], ["y:1"]], { top: "r:5", draw: ["r:9", ...FILL] });
    const drew = rules.act(s, 0, { type: "draw" });
    assert.equal(drew.phase, "drawn");
    throwsRule(() => rules.act(drew, 0, { type: "play", card: "b:1" }), /drew/);
    assert.equal(rules.act(drew, 0, { type: "play", card: "r:9" }).turn, 1);
    assert.equal(rules.act(drew, 0, { type: "keep" }).turn, 1);
    const miss = rules.act(game("classic", [["b:1"], ["y:1"]], { top: "r:5", draw: ["g:2"] }), 0, { type: "draw" });
    assert.equal(miss.turn, 1);
  });

  test("last card: call it or be caught for 2 before the next player moves; calling in time is safe", () => {
    const s = game("classic", [["r:1", "r:2"], ["y:1", "r:4"], ["g:1"]], { top: "r:5", draw: FILL });
    const open = rules.act(s, 0, { type: "play", card: "r:1" });
    assert.equal(open.vulnerable, 0);
    const caught = rules.act(open, 2, { type: "catch", target: 0 });
    assert.equal(caught.hands[0].length, 3);
    throwsRule(() => rules.act(caught, 2, { type: "catch", target: 0 }), /Nobody/);
    // Called with the card.
    const called = rules.act(s, 0, { type: "play", card: "r:1", call: true });
    assert.equal(called.vulnerable, null);
    throwsRule(() => rules.act(called, 1, { type: "catch", target: 0 }), /Nobody/);
    // Called just after: safe too.
    assert.equal(rules.act(open, 0, { type: "call" }).vulnerable, null);
    // The next player's move closes the window.
    const moved = rules.act(open, 1, { type: "play", card: "r:4" });
    throwsRule(() => rules.act(moved, 2, { type: "catch", target: 0 }), /Nobody/);
  });

  test("an empty draw pile is made from the discards (the top card stays); going out on Draw Two still makes the next draw", () => {
    const s = game("classic", [["b:1"], ["y:1"]], { top: "r:5", draw: [] });
    s.discard = ["g:1", "g:2", "g:3", "r:5"];
    const after = rules.act(s, 0, { type: "draw" });
    assert.equal(after.hands[0].length, 2);
    assert.equal(after.discard.length, 1);
    assert.equal(after.draw.length, 2);
    const out = rules.act(game("classic", [["r:d2"], ["y:1"]], { top: "r:5", draw: FILL }), 0, { type: "play", card: "r:d2" });
    assert.equal(out.out[0], "finished");
    assert.equal(out.hands[1].length, 3);
  });
});

describe("Colour Clash rules: Mayhem, Flip Side, All Wild", () => {
  test("Mayhem stacks draw cards (equal or bigger); the player who can't takes them all", () => {
    let s = game("mayhem", [["r:d2"], ["g:d4", "y:1"], ["w:wd6", "b:2"], ["y:3"]], { top: "r:5", draw: FILL });
    s.hands[0].push("b:9");
    s = rules.act(s, 0, { type: "play", card: "r:d2" });
    assert.deepEqual(s.pending, { amount: 2, min: 2 });
    throwsRule(() => rules.act(s, 1, { type: "play", card: "y:1" }), /Stack/);
    s = rules.act(s, 1, { type: "play", card: "g:d4" });
    s = rules.act(s, 2, { type: "play", card: "w:wd6", colour: "b" });
    assert.deepEqual(s.pending, { amount: 12, min: 6 });
    s = rules.act(s, 3, { type: "draw" });
    assert.equal(s.hands[3].length, 13);
    assert.equal(s.pending, null);
    assert.equal(s.turn, 0);
  });

  test("Mayhem mercy: 25 cards and you're out, your cards under the draw pile", () => {
    const big = Array(20).fill("y:1");
    let s = game("mayhem", [["r:d10".replace("r:d10", "w:wd10")], big, ["g:1"]], { top: "r:5", draw: FILL });
    s.hands[0].push("b:1");
    s = rules.act(s, 0, { type: "play", card: "w:wd10", colour: "b" });
    const before = s.draw.length;
    s = rules.act(s, 1, { type: "draw" });
    assert.equal(s.out[1], "mercy");
    assert.equal(s.hands[1].length, 0);
    assert.equal(s.draw.length, before - 10 + 30);
    assert.equal(s.turn, 2);
  });

  test("Mayhem: 7 swaps hands with a player you pick; 0 passes every hand along", () => {
    const s = game("mayhem", [["r:7", "r:0", "b:1"], ["y:1", "y:2"], ["g:1"]], { top: "r:5", draw: FILL });
    throwsRule(() => rules.act(s, 0, { type: "play", card: "r:7" }), /player/);
    const swapped = rules.act(s, 0, { type: "play", card: "r:7", target: 2 });
    assert.deepEqual(swapped.hands[0], ["g:1"]);
    assert.deepEqual(swapped.hands[2], ["r:0", "b:1"]);
    const rotated = rules.act(s, 0, { type: "play", card: "r:0" });
    assert.deepEqual(rotated.hands[1], ["r:7", "b:1"]);
    assert.deepEqual(rotated.hands[2], ["y:1", "y:2"]);
    assert.deepEqual(rotated.hands[0], ["g:1"]);
  });

  test("Mayhem: draw until you can play, then you must; Skip Everyone goes again; Discard All empties a colour", () => {
    const s = game("mayhem", [["b:1"], ["y:1"]], { top: "r:5", draw: ["g:2", "y:3", "r:8", ...FILL] });
    const drew = rules.act(s, 0, { type: "draw" });
    assert.equal(drew.hands[0].length, 4);
    assert.equal(drew.drawn, "r:8");
    throwsRule(() => rules.act(drew, 0, { type: "keep" }), /have to/);
    const again = rules.act(game("mayhem", [["r:skipall", "b:1"], ["y:1"], ["g:1"]], { top: "r:5" }), 0, { type: "play", card: "r:skipall" });
    assert.equal(again.turn, 0);
    const discarded = rules.act(game("mayhem", [["r:discall", "r:1", "r:2", "b:1"], ["y:1"]], { top: "r:5" }), 0, { type: "play", card: "r:discall" });
    assert.deepEqual(discarded.hands[0], ["b:1"]);
    assert.equal(rules.faceOf(discarded.discard.at(-1)), "r:discall");
  });

  test("Mayhem Colour Roulette: the next player names a colour and draws until it shows", () => {
    let s = game("mayhem", [["w:wroul", "b:1"], ["y:1"]], { top: "r:5", draw: ["g:1", "y:2", "b:4", ...FILL] });
    s = rules.act(s, 0, { type: "play", card: "w:wroul" });
    assert.equal(s.phase, "roulette");
    assert.equal(s.turn, 1);
    s = rules.act(s, 1, { type: "roulette", colour: "b" });
    assert.equal(s.hands[1].length, 4);
    assert.equal(s.colour, "b");
    assert.equal(s.turn, 0);
  });

  test("Flip Side: Flip turns every card over, everyone sees the backs of the others' cards", () => {
    let s = game("flip", [["r:flip/p:3", "b:2/t:skipall"], ["y:1/o:5"]], { top: "r:5/v:7", draw: ["g:1/t:2", ...FILL.map((c) => `${c}/o:1`)] });
    const seen = rules.publicOf(s);
    assert.deepEqual(seen.backs[1], ["o:5"]);
    s = rules.act(s, 0, { type: "play", card: "r:flip/p:3" });
    assert.equal(s.side, "dark");
    // The flip card's dark face is now on top.
    assert.equal(rules.faceOf(s.discard.at(-1), s.side), "p:3");
    assert.equal(s.colour, "p");
    assert.equal(rules.faceOf(s.hands[0][0], s.side), "t:skipall");
  });

  test("Flip Side: Wild Draw Two can be challenged; dark Draw Five draws five", () => {
    let s = game("flip", [["w:wd2/p:1", "r:1/p:2"], ["y:1/o:5"]], { top: "r:5/v:7", draw: FILL.map((c) => `${c}/o:1`) });
    s = rules.act(s, 0, { type: "play", card: "w:wd2/p:1", colour: "b" });
    assert.equal(s.phase, "challenge");
    const caught = rules.act(s, 1, { type: "challenge", challenge: true });
    assert.equal(caught.hands[0].length, 3);
    const five = rules.act(game("flip", [["r:1/p:d5", "b:1/o:1"], ["y:1/o:5"]], { top: "r:5/p:7", side: "dark", draw: FILL.map((c) => `${c}/o:1`) }), 0, { type: "play", card: "r:1/p:d5" });
    assert.equal(five.hands[1].length, 6);
    assert.equal(five.turn, 0);
  });

  test("All Wild: anything plays; Targeted Draw Two hits the player picked; Forced Swap swaps; Skip Two skips two", () => {
    const hands = [["w:wtd2", "w:wswap", "w:wskip2", "w:w"], ["w:w"], ["w:w", "w:w"], ["w:w"]];
    const s = game("allwild", hands, { top: "w:wd4", colour: "w", draw: Array(10).fill("w:w") });
    const hit = rules.act(s, 0, { type: "play", card: "w:wtd2", target: 2 });
    assert.equal(hit.hands[2].length, 4);
    assert.equal(hit.turn, 1);
    const swap = rules.act(s, 0, { type: "play", card: "w:wswap", target: 2 });
    assert.equal(swap.hands[0].length, 2);
    assert.equal(swap.hands[2].length, 3);
    assert.equal(rules.act(s, 0, { type: "play", card: "w:wskip2" }).turn, 3);
  });

  test("a server move is always a legal one, in every rule set", () => {
    for (const variant of rules.VARIANTS) {
      for (let g = 0; g < 40; g += 1) {
        let s = rules.deal(variant, 3, 0);
        for (let i = 0; i < 400 && rules.alive(s).length > 1; i += 1) s = rules.act(s, s.turn, rules.autoAction(s, s.turn));
        assert.ok(rules.alive(s).length <= 1, `${variant} game ${g} didn't finish`);
      }
    }
  });
});

// ---- The multiplayer game ----
const lobby = async (token) => (await app.api("GET", "/board/clash/lobby", { token })).body.data;
const tableNamed = async (token, name) => (await lobby(token)).tables.find((t) => t.name === name);
const join = (token, table) => app.api("POST", "/board/clash/join", { token, body: { table } });
const state = async (token, id) => (await app.api("GET", `/board/clash/match/${id}`, { token })).body.data;
const move = (token, id, body) => app.api("POST", `/board/clash/match/${id}/move`, { token, body });
const ready = (id) => Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
const expireTurn = async (id) => {
  await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
};
const seatUsers = async (id, users) => {
  const m = await Match.findById(id).lean();
  return m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user)));
};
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
  return { id, users: await seatUsers(id, users) };
};
/** Sets the game state: these hands (seat order), this top card, `turn` to play. */
const rig = async (id, variant, hands, opts = {}) => {
  const s = game(variant, hands, { draw: FILL, ...opts });
  await Match.updateOne({ _id: id }, { $set: { cs: s, turn: s.turn } });
};

describe("Colour Clash tables", () => {
  test("the lobby: three tables per rule set; points tables hold their most a hand can cost", async () => {
    const { token } = await app.makeUser(100);
    const data = await lobby(token);
    assert.equal(data.tables.length, 12);
    const points = data.tables.find((t) => t.name === "Classic Points");
    assert.equal(points.money, "points");
    assert.equal(points.entry, 100);
    assert.equal(data.tables.find((t) => t.name === "Mayhem Duel 20").variant, "mayhem");
  });

  test("a game: seven each, only your own hand; a move names the card's place and face", async () => {
    const { id, users } = await table("Classic Duel 20", 2);
    const [a, b] = users;
    const mine = await state(a.token, id);
    assert.ok(mine.hand.length >= 7);
    assert.ok(mine.players[1].cards >= 7);
    assert.equal(mine.players[1].hand, undefined);
    assert.ok(!JSON.stringify(engine.view(await Match.findById(id).lean())).includes('"hands"'));
    await rig(id, "classic", [["r:1", "b:2", "g:3"], ["y:4", "y:5"]], { top: "r:5" });
    const stale = await move(a.token, id, { type: "play", index: 0, face: "b:2" });
    assert.match(stale.body.message, /hand changed/);
    assert.match((await move(b.token, id, { type: "play", index: 0, face: "y:4" })).body.message, /turn/);
    const played = (await move(a.token, id, { type: "play", index: 0, face: "r:1" })).body.data;
    assert.equal(played.top, "r:1");
    assert.equal(played.turn, 1);
    assert.deepEqual(played.hand, ["b:2", "g:3"]);
  });

  test("pool, two players: emptying your hand wins the pool less the fee", async () => {
    const { id, users } = await table("Classic Duel 20", 2);
    await rig(id, "classic", [["r:1"], ["y:4", "y:5"]], { top: "r:5" });
    const done = (await move(users[0].token, id, { type: "play", index: 0, face: "r:1" })).body.data;
    assert.equal(done.status, "finished");
    assert.equal(done.players[0].payout, 36);
    assert.deepEqual(done.hands[1], ["y:4", "y:5"]);
    assert.equal(await app.balance(users[0].user._id), 1016);
    assert.equal(await app.balance(users[1].user._id), 980);
  });

  test("pool, four players with two places: play goes on after the first is out", async () => {
    const { id, users } = await table("Classic Four 50", 4);
    await rig(id, "classic", [["r:1"], ["r:2"], ["y:3", "y:4"], ["y:6", "y:7"]], { top: "r:5" });
    let m = (await move(users[0].token, id, { type: "play", index: 0, face: "r:1" })).body.data;
    assert.equal(m.status, "playing");
    assert.equal(m.players[0].state, "finished");
    assert.equal(m.turn, 1);
    m = (await move(users[1].token, id, { type: "play", index: 0, face: "r:2" })).body.data;
    assert.equal(m.status, "finished");
    // Pool 200, fee 20: 126 and 54.
    assert.equal(m.players[0].payout, 126);
    assert.equal(m.players[1].payout, 54);
  });

  test("points: the winner takes the points left in the other hands, less the fee; the rest of each hold comes back", async () => {
    const { id, users } = await table("Classic Points", 3);
    // Seat 1 holds 9 + 20 (a Skip) = 29; seat 2 a wild, 50.
    await rig(id, "classic", [["r:1"], ["y:9", "y:skip"], ["w:w"]], { top: "r:5" });
    const done = (await move(users[0].token, id, { type: "play", index: 0, face: "r:1" })).body.data;
    assert.equal(done.status, "finished");
    assert.equal(done.players[1].points, 29);
    assert.equal(done.players[2].points, 50);
    const pot = (29 + 50) * 0.5;
    assert.equal(done.players[0].net, Math.round(pot * 0.9 * 100) / 100);
    assert.equal(await app.balance(users[1].user._id), 1000 - 14.5);
    assert.equal(await app.balance(users[2].user._id), 1000 - 25);
  });

  test("timeouts: the server plays for you and counts it; three in a row and you're out, your cards back in the deck", async () => {
    const { id, users } = await table("Classic Four 50", 3);
    await rig(id, "classic", [["r:1", "b:1", "g:1"], ["y:4", "y:5"], ["y:6", "g:7"]], { top: "r:5" });
    await expireTurn(id);
    let m = await Match.findById(id).lean();
    assert.equal(m.players[0].missed, 1);
    assert.equal(m.cs.hands[0].length, 2);
    assert.equal(m.last.auto, true);
    for (let k = 0; k < 2; k += 1) {
      await Match.updateOne({ _id: id }, { $set: { "cs.turn": 0, turn: 0, "cs.phase": "play" } });
      await expireTurn(id);
    }
    m = await Match.findById(id).lean();
    assert.equal(m.players[0].state, "removed");
    assert.equal(m.cs.out[0], "left");
    assert.equal(m.cs.hands[0].length, 0);
    assert.notEqual(m.cs.turn, 0);
    void users;
  });

  test("leaving mid-game: out, and the turn moves on the right way round", async () => {
    const { id, users } = await table("Classic Four 50", 3);
    await rig(id, "classic", [["r:1", "b:1"], ["y:4", "y:5"], ["y:6", "g:7"]], { top: "r:5", turn: 1, dir: -1 });
    await app.api("POST", `/board/clash/match/${id}/leave`, { token: users[1].token });
    const m = await Match.findById(id).lean();
    assert.equal(m.players[1].state, "left");
    // Play was going backwards from seat 1: seat 0 is next.
    assert.equal(m.cs.turn, 0);
    assert.equal(m.turn, 0);
  });

  test("points: leaving costs the most a hand can; Mayhem's mercy rule too", async () => {
    const { id, users } = await table("Mayhem Points", 3);
    await app.api("POST", `/board/clash/match/${id}/leave`, { token: users[2].token });
    assert.equal(await app.balance(users[2].user._id), 900);
    const m = await Match.findById(id).lean();
    assert.equal(m.players[2].points, 400);
    // Mercy: seat 1 holds 20 and must take 10.
    await rig(id, "mayhem", [["w:wd10", "b:1"], Array(20).fill("y:1"), []], { top: "r:5" });
    await Match.updateOne({ _id: id }, { $set: { "cs.out.2": "left" } });
    await move(users[0].token, id, { type: "play", index: 0, face: "w:wd10", colour: "b" });
    const after = (await move(users[1].token, id, { type: "draw" })).body.data;
    assert.equal(after.status, "finished");
    assert.equal(after.players[1].mercy, true);
    assert.equal(after.players[1].points, 400);
    assert.equal(after.players[0].rank, 1);
  });

  test("a short table trims the places: a four-seat, two-place table that starts with two pays one", async () => {
    const { id } = await table("Classic Four 50", 2);
    const m = await Match.findById(id).lean();
    assert.equal(m.seats, 2);
    assert.deepEqual(m.prizes, [1]);
  });

  test("last card and catches work through the table, out of turn", async () => {
    const { id, users } = await table("Classic Four 50", 3);
    await rig(id, "classic", [["r:1", "r:2"], ["y:4", "r:4"], ["g:6", "g:7"]], { top: "r:5" });
    await move(users[0].token, id, { type: "play", index: 0, face: "r:1" });
    const caught = (await move(users[2].token, id, { type: "catch", target: 0 })).body.data;
    assert.equal(caught.players[0].cards, 3);
    assert.equal(caught.turn, 1, "a catch doesn't take the turn");
  });

  test("money is conserved; switching off refunds; the admin sets rule sets and points", async () => {
    const entries = await Entry.find({ game: "colourclash", status: { $ne: "active" } }).lean();
    const matches = await Match.find({ game: "clash", status: "finished" }).lean();
    const held = entries.reduce((s, e) => s + e.amount, 0);
    const back = entries.reduce((s, e) => s + e.payout, 0);
    const fees = matches.reduce((s, m) => s + m.fee, 0);
    assert.ok(Math.abs(held - back - fees) < 0.001, `${held} held, ${back} back, ${fees} fees`);

    const { users } = await table("Flip Side Duel 20", 2);
    const off = await app.api("PUT", "/game-switch/admin/colourclash", { token: admin, body: { on: false, reason: "test" } });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal(await app.balance(users[0].user._id), 1000);
    await app.api("PUT", "/game-switch/admin/colourclash", { token: admin, body: { on: true } });

    const bad = await app.api("POST", "/board/admin/clash/tables", { token: admin, body: { name: "Bad", entry: 10, seats: 2, variant: "chess", money: "pool" } });
    assert.match(bad.body.message, /rule set/);
    const made = await app.api("POST", "/board/admin/clash/tables", { token: admin, body: { name: "Wild Six", seats: 6, variant: "allwild", money: "points", point_value: 0.1, max_points: 500 } });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    assert.equal(made.body.data.entry, 50);
  });
});
