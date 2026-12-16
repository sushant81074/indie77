import { useMemo, useState } from "react";

import { useExchange } from "@/config/brand";
import { cn } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { EmptyState } from "@/ui/empty-state";

import { BetSlip } from "../sports/BetSlip";
import { MarketCard } from "../sports/FixturePage";
import { RulesDialog } from "../sports/RulesDialog";
import { ConnectionNote, MyBets } from "../sports/SportsPage";
import { marketFlag, reasonText } from "../sports/labels";
import { PriceButton, PriceFlag } from "../sports/parts";
import { useMyBets } from "../sports/use-sports";
import { BallChip } from "./parts";
import { VirtualStage } from "./stage/VirtualStage";
import { shortName } from "./teams";

// ---------------------------------------------------------------------------
// A virtual cricket match: the score at the top with each side's last balls,
// the commentary line, the match playing out on the stage, and the markets a
// punter follows ball by ball — this innings' odd/even, the match result and
// the next ball — then the rest. Back bets only.
// ---------------------------------------------------------------------------

const BALL_NAME = /^(\d+)(st|nd|rd|th) Ball — Innings (\d+)$/;
/** { ball, innings } of a next-ball market, from its name. */
export const ballOf = (market) => {
  const m = BALL_NAME.exec(market.name ?? "");
  return m ? { ball: Number(m[1]), suffix: m[2], innings: Number(m[3]) } : null;
};
const INNINGS_NAME = /^Innings (\d+) Odd\/Even$/;
const inningsOf = (market) => Number(INNINGS_NAME.exec(market.name ?? "")?.[1] ?? 0) || null;

const LIVE_STATUSES = ["OPEN", "SUSPENDED"];

/** 25000 → "25K", 150000 → "1.5L", 1500 → "1.5K". */
export const maxText = (n) => {
  if (n == null) return null;
  if (n >= 100000) return `${+(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}K`;
  return String(n);
};

/** Which side bats innings `no`: from the score once it has started, otherwise from the toss. */
function sideOf(live, no) {
  const inn = live?.innings?.find((i) => i.no === no);
  if (inn) return inn.side;
  const first = live?.innings?.[0]?.side;
  if (first) return no === 1 ? first : first === "home" ? "away" : "home";
  return null;
}

/**
 * The markets of the page in its order: this innings' odd/even, match result, the next ball to
 * be bowled; then everything else (toss, sessions, the over, the ball after next…).
 */
export function arrange(markets, live) {
  const current = live?.innings?.length ? live.innings[live.innings.length - 1] : null;
  const inningsNo = current ? (current.closed && live.phase === "INNINGS_BREAK" ? current.no + 1 : current.no) : 1;
  const oddEven = markets.find((m) => m.type === "INNINGS_ODD_EVEN" && inningsOf(m) === inningsNo && LIVE_STATUSES.includes(m.status)) ?? markets.find((m) => m.type === "INNINGS_ODD_EVEN" && LIVE_STATUSES.includes(m.status));
  const result = markets.find((m) => m.type === "MATCH_ODDS");
  const balls = markets
    .filter((m) => m.type === "NEXT_BALL" && LIVE_STATUSES.includes(m.status))
    .map((m) => ({ m, at: ballOf(m) }))
    .filter((x) => x.at)
    .sort((a, b) => a.at.innings - b.at.innings || a.at.ball - b.at.ball);
  const nextBall = balls[0]?.m ?? null;
  const top = new Set([oddEven?.id, result?.id, nextBall?.id].filter(Boolean));
  // Only what can still be bet is listed: a market's result reaches the punter on their bet.
  const more = markets.filter((m) => !top.has(m.id) && LIVE_STATUSES.includes(m.status));
  return { oddEven, result, nextBall, more };
}

function statusText(fixture, live) {
  if (fixture.status === "ENDED" || live?.phase === "FINISHED") return "FINISHED";
  if (live?.phase === "INNINGS_BREAK") return "INNINGS BREAK";
  if (fixture.status === "LIVE" || live?.phase === "INNINGS") return "STARTED";
  if (fixture.status === "SCHEDULED") return "UPCOMING";
  return String(fixture.status ?? "").replace(/_/g, " ");
}

/** One side's score: runs/wickets, the name, and the last balls it faced. */
function SideScore({ fixture, live, side, align }) {
  const name = side === "home" ? fixture.home : fixture.away;
  const inns = (live?.innings ?? []).filter((i) => i.side === side);
  const inn = inns[inns.length - 1];
  const batting = live?.batting === side && live?.phase === "INNINGS";
  return (
    <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5", align === "right" ? "items-end text-right" : "items-start text-left", "sm:items-center sm:text-center")}>
      <span className={cn("font-display text-xl font-black tabular-nums leading-none sm:text-2xl", batting ? "text-success" : "text-card-foreground")}>{inn ? `${inn.runs}/${inn.wickets}` : "-"}</span>
      {inn && <span className="text-[10px] tabular-nums text-muted-foreground">({inn.overs} ov)</span>}
      <span className="max-w-full truncate text-[11px] font-bold text-card-foreground">{name}</span>
      <span className="flex min-h-5 flex-wrap justify-center gap-0.5">
        {(inn?.last ?? []).map((c, i) => (
          <BallChip key={i} chip={c} size="sm" />
        ))}
      </span>
    </div>
  );
}

