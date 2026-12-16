import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { marketFlag } from "./labels";

// A market's live prices as the players see them, read-only: the same wording, the same flash
// when a price moves and the same status written across the prices as the player app.

/** True for a moment after `value` changes to a new one: the cue that a price has just moved. */
function useJustChanged(value, ms = 900) {
  const last = useRef(value);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const before = last.current;
    last.current = value;
    if (before === value) return undefined;
    setOn(true);
    const timer = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return on;
}

// The light "saffron" theme shows them as the exchange does: light-blue back, pink lay, a yellow flash.
const TONE = {
  for: "border-sky-400/30 bg-sky-400/15 text-sky-200 saffron:border-transparent saffron:bg-back saffron:text-card-foreground",
  against: "border-rose-400/30 bg-rose-400/15 text-rose-200 saffron:border-transparent saffron:bg-lay saffron:text-card-foreground",
};
const FLASH = "border-amber-300 bg-amber-300/40 text-amber-50 ring-2 ring-amber-300/70 saffron:!bg-[#f8e71c] saffron:text-black saffron:ring-0";
const WIDTH = "w-[4.5rem]";

/** One price. `top` is the price (or the line), `bottom` an optional second line. It lights up briefly when it changes. */
function Price({ tone, top, bottom, label }) {
  const moved = useJustChanged(`${top ?? ""}|${bottom ?? ""}`) && top != null;
  return (
    <span
      aria-label={label}
      className={cn("flex h-11 flex-col items-center justify-center rounded-lg border text-sm font-bold tabular-nums transition-colors duration-300", WIDTH, top == null ? "border-border bg-muted/40 text-muted-foreground" : TONE[tone], moved && FLASH)}
    >
      <span>{top ?? "–"}</span>
      {bottom != null && <span className="text-[10px] font-medium opacity-80">{bottom}</span>}
    </span>
  );
}

function Flag({ flag }) {
  if (!flag) return null;
  return <span className={cn("absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-background/80 px-1 text-center text-[11px] font-bold uppercase leading-tight tracking-wider backdrop-blur-[1px]", flag.tone)}>{flag.label}</span>;
}

const Heads = ({ left, right }) => (
  <div className="flex justify-end gap-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
    <span className={cn(WIDTH, "text-center")}>{left}</span>
    <span className={cn(WIDTH, "text-center")}>{right}</span>
  </div>
);

/** A market's back and lay prices (or its No and Yes lines), with its status across them when betting is stopped. */
export function MarketPrices({ market }) {
  const flag = marketFlag(market);

  if (market.kind === "LINE") {
    const { noLine, noRate, yesLine, yesRate } = market.line ?? {};
    return (
      <div>
        <Heads left="No" right="Yes" />
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">Line <span className="text-xs font-normal text-muted-foreground">· rate below</span></span>
          <span className="relative flex shrink-0 gap-2">
            <Price tone="against" top={noLine} bottom={noRate} label={`No ${noLine ?? "no line"} at ${noRate ?? "no rate"}`} />
            <Price tone="for" top={yesLine} bottom={yesRate} label={`Yes ${yesLine ?? "no line"} at ${yesRate ?? "no rate"}`} />
            <Flag flag={flag} />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Heads left="Back" right="Lay" />
      <ul className="space-y-1.5">
        {market.selections.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-sm font-medium">{s.name}</span>
            <span className="relative flex shrink-0 gap-2">
              <Price tone="for" top={s.back?.toFixed(2)} label={`Back ${s.name} at ${s.back ?? "no price"}`} />
              <Price tone="against" top={s.lay?.toFixed(2)} label={`Lay ${s.name} at ${s.lay ?? "no price"}`} />
              <Flag flag={flag} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
