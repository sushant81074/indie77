// The single-player games as same-deal contests: Klondike, FreeCell,
// Spider and Twin Tiles (rules: deals, legal moves, scoring, the end), then
// the contests through the API: everyone gets the same deal, plays their own
// board, places by score (ties share), time up, a player leaving.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let Match;
let klon;
let fc;
let spider;
let merge;
let solo;

before(async () => {
  app = await startApp();
  const dir = path.join(ROOT, "src/modules/games/board/solo");
  klon = require(path.join(dir, "klondike.rules"));
  fc = require(path.join(dir, "freecell.rules"));
  spider = require(path.join(dir, "spider.rules"));
  merge = require(path.join(dir, "merge.rules"));
  solo = require(path.join(dir, "solo.engine")).GAMES;
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message), `expected ${re}`);

describe("Klondike", () => {
  test("the deal: seven piles of 1 to 7 (top up), 24 in the stock; the same seed deals the same cards", () => {
    const a = klon.newRun("seed-1");
    assert.deepEqual(a.tableau.map((p) => p.down.length + p.up.length), [1, 2, 3, 4, 5, 6, 7]);
    assert.ok(a.tableau.every((p) => p.up.length === 1));
    assert.equal(a.stock.length, 24);
    assert.deepEqual(klon.newRun("seed-1"), a);
    assert.notDeepEqual(klon.newRun("seed-2").stock, a.stock);
  });

  test("drawing one or three; taking the waste back costs 100 (draw one) or 20, never below 0", () => {
    let s = klon.newRun("x");
    s = klon.act(s, { type: "draw" });
    assert.equal(s.waste.length, 1);
    s = { ...s, stock: [], score: 150 };
    s = klon.act(s, { type: "draw" });
    assert.equal(s.score, 50);
    assert.equal(s.waste.length, 0);
    assert.equal(s.stock.length, 1);
    let t = klon.newRun("x", "draw3");
    t = klon.act(t, { type: "draw" });
    assert.equal(t.waste.length, 3);
    t = { ...t, stock: [], score: 10 };
    assert.equal(klon.act(t, { type: "draw" }).score, 0);
  });

  const board = (tableau, extra = {}) => ({ ...klon.newRun("y"), tableau: tableau.map(([down, up]) => ({ down, up })), stock: [], waste: [], foundations: [[], [], [], []], score: 0, ...extra });

  test("tableau: down in alternating colours; only kings into an empty pile; the card underneath turns up (+5)", () => {
    const s = board([[["2C"], ["7S"]], [[], ["6H"]], [[], []], [[], ["KD"]], [[], []], [[], []], [[], []]]);
    const t = klon.act(s, { type: "move", from: "t1", to: "t0" });
    assert.deepEqual(t.tableau[0].up, ["7S", "6H"]);
    throwsRule(() => klon.act(s, { type: "move", from: "t1", to: "t2" }), /king/);
    const k = klon.act(s, { type: "move", from: "t3", to: "t2" });
    assert.deepEqual(k.tableau[2].up, ["KD"]);
    // Moving the 7 and the 6 together onto a red 8; the 2 of clubs turns up.
    const u = klon.act({ ...t, tableau: t.tableau.map((p, i) => (i === 4 ? { down: [], up: ["8D"] } : p)) }, { type: "move", from: "t0", to: "t4", count: 2 });
    assert.deepEqual(u.tableau[4].up, ["8D", "7S", "6H"]);
    assert.deepEqual(u.tableau[0].up, ["2C"]);
    assert.equal(u.score, 5);
    throwsRule(() => klon.act(s, { type: "move", from: "t0", to: "t3", count: 2 }), /face-up/);
    throwsRule(() => klon.act(board([[[], ["7S"]], [[], ["6C"]], [[], []], [[], []], [[], []], [[], []], [[], []]]), { type: "move", from: "t1", to: "t0" }), /alternating/);
  });

  test("scores: waste to tableau +5, home +10, back from a foundation -15", () => {
    let s = board([[[], ["7S"]], [[], ["AH"]], [[], []], [[], []], [[], []], [[], []], [[], []]], { waste: ["6D"] });
    s = klon.act(s, { type: "move", from: "w", to: "t0" });
    assert.equal(s.score, 5);
    s = klon.act(s, { type: "move", from: "t1", to: "f" });
    assert.equal(s.score, 15);
    assert.deepEqual(s.foundations.find((f) => f.length), ["AH"]);
    const back = { ...s, foundations: [["AS", "2S", "3S", "4S", "5S"], [], [], []], tableau: s.tableau.map((p, i) => (i === 2 ? { down: [], up: ["6H"] } : p)) };
    assert.equal(klon.act(back, { type: "move", from: "f0", to: "t2" }).score, 15 - 15);
  });

  test("all face up and the stock gone: auto sends everything home; a win adds 2 a second left", () => {
    const suits = "SHDC";
    const ranks = "A23456789TJQK";
    // Each pile holds one suit, king at the bottom, so the cards go home top first.
    const piles = [...suits].map((s) => [[], [...ranks].map((r) => r + s).reverse()]);
    const s = board([...piles, [[], []], [[], []], [[], []]]);
    const done = klon.act(s, { type: "auto" }, { secondsLeft: 100 });
    assert.equal(done.won, true);
    assert.equal(done.score, 52 * 10 + 200);
    throwsRule(() => klon.act(klon.newRun("z"), { type: "auto" }), /Not yet/);
  });
});

