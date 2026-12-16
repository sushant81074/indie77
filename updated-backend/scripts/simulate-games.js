// Checks the return of the crash games, 5X Aviator, Lines and Hi-Lo by
// simulation, using the games' own maths and the same secure random numbers.
// For each strategy: RUNS runs of N rounds, each run within 4 standard errors
// of the expected return (the RTP, or a hair under it where payouts are
// floored to cents).
//
//   npm run simulate:games               5 runs x 1,000,000 rounds per strategy
//   npm run simulate:games -- 2 100000   2 runs x 100,000
//   ONLY=tables npm run simulate:games   just the card tables (or crash, lines, hilo, deal, goal, arcade)
const random = require("../src/core/random");
const crash = require("../src/modules/games/crash/crash.math");
const lines = require("../src/modules/games/lines/lines.math");
const hilo = require("../src/modules/games/hilo/hilo.math");
const { TABLE_GAMES, oddsFor, returnMultiplier } = require("../src/modules/games/table/table.games");
const deal = require("../src/modules/games/deal/deal.math");
const goal = require("../src/modules/games/goal/goal.math");
const { ARCADE_GAMES: arcade } = require("../src/modules/games/arcade/arcade.games");
const { drawFresh } = require("../src/modules/games/table/cards");

const RUNS = Number(process.argv[2]) || 5;
const N = Number(process.argv[3]) || 1_000_000;
const RTP = Number(process.env.RTP) || 0.93;

// Runs `play()` (returns the payout of a 1-unit bet) and reports the return.
const results = [];
const check = (game, strategy, play) => {
  const runs = [];
  let sum = 0;
  let sumSq = 0;
  for (let run = 0; run < RUNS; run += 1) {
    let paid = 0;
    for (let i = 0; i < N; i += 1) {
      const p = play();
      paid += p;
      sum += p;
      sumSq += p * p;
    }
    runs.push(paid / N);
  }
  const total = RUNS * N;
  const mean = sum / total;
  const sd = Math.sqrt(Math.max(0, sumSq / total - mean * mean));
  const se = sd / Math.sqrt(N);
  const worstZ = Math.max(...runs.map((r) => Math.abs(r - RTP) / se));
  const avgZ = (RTP - mean) / (sd / Math.sqrt(total));
  // Every run and the overall average within 4 standard errors of the RTP
  // (payouts floored to cents return a hair less, never more).
  const ok = runs.every((r) => r - RTP < 4 * se) && avgZ > -4 && avgZ < 4;
  results.push({ game, strategy, runs: runs.map((r) => (r * 100).toFixed(2)).join(" "), avg: (mean * 100).toFixed(3), "1SE(run)": (se * 100).toFixed(2), worstZ: worstZ.toFixed(2), ok: ok ? "PASS" : "FAIL" });
};

const ONLY = process.env.ONLY;
const want = (section) => !ONLY || ONLY.split(",").includes(section);

// ---- Crash: cash out automatically at `target` ----
if (want("crash")) {
const autoCashout = (target) => () => (crash.crashPoint(RTP) >= target ? target : 0);
for (const target of [1.5, 2, 5, 10, 100]) check("Crash", `auto cash-out ${target}x`, autoCashout(target));
check("Crash", "random target 1.01-50x", () => {
  const target = crash.floor2(1.01 + random.uniform() * 49);
  return crash.crashPoint(RTP) >= target ? target : 0;
});

}

// ---- 5X Aviator: over/under a target ----
if (want("crash")) {
for (const [side, target] of [["over", 2], ["over", 5], ["over", 20], ["under", 1.5], ["under", 2], ["under", 5]]) {
  const odds = crash.predictionOdds(RTP, target)[side];
  check("5X Aviator", `${side} ${target}x (pays ${odds}x)`, () => {
    const point = crash.crashPoint(RTP);
    const hit = side === "over" ? point >= target : point < target;
    return hit ? odds : 0;
  });
}

}

// ---- Lines ----
const linesPlay = (targets) => {
  const multiplier = lines.multiplierFor(RTP, targets);
  return () => (targets.every((t) => random.integer(1, 100) >= t) ? multiplier : 0);
};
if (want("lines")) {
for (const targets of [[50], [90], [25, 75], [60, 60, 60], [98, 90]]) check("Lines", `targets ${targets.join("/")}`, linesPlay(targets));
check("Lines", "random 1-3 lines", () => {
  let targets;
  do {
    targets = Array.from({ length: random.integer(1, 3) }, () => random.integer(2, 98));
  } while (lines.targetsError(targets, RTP));
  return linesPlay(targets)();
});
}

