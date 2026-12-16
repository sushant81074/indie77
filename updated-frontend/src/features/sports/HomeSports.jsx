import { useState } from "react";
import { ChevronRight, Crown, Radio, Trophy } from "lucide-react";
import { Link } from "react-router-dom";

import { useExchange } from "@/config/brand";
import { exchangeSportName, sportTabCodes } from "@/config/exchange-nav";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Skeleton } from "@/ui/skeleton";

import { MatchList, MatchTable } from "./MatchList";
import { SPORT_ORDER, sportName, inSport } from "./labels";
import { useLobby, useSportsStatus } from "./use-sports";

const PER_SPORT = 3;

/**
 * The dashboard's live sports data: every listed match for a signed-in player
 * (`fixtures` is null while loading), nothing for a visitor, and `off` when
 * this server has no sports at all.
 */
export function useHomeSports() {
  const isAuthenticated = useIsAuthenticated();
  const { fixtures } = useLobby(isAuthenticated);
  const status = useSportsStatus();
  return { isAuthenticated, fixtures, off: isAuthenticated && status === "off" };
}

const Chip = ({ to, icon: Icon, count, strong, children }) => (
  <Link
    to={to}
    className={cn(
      "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
      strong ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90" : "border-border bg-card/70 hover:border-primary/40 hover:text-primary",
    )}
  >
    {Icon && <Icon className="size-4" />}
    {children}
    {count != null && <span className={cn("tabular-nums", strong ? "opacity-80" : "text-muted-foreground")}>{count}</span>}
  </Link>
);

/** The first line of the dashboard: in-play, fantasy, then each sport with how many matches it has. */
export function SportChips({ sports }) {
  if (sports.off) return null;
  const { isAuthenticated, fixtures } = sports;
  const to = (path) => (isAuthenticated ? path : "/login");
  const count = (test) => (fixtures ? fixtures.filter(test).length : null);
  const codes = [...new Set([...SPORT_ORDER, ...(fixtures ?? []).map((f) => f.sport)])];
  return (
    <nav aria-label="Sports" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:-mx-8 lg:px-8">
      <Chip to={to("/sports?view=inplay")} icon={Radio} count={count((f) => f.inPlay)} strong>
        In-play
      </Chip>
      <Chip to={to("/fantasy")} icon={Crown}>
        Fantasy
        <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">New</span>
      </Chip>
      {codes.map((code) => (
        <Chip key={code} to={to(`/sports?sport=${code}`)} count={count((f) => inSport(f, code))}>
          {sportName(code)}
        </Chip>
      ))}
    </nav>
  );
}

/** Matches on the dashboard, sport by sport, each with its prices. A price or a match opens it in the sports section. */
export function HomeSports({ sports }) {
  return useExchange() ? <ExchangeHomeSports sports={sports} /> : <ClassicHomeSports sports={sports} />;
}

function ClassicHomeSports({ sports }) {
  if (sports.off) return null;
  if (!sports.isAuthenticated) {
    // Live prices need a signed-in player; a visitor gets the way in.
    return (
      <Link to="/login" className="surface-panel flex items-center gap-4 p-4 transition-colors hover:border-primary/40">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Trophy className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Bet on live matches</span>
          <span className="block text-sm text-muted-foreground">Log in to see in-play and upcoming matches with live back and lay prices.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    );
  }
  return <MatchList fixtures={sports.fixtures} perSport={PER_SPORT} />;
}

// ─── The exchange layout ──────────────────────────────────────────────────

