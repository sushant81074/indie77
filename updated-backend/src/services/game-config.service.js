const GameConfig = require("../models/game-config.model");

// Settings of the platform's own games (crash games, Lines, Hi-Lo), one
// document per key, created with the model's defaults on first use and
// cached for a moment (admin changes call `forgetConfig`).
const TTL_MS = 2000;
const cache = new Map();

// `defaults` override the model's defaults when the document is first made.
const configOf = async (key, { fresh = false, defaults = {} } = {}) => {
  const cached = cache.get(key);
  if (!fresh && cached && Date.now() - cached.at < TTL_MS) return cached.value;
  const value = await GameConfig.findOneAndUpdate({ key }, { $setOnInsert: { key, ...defaults } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
  cache.set(key, { at: Date.now(), value });
  return value;
};

const forgetConfig = (key) => cache.delete(key);

/**
 * Applies an admin's changes `{ enabled, rtp, min_bet, max_bet, max_win }`
 * (plus any `extra` numeric fields with their [min, max]); returns
 * `{ error }` or `{ data }`.
 */
const updateConfig = async (key, body, extra = {}) => {
  const changes = {};
  if (typeof body.enabled === "boolean") changes.enabled = body.enabled;
  if (body.rtp !== undefined) {
    if (!(Number(body.rtp) >= 0.5 && Number(body.rtp) <= 0.99)) return { error: "RTP must be between 50% and 99%." };
    changes.rtp = Number(body.rtp);
  }
  for (const field of ["min_bet", "max_bet", "max_win"]) {
    if (body[field] === undefined) continue;
    if (!(Number(body[field]) > 0)) return { error: `${field} must be above 0.` };
    changes[field] = Number(body[field]);
  }
  for (const [field, [min, max]] of Object.entries(extra)) {
    if (body[field] === undefined) continue;
    if (!(Number(body[field]) >= min && Number(body[field]) <= max)) return { error: `${field} must be ${min} to ${max}.` };
    changes[field] = Number(body[field]);
  }
  const current = await configOf(key, { fresh: true });
  const turningOff = changes.enabled === false && current.enabled !== false;
  if ((changes.min_bet ?? current.min_bet) > (changes.max_bet ?? current.max_bet)) return { error: "Minimum bet is above the maximum." };
  const data = await GameConfig.findOneAndUpdate({ key }, { $set: changes }, { new: true }).lean();
  forgetConfig(key);
  // Closing a game from its settings is the same as its off switch: open bets are refunded.
  if (turningOff) await require("../modules/games/shared/game-switch").refundForConfig(key);
  return { data };
};

module.exports = { configOf, forgetConfig, updateConfig };