// ---- Hi-Lo: a whole game per round ----
const hiloGame = (decide) => {
  let card = hilo.drawCard();
  let multiplier = 0;
  let guesses = 0;
  let skips = hilo.MAX_SKIPS;
  for (;;) {
    const offers = hilo.offers({ card, multiplier, first: guesses === 0, rtp: RTP });
    const move = decide({ card, multiplier, guesses, skips, offers });
    if (move === "collect") return multiplier;
    if (move === "skip") {
      card = hilo.drawCard();
      skips -= 1;
      continue;
    }
    const next = hilo.drawCard();
    if (!hilo.correct(move, card, next)) return 0;
    multiplier = offers[move].multiplier;
    guesses += 1;
    skips = hilo.MAX_SKIPS;
    card = next;
    const left = Object.values(hilo.offers({ card, multiplier, first: false, rtp: RTP })).some((o) => o.available);
    if (!left) return multiplier;
  }
};
const available = (offers) => Object.entries(offers).filter(([, o]) => o.available);
if (want("hilo")) {
check("Hi-Lo", "one red guess, collect", () => hiloGame(({ guesses }) => (guesses ? "collect" : "red")));
check("Hi-Lo", "safest guess, up to 5", () =>
  hiloGame(({ guesses, offers }) => (guesses >= 5 ? "collect" : available(offers).sort((a, b) => b[1].chance - a[1].chance)[0][0]))
);
check("Hi-Lo", "random guesses, random stop", () =>
  hiloGame(({ guesses, offers }) => {
    if (guesses > 0 && random.uniform() < 0.35) return "collect";
    const options = available(offers);
    return options[random.integer(0, options.length - 1)][0];
  })
);
check("Hi-Lo", "skip to A/K, long shot, collect", () =>
  hiloGame(({ card, guesses, skips }) => {
    if (guesses) return "collect";
    if (card.rank !== 1 && card.rank !== 13 && skips > 0) return "skip";
    return card.rank <= 7 ? "lower" : "higher";
  })
);

}

// ---- Banker's Deal: a whole round per play, with a dealing rule ----
// decide(stage, offer, closedValues) -> true to take the offer.
const dealRound = (decide) => () => {
  const layout = deal.newLayout();
  for (const { stage, opened } of deal.PLAN.offers) {
    const offer = deal.offerFor(layout, opened, RTP);
    if (decide(stage, offer, layout)) return offer;
  }
  return RTP * layout.values[layout.featured];
};
if (want("deal")) {
  check("Banker's Deal", "always keep", dealRound(() => false));
  check("Banker's Deal", "deal at the first offer", dealRound(() => true));
  check("Banker's Deal", "deal at the last offer", dealRound((stage) => stage === 2));
  check("Banker's Deal", "deal when offer > 1.2x", dealRound((stage, offer) => offer > 1.2));
  check("Banker's Deal", "deal when offer < 0.6x", dealRound((stage, offer) => offer < 0.6));
  check("Banker's Deal", "random", dealRound(() => random.uniform() < 0.3));
}

// ---- Goal: kick into random rows, stop after `stop` columns ----
const goalGame = (difficulty, stop) => () => {
  const layout = goal.layDefenders(difficulty);
  const target = typeof stop === "function" ? stop() : stop;
  for (let c = 0; c < target; c += 1) if (layout[c].includes(random.integer(0, goal.ROWS - 1))) return 0;
  return goal.multiplierAfter(difficulty, target, RTP);
};
if (want("goal")) {
  for (const [difficulty, stops] of Object.entries({ easy: [1, 3, 6], medium: [1, 2, 4, 6], hard: [1, 2, 3] })) {
    for (const stop of stops) check("Goal", `${difficulty}, collect after ${stop}`, goalGame(difficulty, stop));
  }
  check("Goal", "random difficulty and stop", () => {
    const difficulty = ["easy", "medium", "hard"][random.integer(0, 2)];
    return goalGame(difficulty, random.integer(1, difficulty === "hard" ? 4 : goal.COLUMNS))();
  });
}

