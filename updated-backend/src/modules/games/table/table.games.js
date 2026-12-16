// The lobby card tables. Each game module deals a round, settles each bet
// as win / push (stake back) / half (half back) / lose, and gives the exact
// probability of each. Payouts come from those: a bet pays
// (rtp - P(push) - P(half) / 2) / P(win) times the stake on a win, so every
// bet returns exactly `rtp` on average.
const TABLE_GAMES = {
  andarbahar: require("./games/andar-bahar"),
  teenpatti: require("./games/teen-patti"),
  dtl: require("./games/dragon-tiger-lion"),
  dragontiger: require("./games/dragon-tiger"),
  baccarat: require("./games/baccarat"),
  baccaratlive: require("./games/baccarat-live"),
  blackjack: require("./games/blackjack"),
  lucky7: require("./games/lucky-seven"),
  muflis: require("./games/teen-patti-muflis"),
  aaa: require("./games/amar-akbar-anthony"),
  updown7: require("./games/seven-up-down"),
  redblack: require("./games/red-black"),
  findthestone: require("./games/find-the-stone"),
  goalpenalty: require("./games/goal-penalty"),
  spinstrike: require("./games/spin-strike"),
  doubleroll: require("./games/double-roll"),
  battlecricket: require("./games/battle-cricket"),
  bozo: require("./games/bozo-brasileiro"),
  magicdice: require("./games/magic-dice"),
  rps: require("./games/rock-paper-scissors"),
  luckyball: require("./games/lucky-ball"),
  nonstopmatch: require("./games/non-stop-match"),
  colorspin: require("./games/color-spin"),
  bigsmall: require("./games/big-small"),
  cricketwheel: require("./games/cricket-wheel"),
  fishprawncrab: require("./games/fish-prawn-crab"),
  pokerking: require("./games/poker-king"),
  dreamwheel: require("./games/dream-wheel"),
  speedloto: require("./games/speed-loto"),
  sevenupdown: require("./games/seven-up-down-dice"),
  ...Object.fromEntries(require("./games/timed-lotteries").ROOMS.map((room) => [room.key, room])),
};

const oddsCache = new Map();
/** What a win pays on each bet (times the stake) at this RTP. */
const oddsFor = (key, rtp) => {
  const cacheKey = `${key}|${rtp}`;
  if (!oddsCache.has(cacheKey)) {
    const game = TABLE_GAMES[key];
    // Tables with fixed payouts (Baccarat Live) pay them whatever the RTP setting.
    if (game.fixedOdds) {
      oddsCache.set(cacheKey, { ...game.fixedOdds });
      return oddsCache.get(cacheKey);
    }
    const probabilities = game.probabilities();
    // Games with tiered wins (Bozó's white row) state each bet's chance directly.
    oddsCache.set(
      cacheKey,
      Object.fromEntries(Object.entries(probabilities).map(([bet, p]) => [bet, game.chanceOf ? rtp / game.chanceOf(bet) : (rtp - p.push - p.half / 2) / p.win])),
    );
  }
  return oddsCache.get(cacheKey);
};

/** Whether `betKey` is a bet on this table (Quick 3D accepts any ticket of its forms). */
const isBet = (key, betKey) => {
  const game = TABLE_GAMES[key];
  return game.validBet ? game.validBet(betKey) : game.bets.some((b) => b.key === betKey);
};
/** What a win on `betKey` pays (times the stake). */
const oddsOf = (key, betKey, rtp) => {
  const game = TABLE_GAMES[key];
  if (game.fixedOdds) return game.fixedOdds[betKey];
  return game.chanceOf ? rtp / game.chanceOf(betKey) : oddsFor(key, rtp)[betKey];
};

/** The most a win on `betKey` can pay, times its odds (Bozó's three-match white bet pays double). */
const maxFactorOf = (key, betKey) => TABLE_GAMES[key].maxFactor?.(betKey) ?? 1;

/** Payout for a settled bet: stake times the win odds, the stake back, half of it, or nothing. */
const returnMultiplier = (outcome, odds) => (outcome === "win" ? odds : outcome === "push" ? 1 : outcome === "half" ? 0.5 : 0);

/** A round's deal, forced to the admin's chosen main result if any. */
const dealFor = (key, forced) => {
  const game = TABLE_GAMES[key];
  const outcome = forced && game.outcomes.find((o) => o.key === forced);
  for (let i = 0; i < 2_000_000; i += 1) {
    const result = game.deal();
    if (!outcome || outcome.test(result)) return result;
  }
  throw new Error(`No ${forced} deal found for ${key}`);
};

module.exports = { TABLE_GAMES, oddsFor, oddsOf, isBet, maxFactorOf, returnMultiplier, dealFor };
