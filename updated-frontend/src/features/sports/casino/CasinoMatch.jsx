import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Lock } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useSkin } from "@/config/brand";
import { exchangeSportName } from "@/config/exchange-nav";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/ui/empty-state";
import { isPicked, useSlip } from "@/stores/slip-store";

import { MatchScorecard } from "../MatchScorecard";
import { MyBets } from "../SportsPage";
import { hasScore, marketFlag, priceText, reasonText, sizeText, stakeRangeText } from "../labels";
import { layoutMarkets } from "../market-groups";
import { CASINO_FLASH, useJustChanged } from "../use-just-changed";
import { bookOf } from "./book";
import { CasinoSlip, DockedSlip, SlipSheet } from "./book-parts";
import { clock, dayLabel, longDate } from "./book-data";

// The casino skins' match page, as the reference sportsbook draws it: the way back and the
// match's place, the match head (names, start or score), market tabs, and each market as a card of
// outcome buttons. Each outcome is its Back price as on the reference; the Lay price sits beside it
// in the lay colour (the user's choice: Lay stays available on the match page).

const initials = (name) =>
  String(name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

function Crest({ name, className }) {
  return <span className={cn("flex size-14 items-center justify-center rounded-full border border-sk-line bg-sk-head text-base font-bold text-foreground", className)}>{initials(name)}</span>;
}

/** The match head in the book's shape. */
function Head({ fixture, book }) {
  const navigate = useNavigate();
  const score = fixture.inPlay && hasScore(fixture.scoreboard) ? [fixture.scoreboard.home ?? "", fixture.scoreboard.away ?? ""] : null;
  // In play with no score to show (zplay's matches): "VS", never the start time, which would read as a score.
  const middle = score ? `${score[0]} : ${score[1]}` : fixture.inPlay ? "VS" : clock(fixture.startTime);
  const sport = exchangeSportName(fixture.sport);
  if (book.kind === "pm")
    return (
      <section className="space-y-3 bg-sk-panel pb-4">
        <div className="flex items-center gap-3 px-3 pt-3">
          <button type="button" onClick={() => navigate(-1)} aria-label="Back" className="flex size-8 items-center justify-center text-foreground">
            <ChevronLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-lg font-medium text-foreground">{sport}</p>
            <p className="truncate text-xs text-sk-sub">{fixture.competition}</p>
          </div>
          <span className="size-8" />
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-3">
          <span className="flex flex-col items-center gap-2 text-center text-xs text-foreground">
            <Crest name={fixture.home} />
            {fixture.home}
          </span>
          <span className="text-center">
            <span className="block text-[10px] uppercase text-sk-sub">{fixture.inPlay ? "Live" : dayLabel(fixture.startTime)}</span>
            <span className="block text-2xl font-medium text-foreground">{middle}</span>
          </span>
          <span className="flex flex-col items-center gap-2 text-center text-xs text-foreground">
            <Crest name={fixture.away} />
            {fixture.away}
          </span>
        </div>
      </section>
    );
  if (book.kind === "b")
    return (
      <section className="overflow-hidden rounded-md bg-[radial-gradient(80%_140%_at_50%_0%,hsl(var(--primary)/.3),hsl(var(--sk-panel))_70%)] px-4 py-6">
        <p className="mb-4 flex items-center gap-1.5 text-xs text-sk-sub">
          {fixture.inPlay && <span className="size-1.5 rounded-full bg-primary" />}
          {fixture.inPlay ? "Live" : "Prematch"} / {sport} / <span className="truncate">{fixture.competition}</span>
        </p>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <span className="flex items-center justify-end gap-3 text-right text-lg font-bold text-foreground">
            <span className="min-w-0 truncate">{fixture.home}</span>
            <Crest name={fixture.home} className="hidden sm:flex" />
          </span>
          <span className="text-center">
            <span className="block text-4xl font-bold text-foreground">{middle}</span>
            <span className="block text-xs text-sk-sub">{fixture.inPlay ? fixture.scoreboard?.text || "Live" : dayLabel(fixture.startTime)}</span>
          </span>
          <span className="flex items-center gap-3 text-lg font-bold text-foreground">
            <Crest name={fixture.away} className="hidden sm:flex" />
            <span className="min-w-0 truncate">{fixture.away}</span>
          </span>
        </div>
      </section>
    );
  return (
    <div className="space-y-2">
      <nav aria-label="Where this match is" className="flex items-center gap-2 text-sm text-sk-sub">
        <button type="button" onClick={() => navigate(-1)} className="flex items-center gap-1 pr-2 hover:text-foreground">
          <ChevronLeft className="size-4" /> Go Back
        </button>
        <span className="h-4 w-px bg-sk-line" />
        <Link to={`/sports?sport=${fixture.sport}`} className="hover:text-foreground">
          {sport}
        </Link>
        <ChevronRight className="size-3.5" />
        <span className="truncate font-medium text-foreground">{fixture.competition}</span>
      </nav>
      <section className={cn("bg-sk-panel px-4 py-5 text-center", book.card, book.kind === "table" && "border-l-[3px] border-primary")}>
        <p className="text-xs text-sk-sub">{fixture.competition}</p>
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <span className="truncate text-right text-lg font-bold text-foreground">{fixture.home}</span>
          <span className="flex size-11 items-center justify-center rounded-full bg-sk-head text-sm font-bold text-foreground">{score ? `${score[0]}:${score[1]}` : "VS"}</span>
          <span className="truncate text-left text-lg font-bold text-foreground">{fixture.away}</span>
        </div>
        <p className="mt-2 text-xs text-sk-sub">{fixture.inPlay ? fixture.scoreboard?.text ?? "Live" : longDate(fixture.startTime)}</p>
      </section>
    </div>
  );
}

/** A price with the amount waiting at it beside it, smaller (exchange markets only). */
const Odds = ({ price, size }) => (
  <>
    {priceText(price)} {size ? <span className="text-[10px] font-medium text-sk-sub">{sizeText(size)}</span> : null}
  </>
);

/** One outcome: its Back price as the reference draws it, and the Lay price beside it. */
function Outcome({ market, selection, book, flag, three }) {
  const pick = useSlip((s) => s.pick);
  const setPick = useSlip((s) => s.setPick);
  const fixtureId = market.fixtureId;
  const back = selection.back;
  const lay = selection.lay;
  const off = Boolean(flag);
  const backMoved = useJustChanged(`${back ?? ""}|${sizeText(selection.backSize) ?? ""}`) && back != null && !off;
  const layMoved = useJustChanged(`${lay ?? ""}|${sizeText(selection.laySize) ?? ""}`) && lay != null && !off;
  const stack = book.kind === "pm" || (book.kind === "b" && three);
  const shape = cn("bg-sk-btn transition-[filter] enabled:hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-60", book.kind === "a" || book.kind === "table" ? book.pill : book.kind === "c" ? "rounded-md" : book.kind === "pm" ? "rounded-[2px]" : "rounded");
  const put = (side, price) => setPick({ fixtureId, marketId: market.id, side, selectionId: selection.id, price });
  return (
    <div className="flex min-w-0 gap-1">
      <button
        type="button"
        disabled={off || !back}
        onClick={() => put("BACK", back)}
        aria-label={`Back ${selection.name} at ${back ?? "no price"}`}
        className={cn(shape, "flex min-w-0 flex-1 px-3", stack ? "h-12 flex-col items-center justify-center" : "h-10 items-center justify-between gap-2", isPicked(pick, market.id, "BACK", selection.id) && "ring-2 ring-inset ring-primary", backMoved && CASINO_FLASH)}
      >
        {stack ? (
          <>
            <span className={cn("tabular-nums", book.kind === "pm" ? "text-base font-medium text-sk-odds" : "text-lg font-semibold text-foreground")}>{off || !back ? <Lock className="size-3.5" /> : <Odds price={back} size={selection.backSize} />}</span>
            <span className={cn("max-w-full truncate", book.kind === "pm" ? "text-[10px] font-semibold uppercase text-sk-sub" : "order-first text-xs text-sk-sub")}>{selection.name}</span>
          </>
        ) : (
          <>
            <span className="truncate text-sm text-sk-text">{selection.name}</span>
            <span className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums text-foreground">{off || !back ? <Lock className="size-3.5" /> : <Odds price={back} size={selection.backSize} />}</span>
          </>
        )}
      </button>
      {lay != null && (
        <button
          type="button"
          disabled={off || !lay}
          onClick={() => put("LAY", lay)}
          aria-label={`Lay ${selection.name} at ${lay}`}
          className={cn(shape, "flex w-14 shrink-0 flex-col items-center justify-center border border-sk-line bg-sk-panel text-foreground", stack ? "h-12" : "h-10", isPicked(pick, market.id, "LAY", selection.id) && "ring-2 ring-inset ring-primary", layMoved && CASINO_FLASH)}
        >
          <span className="text-[9px] uppercase leading-none text-sk-sub">Lay</span>
          <span className="text-xs font-bold leading-tight tabular-nums">{off ? <Lock className="size-3" /> : priceText(lay)}</span>
          {!off && selection.laySize ? <span className="text-[9px] leading-none text-sk-sub">{sizeText(selection.laySize)}</span> : null}
        </button>
      )}
    </div>
  );
}

/** One side of a Yes / No market: the line and its rate. */
function LineSide({ market, side, label, line, rate, book, flag }) {
  const pick = useSlip((s) => s.pick);
  const setPick = useSlip((s) => s.setPick);
  const moved = useJustChanged(`${line ?? ""}|${rate ?? ""}`) && line != null && !flag;
  return (
    <button
      type="button"
      disabled={Boolean(flag) || line == null}
      onClick={() => setPick({ fixtureId: market.fixtureId, marketId: market.id, side, line, rate })}
      className={cn("flex h-10 items-center justify-between gap-2 px-3 transition-[filter] enabled:hover:brightness-125 disabled:opacity-60", book.pill, "bg-sk-btn", isPicked(pick, market.id, side) && "ring-2 ring-inset ring-primary", moved && CASINO_FLASH)}
    >
      <span className="text-sm text-sk-text">{label}</span>
      <span className="text-sm font-bold tabular-nums text-foreground">{flag || line == null ? <Lock className="size-3.5" /> : `${line}${rate != null ? ` · ${rate}` : ""}`}</span>
    </button>
  );
}

/** A Yes / No market (runs and the like): No and Yes side by side. */
function LineOutcomes({ market, book, flag }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <LineSide market={market} side="NO" label="No" line={market.line?.noLine} rate={market.line?.noRate} book={book} flag={flag} />
      <LineSide market={market} side="YES" label="Yes" line={market.line?.yesLine} rate={market.line?.yesRate} book={book} flag={flag} />
    </div>
  );
}

