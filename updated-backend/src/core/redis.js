const asyncRedis = require("async-redis");

const config = require("../config/env");

// Lazily created so code paths that never touch Redis don't need it.
let client;

const getClient = () => {
  if (!client) client = asyncRedis.createClient(config.redis);
  return client;
};

const setKey = (key, value) => getClient().set(key, value);
const getKey = (key) => getClient().get(key);


// A scored list (a Redis sorted set): add to a member's score, read the highest scores.
const addScore = async (key, member, by = 1) => Number(await getClient().zincrby(key, by, member));
const topScores = async (key, count) => {
  const flat = await getClient().zrevrange(key, 0, count - 1, "WITHSCORES");
  const rows = [];
  for (let i = 0; i < flat.length; i += 2) rows.push({ member: flat[i], score: Number(flat[i + 1]) });
  return rows;
};

module.exports = { setKey, getKey, addScore, topScores };
