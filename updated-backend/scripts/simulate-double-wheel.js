// Double Wheel: plays `spins` rounds (default 1,000,000) `runs` times (default
// 5) with the game's own draw and the server's payout rounding, one ₹10 bet
// on every market each spin, and prints each market's return to player.
// Usage: node scripts/simulate-double-wheel.js [spins] [runs] [rtp]
const game = require("../src/modules/games/arcade/games/double-wheel");
const { round2 } = require("../src/services/wallet.service");

const spins = Number(process.argv[2] ?? 1_000_000);
const runs = Number(process.argv[3] ?? 5);
const rtp = Number(process.argv[4] ?? 0.93);
const STAKE = 10;

for (let run = 1; run <= runs; run += 1) {
  const paid = Object.fromEntries(game.CHOICES.map((k) => [k, 0]));
  const won = Object.fromEntries(game.CHOICES.map((k) => [k, 0]));
  const pays = Object.fromEntries(game.CHOICES.map((k) => [k, round2(STAKE * game.odds(k, rtp))]));
  let wilds = 0;
  for (let i = 0; i < spins; i += 1) {
    const draw = game.draw();
    if (draw.left === "W" && draw.right === "W") wilds += 1;
    for (const k of game.CHOICES)
      if (game.hits(k, draw)) {
        paid[k] += pays[k];
        won[k] += 1;
      }
  }
  const staked = spins * STAKE;
  const rows = game.CHOICES.map((k) => {
    const p = game.chance(k);
    const se = Math.sqrt(p * (1 - p) / spins) * game.odds(k, rtp);
    return `${(k === "diff" ? "Different" : k).padEnd(9)} pays x${(pays[k] / STAKE).toFixed(2).padEnd(6)} hit ${((won[k] / spins) * 100).toFixed(3)}% (exact ${(p * 100).toFixed(3)}%)  RTP ${((paid[k] / staked) * 100).toFixed(3)}%  (±${(196 * se).toFixed(2)}% at 95%)`;
  });
  const total = Object.values(paid).reduce((s, v) => s + v, 0) / (staked * game.CHOICES.length);
  console.log(`Run ${run}: ${spins.toLocaleString("en-IN")} spins, double Wild ${((wilds / spins) * 100).toFixed(3)}% (exact 4.000%)`);
  rows.forEach((r) => console.log(`  ${r}`));
  console.log(`  All markets together: ${(total * 100).toFixed(3)}%\n`);
}
