// Exact maths shared by the arcade games.

/** n choose k as a Number (exact up to 2^53, plenty here). */
const choose = (n, k) => {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 1; i <= Math.min(k, n - k); i += 1) result = (result * (n - i + 1)) / i;
  return Math.round(result);
};

/**
 * A paytable whose expected return is exactly `rtp`: each winning tier gets
 * a share of the return in proportion to its `weight`, paid as
 * share / chance. A tier that would pay more than `cap` is held at the cap
 * and its excess spread over the others (still exactly `rtp` overall).
 * `tiers`: [{ key, p, weight }] -> { key: multiplier }.
 */
const paytable = (tiers, rtp, cap = Infinity) => {
  const capped = new Set();
  for (;;) {
    const free = tiers.filter((t) => !capped.has(t.key));
    const left = rtp - tiers.filter((t) => capped.has(t.key)).reduce((s, t) => s + t.p * cap, 0);
    const weight = free.reduce((s, t) => s + t.weight, 0);
    const pays = Object.fromEntries(tiers.map((t) => [t.key, capped.has(t.key) ? cap : (left * (t.weight / weight)) / t.p]));
    const over = free.find((t) => pays[t.key] > cap);
    if (!over) return pays;
    capped.add(over.key);
  }
};

/** Expected return of a paytable: sum of chance x multiplier. */
const expected = (tiers, pays) => tiers.reduce((s, t) => s + t.p * pays[t.key], 0);

module.exports = { choose, paytable, expected };
