import { Tv } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useExchange } from "@/config/brand";
import { cn, formatINR } from "@/lib/utils";
import { Badge } from "@/ui/badge";

import { SIDE_LABEL, sideTone } from "./bet-math";
import { hasScore, marketFlag, priceText, scoreText, startText, termsText } from "./labels";
import { EXCHANGE_FLASH, useJustChanged } from "./use-just-changed";

// Each part has a classic look and an exchange one (brand layout "exchange":
// flat light-blue back and pink lay cells, square rows on grey).

export function LiveBadge({ fixture }) {
  const exchange = useExchange();
  if (fixture.inPlay) {
    // On the exchange's coloured bar the badge is solid: red on a tint cannot be read there.
    return (
      <Badge variant="destructive" className={cn("gap-1.5", exchange && "border-transparent bg-destructive text-white")}>
        <span className="size-1.5 animate-pulse rounded-full bg-current" />
        Live
      </Badge>
    );
  }
  return <span className={cn("text-xs", exchange ? "opacity-80" : "text-muted-foreground")}>{startText(fixture.startTime)}</span>;
}

/** Home and away with their scores (or just the names before the start). */
export function Teams({ fixture, large = false }) {
  const row = (name, score) => (
    <div className="flex items-baseline justify-between gap-3">
      <span className={cn("truncate font-semibold", large ? "text-lg" : "text-sm")}>{name}</span>
      {hasScore(fixture.scoreboard) && (
        // A score in parts (tennis sets: "6 1") gets a clear gap between them, so it never reads as "61".
        <span className={cn("flex shrink-0 font-display font-bold tabular-nums", large ? "gap-3 text-2xl" : "gap-2 text-base")}>
          {String(score || "–")
            .split(" ")
            .map((part, i) => (
              <span key={i}>{part}</span>
            ))}
        </span>
      )}
    </div>
  );
  return (
    <div className="space-y-1">
      {row(fixture.home, fixture.scoreboard?.home)}
      {row(fixture.away, fixture.scoreboard?.away)}
    </div>
  );
}

const TONE = {
  for: "border-sky-400/30 bg-sky-400/15 text-sky-200 hover:bg-sky-400/25",
  against: "border-rose-400/30 bg-rose-400/15 text-rose-200 hover:bg-rose-400/25",
};
const EXCHANGE_TONE = {
  for: "bg-back text-back-foreground hover:brightness-95",
  against: "bg-lay text-lay-foreground hover:brightness-95",
};

// On at once, then a short fade back: a price that moved must be seen on a dark page.
const FLASH = "border-amber-300 !bg-amber-300 !text-black ring-2 ring-amber-300/70 duration-0";

/** A market's status written across its back and lay prices (suspended, interval, closed, result declared…). */
export function PriceFlag({ flag, className }) {
  const exchange = useExchange();
  if (!flag) return null;
  if (exchange) {
    // The text scales to what it covers (a 60px price cell or a whole row), so "Result declared"
    // never runs past a narrow cell.
    return (
      <span className={cn("absolute inset-0 z-10 flex items-center justify-center bg-black/65 px-0.5 text-center font-bold uppercase !text-white [container-type:inline-size]", className)}>
        <span className="w-full text-[clamp(9px,15cqw,13px)] leading-[1.1] [overflow-wrap:anywhere]">{flag.label}</span>
      </span>
    );
  }
  return (
    <span className={cn("absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-background/80 px-1 text-center text-[11px] font-bold uppercase leading-tight tracking-wider backdrop-blur-[1px]", flag.tone, className)}>
      {flag.label}
    </span>
  );
}

/** A price the player can tap. `top` is the price (or the line), `bottom` an optional second line. It lights up briefly when they change.
 *  `size` is the amount waiting at the price, on that second line (exchange markets only); the tile lights up when it moves too. */
