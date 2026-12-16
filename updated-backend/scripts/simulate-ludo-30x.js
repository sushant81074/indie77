// Simulates Ludo 30x games with several cash-out strategies and prints the
// return of each (every one should come out at the configured RTP). Uses
// Math.random for speed; the game itself rolls with the secure RNG.
//   node scripts/simulate-ludo-30x.js [games=1000000] [rtp=0.93]
const g = require("../src/modules/games/arcade/games/ludo-30x");

const games = Number(process.argv[2] || 1_000_000);
const rtp = Number(process.argv[3] || 0.93);
const strategies = {
  "cash out after 1 roll": (s, n) => n >= 1,
  "cash out after 4 rolls": (s, n) => n >= 4,
  "cash out at 3x or more": (s) => g.multiplierAt(s, rtp) >= 3,
  "cash out at 10x or more": (s) => g.multiplierAt(s, rtp) >= 10,
  "ride to the 30x centre": () => false,
};
console.log(`Ludo 30x · ${games.toLocaleString()} games per strategy · RTP ${rtp}`);
for (const [name, stop] of Object.entries(strategies)) {
  let paid = 0;
  let homes = 0;
  for (let i = 0; i < games; i += 1) {
    let s = 0;
    let n = 0;
    for (;;) {
      const t = g.reach(s, 1 + Math.floor(Math.random() * 6));
      n += 1;
      if (g.isBomb(t)) break;
      s = t;
      if (s === g.CENTRE) homes += 1;
      if (s === g.CENTRE || stop(s, n)) {
        paid += g.multiplierAt(s, rtp);
        break;
      }
    }
  }
  console.log(`${name.padEnd(26)} return ${((paid / games) * 100).toFixed(3)}%   reached 30x ${((homes / games) * 100).toFixed(2)}%`);
}
