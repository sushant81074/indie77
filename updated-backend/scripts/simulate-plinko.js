// Checks Plinko's return by simulation: for every board, RUNS runs of N
// drops through the real engine (crypto RNG) with the payout rounding the
// bet endpoint applies, then RUNS runs mixing boards and stakes. Each run
// must land within 4 standard errors of the board's exact return (93%), and
// each slot must be hit as often as the binomial odds say.
//
//   npm run simulate:plinko               5 runs x 1,000,000 drops per board
//   npm run simulate:plinko -- 3 200000   3 runs x 200,000
const { ROWS, RISKS, TABLES, drop, slotOdds, RTP } = require("../src/modules/games/plinko/plinko.engine");
const RUNS = Number(process.argv[2]) || 5;
const N = Number(process.argv[3]) || 1_000_000;
const STAKE = 10;
const round2 = (v) => Math.round(v * 100) / 100;
let failures = 0;
const rows = [];
const started = Date.now();
for (const r of ROWS) for (const risk of RISKS) {
  const odds = slotOdds(r), table = TABLES[r][risk];
  const mean = table.reduce((s, m, k) => s + m * odds[k], 0);
  const sd = Math.sqrt(table.reduce((s, m, k) => s + m * m * odds[k], 0) - mean * mean) / Math.sqrt(N);
  const runs = [];
  const slotHits = new Array(r + 1).fill(0);
  for (let run = 0; run < RUNS; run++) {
    let paid = 0;
    for (let i = 0; i < N; i++) { const d = drop(r, risk); paid += round2(STAKE * d.multiplier); slotHits[d.slot]++; }
    runs.push(paid / (STAKE * N));
  }
  const avg = runs.reduce((a, b) => a + b, 0) / RUNS;
  // each run within 4 standard errors of the exact return; the 5M average within 4 SE of 5M
  const worst = Math.max(...runs.map((x) => Math.abs(x - mean) / sd));
  const avgZ = Math.abs(avg - mean) / (sd / Math.sqrt(RUNS));
  // slot frequencies vs binomial (chi-square-ish max relative error on slots with >=1000 expected)
  const total = RUNS * N;
  const slotErr = Math.max(...odds.map((p, k) => (p * total >= 1000 ? Math.abs(slotHits[k] / total - p) / Math.sqrt(p * (1 - p) / total) : 0)));
  const ok = worst < 4 && avgZ < 4 && slotErr < 5;
  if (!ok) failures++;
  rows.push({ board: `${r} ${risk}`, exact: (mean * 100).toFixed(3), runs: runs.map((x) => (x * 100).toFixed(2)).join(" "), avg5M: (avg * 100).toFixed(3), "±1SE(1M)": (sd * 100).toFixed(2), worstZ: worst.toFixed(2), slotZ: slotErr.toFixed(2), ok: ok ? "PASS" : "FAIL" });
}
console.table(rows);
// Mixed: every drop on a random board, 5 runs of 1M.
const boards = ROWS.flatMap((r) => RISKS.map((k) => [r, k]));
const mixed = [];
for (let run = 0; run < RUNS; run++) {
  let staked = 0, paid = 0;
  for (let i = 0; i < N; i++) {
    const [r, k] = boards[(Math.random() * boards.length) | 0];
    const stake = 10 * (1 + ((Math.random() * 100) | 0));
    staked += stake; paid += round2(stake * drop(r, k).multiplier);
  }
  mixed.push((paid / staked) * 100);
}
console.log(`Mixed boards & stakes, ${RUNS} x ${N.toLocaleString()} drops RTP %:`, mixed.map((x) => x.toFixed(2)).join("  "), " avg", (mixed.reduce((a, b) => a + b, 0) / RUNS).toFixed(3));
console.log(`Target ${RTP * 100}% | ${rows.length} boards x ${RUNS} x ${N.toLocaleString()} drops + mixed | ${failures ? failures + " FAIL" : "all PASS"} | ${((Date.now() - started) / 1000).toFixed(0)}s`);
process.exit(failures ? 1 : 0);