export function PriceButton({ side, top, bottom: second, size, selected, disabled, onClick, label, compact = false }) {
  const moved = useJustChanged(`${top ?? ""}|${second ?? ""}|${size ?? ""}`) && top != null;
  const bottom = second ?? size;
  if (useExchange()) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={label}
        aria-pressed={selected}
        className={cn(
          "flex flex-col items-center justify-center text-base font-bold tabular-nums transition-colors duration-300",
          compact ? "h-9 w-14" : "h-[34px] w-[55px] sm:w-[60px]",
          EXCHANGE_TONE[sideTone(side)],
          disabled && "cursor-not-allowed hover:brightness-100",
          moved && EXCHANGE_FLASH,
          selected && "ring-2 ring-inset ring-exch-slate",
        )}
      >
        <span className="leading-none">{top ?? "-"}</span>
        {bottom != null && <span className="mt-0.5 text-[11px] font-medium leading-none">{bottom}</span>}
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border text-sm font-bold tabular-nums transition-colors duration-300",
        compact ? "h-9 w-14" : "h-12 w-[4.5rem]",
        disabled ? "cursor-not-allowed border-border bg-muted/40 text-muted-foreground" : TONE[sideTone(side)],
        moved && FLASH,
        selected && "ring-2 ring-primary",
      )}
    >
      <span>{top ?? "–"}</span>
      {bottom != null && <span className="text-[10px] font-medium opacity-80">{bottom}</span>}
    </button>
  );
}

const CELL_TONE = {
  for: "bg-sky-400/15 text-sky-200 hover:bg-sky-400/30",
  against: "bg-rose-400/15 text-rose-200 hover:bg-rose-400/30",
};
const EXCHANGE_CELL_TONE = {
  for: "bg-back text-back-foreground hover:brightness-95",
  against: "bg-lay text-lay-foreground hover:brightness-95",
};

/** The three outcomes of a winner market in list order: 1 (home), X (draw, if there is one), 2 (away). */
export const outcomesOf = (fixture) => {
  const all = fixture.headline?.selections ?? [];
  const named = (name) => all.find((s) => s.name === name);
  const isDraw = (s) => /^(the )?draw$/i.test(s.name.trim());
  // A feed can spell a team one way on the match and another on the market: then the side left over is that team.
  const home = named(fixture.home) ?? all.find((s) => s.name !== fixture.away && !isDraw(s)) ?? null;
  const away = named(fixture.away) ?? all.findLast((s) => s !== home && !isDraw(s)) ?? null;
  const draw = all.find(isDraw) ?? all.find((s) => s !== home && s !== away) ?? null;
  return [
    ["1", home, fixture.home],
    ["X", draw, "the draw"],
    ["2", away, fixture.away],
  ];
};

/**
 * A match as one line of a list: who is playing, the state of play, and the
 * back and lay price on each outcome (1, X, 2). Tapping a price opens the
 * match with that bet ready on the slip; tapping anywhere else opens the match.
 */
