// Banker's Deal maths. Twelve cases hold these base values (they average
// exactly 1). One case, picked at random, is the featured case everyone
// plays; the other eleven open in a random order: 4, then 3, then 2, with
// the banker's offer after each stage, then the last two and the featured
// case.
//
// Keeping to the end pays rtp x the featured value. The featured case is
// equally likely to be any case still closed, so keeping is worth
// rtp x the average of the closed cases at every moment, and that is
// exactly the banker's offer. Taking or refusing an offer never changes
// the expected return: every player gets exactly `rtp`, whatever they do.
const random = require("../../../core/random");

const CASES = [0.05, 0.1, 0.15, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75, 1, 3, 5];
const STAGES = [4, 3, 2];
const LEAD_MS = 1200; // after betting closes, before the first case
const OPEN_MS = 1300; // each case opening
const OFFER_MS = 9000; // each offer window
const FEATURED_MS = 2600; // the featured case's reveal

/** The fixed schedule from the start: when each case opens and each offer runs. */
const PLAN = (() => {
  const opens = []; // opens[n] = ms when the n-th case in `order` is open
  const offers = []; // { stage, from, to, opened }
  let t = LEAD_MS;
  let opened = 0;
  STAGES.forEach((count, stage) => {
    for (let i = 0; i < count; i += 1) {
      t += OPEN_MS;
      opens.push(t);
      opened += 1;
    }
    offers.push({ stage, from: t, to: t + OFFER_MS, opened });
    t += OFFER_MS;
  });
  while (opened < CASES.length - 1) {
    t += OPEN_MS;
    opens.push(t);
    opened += 1;
  }
  t += FEATURED_MS;
  return { opens, offers, total: t };
})();

const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** A new layout: the values shuffled into the cases and the opening order. */
const newLayout = (forcedValue = null) => {
  const values = [...CASES];
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [values[i], values[j]] = [values[j], values[i]];
  }
  let featured = random.integer(0, CASES.length - 1);
  if (forcedValue != null) featured = values.indexOf(forcedValue);
  const order = values.map((_, i) => i).filter((i) => i !== featured);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { values, featured, order };
};

/** The offer (times the stake) once `opened` cases of `order` are open. */
const offerFor = (layout, opened, rtp) => {
  const open = new Set(layout.order.slice(0, opened));
  const closed = layout.values.filter((_, i) => !open.has(i));
  return rtp * average(closed);
};

/** Where a round is `elapsed` ms after its start: cases open, offer running, done. */
const progress = (elapsed) => {
  const opened = PLAN.opens.filter((at) => at <= elapsed).length;
  const offer = PLAN.offers.find((o) => elapsed >= o.from && elapsed < o.to) ?? null;
  return { opened, offer, done: elapsed >= PLAN.total };
};

module.exports = { CASES, STAGES, LEAD_MS, OPEN_MS, OFFER_MS, FEATURED_MS, PLAN, average, newLayout, offerFor, progress };
