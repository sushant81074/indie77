// The lobby's "Most popular" row: how often each game is opened, kept as a
// scored list in the cache (a Redis sorted set). Nothing here touches the
// database, and losing the list only resets the ranking.
const { addScore, topScores } = require("../../../core/redis");
const { GAMES } = require("./game-switch");

const KEY = "popular_games";
const KNOWN = new Set(GAMES.map((game) => game.key));
// Reopening a game (a refresh, the back button) within this time is the same visit.
const SAME_VISIT_MS = 60 * 1000;
const MAX_REMEMBERED = 20000;
const lastVisit = new Map(); // "user:game" -> time

/** Counts a player opening a game. Returns false for a game this server does not have. */
const visit = async (userId, game) => {
  if (!KNOWN.has(game)) return false;
  const who = `${userId}:${game}`;
  const now = Date.now();
  if (now - (lastVisit.get(who) ?? 0) < SAME_VISIT_MS) return true;
  if (lastVisit.size >= MAX_REMEMBERED) lastVisit.clear();
  lastVisit.set(who, now);
  await addScore(KEY, game, 1);
  return true;
};

/** The most opened games, most popular first: `[{ game, visits }]`. */
const top = async (count = 12) => (await topScores(KEY, count)).filter((row) => KNOWN.has(row.member)).map((row) => ({ game: row.member, visits: row.score }));

module.exports = { visit, top };
