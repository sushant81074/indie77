import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Lock, Ticket, X } from "lucide-react";
import { Link } from "react-router-dom";

import { useSlipOpen } from "@/app/layout/skins/phone-bar";
import { cn } from "@/lib/utils";
import { isPicked, useSlip } from "@/stores/slip-store";
import { useIsAuthenticated } from "@/stores/session-store";

import { BetSlip } from "../BetSlip";
import { MyBets } from "../SportsPage";
import { marketFlag, priceText } from "../labels";
import { outcomesOf } from "../parts";
import { CASINO_FLASH, useJustChanged } from "../use-just-changed";
import { useFixture } from "../use-sports";

// Pieces the casino sportsbooks share (features/sports/casino/book.js): the price buttons and the
// bet slip. What the list shows and the dates are in ./book-data.js.

/**
 * One price of a match's main market (the Back price, as the reference sportsbooks show one price
 * per outcome). Tapping it puts the bet on the slip.
 */
export function Price({ fixture, code, className, priceClass, labelClass, label, labelFirst = false, selectedClass = "ring-2 ring-inset ring-primary" }) {
  const pick = useSlip((s) => s.pick);
  const setPick = useSlip((s) => s.setPick);
  const market = fixture.headline;
  const [, selection, name] = outcomesOf(fixture).find(([c]) => c === code) ?? [];
  const flag = marketFlag(market);
  const value = selection?.back ?? null;
  const off = !market || !selection || !value || Boolean(flag);
  const moved = useJustChanged(value) && !off;
  const picked = market && selection && isPicked(pick, market.id, "BACK", selection.id);
  const text = label === undefined ? null : label === true ? (code === "X" ? "Draw" : name) : label;
  return (
    <button
      type="button"
      disabled={off}
      aria-label={`${name ?? code} at ${value ? priceText(value) : "no price"}`}
      onClick={() => setPick({ fixtureId: fixture.id, marketId: market.id, side: "BACK", selectionId: selection.id, price: value })}
      className={cn("flex min-w-0 items-center justify-center gap-1 tabular-nums transition-[filter] enabled:hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-60", className, picked && selectedClass, moved && CASINO_FLASH)}
    >
      {text != null && labelFirst && <span className={cn("truncate", labelClass)}>{text}</span>}
      <span className={priceClass}>{flag || (!value && selection) ? <Lock className="size-3.5" /> : value ? priceText(value) : "–"}</span>
      {text != null && !labelFirst && <span className={cn("truncate", labelClass)}>{text}</span>}
    </button>
  );
}

/** The slip's body for the bet on it: follows its match's market live. */
function Picked({ pick, onClear }) {
  const setPick = useSlip((s) => s.setPick);
  const { markets, missing } = useFixture(pick.fixtureId);
  const market = markets?.find((m) => m.id === pick.marketId);
  useEffect(() => {
    if (missing) onClear();
  }, [missing, onClear]);
  if (!markets) return <p className="px-4 py-8 text-center text-sm text-sk-sub">Loading the bet…</p>;
  return <BetSlip look="casino" pick={pick} market={market} onClose={onClear} onChange={(next) => setPick({ ...next, fixtureId: pick.fixtureId })} />;
}

/**
 * The bet slip: its head (in the skin's shape), Bet slip / My bets tabs, and the bet on it or
 * "No odds selected". `headClass` the head, `tabsClass` / `tabClass` / `activeTabClass` the tabs.
 */
export function CasinoSlip({ className, headClass, title = "Betslip", tabClass, activeTabClass, emptyText = "No odds selected", emptyNote, bodyClass }) {
  const pick = useSlip((s) => s.pick);
  const clear = useSlip((s) => s.clear);
  const isAuthenticated = useIsAuthenticated();
  const [tab, setTab] = useState("slip");
  useSlipOpen(Boolean(pick));
  useEffect(() => {
    if (pick) setTab("slip");
  }, [pick]);
  return (
    <section aria-label="Bet slip" className={cn("overflow-hidden bg-sk-panel", className)}>
      <h2 className={cn("relative flex h-11 items-center gap-2 px-4 text-sm font-semibold", headClass)}>
        <Ticket className="size-4" /> {title}
        {pick && (
          <button type="button" onClick={clear} aria-label="Clear the bet slip" className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded opacity-80 hover:opacity-100">
            <X className="size-4" />
          </button>
        )}
      </h2>
      <div className="grid grid-cols-2 border-b border-sk-line">
        {[
          ["slip", "Bet slip"],
          ["mine", "My bets"],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={cn("h-10 border-b-2 border-transparent text-sm font-medium text-sk-sub hover:text-foreground", tabClass, tab === key && cn("border-primary text-foreground", activeTabClass))}>
            {label}
          </button>
        ))}
      </div>
      <div className={bodyClass}>
        {tab === "slip" ? (
          pick ? (
            <Picked key={`${pick.fixtureId}|${pick.marketId}|${pick.selectionId}|${pick.side}`} pick={pick} onClear={clear} />
          ) : (
            <div className="px-4 py-10 text-center">
              <p className="text-base font-semibold text-foreground">{emptyText}</p>
              {emptyNote && <p className="mt-1 text-xs text-sk-sub">{emptyNote}</p>}
            </div>
          )
        ) : isAuthenticated ? (
          <MyBets emptyText="You have no sports bets yet." />
        ) : (
          <p className="px-4 py-8 text-center text-sm text-sk-sub">
            <Link to="/login" className="font-bold text-sk-ink underline">
              Log in
            </Link>{" "}
            to see your bets.
          </p>
        )}
      </div>
    </section>
  );
}

/** Below the slip column's width (phones, tablets): the slip rises from the foot while a bet is on it. */
export function SlipSheet({ className, ...slip }) {
  const pick = useSlip((s) => s.pick);
  if (!pick) return null;
  return (
    <div className={cn("fixed inset-x-0 bottom-[var(--phone-bar,0px)] z-40 max-h-[calc(75vh-var(--phone-bar,0px))] overflow-y-auto p-2 shadow-[0_-8px_30px_rgba(0,0,0,.45)] xl:hidden", className)}>
      <CasinoSlip {...slip} />
    </div>
  );
}

/** The winstler platform's slip: a bar at the foot ("Bet slip | My bets") that opens upwards. */
export function DockedSlip({ book }) {
  const pick = useSlip((s) => s.pick);
  const [open, setOpen] = useState(false);
  // A new pick opens the slip, as on the reference.
  useEffect(() => {
    if (pick) setOpen(true);
  }, [pick]);
  return (
    <div className="fixed bottom-[var(--phone-bar,0px)] right-0 z-30 w-full sm:right-4 sm:w-[310px]">
      {open && <CasinoSlip className="max-h-[70vh] overflow-y-auto rounded-t-md shadow-[0_-8px_30px_rgba(0,0,0,.45)]" headClass={book.slipHead} />}
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-11 w-full items-center justify-between bg-sk-head px-5 text-sm font-semibold uppercase text-foreground sm:rounded-t-md">
        Bet slip {open ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />} <span className="text-sk-sub">My bets</span>
      </button>
    </div>
  );
}
