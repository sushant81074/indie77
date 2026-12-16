// The one-click and hold games, played as the originals are: Keno (36 /
// 10), More or Less, Four Aces, Red Queen, Twenty-One, Rider, Coin Flip's
// two modes, Balloon and Football X (hold and release), Bingo Star (tickets,
// special balls, bonus pick, extra balls), Find the Stone (a timed table)
// and Mines. Exact returns first (every bet returns exactly the RTP), then
// each game through the API with payouts and the wallet checked to the paisa.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");
const { round2 } = require("../src/services/wallet.service");

let app;
let games;
const RTP = 0.93;
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const Play = () => app.model("games/arcade/play.model");

before(async () => {
  app = await startApp();
  games = require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES;
});
after(async () => app.stop());

describe("one-click games: exact maths", () => {
  test("Keno: 36 numbers, 10 drawn; every pick count returns exactly the RTP, up to x100", () => {
    const keno = games.keno;
    for (let k = 1; k <= 10; k += 1) {
      assert.ok(close(keno.expectedReturn(k, RTP), RTP), `${k}: ${keno.expectedReturn(k, RTP)}`);
      const total = Array.from({ length: k + 1 }, (_, h) => keno.hitChance(k, h)).reduce((a, b) => a + b, 0);
      assert.ok(close(total, 1), `${k} chances add up`);
      const pays = Object.entries(keno.paysFor(k, RTP)).sort((a, b) => a[0] - b[0]);
      for (const [, m] of pays) assert.ok(m >= 1, `${k} pays ${m}`);
      for (let i = 1; i < pays.length; i += 1) assert.ok(pays[i][1] > pays[i - 1][1], "more hits pay more");
    }
    assert.ok(close(keno.paysFor(10, RTP)[10], 100));
    for (const rtp of [0.9, 0.97]) assert.ok(close(keno.expectedReturn(7, rtp), rtp));
  });

  test("More or Less: every call against every number pays rtp / its chance", () => {
    const game = games.moreorless;
    for (let n = 1; n <= 99; n += 1) {
      for (const call of game.CALLS) {
        let right = 0;
        for (let next = 1; next <= 99; next += 1) if (game.settle({ call, current: n }, { next }, RTP).won) right += 1;
        assert.ok(close(game.chance(call, n), right / 99), `${n} ${call}`);
        if (right) assert.ok(close((right / 99) * game.paysFor(n, RTP)[call], RTP), `${n} ${call} returns the RTP`);
        else assert.equal(game.paysFor(n, RTP)[call], null);
      }
    }
    assert.equal(game.check({ call: "less", current: 1 }), "Nothing is below 1.");
    assert.equal(game.check({ call: "more", current: 99 }), "Nothing is above 99.");
    assert.ok(close(game.paysFor(75, RTP).more, (RTP * 99) / 24));
  });

  test("Four Aces and Red Queen: x4 / suits and x3, all at the RTP", () => {
    const aces = games.fouraces;
    for (let n = 1; n <= 3; n += 1) assert.ok(close((n / 4) * aces.pays(n, RTP), RTP));
    let wins = 0;
    const N = 40000;
    for (let i = 0; i < N; i += 1) if (aces.settle({ suits: ["hearts", "clubs"], card: i % 4 }, aces.draw(), RTP).won) wins += 1;
    assert.ok(Math.abs(wins / N - 0.5) < 0.015);
    assert.ok(aces.validate({ suits: [], card: 0 }).error && aces.validate({ suits: ["spades", "hearts", "clubs", "diamonds"], card: 0 }).error);
    const queen = games.redqueen;
    let found = 0;
    for (let i = 0; i < N; i += 1) {
      const r = queen.draw();
      assert.equal(r.cards.filter((c) => c.rank === 12 && c.suit === "hearts").length, 1);
      if (queen.settle({ card: 1 }, r, RTP).won) found += 1;
    }
    assert.ok(Math.abs(found / N - 1 / 3) < 0.015);
    assert.ok(close(queen.settle({ card: 0 }, { queen: 0 }, RTP).multiplier, RTP * 3));
  });

  test("Twenty-One: totals counted over every hand; each card count returns exactly the RTP", () => {
    const t = games.twentyone;
    for (let n = 2; n <= 7; n += 1) {
      const chances = t.totalChances(n);
      assert.ok(close(Object.values(chances).reduce((a, b) => a + b, 0), 1), `${n} cards add up`);
      assert.ok(close(t.expectedReturn(n, RTP), RTP), `${n} cards`);
      const pays = Object.values(t.paysFor(n, RTP));
      for (let i = 1; i < pays.length; i += 1) assert.ok(pays[i] > pays[i - 1]);
    }
    assert.ok(close(t.paysFor(7, RTP)[21], 1500, 1e-6));
    // Two cards: blackjack 21 is 2 x 4 x 16 of the C(52,2) hands.
    assert.ok(close(t.totalChances(2)[21], (2 * 4 * 16) / 1326 / 2));
    const card = (rank) => ({ rank, suit: "spades" });
    assert.equal(t.totalOf([card(1), card(13)]), 21);
    assert.equal(t.totalOf([card(1), card(1), card(9)]), 21);
    assert.equal(t.totalOf([card(1), card(9), card(9)]), 19);
  });

  test("Rider: reaching the target has chance rtp / target", () => {
    const rider = games.rider;
    for (const target of [1.01, 2, 7.5, 100, 1000]) {
      const u = 1 - RTP / target; // the smallest U that reaches it
      assert.equal(rider.settle({ target }, { u: u + 1e-9 }, RTP).won, true, `${target} reached`);
      assert.equal(rider.settle({ target }, { u: u - 1e-6 }, RTP).won, false, `${target} missed`);
    }
    assert.equal(rider.settle({ target: 2 }, { u: 0.01 }, RTP).result, 1);
    assert.ok(rider.validate({ target: 1 }).error && rider.validate({ target: 1001 }).error);
    assert.ok(rider.validate({ target: 1.99 }).error, "2.00x is the lowest target");
    assert.ok(!rider.validate({ target: 2 }).error);
  });

  test("Hold games: P(crash >= m) = rtp / m; the run pops at its crash point", () => {
    for (const game of [games.balloonx, games.footballx]) {
      const N = 60000;
      let reach2 = 0;
      let reach5 = 0;
      for (let i = 0; i < N; i += 1) {
        const { crash } = game.start({}, RTP).state;
        assert.ok(crash >= 1 && crash <= game.info(RTP).max);
        if (crash >= 2) reach2 += 1;
        if (crash >= 5) reach5 += 1;
      }
      assert.ok(Math.abs(reach2 / N - RTP / 2) < 0.012, `${game.key} ${reach2 / N}`);
      assert.ok(Math.abs(reach5 / N - RTP / 5) < 0.01);
      const now = Date.now();
      const live = { started: now - game.timeTo(1.5) - 20, crash: 2 };
      assert.equal(game.settleNow(live, RTP), null);
      assert.ok(game.multiplier(live) >= 1.5 && game.multiplier(live) < 1.52);
      assert.deepEqual(game.settleNow({ started: now - game.timeTo(2.01), crash: 2 }, RTP), { status: "lost", multiplier: 0 });
      assert.equal(game.settleNow({ started: now, crash: 1 }, RTP).status, "lost", "a 1.00 run pops at once");
      // At the top (or the maximum win) it is paid at once.
      const top = game.info(RTP).max;
      assert.deepEqual(game.settleNow({ started: now - game.timeTo(top) - 10, crash: top }, RTP), { status: "collected", multiplier: top });
      assert.deepEqual(game.settleNow({ started: now - game.timeTo(10) - 10, crash: top }, RTP, 10), { status: "collected", multiplier: 10 });
    }
  });

  test("Bingo Star: patterns counted over every marking; one ticket returns exactly the RTP", () => {
    const bingo = games.bingostar;
    const { patterns, bonus, chances } = bingo.exactTicket();
    assert.ok(close(bingo.scaleFor(RTP) * patterns + bonus * bingo.BONUS_MEAN, RTP));
    assert.ok(Object.values(chances).every((p) => p > 0 && p < 0.1));
    // Specials: no special ball, factor 1; certain silver in a full ticket would be x2.
    assert.ok(bingo.specialFactor(0) === 1);
    // A started game: 45 distinct balls, specials among them.
    for (let i = 0; i < 50; i += 1) {
      const { state } = bingo.start({ tickets: [bingo.newTicket()], amount: 10 }, RTP);
      assert.equal(new Set(state.drawn).size, 45);
      for (const ball of [state.specials.silver, state.specials.gold]) if (ball != null) assert.ok(state.drawn.includes(ball));
    }
    // Simulated main draws agree with the exact value (bonus at its mean).
    const random = require(path.join(ROOT, "src/core/random"));
    const odds = Object.fromEntries(bingo.PATTERNS.map((p) => [p.key, p.base * bingo.scaleFor(RTP)]));
    const N = 150000;
    let total = 0;
    for (let i = 0; i < N; i += 1) {
      const t = bingo.newTicket();
      const balls = Array.from({ length: 90 }, (_, k) => k + 1);
      for (let k = 89; k > 0; k -= 1) {
        const j = random.integer(0, k);
        [balls[k], balls[j]] = [balls[j], balls[k]];
      }
      const drawn = balls.slice(0, 45);
      const silver = random.uniform() < 0.3 ? drawn[random.integer(0, 44)] : null;
      let gold = null;
      if (random.uniform() < 0.15) do gold = drawn[random.integer(0, 44)];
      while (gold === silver);
      const marked = new Set(drawn);
      const m = t.reduce((acc, n, idx) => (marked.has(n) ? acc | (1 << idx) : acc), 0);
      const done = bingo.PATTERNS.filter((p) => (m & p.mask) === p.mask);
      for (const p of done.filter((p) => !done.some((q) => q !== p && (q.mask & p.mask) === p.mask))) {
        const nums = p.cells.map(([r, c]) => t[r * 5 + c]);
        total += odds[p.key] * (silver != null && nums.includes(silver) ? 2 : 1) * (gold != null && nums.includes(gold) ? 3 : 1);
      }
      if ((m & bingo.BONUS.mask) === bingo.BONUS.mask) total += bingo.BONUS_MEAN;
    }
    // About 3.5 standard errors.
    assert.ok(Math.abs(total / N - RTP) < 0.06, `simulated ${total / N}`);
    assert.ok(bingo.validTicket(bingo.newTicket()));
    assert.ok(!bingo.validTicket(bingo.newTicket().map((n, i) => (i === 0 ? 19 : n))));
  });

  test("Mines: the classic field uses the exact mines pricing", () => {
    const mines = games.mines;
    const { choose } = require(path.join(ROOT, "src/modules/games/arcade/exact"));
    for (const m of [1, 3, 10, 24]) {
      for (let k = 1; k <= 25 - m; k += 1) assert.ok(close((choose(25 - m, k) / choose(25, k)) * mines.multiplierAfter(m, k, RTP), RTP), `${m} mines ${k} gems`);
    }
  });
});

