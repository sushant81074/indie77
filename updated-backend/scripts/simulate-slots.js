// Checks the slot machines' maths.
//
//   node scripts/simulate-slots.js             each part's exact return against a simulation
//   node scripts/simulate-slots.js 5 2000000   5 runs x 2,000,000 spins per machine
//   node scripts/simulate-slots.js --max       also tries every stop of every machine for
//                                              its best screen of line wins (the five-reel
//                                              machines state theirs as `maxLines`)
const { ARCADE_GAMES } = require("../src/modules/games/arcade/arcade.games");

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const RUNS = Number(args[0]) || 3;
const N = Number(args[1]) || 1_000_000;
const RTP = Number(process.env.RTP) || 0.93;
const slots = Object.values(ARCADE_GAMES).filter((game) => game.slot);
let failed = false;

/** The best line total over every stop, with each line's pay looked up by its symbols. */
const bestScreen = (game) => {
  const { reels, lines } = game.spec;
  const ids = [...new Set(reels.flat())];
  const code = new Map(ids.map((id, i) => [id, i]));
  const S = ids.length;
  const n = reels.length;
  const table = new Float64Array(S ** n);
  const symbols = [];
  const fill = (r, index) => {
    if (r === n) {
      table[index] = game.lineWin(symbols)?.pay ?? 0;
      return;
    }
    for (let i = 0; i < S; i += 1) {
      symbols[r] = ids[i];
      fill(r + 1, index * S + i);
    }
  };
  fill(0, 0);
  const strips = reels.map((strip) => strip.map((id) => code.get(id)));
  let best = 0;
  let bestStops = null;
  const stops = Array(n).fill(0);
  // Each line's index so far, reel by reel.
  const walk = (r, partial) => {
    if (r === n) {
      let total = 0;
      for (let l = 0; l < lines.length; l += 1) total += table[partial[l]];
      if (total > best) {
        best = total;
        bestStops = [...stops];
      }
      return;
    }
    const strip = strips[r];
    const next = new Array(lines.length);
    for (let stop = 0; stop < strip.length; stop += 1) {
      stops[r] = stop;
      for (let l = 0; l < lines.length; l += 1) next[l] = partial[l] * S + strip[(stop + lines[l][r]) % strip.length];
      walk(r + 1, next.slice());
    }
  };
  walk(0, new Array(lines.length).fill(0));
  return { best, stops: bestStops };
};

for (const game of slots) {
  const parts = game.parts(RTP);
  console.log(`\n${game.name}: lines ${parts.lines.toFixed(4)}, wheel ${parts.scatter.toFixed(4)}, hold & win ${parts.coin.toFixed(4)} = ${game.expectedReturn(RTP).toFixed(6)}`);
  const chance = game.triggerChance();
  if (chance.scatter) console.log(`  wheel 1 in ${(1 / chance.scatter).toFixed(1)} spins`);
  if (chance.coin) console.log(`  hold & win 1 in ${(1 / chance.coin).toFixed(1)} spins`);
  console.log(`  most a spin can pay: ${game.maxMultiplier({}, RTP).toFixed(2)}x`);
  if (process.argv.includes("--max")) {
    // By brute force where that is quick; the machine's own search is used either way.
    const stops = game.spec.reels.reduce((n, strip) => n * strip.length, 1);
    if (stops <= 3e7 && !game.spec.mystery && game.spec.lines.length) {
      const { best, stops: at } = bestScreen(game);
      const ok = Math.abs(best - game.MAX_LINES) < 1e-9;
      if (!ok) failed = true;
      console.log(`  best screen ${best} at stops ${at.join(",")} (machine says ${game.MAX_LINES}) ${ok ? "ok" : "MISMATCH"}`);
    } else console.log(`  best screen ${game.MAX_LINES} (free spins ${game.FREE_MAX_LINES})`);
  }
  if (game.BUY_PRICE) {
    const n = Math.max(20000, Math.round(N / 20));
    let sum = 0;
    let squares = 0;
    for (let i = 0; i < n; i += 1) {
      const m = game.settle({ buy: true }, game.draw({ buy: true }), RTP).multiplier;
      sum += m;
      squares += m * m;
    }
    const mean = sum / n;
    const error = Math.sqrt((squares / n - mean * mean) / n);
    const ok = Math.abs((mean - RTP) / error) < 4;
    if (!ok) failed = true;
    console.log(`  bought feature at ${game.BUY_PRICE.toFixed(2)} bets: return ${mean.toFixed(4)} (± ${error.toFixed(4)}) over ${n.toLocaleString()} buys ${ok ? "ok" : "FAIL"}`);
  }
  for (let run = 0; run < RUNS; run += 1) {
    let sum = 0;
    let squares = 0;
    let hits = 0;
    let top = 0;
    for (let i = 0; i < N; i += 1) {
      const m = game.settle({}, game.draw(), RTP).multiplier;
      sum += m;
      squares += m * m;
      if (m > 0) hits += 1;
      if (m > top) top = m;
    }
    const mean = sum / N;
    const error = Math.sqrt((squares / N - mean * mean) / N);
    const z = (mean - RTP) / error;
    const ok = Math.abs(z) < 4 && top <= game.maxMultiplier({}, RTP) + 1e-9;
    if (!ok) failed = true;
    console.log(`  run ${run + 1}: return ${mean.toFixed(4)} (± ${error.toFixed(4)}, z ${z.toFixed(2)}), wins on ${((hits / N) * 100).toFixed(1)}% of spins, best ${top.toFixed(1)}x ${ok ? "ok" : "FAIL"}`);
  }
}
if (failed) {
  console.error("\nA machine is off.");
  process.exit(1);
}
console.log("\nAll machines return the RTP.");
