import { Trophy } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { useExchange, useSkin } from "@/config/brand";
import { isCasinoSkin } from "@/config/casino-skins";
import { exchangeSportName, sportTabCodes } from "@/config/exchange-nav";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";

import { SportIcon } from "./HomeSports";
import { MatchList, MatchTable } from "./MatchList";
import { SPORT_ORDER, sportName, inSport } from "./labels";
import { BetRow } from "./parts";
import { CasinoBook } from "./casino/CasinoBook";
import { useLobby, useMyBets, useSportsConnection, useSportsStatus } from "./use-sports";

/** Shown while the connection is not live, so stale prices are never mistaken for live ones. */
export function ConnectionNote() {
  const status = useSportsStatus();
  if (status === "online" || status === "idle") return null;
  const text = status === "off" ? "Sports is not available right now." : status === "connecting" ? "Connecting to live prices…" : "Reconnecting to live prices…";
  return <p className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">{text}</p>;
}

const VIEWS = [
  { key: "all", label: "All", empty: "No matches right now", pick: () => true },
  { key: "inplay", label: "In-play", empty: "No matches in play right now", pick: (f) => f.inPlay },
  { key: "upcoming", label: "Upcoming", empty: "No upcoming matches yet", pick: (f) => !f.inPlay },
];

const Chip = ({ active, onClick, count, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", active ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground")}
  >
    {children} {count != null && <span className="tabular-nums opacity-70">{count}</span>}
  </button>
);

/**
 * Every match, sport by sport. What is shown — in-play, upcoming, one sport —
 * is in the address (`?view=inplay&sport=TENNIS`), so the dashboard's chips
 * can open exactly that list and the back button returns to it.
 */
function Matches() {
  const { fixtures } = useLobby();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.key === params.get("view")) ?? VIEWS[0];
  const sport = params.get("sport") ?? "ALL";
  const choose = (key, value, none) => {
    const next = new URLSearchParams(params);
    if (value === none) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const inView = fixtures?.filter(view.pick) ?? null;
  const sports = [...new Set([...SPORT_ORDER, ...(fixtures ?? []).map((f) => f.sport), ...(sport === "ALL" ? [] : [sport])])];
  return (
    <div className="space-y-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
        {VIEWS.map((v) => (
          <Chip key={v.key} active={v.key === view.key} count={fixtures?.filter(v.pick).length} onClick={() => choose("view", v.key, "all")}>
            {v.label}
          </Chip>
        ))}
        <span className="mx-1 w-px shrink-0 self-stretch bg-border" aria-hidden />
        {["ALL", ...sports].map((code) => (
          <Chip key={code} active={sport === code} count={code === "ALL" ? null : inView?.filter((f) => inSport(f, code)).length} onClick={() => choose("sport", code, "ALL")}>
            {code === "ALL" ? "All sports" : sportName(code)}
          </Chip>
        ))}
      </div>
      <MatchList fixtures={inView?.filter((f) => sport === "ALL" || inSport(f, sport)) ?? null} empty={view.empty} />
    </div>
  );
}

const isOpenBet = (bet) => bet.status === "PENDING" || bet.status === "ACCEPTED";

/**
 * The player's bets. On a match page (`fixtureId`): that match's bets, then the open ones on other
 * matches under their own heading, so a bet that is running never seems to be missing.
 */