// ---- Arcade games ----
if (want("arcade")) {
  const slip = (key, choice) => () => {
    const game = arcade[key];
    return game.hits(choice, game.draw()) ? game.odds(choice, RTP) : 0;
  };
  for (const choice of ["n3", "red", "violet", "big"]) check("Color Prediction", choice, slip("colorpredict", choice));
  for (const choice of ["straight-512", "box-123", "A-7", "B-odd", "sum-13", "sum-big", "pair", "triple"]) check("Quick 3D", choice, slip("quick3d", choice));
  for (const choice of ["b1-c0", "b2-c2"]) check("Thimbles", choice, slip("thimbles", choice));
  for (const choice of ["suit-clubs", "colour-red", "cards-0-2", "cards-16-48"]) check("Four Aces", choice, slip("fouraces", choice));
  const picksOf = (k) => Array.from({ length: k }, (_, i) => 3 + i * 4);
  for (const k of [1, 3, 5, 8]) check("Instant Lottery", `${k} picks`, () => arcade.instantlotto.settle({ picks: picksOf(k) }, arcade.instantlotto.draw(), RTP).multiplier);
  check("Bingo Star", "new card each game", () => arcade.bingostar.settle({ card: arcade.bingostar.newCard() }, arcade.bingostar.draw(), RTP).multiplier);
  // Ladders: stop after `stop` right calls.
  const climb = (key, stop) => () => {
    const game = arcade[key];
    let state = game.start({}).state;
    while (state.won < stop) {
      const moved = game.act(state, { call: game.info(RTP).choices[random.integer(0, game.info(RTP).choices.length - 1)] });
      if (moved.lost) return 0;
      state = moved.state;
    }
    return game.multiplier(state, RTP);
  };
  for (const stop of [1, 3, 6]) check("Coin Flip", `collect after ${stop}`, climb("coinflip", stop));
  for (const stop of [1, 2, 4]) check("Red Queen", `collect after ${stop}`, climb("redqueen", stop));
  const sweep = (key, mines, tiles, perStep) => () => {
    const game = arcade[key];
    let state = game.start({ mines }).state;
    const order = Array.from({ length: 25 }, (_, i) => i).sort(() => random.uniform() - 0.5);
    while (state.opened.length < tiles) {
      const pick = order.filter((t) => !state.opened.includes(t)).slice(0, Math.min(perStep, tiles - state.opened.length));
      const moved = game.act(state, { tiles: pick });
      if (moved.lost) return 0;
      state = moved.state;
    }
    return game.multiplier(state, RTP);
  };
  check("Turbo Mines", "3 mines, 5 tiles one by one", sweep("turbomines", 3, 5, 1));
  check("Turbo Mines", "3 mines, 5 tiles at once", sweep("turbomines", 3, 5, 5));
  check("Turbo Mines", "10 mines, 3 tiles", sweep("turbomines", 10, 3, 1));
  check("Cricket Mines", "1 mine, 12 tiles", sweep("cricketmines", 1, 12, 4));
  check("Cricket Mines", "20 wickets, 1 tile", sweep("cricketmines", 20, 1, 1));
  // Twenty-One with perfect play: return per everything staked (a play's
  // payout is divided by the stake, so doubled hands count as two units).
  const t = arcade.twentyone;
  const w = t.winRate(RTP);
  let units = 0;
  const hand = () => {
    const st = { player: [drawFresh(), drawFresh()], dealer: [drawFresh()], doubled: false };
    if (!t.isBlackjack(st.player)) {
      for (;;) {
        const move = t.bestMove(st.player, st.dealer[0], w, RTP);
        if (move === "stand") break;
        if (move === "double") {
          st.doubled = true;
          st.player.push(drawFresh());
          break;
        }
        st.player.push(drawFresh());
        if (t.totalOf(st.player) >= 21) break;
      }
    }
    st.dealer.push(drawFresh());
    if (t.totalOf(st.player) <= 21) while (t.totalOf(st.dealer) < 17) st.dealer.push(drawFresh());
    units += st.doubled ? 2 : 1;
    return t.settleHand(st, w).multiplier;
  };
  // Scale by the average stake so the check compares paid / staked.
  const before = results.length;
  check("Twenty-One", "perfect play (per original stake)", hand);
  const row = results[before];
  const perUnit = (Number(row.avg) / 100) * ((RUNS * N) / units);
  row.strategy = `perfect play: ${(perUnit * 100).toFixed(3)}% of all staked`;
  row.ok = Math.abs(perUnit - RTP) < 0.004 ? "PASS" : "FAIL";
}

// ---- Card tables: deal each round once and settle every bet on it ----
if (want("tables")) {
  for (const [key, game] of Object.entries(TABLE_GAMES)) {
    const odds = oddsFor(key, RTP);
    const keys = game.bets.map((b) => b.key);
    const runs = Object.fromEntries(keys.map((k) => [k, []]));
    const sums = Object.fromEntries(keys.map((k) => [k, { s: 0, sq: 0 }]));
    for (let run = 0; run < RUNS; run += 1) {
      const paid = Object.fromEntries(keys.map((k) => [k, 0]));
      for (let i = 0; i < N; i += 1) {
        const result = game.deal();
        for (const k of keys) {
          const p = returnMultiplier(game.settle(k, result), odds[k]);
          paid[k] += p;
          sums[k].s += p;
          sums[k].sq += p * p;
        }
      }
      for (const k of keys) runs[k].push(paid[k] / N);
    }
    for (const k of keys) {
      const total = RUNS * N;
      const mean = sums[k].s / total;
      const sd = Math.sqrt(Math.max(0, sums[k].sq / total - mean * mean));
      const se = sd / Math.sqrt(N);
      const worstZ = Math.max(...runs[k].map((r) => Math.abs(r - RTP) / se));
      const avgZ = (mean - RTP) / (sd / Math.sqrt(total));
      results.push({
        game: game.name,
        strategy: `${k} (pays ${odds[k].toFixed(4)}x)`,
        runs: runs[k].map((r) => (r * 100).toFixed(2)).join(" "),
        avg: (mean * 100).toFixed(3),
        "1SE(run)": (se * 100).toFixed(2),
        worstZ: worstZ.toFixed(2),
        ok: Math.abs(avgZ) < 4 && runs[k].every((r) => Math.abs(r - RTP) < 5 * se) ? "PASS" : "FAIL",
      });
    }
  }
}

console.table(results);
const failed = results.filter((r) => r.ok !== "PASS");
console.log(`RTP target ${(RTP * 100).toFixed(1)}% | ${results.length} strategies x ${RUNS} x ${N.toLocaleString()} rounds | ${failed.length ? `${failed.length} FAIL` : "all PASS"}`);
process.exit(failed.length ? 1 : 0);