/** A sport's mark on the phone tabs (simple line drawings). */
export function SportIcon({ code, className = "size-[26px]" }) {
  const common = { viewBox: "0 0 24 24", className, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (code === "VCRICKET")
    // The cricket bat inside a screen: cricket played by the match engine.
    return (
      <svg {...common}>
        <rect x="2.5" y="3.5" width="19" height="14" rx="2" />
        <path d="M14 6.5l3 3-5.2 5.2a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4zM6.5 15l1.6-1.6M9 21h6M12 17.5V21" />
      </svg>
    );
  if (code === "CRICKET")
    return (
      <svg {...common}>
        <path d="M14.5 3.5l6 6-9.8 9.8a2 2 0 0 1-2.8 0l-3.2-3.2a2 2 0 0 1 0-2.8z" />
        <path d="M3 21l3-3" />
        <circle cx="18" cy="18" r="2.2" />
      </svg>
    );
  if (["FOOTBALL", "SOCCER", "FUTSAL", "ESOCCER"].includes(code))
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5l3.4 2.5-1.3 4h-4.2L8.6 10zM12 7.5V3M15.4 10l4.2-1.5M14.1 14l2.6 3.6M9.9 14l-2.6 3.6M8.6 10L4.4 8.5" />
      </svg>
    );
  if (code === "TENNIS")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8" />
      </svg>
    );
  if (["TABLE_TENNIS", "BADMINTON"].includes(code))
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="6.5" />
        <path d="M14.6 14.6l5.4 5.4" />
        <circle cx="19" cy="5" r="1.6" />
      </svg>
    );
  if (["BASKETBALL", "BASKETBALL_3X3"].includes(code))
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8" />
      </svg>
    );
  if (["HORSE_RACING", "GREYHOUND_RACING"].includes(code))
    return (
      <svg {...common}>
        <path d="M5 20l2-6 3-2 1-5 3-3 2 2-1 2 3 3-2 1-2-1-2 4 2 5" />
      </svg>
    );
  return <Trophy className={className} strokeWidth={1.6} />;
}

/** Wide screens: the grey tabs over the table (the open one saffron), INPLAY first. */
function DesktopTabs({ codes, active, onPick }) {
  const tab = (code, label) => (
    <button
      key={code}
      type="button"
      onClick={() => onPick(code)}
      aria-pressed={active === code}
      className={cn("shrink-0 whitespace-nowrap border-r border-exch-slate px-4 py-2 text-base uppercase leading-[15px]", active === code ? "bg-exch-slate text-white" : "bg-tab text-foreground hover:brightness-95")}
    >
      {label}
    </button>
  );
  return (
    <nav aria-label="Sports" className="hidden overflow-x-auto scrollbar-thin md:flex">
      {tab(INPLAY, "Inplay")}
      {codes.map((code) => tab(code, exchangeSportName(code)))}
    </nav>
  );
}

/** A "NEW" flag on a phone tab's corner. */
const NewFlag = () => <em className="absolute right-1 top-0.5 rounded-[1px] bg-[#ffff00] px-1 text-[8px] font-black not-italic leading-[11px] text-black">NEW</em>;

/** Phones: the sports with their marks on the lighter saffron band (the open one darker).
 *  Fantasy 11 and Virtual Cricket carry "new" and blink, as the exchange's new items do. */
function PhoneTabs({ codes, active, onPick, isAuthenticated }) {
  const cls = "relative flex shrink-0 flex-col items-center justify-center gap-0.5 px-2.5 pt-1.5 text-[13px] font-bold uppercase leading-tight text-white";
  const label = (text, tag) => <span className={cn("whitespace-nowrap px-0.5", tag && "exch-tag")}>{text}</span>;
  const sportTab = (code) => {
    const tag = code === "VCRICKET";
    return (
      <button key={code} type="button" onClick={() => onPick(code)} aria-pressed={active === code} className={cn(cls, active === code && "bg-primary")}>
        {tag && <NewFlag />}
        <SportIcon code={code} />
        {label(exchangeSportName(code), tag)}
      </button>
    );
  };
  const [first, ...rest] = codes;
  const head = rest.slice(0, 2);
  const tail = rest.slice(2);
  return (
    <nav aria-label="Sports" className="flex h-[58px] items-stretch overflow-x-auto bg-exch-slate md:hidden">
      {[first, ...head].map(sportTab)}
      <Link to={isAuthenticated ? "/fantasy" : "/login"} className={cls}>
        <NewFlag />
        <Crown className="size-[26px]" strokeWidth={1.6} />
        {label("Fantasy 11", true)}
      </Link>
      {tail.map(sportTab)}
    </nav>
  );
}