/** "Dec 05 2026 13:30 (IST)": how the exchange writes a match's start, in India time. */
const IST = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const istDate = (iso) => {
  const p = Object.fromEntries(IST.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return `${p.month} ${p.day} ${p.year} ${p.hour}:${p.minute} (IST)`;
};

/** The small dark ball before a match's name in the exchange's list. */
const SportBall = ({ className }) => (
  <svg viewBox="0 0 20 20" className={cn("size-4 shrink-0", className)} aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="#222" />
    <path d="M4.2 4.6c2.6 2.3 4 5.6 3.8 9.4M15.8 4.6c-2.6 2.3-4 5.6-3.8 9.4" fill="none" stroke="#fff" strokeWidth="1.3" />
  </svg>
);

/** "Virtual" before a virtual match's name in a list. */
const VirtualTag = () => <span className="mr-1.5 inline-block rounded-sm bg-fuchsia-600 px-1 align-[1px] text-[10px] font-bold uppercase leading-4 text-white">Virtual</span>;

export function MatchRow({ fixture }) {
  const navigate = useNavigate();
  const exchange = useExchange();
  const market = fixture.headline;
  const virtual = fixture.sport === "VCRICKET";
  // Null while the prices stand (open, or just a ball being bowled); otherwise the status shown across them.
  const flag = marketFlag(market);
  const state = fixture.inPlay ? [scoreText(fixture.scoreboard), fixture.scoreboard?.text].filter(Boolean).join(" · ") : startText(fixture.startTime);
  const cells = outcomesOf(fixture).flatMap(([code, selection, name]) =>
    ["BACK", "LAY"].map((side) => (
      <OddsCell
        key={code + side}
        side={side}
        // Virtual cricket is back only: its lay cells stay empty.
        price={selection && !(virtual && side === "LAY") ? (side === "BACK" ? selection.back : selection.lay) : null}
        dim={Boolean(flag)}
        label={`${SIDE_LABEL[side]} ${name}`}
        onClick={() => navigate(`/sports/${fixture.id}`, { state: { pick: { marketId: market.id, side, selectionId: selection.id, price: side === "BACK" ? selection.back : selection.lay } } })}
      />
    )),
  );

  if (exchange) {
    // Wide screens: one row, the ball and "Home v Away / Dec 05 2026 13:30 (IST)", the marks,
    // then the six price cells. Phones: a card, the name in bold over the start in red, the
    // marks on the right, then "1 X 2" over the six cells. A phone card is always 83px tall
    // (the name stays on one line), so the home page's scroll box shows exactly three.
    return (
      <article className="relative h-[83px] overflow-hidden border-b border-[#c7c8ca] bg-table px-2.5 py-[3px] md:flex md:h-auto md:overflow-visible md:min-h-[30px] md:items-stretch md:bg-card md:p-0 md:hover:bg-row">
        <div className="flex min-w-0 flex-1 items-start gap-2 md:items-center md:pl-[15px]">
          <div className="min-w-0 flex-1">
            {/* The name is the link; it is stretched over the whole row. */}
            <Link to={`/sports/${fixture.id}`} className="flex items-center gap-1.5 text-[15px] font-bold leading-[18px] text-foreground outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring md:text-sm md:font-normal">
              <SportBall className="hidden md:block" />
              <span className="min-w-0 truncate">
                {virtual && <VirtualTag />}
                {fixture.home} v {fixture.away}
                <span className="hidden md:inline"> / {istDate(fixture.startTime)}</span>
              </span>
            </Link>
            <p className="truncate text-[13px] leading-4 text-[#ff0000] md:hidden">{istDate(fixture.startTime)}</p>
          </div>
          <span className="flex h-[18px] shrink-0 items-center justify-end gap-2 md:h-auto md:w-[90px] md:pr-3 md:pt-0">
            {fixture.inPlay && <span className="size-3 rounded-full bg-[#28a745] max-md:bg-[#8bc34a]" title="In play" />}
            {(fixture.inPlay || fixture.live) && <Tv className="size-4" aria-label="Live" strokeWidth={2.2} />}
            {virtual && <span className="text-[13px] font-bold">V</span>}
          </span>
        </div>

        <div className="relative z-10 shrink-0 md:w-[37%] md:min-w-[330px]">
          <div className="grid grid-cols-3 text-center text-[13px] font-bold leading-4 md:hidden">
            <span>1</span>
            <span>X</span>
            <span>2</span>
          </div>
          <div className="relative grid h-[26px] grid-cols-6 gap-px md:h-full md:gap-0">
            {cells}
            <PriceFlag flag={flag} />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="relative flex flex-col gap-2 px-3 py-2.5 transition-colors hover:bg-accent/30 sm:px-4 md:flex-row md:items-center md:gap-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] text-muted-foreground">{fixture.competition}</p>
        {/* The name is the link; it is stretched over the whole row. */}
        <Link to={`/sports/${fixture.id}`} className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
          {virtual && <VirtualTag />}
          {fixture.home} <span className="font-normal text-muted-foreground">v</span> {fixture.away}
        </Link>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
          {fixture.inPlay && (
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold uppercase text-destructive">
              <span className="size-1.5 animate-pulse rounded-full bg-current" />
              Live
            </span>
          )}
          <span className="truncate">{state}</span>
        </p>
      </div>

      <div className="relative z-10 shrink-0 md:w-80">
        <div className="grid grid-cols-3 pb-0.5 text-center text-[10px] font-semibold text-muted-foreground">
          <span>1</span>
          <span>X</span>
          <span>2</span>
        </div>
        <div className="relative grid grid-cols-6 gap-1">
          {cells}
          <PriceFlag flag={flag} className="rounded-md" />
        </div>
      </div>

      {fixture.stake && (
        <p className="shrink-0 text-right text-[11px] tabular-nums text-muted-foreground md:w-32">
          Min {fixture.stake.min.toLocaleString("en-IN")} · Max {fixture.stake.max.toLocaleString("en-IN")}
        </p>
      )}
    </article>
  );
}


/** One back or lay price in a list row. It lights up briefly when the price changes. */
function OddsCell({ side, price, dim, label, onClick }) {
  const moved = useJustChanged(price);
  if (useExchange()) {
    return (
      <button
        type="button"
        disabled={!price || dim}
        aria-label={`${label} at ${price ? priceText(price) : "no price"}`}
        onClick={onClick}
        className={cn("h-full min-h-[26px] text-sm font-bold tabular-nums md:min-h-[30px] transition-colors duration-300", EXCHANGE_CELL_TONE[sideTone(side)], moved && EXCHANGE_FLASH, (!price || dim) && "cursor-default hover:brightness-100")}
      >
        {price ? priceText(price) : "-"}
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={!price || dim}
      aria-label={`${label} at ${price ? priceText(price) : "no price"}`}
      onClick={onClick}
      className={cn("h-9 rounded-md border border-transparent text-sm font-bold tabular-nums transition-colors duration-300", CELL_TONE[sideTone(side)], moved && FLASH, (!price || dim) && "cursor-default hover:bg-inherit", !price && "opacity-60")}
    >
      {price ? priceText(price) : "–"}
    </button>
  );
}

const BET_STATE = {
  PENDING: { label: "Placing…", variant: "secondary" },
  ACCEPTED: { label: "Open", variant: "default" },
  REJECTED: { label: "Not placed", variant: "outline" },
  WON: { label: "Won", variant: "success" },
  LOST: { label: "Lost", variant: "destructive" },
  VOID: { label: "Void", variant: "outline" },
};

export function BetRow({ bet, showFixture = true }) {
  const exchange = useExchange();
  const state = BET_STATE[bet.status === "SETTLED" ? bet.outcome : bet.status] ?? BET_STATE.PENDING;
  const forSide = sideTone(bet.side) === "for";
  return (
    <li className={exchange ? "space-y-1.5 px-2 py-2" : "space-y-1.5 px-4 py-3"}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {showFixture && <p className="truncate text-xs text-muted-foreground">{bet.fixtureName}</p>}
          <p className="truncate text-sm font-semibold">{bet.marketName}</p>
          <p className="truncate text-sm">
            <span className={cn("font-semibold", exchange ? ["px-1", forSide ? "bg-back text-back-foreground" : "bg-lay text-lay-foreground"] : forSide ? "text-sky-300" : "text-rose-300")}>{SIDE_LABEL[bet.side]}</span>{" "}
            {bet.kind === "RUNNERS" ? bet.selectionName : ""} <span className="tabular-nums text-muted-foreground">{termsText(bet)}</span>
          </p>
        </div>
        <Badge variant={state.variant} className="shrink-0">
          {state.label}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
        <span>Stake {formatINR(bet.stake)}</span>
        {bet.status === "SETTLED" ? <span>Returned {formatINR(bet.payout)}</span> : bet.status !== "REJECTED" && <span>To win {formatINR(bet.potentialProfit)}</span>}
        {bet.liability !== bet.stake && bet.status !== "REJECTED" && <span>At risk {formatINR(bet.liability)}</span>}
      </div>
      {bet.status === "REJECTED" && bet.rejectReason && <p className="text-xs text-destructive">{bet.rejectReason}</p>}
    </li>
  );
}
