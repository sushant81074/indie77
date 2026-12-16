// Wording shared by the sports screens.

const SPORT_NAMES = { CRICKET: "Cricket", VCRICKET: "Virtual Cricket", FOOTBALL: "Football", HOCKEY: "Hockey", BASKETBALL: "Basketball", TENNIS: "Tennis" };
/** The sports in the order they are listed everywhere; a sport not named here follows them. */
export const SPORT_ORDER = Object.keys(SPORT_NAMES);
/** A match is listed under a sport's tab or filter: its own sport, and Cricket also lists Virtual Cricket. */
export const inSport = (fixture, code) => fixture?.sport === code || (code === "CRICKET" && fixture?.sport === "VCRICKET");
export const sportName = (code) => SPORT_NAMES[code] ?? String(code ?? "").toLowerCase().replace(/^./, (c) => c.toUpperCase());

const REASONS = {
  FEED_DOWN: "Prices are reconnecting",
  FIXTURE_OFF: "Betting is paused",
  MARKET_OFF: "Betting is paused",
  WITHDRAWN: "No longer offered",
  FIXTURE_OVER: "Match over",
  BALL_RUNNING: "Ball in play",
  WICKET: "Wicket",
  GOAL: "Goal",
  VAR: "Video review",
  STOPPAGE: "Play stopped",
  INTERRUPTION: "Play interrupted",
  TRADER: "Suspended",
  INNINGS_BREAK: "Innings break",
  HALF_TIME: "Half-time",
  BREAK: "Break",
  FULL_TIME: "Full-time",
  TIMEOUT: "Time-out",
  REMOVED: "No longer offered",
  BALL_DUE: "Next ball coming",
  INACTIVE: "Betting is paused",
  // Live sports (zplay): its own word for a paused market (every ball, and any other stop), and the odds server's.
  SUSPEND: "Suspended",
  SUSPENDED: "Suspended",
  FEED: "Prices are reconnecting",
  NO_PRICES: "No prices right now",
  BAD_RATE: "Suspended",
  HIDDEN: "Suspended",
};
export const reasonText = (reason) => REASONS[reason] ?? (reason ? String(reason).replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : "Suspended");

// A ball being bowled suspends a market for a couple of seconds, over and over. Its prices just
// stay on screen (the sportsbook still takes no bet until the ball is done); every other state
// is shown across the prices, the way exchange panels do.
const MOMENTARY = new Set(["BALL_RUNNING"]);
const INTERVALS = new Set(["INNINGS_BREAK", "HALF_TIME", "BREAK", "FULL_TIME", "ET_HALF_TIME", "ET_FULL_TIME", "TIMEOUT", "STRATEGIC_TIMEOUT", "DRINKS", "LUNCH", "TEA", "STUMPS"]);
const FLAGS = {
  // Light tones on the dark theme, deeper ones on the light "saffron" theme.
  SUSPENDED: { label: "Suspended", tone: "text-rose-300 saffron:text-[#bd1828]" },
  INTERVAL: { label: "Interval", tone: "text-amber-300 saffron:text-exch-slate" },
  CLOSED: { label: "Closed", tone: "text-muted-foreground" },
  SETTLED: { label: "Result declared", tone: "text-emerald-300 saffron:text-success" },
  VOID: { label: "Void", tone: "text-muted-foreground" },
};

/** The status to show across a market's back and lay prices, or null while the prices stand as they are. */
export const marketFlag = (market) => {
  if (!market || market.status === "OPEN") return null;
  if (market.status !== "SUSPENDED") return FLAGS[market.status] ?? FLAGS.SUSPENDED;
  if (MOMENTARY.has(market.reason)) return null;
  return INTERVALS.has(market.reason) ? FLAGS.INTERVAL : FLAGS.SUSPENDED;
};

/** Decimal prices always show two places: 2.7 reads as 2.70. */
export const priceText = (price) => Number(price).toFixed(2);

/** The amount waiting at a price, as exchanges write it: 303, 2.5k, 14840.2k. Undefined when the market has none. */
export const sizeText = (size) => (size ? (size >= 1000 ? `${+(size / 1000).toFixed(1)}k` : String(size)) : undefined);

/** The stakes a market takes, as exchanges head it: "Min : 100 || Max : 10k". `stake` is { min, max }, this client's own limits. */
export const stakeRangeText = (stake) => (stake ? `Min : ${sizeText(stake.min)} || Max : ${sizeText(stake.max)}` : null);

export const termsText = (bet) => (bet.kind === "RUNNERS" ? `@ ${priceText(bet.price)}` : `${bet.line} @ ${bet.rate}`);

/** Whether a match carries a score: a match from zplay has none, only its state ("In play"). */
export const hasScore = (scoreboard) => Boolean(scoreboard && (scoreboard.home || scoreboard.away));

/** "1 - 0" for a single score; a score in parts (tennis sets "6 0" and "1 0") reads set by set: "6-1, 0-0". */
export const scoreText = (scoreboard) => {
  if (!hasScore(scoreboard)) return null;
  // Only a row of plain numbers is a score in parts; "193/2 (20.0)" is one cricket score.
  const parts = (text) => (/^\d+( \d+)+$/.test(String(text ?? "")) ? String(text).split(" ") : null);
  const home = parts(scoreboard.home);
  const away = parts(scoreboard.away);
  return home && away && home.length === away.length ? home.map((part, i) => `${part}-${away[i]}`).join(", ") : `${scoreboard.home || "–"} - ${scoreboard.away || "–"}`;
};

export const startText = (iso) => new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

// A market is suspended for a moment many times a match: every ball in cricket, every goal,
// every break in play. Its last prices stay on screen through those (no bet is taken until it
// reopens, and the new prices replace them the instant they arrive). When betting is stopped for
// any other reason — the feed is down, an operator or trader switched it off — no price is shown.
const NO_PRICES = ["FEED_DOWN", "FEED", "BAD_RATE", "FIXTURE_OFF", "MARKET_OFF", "WITHDRAWN", "FIXTURE_OVER", "INACTIVE", "TRADER", "REMOVED"];

/** `next` as it should be shown, given the copy on screen: a market paused by the play keeps its last prices (`held`). */
export const holdPrices = (previous, next) => {
  if (!previous || !next || next.status !== "SUSPENDED" || NO_PRICES.includes(next.reason)) return next;
  const before = new Map((previous.selections ?? []).map((s) => [s.id, s]));
  return {
    ...next,
    held: true,
    selections: next.selections.map((s) => ({ ...s, back: s.back ?? before.get(s.id)?.back ?? null, lay: s.lay ?? before.get(s.id)?.lay ?? null })),
    line: next.line ?? previous.line ?? null,
  };
};

/** Prices are on screen: the market is open, or paused by the play with its last prices held. */
export const showsPrices = (market) => Boolean(market) && (market.status === "OPEN" || market.held === true);