function Market({ market, stake, book }) {
  const [open, setOpen] = useState(true);
  const flag = marketFlag(market);
  const note = market.status === "SUSPENDED" ? reasonText(market.reason) : market.result ? (market.result.kind === "WINNER" ? `Winner: ${market.result.name}` : market.result.kind === "LINE" ? `Result: ${market.result.value}` : "Void") : null;
  const three = market.kind === "RUNNERS" && market.selections.length === 3;
  return (
    <section className={cn("overflow-hidden bg-sk-panel", book.kind === "pm" ? "rounded-none" : book.card)}>
      <header className={cn("flex h-11 items-center gap-2 px-3", book.kind === "b" && "bg-sk-head")}>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold leading-tight text-foreground">{market.name}</h3>
          {stake && <p className="truncate text-[10px] leading-tight text-sk-sub">{stakeRangeText(stake)}</p>}
        </div>
        {note && <span className="rounded bg-sk-head px-2 py-0.5 text-[11px] text-sk-sub">{note}</span>}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Fold" : "Open"} className="flex size-7 items-center justify-center text-sk-sub hover:text-foreground">
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
      </header>
      {open && market.notice && <p className="px-3 pb-1.5 text-[11px] text-destructive">{market.notice}</p>}
      {open && (
        <div className="px-2 pb-2">
          {market.kind === "RUNNERS" ? (
            <div className={cn("grid gap-1.5", three ? "sm:grid-cols-3" : market.selections.length === 2 ? "sm:grid-cols-2" : market.selections.length > 3 ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-1")}>
              {market.selections.map((s) => (
                <Outcome key={s.id} market={market} selection={s} book={book} flag={flag} three={three} />
              ))}
            </div>
          ) : (
            <LineOutcomes market={market} book={book} flag={flag} />
          )}
        </div>
      )}
    </section>
  );
}

/** The casino skins' match page (virtual cricket keeps its own stage). */
export function CasinoMatch({ fixture, markets, stakes, arrivedWith }) {
  const skin = useSkin();
  const book = bookOf(skin);
  const setPick = useSlip((s) => s.setPick);
  const [tab, setTab] = useState("all");
  useEffect(() => {
    if (arrivedWith?.marketId) setPick({ ...arrivedWith, fixtureId: fixture.id });
  }, [arrivedWith, fixture.id, setPick]);
  const withFixture = markets.map((m) => ({ ...m, fixtureId: fixture.id }));
  // Main markets in a fixed order, then a tab per kind of fancy (session, over by over… lottery & odd).
  const { main, fancy } = layoutMarkets(withFixture);
  const kinds = [
    ["all", "All", [...main, ...fancy.flatMap((g) => g.markets)]],
    ["main", "Main", main],
    ...fancy.map((g) => [`fancy:${g.tab}`, g.tab, g.markets]),
  ].filter(([key, , list]) => key === "all" || list.length > 0);
  const shown = (kinds.find(([key]) => key === tab) ?? kinds[0])[2];
  const tabClass = (open) =>
    book.kind === "b"
      ? cn("h-9 rounded px-4 text-[13px] font-semibold uppercase", open ? "bg-sk-head text-foreground" : "bg-sk-panel text-sk-sub hover:text-foreground")
      : book.kind === "pm"
        ? cn("h-8 rounded px-3 text-sm", open ? "bg-sk-btn text-foreground" : "text-foreground/80 hover:text-foreground")
        : cn("relative h-10 px-3 text-sm", open ? "text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" : "text-sk-sub hover:text-foreground");
  const slipProps = { headClass: cn(book.slipHead, book.kind === "table" && "border-l-[3px] border-primary"), className: book.card };
  return (
    <div className="flex items-start gap-3 pb-24 lg:pb-4">
      <div className="min-w-0 flex-1 space-y-3">
        <Head fixture={fixture} book={book} />
        <MatchScorecard fixture={fixture} />
        {kinds.length > 2 && (
          <nav aria-label="Markets" className={cn("flex gap-1 overflow-x-auto", book.kind !== "b" && book.kind !== "pm" && cn("bg-sk-panel px-2", book.card), book.kind === "pm" && "bg-sk-panel p-1.5")}>
            {kinds.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setTab(key)} className={cn("shrink-0 whitespace-nowrap", tabClass(tab === key))}>
                {label}
              </button>
            ))}
          </nav>
        )}
        {shown.length === 0 && <EmptyState title="No markets yet" description="Markets appear here as soon as they open." />}
        {shown.map((market) => (
          <Market key={market.id} market={market} stake={stakes?.[market.type]} book={book} />
        ))}
        <section className={cn("overflow-hidden bg-sk-panel", book.kind !== "b" && "xl:hidden", book.card)}>
          <h2 className="px-4 py-3 text-sm font-semibold text-foreground">My bets on this match</h2>
          <MyBets fixtureId={fixture.id} emptyText="Tap a price to place a bet." />
        </section>
      </div>
      {book.kind === "b" && <DockedSlip book={book} />}
      {book.kind !== "pm" && book.kind !== "b" && (
        <aside className="sticky top-[calc(var(--shell-topbar-height)+12px)] hidden w-[280px] shrink-0 space-y-3 xl:block">
          <CasinoSlip {...slipProps} />
          <section className={cn("overflow-hidden bg-sk-panel", book.card)}>
            <h2 className="px-4 py-3 text-sm font-semibold text-foreground">My bets on this match</h2>
            <MyBets fixtureId={fixture.id} emptyText="Tap a price to place a bet." />
          </section>
        </aside>
      )}
      {book.kind !== "b" && <SlipSheet className={cn("bg-sk-frame/80 backdrop-blur", book.kind === "pm" && "xl:hidden")} {...slipProps} />}
    </div>
  );
}
