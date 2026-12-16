// The slot machines (Ruby Throne, Triple Blaze, Star Vault, Charm Cauldron,
// Flare Sevens and the machines with free spins, bonus buy, mystery
// symbols, the storm wheel and taller reels),
// Nova Plinko and Market Rush: each part's exact return, the Hold & Win
// chain, then spins through the API with payouts and the wallet checked to
// the paisa.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");
const { round2 } = require("../src/services/wallet.service");

let app;
let admin;
let games;
let kit;
const RTP = 0.93;
const SLOTS = [
  "neonsevens", "rubythrone", "tripleblaze", "starvault", "charmcauldron", "flaresevens", "crimsoncourt", "northstar", "hexhat", "prosperityspiral", "thunderclap", "beckoningcats", "prismheist", "frostfiresevens",
  "dragongate", "overloadcircuit", "bamboobank", "cloverpyre", "sparklersky",
  "canyonstampede", "velvetbull", "bisoncoinrush", "sunfirepharaoh", "savannacoins", "goldenmane", "winterhowl",
  "hollowmanor", "blastshaft", "bayoubounty", "marshdecoy", "graveshift", "coldcontract", "contrabandcheck", "rumrunners",
  "ironcrawler", "outlawridge", "boomtownmarshal", "lockdownyard", "riotamp", "mudcatrun", "catacombkeys", "megamunch", "coincloudburst", "lodgehappyhour", "deeptorpedo", "heartbreakhavoc", "oddityshow", "staticward", "monsooncellblock", "tunnelbreakout", "lastmilerow",
  "boltcastle", "duskwolf", "safecracker", "carnivalheat", "jadeelders", "ironvow",
];
const BUYS = ["crimsoncourt", "hexhat", "prosperityspiral", "thunderclap", "beckoningcats", "prismheist", "overloadcircuit", "bamboobank", "cloverpyre", "sparklersky", "canyonstampede", "velvetbull", "bisoncoinrush", "sunfirepharaoh", "savannacoins", "goldenmane", "winterhowl", "hollowmanor", "blastshaft", "bayoubounty", "marshdecoy", "graveshift", "coldcontract", "contrabandcheck", "rumrunners", "ironcrawler", "outlawridge", "boomtownmarshal", "lockdownyard", "riotamp", "mudcatrun", "catacombkeys", "megamunch", "coincloudburst", "lodgehappyhour", "deeptorpedo", "heartbreakhavoc", "oddityshow", "staticward", "monsooncellblock", "tunnelbreakout", "lastmilerow", "boltcastle", "duskwolf", "safecracker", "carnivalheat", "jadeelders", "ironvow"];
const FREE = ["crimsoncourt", "hexhat", "prosperityspiral", "thunderclap", "frostfiresevens", "overloadcircuit"];
// Machines that are only test fixtures now, not served by the API.
const FIXTURES = ["neonsevens", "prismheist"];
const live = (keys) => keys.filter((key) => !FIXTURES.includes(key));
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  // Neon Sevens and Prism Heist left the lobby on 7 Dec 2026; their specs stay as fixtures for the
  // engine features no live machine uses (any-seven lines, a three-by-three coins-only grid).
  games = {
    ...require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES,
    neonsevens: require("./fixtures/neon-sevens"),
    prismheist: require("./fixtures/prism-heist"),
  };
  kit = require(path.join(ROOT, "src/modules/games/arcade/slot-kit"));
});
after(async () => app.stop());

