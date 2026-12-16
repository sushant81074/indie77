// An in-process stand-in for src/core/redis.js, for the local test server and
// the tests: the same four functions, kept in memory (lost on restart).
const createMemoryRedis = (strings = new Map()) => {
  const sets = new Map(); // key -> Map(member -> score)
  return {
    setKey: async (key, value) => strings.set(key, String(value)),
    getKey: async (key) => (strings.has(key) ? strings.get(key) : null),
    addScore: async (key, member, by = 1) => {
      if (!sets.has(key)) sets.set(key, new Map());
      const next = (sets.get(key).get(member) ?? 0) + by;
      sets.get(key).set(member, next);
      return next;
    },
    topScores: async (key, count) =>
      [...(sets.get(key) ?? [])]
        .map(([member, score]) => ({ member, score }))
        .sort((a, b) => b.score - a.score || (a.member < b.member ? 1 : -1))
        .slice(0, count),
  };
};

module.exports = { createMemoryRedis };
