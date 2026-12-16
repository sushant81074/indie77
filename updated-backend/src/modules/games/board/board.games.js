const { holdLease } = require("../../../core/lease");
const ludo = require("./ludo.engine");
const rummy = require("./rummy.engine");
const teenpatti = require("./teenpatti.engine");
const clash = require("./clash.engine");
const pokersng = require("./pokersng.engine");
const callbreak = require("./callbreak.engine");
const rummytour = require("./rummytour.engine");
const carrom = require("./carrom.engine");
const pokercash = require("./pokercash.engine");
const chemmy = require("./chemmy.engine");
const bjtable = require("./blackjack.engine");
const dealerTables = require("../dealer/dealer.engine");
const snakes = require("./board.engine");
const { GAMES: CARD_GAMES } = require("./cardgames");
const { GAMES: SOLO_GAMES } = require("./solo/solo.engine");

// The multiplayer board games, and the clock that runs their timers on the
// instance holding the "board-engine" lease.
const ENGINES = { [snakes.GAME]: snakes, [ludo.GAME]: ludo, [rummy.GAME]: rummy, [teenpatti.GAME]: teenpatti, [clash.GAME]: clash, [pokersng.GAME]: pokersng, [callbreak.GAME]: callbreak, [rummytour.GAME]: rummytour, [carrom.GAME]: carrom, ...CARD_GAMES, ...SOLO_GAMES };
const engineOf = (game) => ENGINES[game];
/** A match as one of its players sees it, whichever game it is. */
const viewFor = (m, userId) => m && engineOf(m.game)?.viewFor(m, userId);

const TICK_MS = 250;
const LEASE = "board-engine";
const LEASE_TTL_MS = 6000;
const LEASE_RENEW_MS = 2000;

let leader = false;
let leaseCheckedAt = 0;
let sweeping = false;
const tick = async () => {
  if (Date.now() - leaseCheckedAt >= LEASE_RENEW_MS) {
    leaseCheckedAt = Date.now();
    leader = await holdLease(LEASE, LEASE_TTL_MS).catch(() => false);
  }
  if (!leader || sweeping) return;
  sweeping = true;
  try {
    for (const engine of Object.values(ENGINES)) await engine.sweep();
    // Poker cash tables run on their own documents, on the same clock.
    await pokercash.sweep();
    await chemmy.sweep();
    await bjtable.sweep();
    await dealerTables.sweep();
  } finally {
    sweeping = false;
  }
};
const startBoardEngine = () => setInterval(() => tick().catch((error) => console.error("Board engine failed:", error.message)), TICK_MS);

module.exports = { ENGINES, engineOf, viewFor, tick, startBoardEngine };