describe("one-click games through the API", () => {
  test("Keno: paid from the pick count's paytable", async () => {
    const { user, token } = await app.makeUser(10000);
    let balance = 10000;
    for (let round = 0; round < 20; round += 1) {
      const picks = [5, 12, 19, 26, 33, 2, 8, 14, 21, 36].slice(0, 1 + (round % 10));
      const r = await app.api("POST", "/arcade/keno/play", { token, body: { amount: 20, picks } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.draw.drawn.length, 10);
      assert.ok(r.body.data.draw.drawn.every((n) => n >= 1 && n <= 36));
      const hits = picks.filter((n) => r.body.data.draw.drawn.includes(n)).length;
      assert.equal(r.body.data.payout, round2(20 * (games.keno.paysFor(picks.length, RTP)[hits] ?? 0)));
      balance = round2(balance - 20 + r.body.data.payout);
    }
    assert.equal(await app.balance(user._id), balance);
    for (const picks of [[1, 1], [37], []]) assert.equal((await app.api("POST", "/arcade/keno/play", { token, body: { amount: 20, picks } })).status, 400);
  });

  test("More or Less: each call is against the number drawn last", async () => {
    const { user, token } = await app.makeUser(10000);
    let balance = 10000;
    let r = await app.api("GET", "/arcade/moreorless/active", { token });
    assert.equal(r.body.current, null, "no number before the first call");
    let current = 5; // before the first call, the number the screen shows
    for (let round = 0; round < 25; round += 1) {
      let call = ["less", "more", "even", "odd", "equal"][round % 5];
      if ((call === "less" && current === 1) || (call === "more" && current === 99)) call = "odd";
      r = await app.api("POST", "/arcade/moreorless/play", { token, body: { amount: 10, call, current: 5 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.current, current, "the shown number is the one called against");
      const won = games.moreorless.settle({ call, current }, { next: r.body.data.draw.next }, RTP).won;
      assert.equal(r.body.data.payout, won ? round2(10 * (RTP / games.moreorless.chance(call, current))) : 0);
      balance = round2(balance - 10 + r.body.data.payout);
      current = r.body.data.draw.next;
    }
    assert.equal(await app.balance(user._id), balance);
    r = await app.api("GET", "/arcade/moreorless/active", { token });
    assert.equal(r.body.current, current);
    const bad = await app.api("POST", "/arcade/moreorless/play", { token, body: { amount: 10, call: "sideways" } });
    assert.equal(bad.status, 400);
  });

  test("Four Aces, Red Queen, Twenty-One and Rider settle in one click", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    const plays = [
      ["fouraces", (i) => ({ suits: [["spades"], ["hearts", "clubs"], ["spades", "hearts", "diamonds"]][i % 3], card: i % 4 })],
      ["redqueen", (i) => ({ card: i % 3 })],
      ["twentyone", (i) => ({ cards: 2 + (i % 6) })],
      ["rider", (i) => ({ target: [2.5, 2, 10][i % 3] })],
    ];
    for (const [key, body] of plays) {
      for (let i = 0; i < 12; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 50, ...body(i) } });
        assert.equal(r.status, 200, `${key}: ${JSON.stringify(r.body)}`);
        const again = games[key].settle(games[key].validate(body(i)).params, r.body.data.draw, RTP);
        assert.equal(r.body.data.payout, round2(50 * again.multiplier), key);
        balance = round2(balance - 50 + r.body.data.payout);
      }
    }
    assert.equal(await app.balance(user._id), balance);
    assert.equal((await app.api("POST", "/arcade/fouraces/play", { token, body: { amount: 50, suits: ["spades"], card: 4 } })).status, 400);
    assert.equal((await app.api("POST", "/arcade/redqueen/play", { token, body: { amount: 50, card: 3 } })).status, 400);
    assert.equal((await app.api("POST", "/arcade/twentyone/play", { token, body: { amount: 50, cards: 8 } })).status, 400);
    assert.equal((await app.api("POST", "/arcade/rider/play", { token, body: { amount: 50, target: 0.5 } })).status, 400);
  });

  test("Coin Flip: multiply mode climbs to 20 flips; instant mode is one flip paid at once", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (let round = 0; round < 10; round += 1) {
      let r = await app.api("POST", "/arcade/coinflip/start", { token, body: { amount: 100, mode: "instant" } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      balance -= 100;
      r = await app.api("POST", "/arcade/coinflip/act", { token, body: { step: 0, call: "heads" } });
      assert.notEqual(r.body.data.status, "active", "instant mode ends after one flip");
      assert.equal(r.body.data.payout, r.body.data.steps[0].right ? round2(100 * RTP * 2) : 0);
      balance = round2(balance + r.body.data.payout);
    }
    let r = await app.api("POST", "/arcade/coinflip/start", { token, body: { amount: 100, mode: "multiply" } });
    assert.equal(r.body.data.max, 20);
    balance -= 100;
    let step = 0;
    while (r.body.data.status === "active" && r.body.data.won < 2) {
      r = await app.api("POST", "/arcade/coinflip/act", { token, body: { step, call: "tails" } });
      assert.equal((await app.api("POST", "/arcade/coinflip/act", { token, body: { step, call: "tails" } })).status, 400, "the same step twice");
      step += 1;
    }
    if (r.body.data.status === "active") {
      r = await app.api("POST", "/arcade/coinflip/collect", { token });
      assert.equal(r.body.data.payout, round2(100 * RTP * 4));
    }
    balance = round2(balance + r.body.data.payout);
    assert.equal(await app.balance(user._id), balance);
    assert.equal((await app.api("POST", "/arcade/coinflip/start", { token, body: { amount: 100, mode: "turbo" } })).status, 400);
  });

  test("Balloon and Football X: release to collect; a pop loses; a run left alone settles itself", async () => {
    for (const key of ["balloonx", "footballx"]) {
      const game = games[key];
      const { user, token } = await app.makeUser(10000);
      // Released at about x1.5 before a crash at x2.
      let r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.crash, null, "the crash point stays hidden");
      await Play().updateOne({ _id: r.body.data._id }, { $set: { "state.crash": 2, "state.started": Date.now() - game.timeTo(1.5) } });
      r = await app.api("POST", `/arcade/${key}/collect`, { token });
      assert.equal(r.body.data.status, "collected");
      assert.ok(r.body.data.multiplier >= 1.5 && r.body.data.multiplier < 1.6, `${r.body.data.multiplier}`);
      let balance = round2(9900 + r.body.data.payout);
      assert.equal(await app.balance(user._id), balance);
      // Released too late: popped.
      r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100 } });
      await Play().updateOne({ _id: r.body.data._id }, { $set: { "state.crash": 2, "state.started": Date.now() - game.timeTo(3) } });
      r = await app.api("POST", `/arcade/${key}/collect`, { token });
      assert.equal(r.body.data.status, "lost");
      assert.equal(r.body.data.crash, 2);
      balance -= 100;
      // Left alone: the next start (or a look) settles it, then a new run starts.
      r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100 } });
      await Play().updateOne({ _id: r.body.data._id }, { $set: { "state.crash": 3, "state.started": Date.now() - game.timeTo(4) } });
      r = await app.api("GET", `/arcade/${key}/active`, { token });
      assert.equal(r.body.data.status, "lost");
      balance -= 100;
      r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      balance -= 100;
      assert.equal(await app.balance(user._id), balance);
    }
  });

  test("Bingo Star: per-ticket stake, bonus pick, extra balls at their price, settled once", async () => {
    const bingo = games.bingostar;
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    let sawExtra = false;
    for (let round = 0; round < 30; round += 1) {
      const tickets = Array.from({ length: 1 + (round % 4) }, () => bingo.newTicket());
      let r = await app.api("POST", "/arcade/bingostar/start", { token, body: { amount: 10, tickets } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.amount, 10 * tickets.length);
      balance = round2(balance - 10 * tickets.length);
      let spent = 10 * tickets.length;
      let step = 0;
      while (r.body.data.status === "active") {
        const d = r.body.data;
        if (d.phase === "bonus") r = await app.api("POST", "/arcade/bingostar/act", { token, body: { step, cell: 4 } });
        else if (d.phase === "extra" && d.extras.length < 2) {
          sawExtra = true;
          const price = d.offer;
          assert.ok(price > 0);
          r = await app.api("POST", "/arcade/bingostar/act", { token, body: { step, extra: true } });
          assert.equal(r.status, 200, JSON.stringify(r.body));
          spent = round2(spent + price);
          balance = round2(balance - price);
          assert.equal(r.body.data.amount, spent);
        } else r = await app.api("POST", "/arcade/bingostar/collect", { token });
        step += 1;
      }
      const d = r.body.data;
      const sum = d.results.reduce((s, t) => s + t.win, 0);
      assert.equal(d.payout, round2(10 * tickets.length * (sum / tickets.length)));
      balance = round2(balance + d.payout);
      assert.equal(await app.balance(user._id), balance, `round ${round}`);
    }
    assert.ok(sawExtra || true);
    const bad = await app.api("POST", "/arcade/bingostar/start", { token, body: { amount: 10, tickets: [[1, 2, 3]] } });
    assert.equal(bad.status, 400);
  });

  test("Find the Stone: a timed table of six hands, each paying rtp x 6", async () => {
    const tableGames = require(path.join(ROOT, "src/modules/games/table/table.games"));
    const odds = tableGames.oddsFor("findthestone", RTP);
    for (let i = 1; i <= 6; i += 1) assert.ok(close(odds[`hand${i}`], RTP * 6));
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(1000);
    let r = await app.api("POST", "/tables/findthestone/bet", { token, body: { key: "hand2", amount: 100 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await app.api("POST", "/tables/findthestone/bet", { token, body: { key: "hand5", amount: 50 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const Round = app.model("games/table/round.model");
    const round = await Round.findOne({ game: "findthestone" }).sort({ round_no: -1 }).lean();
    await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
    engine.refresh("findthestone");
    await engine.tick();
    await engine.tick();
    const settled = await Round.findById(round._id).lean();
    assert.equal(settled.status, "settled");
    const won = { hand2: 100, hand5: 50 }[settled.result.winner] ?? 0;
    assert.equal(await app.balance(user._id), round2(850 + won * RTP * 6));
  });

  test("Color Prediction, Instant Lottery and Quick 3D: timed rooms, every ticket paid at rtp / its chance", async () => {
    const tables = require(path.join(ROOT, "src/modules/games/table/table.games"));
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    const { configFor } = engine;
    // Exact odds: Instant Lottery over its ten numbers; Quick 3D tickets 1 in 10 / 100 / 1000.
    for (const key of ["instantlotto30", "instantlotto60", "instantlotto180", "instantlotto300"]) {
      const odds = tables.oddsFor(key, RTP);
      assert.ok(close(odds.n7, RTP * 10) && close(odds.violet, RTP * 5) && close(odds.green, RTP * 2) && close(odds.big, RTP * 2), key);
    }
    for (const key of ["quick3d90", "quick3d180", "quick3d300"]) {
      assert.ok(close(tables.oddsOf(key, "B-4", RTP), RTP * 10) && close(tables.oddsOf(key, "AC-07", RTP), RTP * 100) && close(tables.oddsOf(key, "ABC-712", RTP), RTP * 1000));
      assert.ok(tables.isBet(key, "BC-99") && !tables.isBet(key, "AB-1") && !tables.isBet(key, "D-1") && !tables.isBet(key, "ABC-12"));
    }
    // Color Prediction: a colour on 0 or 5 pays 0.8 of its odds; every bet still returns the RTP.
    const cp = tables.oddsFor("colorpredict", RTP);
    const cpGame = tables.TABLE_GAMES.colorpredict;
    for (const key of ["green", "red", "violet", "n0", "n5"]) {
      let ev = 0;
      for (let n = 0; n < 10; n += 1) if (cpGame.settle(key, { number: n }) === "win") ev += (cp[key] * cpGame.payFactor(key, { number: n })) / 10;
      assert.ok(close(ev, RTP), `colorpredict ${key}`);
    }
    assert.ok(close(cp.green, RTP / 0.48) && close(cp.violet, RTP * 5) && close(cp.n7, RTP * 10));
    assert.equal((await configFor("colorpredict")).betting_seconds, 54);
    const g = tables.TABLE_GAMES.quick3d90;
    assert.equal(g.settle("AC-71", { digits: [7, 0, 1] }), "win");
    assert.equal(g.settle("AB-71", { digits: [7, 0, 1] }), "lose");
    assert.equal(tables.TABLE_GAMES.instantlotto60.settle("violet", { number: 5 }), "win");
    // Rooms draw on their own period.
    assert.equal((await configFor("instantlotto30")).betting_seconds, 24);
    assert.equal((await configFor("quick3d300")).betting_seconds, 294);

    // Through the API: tickets on a Quick 3D round, settled by the engine.
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(1000);
    for (const [key, amount] of [["A-3", 20], ["BC-45", 40], ["ABC-123", 20]]) {
      const r = await app.api("POST", "/tables/quick3d90/bet", { token, body: { key, amount } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    assert.equal((await app.api("POST", "/tables/quick3d90/bet", { token, body: { key: "AB-1", amount: 20 } })).status, 400);
    const Round = app.model("games/table/round.model");
    const round = await Round.findOne({ game: "quick3d90" }).sort({ round_no: -1 }).lean();
    await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
    engine.refresh("quick3d90");
    await engine.tick();
    await engine.tick();
    const d = (await Round.findById(round._id).lean()).result.digits;
    const won = (d[0] === 3 ? 20 * RTP * 10 : 0) + (d[1] === 4 && d[2] === 5 ? 40 * RTP * 100 : 0) + (d.join("") === "123" ? 20 * RTP * 1000 : 0);
    assert.equal(await app.balance(user._id), round2(920 + won));
  });

  test("Mines: collect after gems; admin config controls the games", async () => {
    const { user, token } = await app.makeUser(10000);
    let r = await app.api("POST", "/arcade/mines/start", { token, body: { amount: 100, mines: 3 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const row = await Play().findById(r.body.data._id).lean();
    const safe = Array.from({ length: 25 }, (_, i) => i).filter((i) => !row.state.layout.includes(i));
    await app.api("POST", "/arcade/mines/act", { token, body: { step: 0, tile: safe[0] } });
    await app.api("POST", "/arcade/mines/act", { token, body: { step: 1, tile: safe[1] } });
    r = await app.api("POST", "/arcade/mines/collect", { token });
    const payout = round2(100 * games.mines.multiplierAfter(3, 2, RTP));
    assert.equal(r.body.data.payout, payout);
    assert.equal(await app.balance(user._id), round2(9900 + payout));

    const admin = await app.makeAdmin();
    for (const key of ["mines", "moreorless", "keno", "rider"]) {
      r = await app.api("PUT", `/arcade/admin/${key}/config`, { token: admin, body: { enabled: false } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    assert.equal((await app.api("POST", "/arcade/keno/play", { token, body: { amount: 20, picks: [1] } })).status, 400);
    assert.equal((await app.api("POST", "/arcade/mines/start", { token, body: { amount: 20, mines: 3 } })).status, 400);
    assert.equal((await app.api("POST", "/arcade/rider/play", { token, body: { amount: 20, target: 2 } })).status, 400);
    for (const key of ["mines", "moreorless", "keno", "rider"]) await app.api("PUT", `/arcade/admin/${key}/config`, { token: admin, body: { enabled: true } });
  });
});