describe("FreeCell", () => {
  test("the deal: 7, 7, 7, 7, 6, 6, 6, 6, all face up", () => {
    assert.deepEqual(fc.newRun("a").tableau.map((p) => p.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  });

  const board = (tableau, extra = {}) => ({ ...fc.newRun("b"), tableau, cells: [null, null, null, null], foundations: [[], [], [], []], score: 0, ...extra });

  test("a run moves only if there is room: (free cells + 1) x 2^(empty columns), not counting the one it goes into", () => {
    const s = board([["KS", "QH", "JC", "TD", "9S"], ["TH"], [], [], ["2C"], ["3C"], ["4C"], ["5C"]], { cells: ["AS", "AC", null, null] });
    assert.equal(fc.maxMove(s, false), 3 * 4);
    assert.equal(fc.maxMove(s, true), 3 * 2);
    const t = { ...s, tableau: [["KS", "QH", "JC", "TD", "9S"], ["TH"], ["8C"], ["7C"], ["2C"], ["3C"], ["4C"], ["5C"]], cells: ["AS", "AC", "2S", null] };
    assert.equal(fc.maxMove(t, false), 2);
    throwsRule(() => fc.act({ ...t, tableau: [["KS", "QH", "JC", "TD", "9S"], ["TH"], ["8C"], ["7C"], ["2C"], ["3C"], ["4C"], ["QD"]] }, { type: "move", from: "t0", to: "t7", count: 3 }), /2 cards at once/);
    const moved = fc.act({ ...t, tableau: [["KS", "QH", "JC", "TD", "9S"], ["TH"], ["8C"], ["7C"], ["2C"], ["3C"], ["4C"], ["JS"]] }, { type: "move", from: "t0", to: "t7", count: 2 });
    assert.deepEqual(moved.tableau[7], ["JS", "TD", "9S"]);
  });

  test("free cells hold one card; cards go home in suit order (+10) and don't come back; a win adds the time bonus", () => {
    const s = board([["5H", "AH"], ["2H"], [], [], [], [], [], []]);
    const t = fc.act(s, { type: "move", from: "t0", to: "f" });
    assert.equal(t.score, 10);
    const u = fc.act(t, { type: "move", from: "t1", to: "c" });
    assert.equal(u.cells[0], "2H");
    throwsRule(() => fc.act(u, { type: "move", from: "f0", to: "t2" }), /Pick where/);
    throwsRule(() => fc.act({ ...u, cells: ["2H", "3S", "4S", "5S"] }, { type: "move", from: "t0", to: "c" }), /No free cell/);
    const suits = "SHDC";
    const full = board([[], [], [], [], [], [], [], ["KS"]], { foundations: [...suits].map((x) => [..."A23456789TJQ"].map((r) => r + x).concat(x === "S" ? [] : [`K${x}`])) });
    const won = fc.act(full, { type: "move", from: "t7", to: "f" }, { secondsLeft: 30 });
    assert.equal(won.won, true);
    assert.equal(won.score, 10 + 60);
  });
});

describe("Spider", () => {
  test("the deal: 54 on the table (6 x 4, 5 x 6), top cards up; 50 in the stock; one or two suits", () => {
    const s = spider.newRun("c");
    assert.deepEqual(s.tableau.map((p) => p.down.length + p.up.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    assert.equal(s.stock.length, 50);
    assert.ok([...s.stock, ...s.tableau.flatMap((p) => [...p.down, ...p.up])].every((c) => c[1] === "S"));
    const two = spider.newRun("c", "twosuits");
    assert.equal(new Set([...two.stock, ...two.tableau.flatMap((p) => [...p.down, ...p.up])].map((c) => c[1])).size, 2);
  });

  const board = (tableau, extra = {}) => ({ ...spider.newRun("d", "twosuits"), tableau: tableau.map(([down, up]) => ({ down, up })), score: 500, ...extra });
  const empty = () => [[], []];

  test("any card on one a rank higher; runs move only in one suit; a deal needs every column filled", () => {
    const s = board([[[], ["9S"]], [[], ["8H"]], [[], ["TS", "9H", "8H"]], [[], ["9H", "8S"]], ...Array.from({ length: 6 }, () => [["3S"], ["4S"]])]);
    const t = spider.act(s, { type: "move", from: 1, to: 0 });
    assert.deepEqual(t.tableau[0].up, ["9S", "8H"]);
    assert.equal(t.score, 499);
    throwsRule(() => spider.act(s, { type: "move", from: 3, to: 2, count: 2 }), /one suit/);
    // A column emptied: no deal until it is filled.
    throwsRule(() => spider.act(t, { type: "deal" }), /empty column/);
    const dealt = spider.act(board(Array.from({ length: 10 }, () => [[], ["5S"]])), { type: "deal" });
    assert.ok(dealt.tableau.every((p) => p.up.length === 2));
    assert.equal(dealt.stock.length, 40);
  });

  test("a full king-to-ace run of one suit goes off the table (+100) and the card under it turns up", () => {
    const run = [..."KQJT98765432"].map((r) => `${r}S`);
    const s = board([[["7H"], run], [[], ["AS"]], ...Array.from({ length: 8 }, empty)]);
    const t = spider.act(s, { type: "move", from: 1, to: 0 });
    assert.deepEqual(t.cleared, ["S"]);
    assert.equal(t.score, 500 - 1 + 100);
    assert.deepEqual(t.tableau[0].up, ["7H"]);
  });
});

describe("Twin Tiles", () => {
  test("a slide merges each pair once, adding the merged value", () => {
    assert.deepEqual(merge.slideLine([2, 2, 2, 2]), { line: [4, 4, 0, 0], points: 8 });
    assert.deepEqual(merge.slideLine([2, 0, 2, 4]), { line: [4, 4, 0, 0], points: 4 });
    assert.deepEqual(merge.slideLine([4, 4, 8, 0]), { line: [8, 8, 0, 0], points: 8 });
    const s = { ...merge.newRun("e"), grid: [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
    const t = merge.act(s, { type: "slide", dir: "right" });
    assert.equal(t.grid[3], 4);
    assert.equal(t.score, 4);
    assert.equal(t.grid.filter(Boolean).length, 2, "a new tile appears");
  });

  test("the same seed gives the same board and the same new tiles; a slide that moves nothing is refused; stuck ends the run", () => {
    const a = merge.newRun("f");
    assert.deepEqual(merge.newRun("f").grid, a.grid);
    const left1 = merge.act(a, { type: "slide", dir: "left" });
    const left2 = merge.act(merge.newRun("f"), { type: "slide", dir: "left" });
    assert.deepEqual(left1.grid, left2.grid);
    const full = { ...a, grid: [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2] };
    assert.equal(merge.canMove(full.grid), false);
    const almost = { ...a, grid: [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 0] };
    throwsRule(() => merge.act({ ...a, grid: [2, 0, 0, 0, ...Array(12).fill(0)] }, { type: "slide", dir: "left" }), /Nothing moves/);
    const end = merge.act(almost, { type: "slide", dir: "right" });
    assert.equal(end.done, !merge.canMove(end.grid));
  });
});

// ---- Contests, through the API ----
const lobby = async (game, token) => (await app.api("GET", `/board/${game}/lobby`, { token })).body.data;
const sit = async (game, name, balance = 1000) => {
  const t0 = (await lobby(game, (await app.makeUser(10)).token)).tables.find((x) => x.name === name);
  const users = [];
  for (let i = 0; i < t0.seats; i += 1) users.push(await app.makeUser(balance));
  let id;
  for (const u of users) {
    const res = await app.api("POST", `/board/${game}/join`, { token: u.token, body: { table: t0.id } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    id = res.body.data.id;
  }
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  const m = await Match.findById(id).lean();
  assert.equal(m.status, "playing");
  return { id, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
const moveOf = (game, id, u, body) => app.api("POST", `/board/${game}/match/${id}/move`, { token: u.token, body });
const totalOf = async (users) => {
  let t = 0;
  for (const u of users) t += await app.balance(u.user._id);
  return r2(t);
};

describe("Contests", () => {
  test("everyone gets the same deal; each plays their own board; the better score wins when all have ended", async () => {
    const { id, users } = await sit("klondike", "Draw one · head to head ₹10");
    const views = await Promise.all(users.map(async (u) => (await app.api("GET", `/board/klondike/match/${id}`, { token: u.token })).body.data));
    assert.deepEqual(views[0].run.tableau, views[1].run.tableau);
    assert.equal(views[0].cs, undefined);
    assert.equal(JSON.stringify(views[0]).includes(views[0].run.tableau[6].up[0]) && !JSON.stringify(views[0]).includes("seed"), true, "the seed stays on the server");
    // Player 0 draws through the stock once and recycles it (score floors at 0);
    // player 1 plays a card to a foundation if one is showing, else draws.
    for (let i = 0; i < 25; i += 1) assert.equal((await moveOf("klondike", id, users[0], { type: "draw" })).status, 200);
    const m = await Match.findById(id).lean();
    const run = m.cs.runs[1];
    const ace = run.tableau.findIndex((p) => p.up.at(-1)?.[0] === "A");
    if (ace >= 0) assert.equal((await moveOf("klondike", id, users[1], { type: "move", from: `t${ace}`, to: "f" })).status, 200);
    const end0 = await moveOf("klondike", id, users[0], { type: "end" });
    assert.equal(end0.body.data.status, "playing", "waits for the other player");
    assert.match((await moveOf("klondike", id, users[0], { type: "draw" })).body.message, /waiting for the others/);
    const end1 = await moveOf("klondike", id, users[1], { type: "end" });
    assert.equal(end1.body.data.status, "finished");
    const done = await Match.findById(id).lean();
    const scores = done.cs.runs.map((r) => r.score);
    if (scores[0] === scores[1]) assert.deepEqual(done.players.map((p) => p.payout), [9, 9], "a tie shares");
    else assert.equal(done.players[scores[0] > scores[1] ? 0 : 1].payout, 18);
    assert.equal(r2((await totalOf(users)) + done.fee), 2000);
  });

  test("time up: runs are scored as they stand; moves after the bell are refused", async () => {
    const { id, users } = await sit("twintiles", "Sprint · four players ₹20");
    for (const dir of ["left", "up", "right", "down", "left", "up"]) await moveOf("twintiles", id, users[0], { type: "slide", dir });
    await Match.updateOne({ _id: id }, { $set: { ends_at: new Date(Date.now() - 1) } });
    assert.match((await moveOf("twintiles", id, users[1], { type: "slide", dir: "left" })).body.message, /Time is up|over/);
    await solo.twintiles.sweep();
    const done = await Match.findById(id).lean();
    assert.equal(done.status, "finished");
    assert.equal(done.reason, "time");
    const best = Math.max(...done.cs.runs.map((r) => r.score));
    const top = done.players.filter((p, i) => done.cs.runs[i].score === best);
    assert.ok(top.every((p) => p.payout > 0));
    assert.equal(r2((await totalOf(users)) + done.fee), 4000);
  });

  test("leaving forfeits: with one player left, they win; their run counts for nothing", async () => {
    const { id, users } = await sit("freecell", "Head to head ₹10");
    const res = await app.api("POST", `/board/freecell/match/${id}/leave`, { token: users[1].token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const done = await Match.findById(id).lean();
    assert.equal(done.status, "finished");
    assert.equal(done.players[0].payout, 18);
    assert.equal(done.players[1].payout, 0);
  });

  test("a four-seat table that doesn't fill starts with two or more when the wait runs out", async () => {
    const t = (await lobby("spider", (await app.makeUser(10)).token)).tables.find((x) => x.name === "One suit · four players ₹20");
    const a = await app.makeUser(100);
    const b = await app.makeUser(100);
    const ra = await app.api("POST", "/board/spider/join", { token: a.token, body: { table: t.id } });
    await app.api("POST", "/board/spider/join", { token: b.token, body: { table: t.id } });
    await Match.updateOne({ _id: ra.body.data.id }, { $set: { wait_until: new Date(Date.now() - 1) } });
    await solo.spider.sweep();
    const m = await Match.findById(ra.body.data.id).lean();
    assert.equal(m.status, "playing");
    assert.equal(m.seats, 2);
    assert.equal(m.cs.runs.length, 2);
    assert.equal(m.turn_ends_at, null, "no turn clock in a contest");
  });

  test("points tables are refused for contests", async () => {
    const token = await app.makeAdmin();
    const res = await app.api("POST", "/board/admin/klondike/tables", { token, body: { name: "P", seats: 2, money: "points", point_value: 1, max_points: 100 } });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /pool only/);
  });
});
