import { lazy, Suspense, useState } from "react";
import { useLocation, useParams } from "react-router-dom";

import { useExchange, useSkin } from "@/config/brand";
import { isCasinoSkin } from "@/config/casino-skins";
import { cn } from "@/lib/utils";
import { Badge } from "@/ui/badge";
import { EmptyState } from "@/ui/empty-state";
import { Skeleton } from "@/ui/skeleton";

import { BetSlip } from "./BetSlip";
import { ConnectionNote, MyBets } from "./SportsPage";
import { marketFlag, reasonText, sizeText, sportName, stakeRangeText } from "./labels";
import { MatchScorecard } from "./MatchScorecard";
import { LiveBadge, PriceButton, PriceFlag, Teams } from "./parts";
import { useFixture } from "./use-sports";
import { layoutMarkets } from "./market-groups";
import { CasinoMatch } from "./casino/CasinoMatch";

// A virtual cricket match has its own page (the match plays out on a 3D stage); it and three.js
// are loaded only when one is opened.
const VirtualCricketMatch = lazy(() => import("@/features/vcricket/VirtualCricketMatch"));

const samePick = (pick, marketId, side, selectionId) => pick && pick.marketId === marketId && pick.side === side && (pick.selectionId ?? null) === (selectionId ?? null);

// The exchange layout (brand layout "exchange") flattens the cards: slate bars,
// grey rows, the back and lay columns in their colours.
export function MarketCard({ market, stake, pick, onPick }) {
  const ex = useExchange();
  const range = stakeRangeText(stake);
  // Null while the prices stand (open, or just a ball being bowled); otherwise the status shown across them.
  const flag = marketFlag(market);
  const note = market.status === "SUSPENDED" ? reasonText(market.reason) : null;
  const resultText = market.result ? (market.result.kind === "WINNER" ? `Winner: ${market.result.name}` : market.result.kind === "LINE" ? `Result: ${market.result.value}` : "Void — stakes returned") : null;

  return (
    <section className={ex ? "overflow-hidden bg-table" : "surface-panel overflow-hidden"}>
      <header className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1", ex ? "bg-exch-slate/85 px-1 py-1.5 text-white" : "border-b px-4 py-2.5")}>
        <h2 className={ex ? "text-[15px] font-bold" : "text-sm font-semibold"}>{market.name}</h2>
        {resultText ? <Badge variant={market.status === "SETTLED" ? "success" : "outline"}>{resultText}</Badge> : note ? <Badge variant="outline">{note}</Badge> : null}
      </header>
      {market.notice && <p className={cn("text-[11px] text-destructive", ex ? "px-[5px] py-1" : "px-4 pt-2")}>{market.notice}</p>}

      {market.kind === "RUNNERS" ? (
        <div>
          {ex ? (
            <div className="flex items-center justify-end border-b border-border text-base font-bold">
              {range && <span className="mr-auto pl-[5px] text-xs">{range}</span>}
              <span className="w-[55px] bg-back py-1 text-center text-back-foreground sm:w-[60px]">Back</span>
              <span className="w-[55px] bg-lay py-1 text-center text-lay-foreground sm:w-[60px]">Lay</span>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2 px-4 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {range && <span className="mr-auto font-medium normal-case tracking-normal">{range}</span>}
              <span className="w-[4.5rem] text-center">Back</span>
              <span className="w-[4.5rem] text-center">Lay</span>
            </div>
          )}
          <ul className={ex ? undefined : "divide-y divide-border"}>
            {market.selections.map((s) => (
              <li key={s.id} className={cn("flex items-center justify-between gap-3", ex ? "border-b border-border bg-row pl-[5px]" : "px-4 py-2")}>
                <span className={cn("min-w-0 truncate", ex ? "text-xs font-bold text-info" : "text-sm font-medium")}>{s.name}</span>
                <span className={cn("relative flex shrink-0", !ex && "gap-2")}>
                  {["BACK", "LAY"].map((side) => {
                    const price = side === "BACK" ? s.back : s.lay;
                    return (
                      <PriceButton
                        key={side}
                        side={side}
                        top={price?.toFixed(2)}
                        size={sizeText(side === "BACK" ? s.backSize : s.laySize)}
                        disabled={Boolean(flag) || !price}
                        selected={samePick(pick, market.id, side, s.id)}
                        label={`${side === "BACK" ? "Back" : "Lay"} ${s.name} at ${price ?? "no price"}`}
                        onClick={() => onPick({ marketId: market.id, side, selectionId: s.id, price })}
                      />
                    );
                  })}
                  <PriceFlag flag={flag} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className={cn("flex items-center justify-between gap-3", ex ? "border-b border-border bg-row pl-[5px]" : "px-4 py-3")}>
          <span className={ex ? "text-xs font-bold text-info" : "text-xs text-muted-foreground"}>No wins below its line · Yes wins at or above its line{range && <span className="block">{range}</span>}</span>
          <span className={cn("relative flex shrink-0", !ex && "gap-2")}>
            {[
              ["NO", market.line?.noLine, market.line?.noRate],
              ["YES", market.line?.yesLine, market.line?.yesRate],
            ].map(([side, line, rate]) => (
              <PriceButton
                key={side}
                side={side}
                top={line}
                bottom={rate != null ? `${side === "NO" ? "No" : "Yes"} · ${rate}` : side === "NO" ? "No" : "Yes"}
                disabled={Boolean(flag) || line == null}
                selected={samePick(pick, market.id, side)}
                label={`${side === "NO" ? "No" : "Yes"} ${line ?? ""} at ${rate ?? "no price"}`}
                onClick={() => onPick({ marketId: market.id, side, line, rate })}
              />
            ))}
            <PriceFlag flag={flag} />
          </span>
        </div>
      )}
    </section>
  );
}

/** One fancy line: its name, then NO and YES, compact (a match can have dozens). */
function FancyRow({ market, pick, onPick }) {
  const ex = useExchange();
  const flag = marketFlag(market);
  const note = market.result
    ? market.result.kind === "LINE"
      ? `Result: ${market.result.value}`
      : "Void"
    : market.status === "SUSPENDED" && flag
      ? reasonText(market.reason)
      : null;
  return (
    <li className={cn("flex items-center justify-between gap-3", ex ? "border-b border-border bg-row pl-[5px]" : "px-4 py-2")}>
      <span className="min-w-0">
        <span className={cn("block break-words", ex ? "text-xs font-bold text-info" : "text-sm font-medium")}>{market.name}</span>
        {note && <span className="block text-[11px] text-muted-foreground">{note}</span>}
        {market.notice && <span className="block break-words text-[11px] text-destructive">{market.notice}</span>}
      </span>
      <span className={cn("relative flex shrink-0", !ex && "gap-2")}>
        {[
          ["NO", market.line?.noLine, market.line?.noRate],
          ["YES", market.line?.yesLine, market.line?.yesRate],
        ].map(([side, line, rate]) => (
          <PriceButton
            key={side}
            side={side}
            top={line}
            bottom={rate != null ? String(rate) : side === "NO" ? "No" : "Yes"}
            disabled={Boolean(flag) || line == null}
            selected={samePick(pick, market.id, side)}
            label={`${side === "NO" ? "No" : "Yes"} ${line ?? ""} at ${rate ?? "no price"}`}
            onClick={() => onPick({ marketId: market.id, side, line, rate })}
          />
        ))}
        <PriceFlag flag={flag} />
      </span>
    </li>
  );
}

/** A back-only fancy with named runners ("lottery" 0–9, "odd" Yes/No): its name, then a price per runner. */
function MultiRow({ market, pick, onPick }) {
  const ex = useExchange();
  const flag = marketFlag(market);
  const note = market.result
    ? market.result.kind === "WINNER"
      ? `Result: ${market.result.name}`
      : "Void"
    : market.status === "SUSPENDED" && flag
      ? reasonText(market.reason)
      : null;
  return (
    <li className={cn(ex ? "border-b border-border bg-row px-[5px] py-1.5" : "px-4 py-2")}>
      <span className={cn("block break-words", ex ? "text-xs font-bold text-info" : "text-sm font-medium")}>{market.name}</span>
      {note && <span className="block text-[11px] text-muted-foreground">{note}</span>}
      {market.notice && <span className="block break-words text-[11px] text-destructive">{market.notice}</span>}
      <span className="relative mt-1.5 flex flex-wrap gap-1">
        {market.selections.map((s) => (
          <span key={s.id} className="flex flex-col items-center">
            <PriceButton
              side="BACK"
              top={s.back?.toFixed(2)}
              bottom={s.name}
              disabled={Boolean(flag) || !s.back}
              selected={samePick(pick, market.id, "BACK", s.id)}
              label={`Back ${s.name} at ${s.back ?? "no price"}`}
              onClick={() => onPick({ marketId: market.id, side: "BACK", selectionId: s.id, price: s.back })}
            />
          </span>
        ))}
        <PriceFlag flag={flag} />
      </span>
    </li>
  );
}

/** Every fancy market of the match in one panel, a tab per kind (session, over by over, ball by ball…). */
function FancyPanel({ groups, stakes, pick, onPick }) {
  const ex = useExchange();
  const [chosen, setChosen] = useState(null);
  const current = groups.find((g) => g.tab === chosen) ?? groups[0];
  const hasLines = current.markets.some((m) => m.kind === "LINE");
  const range = stakeRangeText(stakes?.[current.markets[0]?.type]);
  return (
    <section className={ex ? "overflow-hidden bg-table" : "surface-panel overflow-hidden"}>
      <header className={cn("flex items-center justify-between", ex ? "bg-exch-slate/85 px-1 py-1.5 text-white" : "border-b px-4 py-2.5")}>
        <h2 className={ex ? "text-[15px] font-bold" : "text-sm font-semibold"}>Fancy</h2>
        {hasLines && (
          <span className={cn("flex", !ex && "gap-2")}>
            <span className="w-[55px] text-center text-xs font-bold sm:w-[60px]">No</span>
            <span className="w-[55px] text-center text-xs font-bold sm:w-[60px]">Yes</span>
          </span>
        )}
      </header>
      {groups.length > 1 && (
        <nav className="flex gap-1 overflow-x-auto border-b border-border px-1 py-1" role="tablist">
          {groups.map((g) => (
            <button
              key={g.tab}
              type="button"
              role="tab"
              aria-selected={g === current}
              onClick={() => setChosen(g.tab)}
              className={cn("shrink-0 rounded px-2.5 py-1 text-xs font-semibold", g === current ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {g.tab} <span className="opacity-70">{g.markets.length}</span>
            </button>
          ))}
        </nav>
      )}
      {range && <p className={cn("border-b border-border text-xs", ex ? "px-[5px] py-1 font-bold" : "px-4 py-1.5 text-[11px] font-medium text-muted-foreground")}>{range}</p>}
      <ul className={ex ? undefined : "divide-y divide-border"}>
        {current.markets.map((m) =>
          m.kind === "LINE" ? <FancyRow key={m.id} market={m} pick={pick} onPick={onPick} /> : <MultiRow key={m.id} market={m} pick={pick} onPick={onPick} />,
        )}
      </ul>
    </section>
  );
}

/** The match's markets: main ones as cards in a fixed order, then the fancy panel. */
function MarketList({ markets, stakes, pick, onPick }) {
  const { main, fancy } = layoutMarkets(markets);
  return (
    <>
      {main.map((market) => (
        <MarketCard key={market.id} market={market} stake={stakes?.[market.type]} pick={pick} onPick={onPick} />
      ))}
      {fancy.length > 0 && <FancyPanel groups={fancy} stakes={stakes} pick={pick} onPick={onPick} />}
    </>
  );
}

export default function FixturePage() {
  const ex = useExchange();
  const skinNow = useSkin();
  const casino = isCasinoSkin(skinNow) || skinNow === "hyper";
  const { fixtureId } = useParams();
  const { fixture, markets, stakes, missing } = useFixture(fixtureId);
  // Arriving from a price tapped in a list (dashboard, lobby): that bet is ready on the slip.
  const arrivedWith = useLocation().state?.pick;
  const [pick, setPick] = useState(() => (arrivedWith?.marketId ? arrivedWith : null));

  if (missing) return <EmptyState className="m-6" title="This match is no longer available" description="It may have finished or been withdrawn." />;
  if (!fixture || !markets) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 p-4 lg:p-6">
        <ConnectionNote />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }
  if (fixture.sport === "VCRICKET") {
    return (
      <Suspense fallback={<Skeleton className="m-2 h-64 rounded-xl" />}>
        <VirtualCricketMatch key={fixture.id} fixture={fixture} markets={markets} stakes={stakes} initialPick={arrivedWith?.side === "BACK" ? arrivedWith : null} />
      </Suspense>
    );
  }
  // The casino skins: the reference site's match page, with the shared slip.
  if (casino) return <CasinoMatch key={fixture.id} fixture={fixture} markets={markets} stakes={stakes} arrivedWith={arrivedWith} />;
  const picked = pick && markets.find((m) => m.id === pick.marketId);

  const myBets = (
    <MyBets fixtureId={fixture.id} emptyText="Tap a price to place a bet." />
  );
  const slip = pick && picked && (
    // On phones the slip sits above the bottom edge so the prices stay visible while typing.
    <div className="fixed inset-x-0 bottom-[var(--phone-bar,0px)] z-30 max-h-[calc(70vh-var(--phone-bar,0px))] overflow-y-auto bg-background px-2 pt-2 shadow-[0_-8px_24px_rgba(0,0,0,.35)] lg:static lg:max-h-none lg:bg-transparent lg:p-0 lg:shadow-none">
      <BetSlip pick={pick} market={picked} onClose={() => setPick(null)} onChange={setPick} />
    </div>
  );

  if (ex) {
    // The exchange match page: the match on a slate bar over its markets, the slip and "My Bet" beside them.
    return (
      <div className="w-full space-y-1 pb-40 lg:pb-2">
        <ConnectionNote />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-1 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div className="space-y-1">
            <section className="bg-exch-slate text-white">
              <div className="flex items-center justify-between gap-2 px-2 py-1 text-[15px] font-bold uppercase">
                <span className="truncate">
                  {fixture.home} v {fixture.away}
                </span>
                <LiveBadge fixture={fixture} />
              </div>
              <div className="space-y-1 bg-black/30 px-3 py-2">
                <p className="truncate text-xs text-white/70">
                  {sportName(fixture.sport)} · {fixture.competition}
                </p>
                <MatchScorecard fixture={fixture}>
                  <div className="space-y-1">
                    <Teams fixture={fixture} large />
                    <p className="text-sm text-white/80">{fixture.scoreboard?.text ?? "Not started"}</p>
                  </div>
                </MatchScorecard>
              </div>
            </section>
            {markets.length === 0 && <EmptyState title="No markets yet" description="Markets appear here as soon as they open." />}
            <MarketList markets={markets} stakes={stakes} pick={pick} onPick={setPick} />
          </div>

          <aside className="space-y-1 lg:sticky lg:top-[calc(var(--shell-topbar-height)+0.25rem)]">
            {slip}
            <section className="overflow-hidden bg-card">
              <h2 className="bg-exch-slate px-2 py-1 text-sm font-bold text-white">My Bet</h2>
              {myBets}
            </section>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 p-4 pb-40 lg:p-6 lg:pb-6">
      <ConnectionNote />
      <section className="surface-panel space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs text-muted-foreground">
            {sportName(fixture.sport)} · {fixture.competition}
          </span>
          <LiveBadge fixture={fixture} />
        </div>
        <MatchScorecard fixture={fixture}>
          <div className="space-y-3">
            <Teams fixture={fixture} large />
            <p className="text-sm text-muted-foreground">{fixture.scoreboard?.text ?? "Not started"}</p>
          </div>
        </MatchScorecard>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          {markets.length === 0 && <EmptyState title="No markets yet" description="Markets appear here as soon as they open." />}
          <MarketList markets={markets} stakes={stakes} pick={pick} onPick={setPick} />
        </div>

        <aside className="space-y-3 lg:sticky lg:top-[calc(var(--shell-topbar-height)+1rem)]">
          {slip}
          <section className="surface-panel overflow-hidden">
            <h2 className="border-b px-4 py-2.5 text-sm font-semibold">My bets on this match</h2>
            {myBets}
          </section>
        </aside>
      </div>
    </div>
  );
}