/** A slate bar with the market's name, and its stake limit. */
function MarketBar({ title, max, note }) {
  return (
    <header className="flex items-center justify-between gap-2 bg-exch-slate/90 px-1.5 py-1 text-white">
      <h2 className="truncate text-[13px] font-bold">{title}</h2>
      <span className="flex shrink-0 items-center gap-2">
        {note && <Badge variant="outline" className="border-white/40 text-[10px] text-white">{note}</Badge>}
        {max && <span className="text-xs font-bold">Max: {max}</span>}
      </span>
    </header>
  );
}

const samePick = (pick, market, s) => pick && pick.marketId === market.id && pick.side === "BACK" && pick.selectionId === s.id;

/** A back-only list of runners: the name on the left, one back price on the right (odd/even, match result). */
function BackList({ market, title, rename, max, pick, onPick }) {
  const flag = marketFlag(market);
  const note = market.status === "SUSPENDED" && flag ? reasonText(market.reason) : null;
  return (
    <section className="overflow-hidden bg-table">
      <MarketBar title={title} note={note} />
      <div className="flex items-center justify-between border-b border-border bg-row">
        <span className="px-1.5 text-xs font-bold text-info">{max ? `Max: ${max}` : ""}</span>
        <span className="w-[60px] bg-back py-1 text-center text-sm font-bold text-back-foreground sm:w-[72px]">Back</span>
      </div>
      <ul>
        {market.selections.map((s) => (
          <li key={s.id} className="flex items-center justify-between border-b border-border bg-row pl-1.5">
            <span className="min-w-0 truncate text-xs font-semibold text-card-foreground">{rename ? rename(s.name) : s.name}</span>
            <span className="relative">
              <PriceButton side="BACK" top={s.back != null ? +s.back.toFixed(2) : null} disabled={Boolean(flag) || !s.back} selected={samePick(pick, market, s)} label={`Back ${s.name} at ${s.back ?? "no price"}`} onClick={() => onPick({ marketId: market.id, side: "BACK", selectionId: s.id, price: s.back })} />
              <PriceFlag flag={flag} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The next ball's outcomes, two to a row: "1 Run 3.00 | 2 Runs 4.70". */
function BallGrid({ market, title, max, pick, onPick }) {
  const flag = marketFlag(market);
  const note = market.status === "SUSPENDED" && flag ? reasonText(market.reason) : null;
  return (
    <section className="overflow-hidden bg-table">
      <MarketBar title={title} max={max} note={note} />
      <div className="relative grid grid-cols-2 gap-px bg-border">
        {market.selections.map((s) => (
          <div key={s.id} className="flex items-center justify-between bg-row pl-1.5">
            <span className="min-w-0 truncate text-xs font-semibold text-card-foreground">{s.name}</span>
            <PriceButton side="BACK" top={s.back != null ? +s.back.toFixed(2) : null} disabled={Boolean(flag) || !s.back} selected={samePick(pick, market, s)} label={`Back ${s.name} at ${s.back ?? "no price"}`} onClick={() => onPick({ marketId: market.id, side: "BACK", selectionId: s.id, price: s.back })} />
          </div>
        ))}
        <PriceFlag flag={flag} />
      </div>
    </section>
  );
}

export default function VirtualCricketMatch({ fixture, markets, stakes, initialPick = null }) {
  const ex = useExchange();
  // Arriving from a back price tapped in the lobby: that bet is ready on the slip.
  const [pick, setPick] = useState(initialPick);
  const [tab, setTab] = useState("odds");
  const [rules, setRules] = useState(false);
  const { bets } = useMyBets();
  const live = fixture.live;
  const matched = (bets ?? []).filter((b) => b.fixtureId === fixture.id && b.status !== "REJECTED").length;
  const { oddEven, result, nextBall, more } = useMemo(() => arrange(markets, live), [markets, live]);
  const max = (m) => maxText(stakes?.[m.type]?.max);
  const team = (side) => (side === "home" ? fixture.home : side === "away" ? fixture.away : null);

  const oddEvenNo = oddEven ? inningsOf(oddEven) : null;
  const oddEvenTeam = oddEvenNo ? team(sideOf(live, oddEvenNo)) : null;
  const ball = nextBall ? ballOf(nextBall) : null;
  const ballTeam = ball ? team(sideOf(live, ball.innings)) : null;

  const picked = pick && markets.find((m) => m.id === pick.marketId);
  const slip = pick && picked && (
    <div className="fixed inset-x-0 bottom-[var(--phone-bar,0px)] z-30 max-h-[calc(70vh-var(--phone-bar,0px))] overflow-y-auto bg-background px-2 pt-2 shadow-[0_-8px_24px_rgba(0,0,0,.35)] lg:static lg:max-h-none lg:bg-transparent lg:p-0 lg:shadow-none">
      <BetSlip pick={pick} market={picked} onClose={() => setPick(null)} onChange={setPick} />
    </div>
  );

  const odds = (
    <div className="space-y-1">
      {markets.length === 0 && <EmptyState title="No markets yet" description="Markets appear here as soon as they open." />}
      {oddEven && <BackList market={oddEven} title={oddEvenTeam ? `${oddEvenTeam} Innings Even/Odd` : oddEven.name} rename={oddEvenTeam ? (n) => `${oddEvenTeam} ${n}` : null} max={max(oddEven)} pick={pick} onPick={setPick} />}
      {result && <BackList market={result} title="Match Result" max={max(result)} pick={pick} onPick={setPick} />}
      {nextBall && <BallGrid market={nextBall} title={`${ball.ball}${ball.suffix} Ball Of ${ballTeam ? `${shortName(ballTeam)} ` : ""}Innings`} max={max(nextBall)} pick={pick} onPick={setPick} />}
      {more.length > 0 && (
        <>
          <h2 className="bg-exch-slate px-1.5 py-1 text-[13px] font-bold uppercase tracking-wide text-white">More markets</h2>
          {more.map((m) =>
            m.kind === "RUNNERS" ? <BackList key={m.id} market={m} title={m.name} max={max(m)} pick={pick} onPick={setPick} /> : <MarketCard key={m.id} market={m} stake={stakes?.[m.type]} pick={pick} onPick={setPick} />,
          )}
        </>
      )}
    </div>
  );

  return (
    <div className={cn("w-full space-y-1 pb-40 lg:pb-2", !ex && "mx-auto max-w-6xl p-2 lg:p-4")}>
      <ConnectionNote />
      <div className="grid items-start gap-1 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="min-w-0 space-y-1">
          {/* The match on a bar, then ODDS | MATCHED BET. */}
          <section className="bg-exch-slate text-white">
            <div className="flex items-center justify-between gap-2 px-2 py-1 text-[13px] font-bold sm:text-[15px]">
              <span className="truncate">
                {fixture.home} - {fixture.away}
              </span>
              <span className="flex shrink-0 items-center gap-2 text-xs font-normal">
                <span className="hidden tabular-nums sm:inline">{new Date(fixture.startTime).toLocaleString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</span>
                <button type="button" className="underline" onClick={() => setRules(true)}>
                  Rules
                </button>
              </span>
            </div>
            <div className="flex border-t border-white/15 text-xs font-bold uppercase lg:hidden">
              {[
                ["odds", "Odds"],
                ["bets", `Matched Bet (${matched})`],
              ].map(([key, label]) => (
                <button key={key} type="button" onClick={() => setTab(key)} className={cn("border-r border-white/30 px-2 py-1.5", tab === key ? "bg-white/15" : "opacity-80")}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Score: each side with its last balls, the state of the match between them. */}
          <section className="bg-card px-2 py-2 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <SideScore fixture={fixture} live={live} side="home" align="left" />
              <span className="mt-1 shrink-0 text-[11px] font-black tracking-[0.25em] text-amber-500">{statusText(fixture, live)}</span>
              <SideScore fixture={fixture} live={live} side="away" align="right" />
            </div>
            {(live?.commentary || live?.result || live?.toss) && <p className="mt-1.5 truncate text-center text-xs text-muted-foreground">{live.result ?? live.commentary ?? live.toss}</p>}
          </section>

          <VirtualStage fixture={fixture} />

          <div className={cn(tab === "bets" && "hidden lg:block")}>{odds}</div>
          {tab === "bets" && (
            <section className="overflow-hidden bg-card lg:hidden">
              <MyBets fixtureId={fixture.id} emptyText="No bets on this match yet." />
            </section>
          )}
        </div>

        <aside className="space-y-1 lg:sticky lg:top-[calc(var(--shell-topbar-height)+0.25rem)]">
          {slip}
          <section className="hidden overflow-hidden bg-card lg:block">
            <h2 className="bg-exch-slate px-2 py-1 text-sm font-bold text-white">Matched Bet ({matched})</h2>
            <MyBets fixtureId={fixture.id} emptyText="Tap a price to place a bet." />
          </section>
        </aside>
      </div>
      <RulesDialog open={rules} onOpenChange={setRules} initial="vcricket" />
    </div>
  );
}