describe("slot maths", () => {
  test("every machine returns exactly the RTP, whatever it is set to", () => {
    for (const key of SLOTS) {
      const game = games[key];
      for (const rtp of [0.5, 0.9, RTP, 0.97, 0.99]) {
        const parts = game.parts(rtp);
        assert.ok(close(parts.lines + parts.scatter + parts.coin, rtp), `${key} at ${rtp}`);
        assert.ok(close(game.expectedReturn(rtp), rtp));
      }
      const info = game.info(RTP);
      for (const pays of Object.values(info.pays)) for (const pay of Object.values(pays)) assert.ok(pay > 0);
      assert.ok(game.maxMultiplier({}, RTP) > 50, `${key} top prize`);
    }
  });

  test("line wins: trying every stop of the three-reel machines gives the stated return and best screen", () => {
    for (const key of ["neonsevens", "tripleblaze", "charmcauldron", "flaresevens"]) {
      const game = games[key];
      const stops = game.spec.reels.reduce((n, strip) => n * strip.length, 1);
      let total = 0;
      let best = 0;
      game.everyStop((at) => {
        const pay = game.lineTotal(game.gridOf(at));
        total += pay;
        best = Math.max(best, pay);
      });
      const reel = game.spec.multiplierReel;
      const reelMean = reel ? reel.reduce((s, item) => s + item.m * item.w, 0) / reel.reduce((s, item) => s + item.w, 0) : 1;
      assert.ok(close((total / stops) * reelMean * game.scaleOf(RTP), game.parts(RTP).lines), key);
      assert.ok(close(best, game.MAX_LINES), key);
    }
  });

  test("a line is read left to right: wilds stand in, the best win counts, a wild's multiplier applies", () => {
    const aurora = games.rubythrone;
    assert.deepEqual(aurora.lineWin(["em", "em", "em", "sa", "sa"]), { key: "em", count: 3, wild: false, pay: 0.6 });
    assert.deepEqual(aurora.lineWin(["em", "W", "em", "em", "sa"]), { key: "em", count: 4, wild: true, pay: 3 });
    assert.equal(aurora.lineWin(["sa", "em", "em", "em", "em"]), null);
    assert.equal(aurora.lineWin(["S", "W", "W", "W", "S"]), null);
    // A wild never stands in for the orb or a coin.
    assert.equal(games.starvault.lineWin(["C", "W", "W", "moon", "moon"]), null);
    assert.equal(games.starvault.lineWin(["astro", "W", "W", "W", "astro"]).pay, 25);
    const neon = games.neonsevens;
    assert.equal(neon.lineWin(["r7", "b7", "r7"]).key, "any7");
    assert.equal(neon.lineWin(["r7", "r7", "r7"]).pay, 40);
    assert.equal(neon.lineWin(["ch", "ch", "lm"]), null);
  });

  test("scatter and coin counts are whole distributions", () => {
    for (const [key, id] of [["rubythrone", "S"], ["tripleblaze", "C"], ["starvault", "C"], ["charmcauldron", "C"], ["flaresevens", "C"]]) {
      const dist = kit.countDistribution(games[key].spec.reels, id, games[key].spec.rows ?? 3);
      assert.ok(close(dist.reduce((s, p) => s + p, 0), 1), key);
      assert.ok(dist.every((p) => p >= 0));
    }
  });

  test("Hold & Win: the chain agrees with playing it out, and a full screen is certain from a full screen", () => {
    const chain = kit.holdAndWin({ cells: 9, chance: 0.2, respins: 3 });
    assert.equal(chain(9).coins, 9);
    assert.equal(chain(9).full, 1);
    assert.ok(close(chain(3).ends.reduce((s, p) => s + p, 0), 1));
    // One empty cell, three respins: it fills unless it misses three times.
    const end = chain(8);
    assert.ok(close(end.full, 1 - 0.8 ** 3));
    assert.ok(close(end.coins, 8 + end.full));
    for (const [key, k] of [["tripleblaze", 3], ["tripleblaze", 7], ["starvault", 6], ["starvault", 12], ["charmcauldron", 3], ["charmcauldron", 9], ["flaresevens", 3], ["flaresevens", 6], ["beckoningcats", 6], ["prismheist", 3], ["frostfiresevens", 8], ["overloadcircuit", 5], ["bamboobank", 6], ["cloverpyre", 6], ["cloverpyre", 10], ["sparklersky", 6]]) {
      const game = games[key];
      const n = 200000;
      let sum = 0;
      let squares = 0;
      for (let i = 0; i < n; i += 1) {
        const value = game.sampleFeature(k);
        sum += value;
        squares += value * value;
      }
      const mean = sum / n;
      const error = Math.sqrt((squares / n - mean * mean) / n);
      assert.ok(Math.abs(mean - game.featureValue(k)) < 4.5 * error, `${key} from ${k}: ${mean} vs ${game.featureValue(k)}`);
    }
  });

  test("a spin's result is fixed by its draw, and never passes the machine's top prize", () => {
    for (const key of SLOTS) {
      const game = games[key];
      const top = game.maxMultiplier({}, RTP);
      for (let i = 0; i < 20000; i += 1) {
        const draw = game.draw();
        const a = game.settle({}, draw, RTP);
        assert.ok(a.multiplier <= top + 1e-9, `${key} paid ${a.multiplier}`);
        // No screen's lines beat the machine's best screen.
        assert.ok(game.lineTotal(a.shown ?? a.grid) <= game.MAX_LINES + 1e-9, `${key} lines`);
        if (i % 500 === 0) assert.deepEqual(game.settle({}, JSON.parse(JSON.stringify(draw)), RTP), a);
        if (a.feature) {
          const cells = [...a.feature.start, ...a.feature.extra, ...a.feature.rounds.flat()].map((c) => c.cell);
          assert.equal(new Set(cells).size, cells.length, "a cell holds one coin");
          assert.equal(a.feature.full, cells.length === game.spec.reels.length * (game.spec.rows ?? 3));
          assert.ok(a.feature.start.length >= (game.spec.coin.need ?? game.spec.reels.length));
          // Every collector pays the total of all the coins, once each.
          const all = [...a.feature.start, ...a.feature.extra, ...a.feature.rounds.flat()];
          const sum = all.filter((c) => !c.collector).reduce((s, c) => s + c.value, 0);
          assert.equal(all.filter((c) => c.collector).length, a.feature.collectors);
          assert.ok(close(a.feature.total, (sum * (1 + a.feature.collectors) + a.feature.grand) * a.feature.multiplier, 1e-6));
          if (game.spec.coin.trigger === "every-reel") assert.ok(a.grid.every((column) => column.includes("C")));
        }
      }
    }
  });

  test("a coin on every reel starts Charm Cauldron and Flare Sevens; only Flare Sevens lands collectors", () => {
    for (const key of ["charmcauldron", "flaresevens"]) {
      const game = games[key];
      let features = 0;
      let collectors = 0;
      for (let i = 0; i < 60000; i += 1) {
        const draw = game.draw();
        const everyReel = game.gridOf(draw.stops).every((column) => column.includes("C"));
        assert.equal(Boolean(draw.feature), everyReel);
        if (!draw.feature) continue;
        features += 1;
        collectors += draw.feature.rounds.flat().filter((c) => c.collector).length;
        assert.ok([...draw.feature.extra, ...draw.coins].every((c) => !c.collector), "the first coins are never collectors");
      }
      assert.ok(Math.abs(features / 60000 - game.triggerChance().coin) < 0.004, `${key} starts ${features}`);
      assert.equal(collectors > 0, key === "flaresevens");
      const info = game.info(RTP);
      assert.deepEqual(info.coin.jackpots.map((j) => j.tag), ["mini", "minor", "major"]);
      assert.equal(info.rows, key === "charmcauldron" ? 5 : 3);
    }
  });

  test("free spins: three scatters award the stated spins, every win multiplied, nothing further", () => {
    for (const key of FREE) {
      const game = games[key];
      const { free } = game.spec.scatter;
      let seen = 0;
      for (let i = 0; i < 200000 && seen < 40; i += 1) {
        const draw = game.draw();
        const scatters = game.gridOf(draw.stops).flat().filter((id) => id === "S").length;
        assert.equal(Boolean(draw.free), scatters >= 3, key);
        if (!draw.free) continue;
        seen += 1;
        const out = game.settle({}, draw, RTP);
        const most = Math.max(...Object.keys(free.spins).map(Number));
        assert.equal(out.free.spins.length, free.spins[Math.min(scatters, most)]);
        assert.equal(out.free.multiplier, free.multiplier);
        let total = 0;
        for (const spin of out.free.spins) {
          const pays = spin.wins.reduce((s, win) => s + win.pay, 0);
          assert.ok(close(spin.line_win, pays * free.multiplier));
          assert.ok(game.lineTotal(spin.shown ?? spin.grid) <= game.FREE_MAX_LINES + 1e-9);
          total += spin.line_win;
        }
        assert.ok(close(out.free.total, total));
      }
      assert.ok(seen >= 20, `${key} free spins seen ${seen}`);
    }
  });

  test("mystery symbols all turn into one paying symbol before the lines are read", () => {
    const game = games.prosperityspiral;
    const reveals = game.spec.mystery.reveals.map((item) => item.id);
    let seen = 0;
    for (let i = 0; i < 5000; i += 1) {
      const out = game.settle({}, game.draw(), RTP);
      if (!out.shown) {
        assert.ok(!out.grid.flat().includes("M"));
        continue;
      }
      seen += 1;
      assert.ok(reveals.includes(out.reveal));
      assert.ok(!out.shown.flat().includes("M"));
      out.grid.forEach((column, r) => column.forEach((id, row) => assert.equal(out.shown[r][row], id === "M" ? out.reveal : id)));
    }
    assert.ok(seen > 500);
  });

  test("a bought feature starts the feature, pays it alone and returns exactly the RTP", () => {
    for (const key of BUYS) {
      const game = games[key];
      for (const rtp of [0.9, RTP, 0.97]) assert.ok(close(game.boughtReturn(rtp), rtp), `${key} at ${rtp}`);
      assert.ok(game.BUY_PRICE > 3, `${key} costs ${game.BUY_PRICE}`);
      const n = ["prismheist", "beckoningcats", "overloadcircuit", "bamboobank", "cloverpyre", "sparklersky"].includes(key) ? 30000 : 5000;
      let sum = 0;
      let squares = 0;
      for (let i = 0; i < n; i += 1) {
        const draw = game.draw({ buy: true });
        assert.ok(draw.bought);
        assert.ok(game.spec.buy === "free" ? draw.free && !draw.feature : draw.feature && !draw.free, key);
        const out = game.settle({ buy: true }, draw, RTP);
        assert.equal(out.line_win, 0);
        assert.ok(close(out.multiplier * game.BUY_PRICE, out.bets, 1e-9));
        assert.ok(out.multiplier <= game.maxMultiplier({ buy: true }, RTP) + 1e-9);
        sum += out.multiplier;
        squares += out.multiplier ** 2;
      }
      const mean = sum / n;
      const error = Math.sqrt((squares / n - mean * mean) / n);
      assert.ok(Math.abs(mean - RTP) < 4.5 * error, `${key} bought: ${mean} ± ${error}`);
    }
    assert.ok(games.neonsevens.validate({ buy: true }).error);
    assert.equal(games.neonsevens.BUY_PRICE, null);
  });

  test("the storm wheel and the sun pay as stated", () => {
    const storm = games.thunderclap;
    const wheel = storm.spec.multiplierReel;
    for (let i = 0; i < 3000; i += 1) {
      const draw = storm.draw();
      const out = storm.settle({}, draw, RTP);
      assert.equal(out.reel_multiplier, wheel[draw.reel].m);
      assert.ok(close(out.line_win, out.wins.reduce((s, win) => s + win.pay, 0) * out.reel_multiplier));
    }
    const solar = games.northstar;
    const scale = solar.scaleOf(RTP);
    let suns = 0;
    for (let i = 0; i < 400000 && suns < 30; i += 1) {
      const draw = solar.draw();
      const count = solar.gridOf(draw.stops).flat().filter((id) => id === "S").length;
      const out = solar.settle({}, draw, RTP);
      assert.equal(Boolean(out.wheel), count >= 3);
      if (!out.wheel) continue;
      suns += 1;
      assert.ok(close(out.wheel.prize, { 3: 5, 4: 20, 5: 100 }[count] * scale));
    }
    assert.ok(suns >= 10);
  });

  test("Dragon Gate: the respin and the full-screen wheel do what they say, and a spin returns the RTP", () => {
    const g = games.dragongate;
    const col = (id) => [id, id, id];
    // A full screen is one symbol, wilds standing in; two full reels and no win respin the third.
    assert.ok(g.isFull([col("gong"), ["gong", "W", "gong"], col("W")]));
    assert.ok(g.isFull([col("W"), col("W"), col("W")]));
    assert.ok(!g.isFull([col("gong"), col("gong"), ["gong", "fan", "gong"]]));
    assert.equal(g.respinReel([col("fan"), col("fan"), ["cash", "knot", "crk"]]), 2);
    assert.equal(g.respinReel([col("pearl"), ["cash", "knot", "crk"], ["pearl", "W", "pearl"]]), 1);
    assert.equal(g.respinReel([col("fan"), col("fan"), ["fan", "knot", "crk"]]), -1, "a line win: no respin");
    assert.equal(g.respinReel([col("fan"), col("knot"), ["cash", "gong", "crk"]]), -1, "two different symbols: no respin");
    const scale = g.scaleOf(RTP);
    const info = g.info(RTP);
    assert.deepEqual(info.full_wheel.tags.filter(Boolean), ["mini", "major", "grand"]);
    const n = 300000;
    let sum = 0;
    let squares = 0;
    let respins = 0;
    let wheels = 0;
    for (let i = 0; i < n; i += 1) {
      const draw = g.draw();
      const out = g.settle({}, draw, RTP);
      const first = g.gridOf(draw.stops);
      if (draw.respin) {
        respins += 1;
        assert.equal(g.respinReel(first), draw.respin.reel);
        assert.deepEqual(out.respin.before, first);
        out.grid.forEach((column, r) => r !== draw.respin.reel && assert.deepEqual(column, first[r]));
      } else assert.equal(g.respinReel(first), -1);
      assert.equal(Boolean(out.wheel), g.isFull(out.grid));
      if (out.wheel) {
        wheels += 1;
        assert.ok(close(out.wheel.prize, g.spec.fullWheel.prizes[out.wheel.index].m * scale));
        assert.equal(out.wheel.cells.length, 9);
      }
      assert.ok(close(out.multiplier, out.line_win + (out.wheel?.prize ?? 0)));
      sum += out.multiplier;
      squares += out.multiplier ** 2;
    }
    const mean = sum / n;
    const error = Math.sqrt((squares / n - mean * mean) / n);
    assert.ok(Math.abs(mean - RTP) < 4.5 * error, `returned ${mean} ± ${error}`);
    assert.ok(Math.abs(respins / n - g.triggerChance().respin) < 0.003, `respins ${respins / n}`);
    assert.ok(Math.abs(wheels / n - g.triggerChance().full) < 0.0015, `wheels ${wheels / n}`);
  });

  test("Overload Circuit: in free spins a win the wild completes pays double", () => {
    const g = games.overloadcircuit;
    assert.equal(g.info(RTP).scatter.free.wild_multiplier, 2);
    assert.equal(g.lineWin(["s7", "W", "s7", "lm", "ch"]).pay, g.lineWin(["s7", "s7", "s7", "lm", "ch"]).pay);
    let seen = 0;
    for (let i = 0; i < 400000 && seen < 30; i += 1) {
      const draw = g.draw();
      if (!draw.free) continue;
      const out = g.settle({}, draw, RTP);
      for (const spin of out.free.spins) {
        for (const win of spin.wins) {
          const symbols = g.spec.lines[win.line].map((row, r) => spin.grid[r][row]);
          const plain = g.lineWin(symbols, g.scaleOf(RTP));
          if (win.wild) {
            seen += 1;
            assert.ok(close(win.pay, g.lineWin(symbols, g.scaleOf(RTP), 2).pay));
            assert.ok(win.pay > plain.pay - 1e-12);
          } else assert.ok(close(win.pay, plain.pay));
        }
      }
    }
    assert.ok(seen >= 10, `wild wins seen ${seen}`);
  });

  test("boosters: any mix of three may light; only the gathering lamp lands collectors, and Red adds coins", () => {
    const clover = games.cloverpyre;
    const keys = clover.spec.coin.modes.map((mode) => mode.key);
    assert.equal(keys.length, 7);
    assert.ok(keys.includes("violet+ruby+emerald"));
    const seen = new Set();
    for (let i = 0; i < 20000; i += 1) {
      const draw = clover.draw({ buy: true });
      const out = clover.settle({ buy: true }, draw, RTP);
      seen.add(out.feature.mode);
      if (!out.feature.mode.includes("violet")) assert.equal(out.feature.collectors, 0, out.feature.mode);
      assert.equal(out.feature.multiplier, out.feature.mode.includes("ruby") ? 2 : 1);
      assert.equal(out.feature.respins, out.feature.mode.includes("emerald") ? 4 : 3);
    }
    assert.equal(seen.size, 7);
    const rocket = games.sparklersky;
    for (let i = 0; i < 3000; i += 1) {
      const out = rocket.settle({ buy: true }, rocket.draw({ buy: true }), RTP);
      const extra = out.feature.mode.includes("red") ? 3 : 0;
      assert.equal(out.feature.extra.length, Math.min(extra, 15 - out.feature.start.length));
    }
  });

  test("Carrier Ace: the landing chance times the haul's expected value is exactly the RTP", () => {
    const g = games.carrierace;
    const haul = g.expectedHaul();
    assert.ok(haul > 1.8 && haul < 3.5, `expected haul ${haul}`);
    for (const rtp of [0.5, 0.9, RTP, 0.99]) {
      assert.ok(close(g.landChance(rtp) * haul, rtp));
      assert.ok(g.landChance(rtp) < 1);
    }
    // Missiles are rare at take-off and near certain at the end.
    assert.ok(g.missileChance(0, 10) < 0.2 && g.missileChance(9, 10) > 0.8);
    for (let i = 1; i < 12; i += 1) assert.ok(g.missileChance(i, 12) > g.missileChance(i - 1, 12));
    // Played out, the haul's average agrees with the exact figure and a flight returns the RTP.
    const n = 400000;
    let haulSum = 0;
    let haulSquares = 0;
    let paid = 0;
    let paidSquares = 0;
    let landed = 0;
    for (let i = 0; i < n; i += 1) {
      const draw = g.draw();
      const out = g.settle({}, draw, RTP);
      assert.equal(out.path.length, draw.n);
      assert.ok(out.haul <= g.CAP && out.haul >= 0.01);
      assert.equal(out.multiplier, out.landed ? out.haul : 0);
      haulSum += out.haul;
      haulSquares += out.haul ** 2;
      paid += out.multiplier;
      paidSquares += out.multiplier ** 2;
      if (out.landed) landed += 1;
    }
    const se = (sum, squares) => Math.sqrt((squares / n - (sum / n) ** 2) / n);
    assert.ok(Math.abs(haulSum / n - haul) < 4.5 * se(haulSum, haulSquares), `haul ${haulSum / n} vs ${haul}`);
    assert.ok(Math.abs(paid / n - RTP) < 4.5 * se(paid, paidSquares), `return ${paid / n}`);
    assert.ok(Math.abs(landed / n - g.landChance(RTP)) < 0.004);
    // Each thing in the path does what it says, to two decimals, up to the cap.
    const by = Object.fromEntries(g.BONUSES.map((b) => [b.key, b]));
    assert.equal(g.after(1, by["+1"]), 2);
    assert.equal(g.after(2.5, by.x3), 7.5);
    assert.equal(g.after(0.25, g.MISSILE), 0.13);
    assert.equal(g.after(200, by.x2), 250);
  });

  test("Nova Plinko: every board returns exactly the RTP and rises from the centre to the edge", () => {
    const g = games.novaplinko;
    for (const rtp of [0.9, RTP, 0.97]) {
      for (const rows of g.ROWS) {
        for (const risk of g.RISKS) {
          assert.ok(close(g.expectedReturn(rows, risk, rtp), rtp), `${rows} ${risk} ${rtp}`);
          const table = g.tableFor(rows, risk, rtp);
          assert.equal(table.length, rows + 1);
          for (let slot = 0; slot < rows / 2; slot += 1) {
            assert.ok(table[slot] >= table[slot + 1] - 1e-12, `${rows} ${risk} slot ${slot}`);
            assert.ok(close(table[slot], table[rows - slot]));
          }
        }
      }
    }
    let chance = 0;
    for (let slot = 0; slot <= 16; slot += 1) chance += g.slotChance(16, slot);
    assert.ok(close(chance, 1));
  });
});