export function MyBets({ fixtureId, emptyText = "Your sports bets appear here." }) {
  const { bets } = useMyBets();
  if (!bets) return <Skeleton className="h-24 rounded-xl" />;
  const shown = fixtureId ? bets.filter((b) => b.fixtureId === fixtureId) : bets;
  const elsewhere = fixtureId ? bets.filter((b) => b.fixtureId !== fixtureId && isOpenBet(b)) : [];
  return (
    <>
      {shown.length === 0 ? (
        <p className={cn("px-4 text-center text-sm text-muted-foreground", elsewhere.length ? "py-3" : "py-6")}>{elsewhere.length ? "No bets on this match yet." : emptyText}</p>
      ) : (
        <ul className="divide-y divide-border">
          {shown.map((bet) => (
            <BetRow key={bet.id} bet={bet} showFixture={!fixtureId} />
          ))}
        </ul>
      )}
      {elsewhere.length > 0 && (
        <>
          <h3 className="border-y bg-muted px-2 py-1 text-xs font-bold text-foreground">Open bets on other matches ({elsewhere.length})</h3>
          <ul className="divide-y divide-border">
            {elsewhere.map((bet) => (
              <BetRow key={bet.id} bet={bet} showFixture />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/**
 * The skins' strip of sports over the match table (In-play first, then each sport that has matches,
 * with its count): Fairplay's dark strip of marks over names with orange count badges, 1xbt's
 * rounded navy bar.
 */
function SkinSportTabs({ skin, fixtures, sport, inPlay }) {
  const counts = {};
  for (const f of fixtures ?? []) {
    counts[f.sport] = (counts[f.sport] ?? 0) + 1;
    if (f.sport === "VCRICKET") counts.CRICKET = (counts.CRICKET ?? 0) + 1; // Cricket also lists Virtual Cricket
  }
  const live = (fixtures ?? []).filter((f) => f.inPlay).length;
  const codes = sportTabCodes.filter((code) => counts[code]);
  const tabs = [{ key: "inplay", to: "/sports?view=inplay", label: "In-play", count: live, open: inPlay }, ...codes.map((code) => ({ key: code, code, to: `/sports?sport=${code}`, label: exchangeSportName(code), count: counts[code], open: !inPlay && sport === code }))];
  if (skin === "hyper" || isCasinoSkin(skin)) {
    // Hyper.EX.69 and the casino skins: a rounded bar of pills, the open one lighter (as the reference's Sports Home / Live Betting tabs).
    return (
      <nav aria-label="Sports" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-sk-panel p-1.5 shadow-card [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => (
          <Link key={t.key} to={t.to} className={cn("flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-base font-semibold text-foreground transition-colors hover:bg-sk-head", t.open && "bg-sk-head")}>
            {t.code ? <SportIcon code={t.code} className="size-4 text-sk-text" /> : <span className="size-2 animate-pulse rounded-full bg-sk-go" />}
            {t.label}
            <span className="rounded-full bg-sk-btn px-2 text-xs leading-5 text-sk-btn-fg">{t.count}</span>
          </Link>
        ))}
      </nav>
    );
  }
  if (skin === "fairplay") {
    return (
      <nav aria-label="Sports" className="flex overflow-x-auto rounded-[10px] bg-sk-tab scrollbar-thin">
        {tabs.map((t) => (
          <Link key={t.key} to={t.to} className={cn("relative flex min-w-[84px] shrink-0 flex-col items-center justify-center gap-1 border-b-2 border-transparent px-3 pb-1.5 pt-3 text-[11px] font-bold uppercase text-sk-tab-fg/85 hover:text-primary", t.open && "border-primary text-primary")}>
            {t.code ? <SportIcon code={t.code} className="size-5" /> : <span className="flex size-5 items-center justify-center"><span className="size-2.5 animate-pulse rounded-full bg-sk-go" /></span>}
            <span className="whitespace-nowrap">{t.label}</span>
            <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-primary-foreground">{t.count}</span>
          </Link>
        ))}
      </nav>
    );
  }
  return (
    <nav aria-label="Sports" className="flex gap-0.5 overflow-x-auto rounded-lg bg-sk-bar p-1 text-sk-bar-fg scrollbar-thin">
      {tabs.map((t) => (
        <Link key={t.key} to={t.to} className={cn("flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm hover:bg-white/10", t.open && "bg-white/20")}>
          {t.code ? <SportIcon code={t.code} className="size-4" /> : <span className="size-2 animate-pulse rounded-full bg-sk-go" />}
          {t.label}
          <span className="rounded bg-white/15 px-1.5 text-xs leading-5">{t.count}</span>
        </Link>
      ))}
    </nav>
  );
}

/**
 * The exchange's sport pages: one sport's match table (`?sport=`), the matches in
 * play (`?view=inplay`), or the player's open and settled bets ("Current Bet", `?tab=bets`).
 */
function ExchangeSports() {
  const [params] = useSearchParams();
  const skin = useSkin();
  const { fixtures } = useLobby(params.get("tab") !== "bets");
  if (params.get("tab") === "bets") {
    if (isCasinoSkin(skin) || skin === "hyper") return <CasinoBook bets />;
    return (
      <section className="border border-black/10 bg-card">
        <h1 className="flex h-[41px] items-center bg-exch-slate px-4 text-xl font-normal text-white">Current Bet</h1>
        <MyBets emptyText="No Record Found" />
      </section>
    );
  }
  const sport = params.get("sport");
  const inPlay = params.get("view") === "inplay";
  // The casino skins: the reference site's own sportsbook (features/sports/casino); Hyper.EX.69 too,
  // as stake.com's sportsbook has one price per outcome, not the exchange's blue/pink back and lay.
  if (isCasinoSkin(skin) || skin === "hyper") return <CasinoBook />;
  const matches = (fixtures ?? []).filter((f) => (inPlay ? f.inPlay : !sport || inSport(f, sport)));
  if (skin !== "exchange") {
    // The skins: the sports strip, then the table under a title bar (orange on Fairplay, navy on 1xbt), in a rounded box.
    return (
      <div className="space-y-2">
        <ConnectionNote />
        <SkinSportTabs skin={skin} fixtures={fixtures} sport={sport} inPlay={inPlay} />
        {!fixtures ? (
          <Skeleton className="h-24 rounded-lg" />
        ) : (
          <div className="overflow-hidden rounded-[10px] onex:rounded-lg ck:rounded-xl ck:shadow-card">
            <MatchTable matches={matches} title={inPlay ? "In-play" : sport ? exchangeSportName(sport) : "All sports"} />
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <ConnectionNote />
      {!fixtures ? <Skeleton className="h-24 rounded-none" /> : <MatchTable matches={matches} />}
    </div>
  );
}

export default function SportsPage() {
  useSportsConnection();
  const exchange = useExchange();
  // `?tab=bets` opens on the player's bets (the account menu's "Current Bet").
  const [params, setParams] = useSearchParams();
  // Switched off on this server (or a server from before sports existed): say so plainly.
  if (useSportsStatus() === "off") return <EmptyState className="m-6" icon={Trophy} title="Sports is not available right now" description="Please check back later." />;
  if (exchange) return <ExchangeSports />;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 lg:p-6">
      <ConnectionNote />
      <Tabs
        value={params.get("tab") === "bets" ? "bets" : "matches"}
        onValueChange={(tab) => {
          const next = new URLSearchParams(params);
          if (tab === "bets") next.set("tab", "bets");
          else next.delete("tab");
          setParams(next, { replace: true });
        }}
      >
        <TabsList>
          <TabsTrigger value="matches">Matches</TabsTrigger>
          <TabsTrigger value="bets">My bets</TabsTrigger>
        </TabsList>
        <TabsContent value="matches" className="mt-4">
          <Matches />
        </TabsContent>
        <TabsContent value="bets" className="mt-4">
          <section className="surface-panel overflow-hidden">
            <MyBets />
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
