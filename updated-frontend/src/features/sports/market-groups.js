// How a match's markets are laid out: the main markets one card each, in a fixed order,
// then every fancy market (yes/no lines, and the back-only multi-runner ones) in one panel with a tab per kind of fancy,
// the way exchange panels show them. Types come from the odds feed: the odds server's own
// (MATCH_ODDS, SESSION_RUNS…) and zplay's groups (BOOKMAKER, FANCY_SESSION…).

const MAIN_ORDER = ["MATCH_ODDS", "WHO_WILL_WIN", "BOOKMAKER", "TOSS", "TIED_MATCH", "EXCHANGE", "PREMIUM"];

const FANCY_TABS = {
  FANCY_SESSION: "Session",
  SESSION_RUNS: "Session",
  FANCY_OVER: "Over by over",
  OVER_RUNS: "Over by over",
  FANCY_BALL: "Ball by ball",
  FANCY_FOW: "Fall of wicket",
  FANCY_LINE: "Line",
  FANCY_TOTAL: "Total advance",
  FANCY_ODD_EVEN: "Odd even",
  FANCY_METER: "Meter",
  FANCY_KHADO: "Khado",
  FANCY_OTHER: "Other",
  // Back-only fancy with named runners: "lottery" 0–9, "total run odd" Yes/No.
  FANCY_MULTI: "Lottery & odd",
};
const TAB_ORDER = [...new Set(Object.values(FANCY_TABS))];

const isFancy = (market) => market.kind === "LINE" || market.type in FANCY_TABS;
const tabOf = (market) => FANCY_TABS[market.type] ?? "Other";
const mainRank = (market) => {
  const i = MAIN_ORDER.indexOf(market.type);
  return i === -1 ? MAIN_ORDER.length : i;
};

/** Football's goal markets go up the goals (0.5, 1.5, 2.5…), ahead of the other extras; the feed lists them in any order. */
const goalLine = (market) => {
  const line = market.type === "EXCHANGE" && /^over\/under ([\d.]+) goals$/i.exec(market.name.trim());
  return line ? Number(line[1]) : 1000;
};

/** A market that can still take bets, now or after a pause. */
const isRunning = (market) => market.status === "OPEN" || market.status === "SUSPENDED";

/**
 * Finished markets leave the page, as on every exchange: a match closes hundreds of them
 * (each over, each ball) and they would bury the open ones. Their results are on the player's
 * bets. Once nothing is left running, the main markets stay up with their results.
 */
const onShow = (markets) => {
  const running = markets.filter(isRunning);
  return running.length > 0 ? running : markets.filter((m) => !isFancy(m));
};

/** { main: markets shown as cards, fancy: [{ tab, markets }] in tab order }. The feed's own order is kept within each. */
export function layoutMarkets(all) {
  const markets = onShow(all);
  const main = markets
    .filter((m) => !isFancy(m))
    .map((m, i) => [m, i])
    .sort(([a, i], [b, j]) => mainRank(a) - mainRank(b) || goalLine(a) - goalLine(b) || i - j)
    .map(([m]) => m);
  const tabs = new Map();
  for (const m of markets) {
    if (!isFancy(m)) continue;
    const tab = tabOf(m);
    if (!tabs.has(tab)) tabs.set(tab, []);
    tabs.get(tab).push(m);
  }
  const fancy = [...tabs.entries()].sort(([a], [b]) => TAB_ORDER.indexOf(a) - TAB_ORDER.indexOf(b)).map(([tab, list]) => ({ tab, markets: list }));
  return { main, fancy };
}
