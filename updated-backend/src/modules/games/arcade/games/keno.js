const random = require("../../../../core/random");
const { choose } = require("../exact");

// Keno: pick 1 to 10 numbers from 1-36; 10 are drawn. Matching h of k picks
// has chance C(k,h) C(36-k,10-h) / C(36,10). Each pick size has its own
// paytable: the prizes rise geometrically from the fewest winning hits to
// 10 x k for all k (x100 for ten of ten), with the ratio solved so the
// expected return is exactly rtp, and every prize at least the stake back.
// One and two picks have a single prize (all of them).
const POOL = 36;
const DRAWN = 10;
const MAX_PICKS = 10;

const hitChance = (k, h) => (choose(k, h) * choose(POOL - k, DRAWN - h)) / choose(POOL, DRAWN);

const build = (k, rtp) => {
  if (k <= 2) return { [k]: rtp / hitChance(k, k) };
  const top = 10 * k;
  for (let from = 1; from < k; from += 1) {
    const ev = (r) => {
      let s = 0;
      for (let h = from; h <= k; h += 1) s += hitChance(k, h) * top * r ** (h - k);
      return s;
    };
    if (ev(1.05) < rtp) continue;
    let lo = 1.05;
    let hi = 1e4;
    for (let i = 0; i < 200; i += 1) {
      const mid = Math.sqrt(lo * hi);
      if (ev(mid) > rtp) lo = mid;
      else hi = mid;
    }
    const pays = {};
    for (let h = from; h <= k; h += 1) pays[h] = top * lo ** (h - k);
    // Exact: scale away the bisection's last rounding.
    const scale = rtp / Object.entries(pays).reduce((s, [h, m]) => s + hitChance(k, Number(h)) * m, 0);
    for (const h of Object.keys(pays)) pays[h] *= scale;
    if (Object.values(pays).every((m) => m >= 1)) return pays;
  }
  return { [k]: rtp / hitChance(k, k) };
};

const cache = new Map();
/** { hits: multiplier } for k picks at this RTP. */
const paysFor = (k, rtp) => {
  const id = `${k}|${rtp}`;
  if (!cache.has(id)) cache.set(id, build(k, rtp));
  return cache.get(id);
};

const validate = (body) => {
  const picks = Array.isArray(body.picks) ? body.picks.map(Number) : [];
  if (picks.length < 1 || picks.length > MAX_PICKS) return { error: `Pick 1 to ${MAX_PICKS} numbers.` };
  if (picks.some((n) => !Number.isInteger(n) || n < 1 || n > POOL) || new Set(picks).size !== picks.length)
    return { error: `Numbers must be different, from 1 to ${POOL}.` };
  return { params: { picks: [...picks].sort((a, b) => a - b) } };
};

const draw = () => {
  const balls = Array.from({ length: POOL }, (_, i) => i + 1);
  for (let i = balls.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [balls[i], balls[j]] = [balls[j], balls[i]];
  }
  return { drawn: balls.slice(0, DRAWN) };
};

const settle = (params, result, rtp) => {
  const hits = params.picks.filter((n) => result.drawn.includes(n)).length;
  return { hits, multiplier: paysFor(params.picks.length, rtp)[hits] ?? 0 };
};

module.exports = {
  key: "keno",
  name: "Keno",
  kind: "single",
  info: (rtp) => ({
    pool: POOL,
    drawn: DRAWN,
    max_picks: MAX_PICKS,
    paytables: Object.fromEntries(Array.from({ length: MAX_PICKS }, (_, i) => [i + 1, paysFor(i + 1, rtp)])),
  }),
  validate,
  maxMultiplier: (params, rtp) => Math.max(...Object.values(paysFor(params.picks.length, rtp))),
  draw,
  settle,
  expectedReturn: (k, rtp) => Object.entries(paysFor(k, rtp)).reduce((s, [h, m]) => s + hitChance(k, Number(h)) * m, 0),
  hitChance,
  paysFor,
  POOL,
  DRAWN,
};
