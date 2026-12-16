// Ludo 30x: the board, the exact maths (every roll fair, so any way of
// playing returns exactly the RTP), and plays through the API.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");
const { round2 } = require("../src/services/wallet.service");

let app;
let g;
const RTP = 0.93;
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

before(async () => {
  app = await startApp();
  g = require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES.ludo30x;
});
after(async () => app.stop());

describe("Ludo 30x: board and maths", () => {
  test("the track: Start + 55 tiles + centre, each step to a neighbouring square, bombs on the original's bomb tiles", () => {
    assert.equal(g.PATH.length, 57);
    assert.equal(new Set(g.PATH.map((c) => c.join(","))).size, 57);
    for (let i = 1; i < 56; i += 1) {
      const [a, b] = g.PATH[i - 1];
      const [c, d] = g.PATH[i];
      assert.ok(Math.abs(a - c) <= 1 && Math.abs(b - d) <= 1, `step ${i}`);
    }
    assert.deepEqual(g.PATH[56], [7, 7]);
    const ORIGINAL_BOMBS = [4, 8, 11, 14, 18, 22, 26, 30, 34, 38, 41, 44, 48, 52, 54];
    for (const b of g.BOMBS) assert.ok(ORIGINAL_BOMBS.includes(b), `bomb ${b}`);
  });

  test("the centre pays 30x at 93% (29.9991x, shown 30.00x), and 25x stands one safe tile before home", () => {
    assert.equal(g.multiplierAt(56, RTP).toFixed(2), "30.00");
    assert.ok(Math.abs(g.multiplierAt(56, RTP) - 30) < 0.001);
    assert.equal(g.multiplierAt(53, RTP).toFixed(2), "25.00");
    for (const b of g.BOMBS) assert.equal(g.multiplierAt(b, RTP), 0);
  });

  test("every roll keeps the expected payout: from any tile, rolling on is worth exactly cashing out", () => {
    for (let s = 0; s < 56; s += 1) {
      if (g.isBomb(s)) continue;
      let avg = 0;
      for (let d = 1; d <= 6; d += 1) avg += g.multiplierAt(g.reach(s, d), RTP);
      const here = s === 0 ? RTP : g.multiplierAt(s, RTP);
      assert.ok(close(avg / 6, here), `tile ${s}`);
    }
  });

  test("any stopping rule returns exactly 93%: stop at a tile, after n rolls, or on a multiplier, all enumerated exactly", () => {
    // Exact value of playing from tile s after n rolls under a rule (memoised: rules only look at s and n up to 10).
    const value = (s, rolls, stop, memo) => {
      const key = `${s},${Math.min(rolls, 10)}`;
      if (memo.has(key)) return memo.get(key);
      let v;
      if (s === 56 || (s > 0 && stop(s, rolls))) v = g.multiplierAt(s, RTP);
      else {
        v = 0;
        for (let d = 1; d <= 6; d += 1) {
          const t = g.reach(s, d);
          v += g.isBomb(t) ? 0 : value(t, rolls + 1, stop, memo);
        }
        v /= 6;
      }
      memo.set(key, v);
      return v;
    };
    const rules = [
      ["after 1 roll", (s, n) => n >= 1],
      ["after 3 rolls", (s, n) => n >= 3],
      ["past tile 20", (s) => s >= 20],
      ["at 5x or more", (s) => g.multiplierAt(s, RTP) >= 5],
      ["at 12x or more", (s) => g.multiplierAt(s, RTP) >= 12],
      ["only on even tiles past 30", (s) => s > 30 && s % 2 === 0],
      ["never (ride to the centre)", () => false],
    ];
    for (const [name, rule] of rules) assert.ok(close(value(0, 0, rule, new Map()), RTP), name);
  });

  test("400,000 simulated games, cashing out at different points, return about 93%", () => {
    // Math.random for speed here; the game itself rolls with the secure RNG.
    const roll = () => 1 + Math.floor(Math.random() * 6);
    let staked = 0;
    let paid = 0;
    for (let i = 0; i < 400_000; i += 1) {
      let s = 0;
      staked += 1;
      const target = 1 + (i % 60);
      for (;;) {
        const t = g.reach(s, roll());
        if (g.isBomb(t)) break;
        s = t;
        if (s === 56 || s >= target) {
          paid += g.multiplierAt(s, RTP);
          break;
        }
      }
    }
    assert.ok(Math.abs(paid / staked - RTP) < 0.015, `simulated ${paid / staked}`);
  });

  test("rolls move the token; a bomb ends the run; reaching or passing the centre finishes", () => {
    const random = require(path.join(ROOT, "src/core/random"));
    const real = random.integer;
    try {
      random.integer = () => 6;
      let r = g.act(g.start().state); // 0 -> 6
      assert.equal(r.state.pos, 6);
      random.integer = () => 2; // 6 -> 8, a bomb
      r = g.act(r.state);
      assert.equal(r.lost, true);
      assert.equal(r.state.bombed, 8);
      random.integer = () => 5; // 53 -> 56 (passes the centre)
      r = g.act({ pos: 53, rolls: [], bombed: null });
      assert.equal(r.done, true);
      assert.equal(r.state.pos, 56);
    } finally {
      random.integer = real;
    }
  });
});

describe("Ludo 30x through the API", () => {
  test("start, roll, cash out; balance to the paisa; no early results in the reply", async () => {
    const { user, token } = await app.makeUser(5000);
    let balance = 5000;
    for (let i = 0; i < 12; i += 1) {
      let r = await app.api("POST", "/arcade/ludo30x/start", { token, body: { amount: 50 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      balance = round2(balance - 50);
      // Nothing about future rolls is sent.
      assert.equal(JSON.stringify(r.body).includes("seed"), false);
      let step = 0;
      let data = r.body.data;
      while (data.status === "active" && step < 1 + (i % 4)) {
        r = await app.api("POST", "/arcade/ludo30x/act", { token, body: { step } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        data = r.body.data;
        step += 1;
      }
      if (data.status === "active") {
        r = await app.api("POST", "/arcade/ludo30x/collect", { token });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        data = r.body.data;
      }
      if (data.status !== "lost") assert.equal(data.payout, round2(50 * g.multiplierAt(data.pos, RTP)));
      balance = round2(balance + (data.payout ?? 0));
    }
    assert.equal(await app.balance(user._id), balance);
  });

  test("a repeated click rolls once (the step must match)", async () => {
    const { token } = await app.makeUser(1000);
    await app.api("POST", "/arcade/ludo30x/start", { token, body: { amount: 10 } });
    const a = await app.api("POST", "/arcade/ludo30x/act", { token, body: { step: 0 } });
    const b = await app.api("POST", "/arcade/ludo30x/act", { token, body: { step: 0 } });
    assert.equal(a.status, 200);
    if (a.body.data.status === "active") assert.equal(b.status, 400);
  });
});
