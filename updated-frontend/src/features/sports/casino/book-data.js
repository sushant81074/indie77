import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { SPORT_ORDER, inSport } from "../labels";
import { outcomesOf } from "../parts";

// What the casino sportsbooks' list shows (read from the address) and how dates read.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const two = (n) => String(n).padStart(2, "0");
export const clock = (iso) => {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
/** "Today", "Tomorrow" or "10 December". */
export const dayLabel = (iso) => {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return "Today";
  if (sameDay(d, new Date(now.getTime() + 86400000))) return "Tomorrow";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const longDate = (iso) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { weekday: "long" })}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${clock(iso)}`;
};

/** The views of the list: top events (everything, in play first), upcoming, live. */
export const VIEWS = [
  { key: "top", label: "Top Events" },
  { key: "upcoming", label: "Upcoming" },
  { key: "inplay", label: "Live" },
];
export const WINDOWS = [
  { key: "", label: "All" },
  { key: "6", label: "6H" },
  { key: "12", label: "12H" },
  { key: "24", label: "24H" },
  { key: "48", label: "48H" },
];

const rank = (sport) => (SPORT_ORDER.includes(sport) ? SPORT_ORDER.indexOf(sport) : SPORT_ORDER.length);

/**
 * What the list shows, read from the address (`?view=inplay&sport=CRICKET&comp=…&h=24`), so the
 * menus can open exactly that and the back button returns to it.
 */
export function useBookFilters(fixtures) {
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.key === params.get("view"))?.key ?? "top";
  const sport = params.get("sport");
  const comp = params.get("comp");
  const hours = params.get("h") ?? "";
  const set = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value == null || value === "" || (key === "view" && value === "top")) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  };
  return useMemo(() => {
    const now = Date.now();
    const timed = (fixtures ?? []).filter((f) => {
      if (view === "inplay" && !f.inPlay) return false;
      if (view === "upcoming" && f.inPlay) return false;
      if (hours && !f.inPlay && new Date(f.startTime).getTime() - now > Number(hours) * 3600000) return false;
      return true;
    });
    const sportCounts = {};
    for (const f of timed) sportCounts[f.sport] = (sportCounts[f.sport] ?? 0) + 1;
    const sports = Object.keys(sportCounts).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
    const open = sport && sportCounts[sport] ? sport : sports[0] ?? null;
    const compCounts = new Map();
    for (const f of timed) {
      const key = `${f.sport}|${f.competition ?? ""}`;
      const known = compCounts.get(key) ?? { sport: f.sport, name: f.competition || "Other", key, count: 0 };
      known.count += 1;
      compCounts.set(key, known);
    }
    const comps = [...compCounts.values()].sort((a, b) => b.count - a.count);
    const shown = timed.filter((f) => (comp ? `${f.sport}|${f.competition ?? ""}` === comp : !open || inSport(f, open))).sort((a, b) => Number(b.inPlay) - Number(a.inPlay) || new Date(a.startTime) - new Date(b.startTime));
    /** The shown matches by competition, each with its matches by day. */
    const leagues = [];
    for (const f of shown) {
      const name = f.competition || "Other";
      let league = leagues.find((l) => l.name === name && l.sport === f.sport);
      if (!league) leagues.push((league = { name, sport: f.sport, matches: [] }));
      league.matches.push(f);
    }
    return { loading: !fixtures, view, sport: open, comp, hours, set, sports, sportCounts, comps, shown, leagues, total: timed.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `set` is rebuilt from params each time
  }, [fixtures, view, sport, comp, hours, params]);
}

/** The matches of a league by day ("Today", "10 December"), in play first under "Live". */
export const byDay = (matches) => {
  const days = [];
  for (const f of matches) {
    const label = f.inPlay ? "Live" : dayLabel(f.startTime);
    let day = days.find((d) => d.label === label);
    if (!day) days.push((day = { label, matches: [] }));
    day.matches.push(f);
  }
  return days;
};

/** Whether a match's main market has a draw (1 X 2) or not (1 2). */
export const hasDraw = (fixture) => Boolean(outcomesOf(fixture)[1][1]);
