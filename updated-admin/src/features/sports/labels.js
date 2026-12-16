// Wording for a market's state, the same as the player app uses.

const REASONS = {
  FEED_DOWN: "Feed disconnected",
  FIXTURE_OFF: "Match switched off",
  MARKET_OFF: "Switched off",
  WITHDRAWN: "No longer offered",
  FIXTURE_OVER: "Match over",
  BALL_RUNNING: "Ball in play",
  WICKET: "Wicket",
  GOAL: "Goal",
  VAR: "Video review",
  STOPPAGE: "Play stopped",
  INTERRUPTION: "Play interrupted",
  TRADER: "Suspended by the trader",
  INNINGS_BREAK: "Innings break",
  HALF_TIME: "Half-time",
  BREAK: "Break",
  FULL_TIME: "Full-time",
  TIMEOUT: "Time-out",
  REMOVED: "No longer offered",
  INACTIVE: "Not active",
  SUSPEND: "Suspended",
  FEED: "Prices are reconnecting",
  NO_PRICES: "No prices right now",
  BAD_RATE: "A rate we do not trust",
  HIDDEN: "Hidden by the source",
};
export const reasonText = (reason) => REASONS[reason] ?? (reason ? String(reason).replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : null);

/** "Winner: India", "Result: 47" or "Void" once a market has its result. */
export const resultText = (market) => {
  const result = market.result;
  if (!result) return null;
  return result.kind === "WINNER" ? `Winner: ${result.name}` : result.kind === "LINE" ? `Result: ${result.value}` : "Void — stakes returned";
};

// A ball being bowled suspends a market for a couple of seconds, over and over: its prices just
// stay on screen. Every other state is written across the prices.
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

/** The status to show across a market's prices, or null while the prices stand as they are. */
export const marketFlag = (market) => {
  if (market.status === "OPEN") return null;
  if (market.status !== "SUSPENDED") return FLAGS[market.status] ?? FLAGS.SUSPENDED;
  if (MOMENTARY.has(market.reason)) return null;
  return INTERVALS.has(market.reason) ? FLAGS.INTERVAL : FLAGS.SUSPENDED;
};