describe("slots through the API", () => {
  test("spins settle and pay to the paisa", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (const key of live(SLOTS)) {
      const config = await app.api("GET", `/arcade/${key}/config`, { token });
      assert.equal(config.status, 200);
      assert.equal(config.body.data.kind, "single");
      assert.equal(config.body.data.info.reels.length, games[key].spec.reels.length);
      for (let i = 0; i < 40; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20 } });
        assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
        const again = games[key].settle({}, r.body.data.draw, RTP);
        assert.equal(r.body.data.payout, round2(20 * again.multiplier));
        assert.deepEqual(r.body.data.grid, again.grid);
        assert.ok(r.body.wallet, "the reply carries the wallet");
        balance = round2(balance - 20 + r.body.data.payout);
      }
      const history = await app.api("GET", `/arcade/${key}/history?limit=5`, { token });
      assert.equal(history.body.data.length, 5);
    }
    assert.equal(await app.balance(user._id), balance);
  });

  test("a bet that could win more than the maximum is refused; a switched-off machine takes no spins", async () => {
    const { user, token } = await app.makeUser(100000);
    const key = "starvault";
    const top = games[key].maxMultiplier({}, RTP);
    await app.api("PUT", `/arcade/admin/${key}/config`, { token: admin, body: { max_win: Math.floor(top * 50) } });
    assert.equal((await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 60 } })).status, 400);
    assert.equal((await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 40 } })).status, 200);
    assert.equal((await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 5 } })).status, 400);
    assert.equal((await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20.005 } })).status, 400);
    await app.api("PUT", `/arcade/admin/${key}/config`, { token: admin, body: { max_win: 500000, enabled: false } });
    const off = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20 } });
    assert.equal(off.status, 400);
    assert.equal(off.body.code, "GAME_OFF");
    await app.api("PUT", `/arcade/admin/${key}/config`, { token: admin, body: { enabled: true } });
    assert.equal((await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20 } })).status, 200);
    assert.ok((await app.balance(user._id)) <= 100000 + 2 * 20 * top);
  });

  test("buying the feature costs its price in bets and pays the feature alone", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (const key of live(BUYS)) {
      const game = games[key];
      const config = await app.api("GET", `/arcade/${key}/config`, { token });
      assert.ok(close(config.body.data.info.buy.price, game.BUY_PRICE));
      for (let i = 0; i < 3; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 10, buy: true } });
        assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
        const stake = round2(10 * game.BUY_PRICE);
        assert.equal(r.body.data.stake, stake);
        assert.equal(r.body.data.bought, true);
        assert.ok(r.body.data.free || r.body.data.feature);
        assert.equal(r.body.data.payout, round2(stake * game.settle({ buy: true }, r.body.data.draw, RTP).multiplier));
        balance = round2(balance - stake + r.body.data.payout);
      }
    }
    assert.equal(await app.balance(user._id), balance);
    assert.equal((await app.api("POST", "/arcade/dragongate/play", { token, body: { amount: 10, buy: true } })).status, 400);
    // The price is checked against the balance like any stake.
    const poor = await app.makeUser(50);
    assert.equal((await app.api("POST", "/arcade/beckoningcats/play", { token: poor.token, body: { amount: 10, buy: true } })).status, 400);
    assert.equal(await app.balance(poor.user._id), 50);
  });

  test("the admin sees a machine's spins and can set its return", async () => {
    const { token } = await app.makeUser(1000);
    await app.api("POST", "/arcade/northstar/play", { token, body: { amount: 10 } });
    const plays = await app.api("GET", "/arcade/admin/northstar/plays", { token: admin });
    assert.equal(plays.status, 200);
    assert.ok(plays.body.data.length >= 1);
    assert.ok(plays.body.summary.staked >= 10);
    const saved = await app.api("PUT", "/arcade/admin/northstar/config", { token: admin, body: { rtp: 0.96 } });
    assert.equal(saved.body.data.rtp, 0.96);
    const r = await app.api("POST", "/arcade/northstar/play", { token, body: { amount: 10 } });
    assert.equal(r.body.data.payout, round2(10 * games.northstar.settle({}, r.body.data.draw, 0.96).multiplier));
    await app.api("PUT", "/arcade/admin/northstar/config", { token: admin, body: { rtp: RTP } });
  });

  test("the switch list files the machines under slots", async () => {
    const list = await app.api("GET", "/game-switch/admin", { token: admin });
    const rows = list.body.data ?? list.body.games ?? [];
    for (const key of live(SLOTS)) assert.equal(rows.find((row) => row.key === key)?.group, "slots", key);
    assert.equal(rows.find((row) => row.key === "novaplinko")?.group, "instant");
    assert.equal(rows.find((row) => row.key === "marketrush")?.group, "crash");
  });

  test("Nova Plinko: each ball pays its slot, the bet shared between the balls", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    const g = games.novaplinko;
    for (let i = 0; i < 30; i += 1) {
      const body = { rows: g.ROWS[i % 5], risk: g.RISKS[i % 3], balls: g.BALLS[i % 4] };
      const r = await app.api("POST", "/arcade/novaplinko/play", { token, body: { amount: 50, ...body } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const data = r.body.data;
      assert.equal(data.balls.length, body.balls);
      const table = g.tableFor(body.rows, body.risk, RTP);
      let sum = 0;
      for (const ball of data.balls) {
        assert.equal(ball.path.length, body.rows);
        assert.equal(ball.slot, ball.path.reduce((s, bit) => s + bit, 0));
        assert.ok(close(ball.multiplier, table[ball.slot] * (ball.nova ? 2 : 1)));
        sum += ball.multiplier;
      }
      assert.equal(data.payout, round2((50 * sum) / body.balls));
      balance = round2(balance - 50 + data.payout);
    }
    assert.equal(await app.balance(user._id), balance);
    for (const bad of [{ rows: 9 }, { risk: "wild" }, { balls: 2 }]) {
      assert.equal((await app.api("POST", "/arcade/novaplinko/play", { token, body: { amount: 50, ...bad } })).status, 400);
    }
    // 16 rows at high risk tops out at 2000x: the default maximum win allows ₹250.
    assert.equal((await app.api("POST", "/arcade/novaplinko/play", { token, body: { amount: 300, rows: 16, risk: "high" } })).status, 400);
  });

  test("Carrier Ace: a flight pays its haul when it lands and nothing when it goes into the sea", async () => {
    const { user, token } = await app.makeUser(10000);
    let balance = 10000;
    let landed = 0;
    for (let i = 0; i < 40; i += 1) {
      const r = await app.api("POST", "/arcade/carrierace/play", { token, body: { amount: 20 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const data = r.body.data;
      assert.equal(data.haul, data.path.at(-1).value);
      assert.equal(data.payout, data.landed ? round2(20 * data.haul) : 0);
      if (data.landed) landed += 1;
      balance = round2(balance - 20 + data.payout);
    }
    assert.equal(await app.balance(user._id), balance);
    assert.ok(landed > 3 && landed < 32, `landed ${landed} of 40`);
    const config = await app.api("GET", "/arcade/carrierace/config", { token });
    assert.ok(close(config.body.data.info.land_chance, games.carrierace.landChance(RTP)));
    const list = await app.api("GET", "/game-switch/admin", { token: admin });
    assert.equal(list.body.data.find((row) => row.key === "carrierace")?.group, "crash");
  });

  test("Market Rush runs on the crash engine, with two lines", async () => {
    const { token } = await app.makeUser(1000);
    const state = await app.api("GET", "/crash/marketrush/state", { token });
    assert.equal(state.status, 200, JSON.stringify(state.body));
    assert.equal(state.body.data.config.name, "Market Rush");
    assert.equal(state.body.data.config.mode, "dual");
    assert.equal(state.body.data.config.max_crash, 1000);
  });
});