/** "- LIVE" / "- VIRTUAL": round outlined switches that turn green with a "+" when on. */
function Switch({ on, onToggle, children }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className={cn("flex items-center whitespace-nowrap rounded-[25px] border px-2.5 text-xs uppercase leading-[22px] transition-colors", on ? "border-[#00ad6f] bg-[#00ad6f] text-white" : "border-primary text-primary")}
    >
      <span className="pr-0.5">{on ? "+" : "-"}</span>
      {children}
    </button>
  );
}

const INPLAY = "INPLAY";
const isVirtual = (f) => f.sport === "VCRICKET" || /VIRTUAL/.test(f.sport);
const byStart = (a, b) => Number(b.inPlay) - Number(a.inPlay) || new Date(a.startTime) - new Date(b.startTime);

/**
 * The exchange home table, as the reference exchange lays it out. Wide screens: INPLAY and
 * the sport tabs, the LIVE / VIRTUAL switches with "View by", then the table. Phones: the
 * sports with their marks, the switches, then the matches as cards in a box that scrolls on
 * its own, so the games below show straight away.
 */
function ExchangeHomeSports({ sports }) {
  const wide = useMediaQuery("(min-width: 768px)");
  const [desktopTab, setDesktopTab] = useState(INPLAY);
  const [phoneTab, setPhoneTab] = useState(sportTabCodes[0]);
  const [live, setLive] = useState(false);
  const [virtualOnly, setVirtualOnly] = useState(false);
  const [viewBy, setViewBy] = useState("time");
  if (sports.off) return null;
  if (!sports.isAuthenticated) {
    // Live prices need a signed-in player; a visitor gets the way in.
    return (
      <Link to="/login" className="flex items-center gap-3 bg-table p-3 transition-colors hover:bg-row">
        <Trophy className="size-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Bet on live matches</span>
          <span className="block text-sm text-muted-foreground">Log in to see in-play and upcoming matches with live back and lay prices, and to play fantasy contests.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    );
  }
  const { fixtures } = sports;
  const tab = wide ? desktopTab : phoneTab;
  let matches = (fixtures ?? []).filter((f) => (tab === INPLAY ? f.inPlay : inSport(f, tab)));
  if (live) matches = matches.filter((f) => f.inPlay);
  if (virtualOnly) matches = matches.filter(isVirtual);
  matches = [...matches].sort(viewBy === "competition" ? (a, b) => String(a.competition).localeCompare(String(b.competition)) || byStart(a, b) : byStart);

  return (
    <div>
      <DesktopTabs codes={sportTabCodes} active={desktopTab} onPick={setDesktopTab} />
      <PhoneTabs codes={sportTabCodes} active={phoneTab} onPick={setPhoneTab} isAuthenticated={sports.isAuthenticated} />
      <div className="flex items-center gap-1 bg-card px-[5px] py-1 md:justify-end md:gap-0.5 md:px-0">
        <Switch on={live} onToggle={() => setLive((v) => !v)}>
          Live
        </Switch>
        <Switch on={virtualOnly} onToggle={() => setVirtualOnly((v) => !v)}>
          Virtual
        </Switch>
        <label className="ml-auto flex items-center gap-1 text-sm font-bold md:ml-8">
          View by:
          <select value={viewBy} onChange={(e) => setViewBy(e.target.value)} className="h-[26px] w-[120px] bg-primary px-1.5 text-sm font-normal uppercase text-white outline-none md:w-[130px]">
            <option value="time">Time</option>
            <option value="competition">Competitions</option>
          </select>
        </label>
      </div>
      {!fixtures ? <Skeleton className="h-24 rounded-none" /> : <MatchTable matches={matches} scroll groupBy={viewBy === "competition" ? (f) => f.competition || "Other" : null} />}
    </div>
  );
}
