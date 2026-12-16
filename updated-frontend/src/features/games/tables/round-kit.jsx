import { useRef, useState } from "react";
import { Eraser, Repeat2 } from "lucide-react";

import { sfx } from "@/features/games/art/sfx";
import { Chip } from "@/features/games/tables/Chips";
import { cn, formatINR } from "@/lib/utils";

/**
 * Chip betting on a shared round: the chosen chip, a bet on a spot, and
 * Repeat (last round's bets again), Double (this round's bets again) and
 * Clear. `v` is useRoundView's result.
 */
export function useChipBets(v, chips) {
  const [chip, setChip] = useState(chips[0]);
  const last = useRef({ round: null, bets: [] });
  const mine = v.t.mine.filter((b) => b.round_no === v.round?.round_no);
  if (mine.length && last.current.round !== v.round?.round_no && !v.open) last.current = { round: v.round?.round_no, bets: mine.map((b) => ({ key: b.key, amount: b.amount })) };
  const place = async (key, amount = chip) => {
    if (!v.open) return null;
    return v.t.placeBet(key, amount);
  };
  const repeat = async () => {
    for (const b of last.current.bets) await place(b.key, b.amount);
  };
  const double = async () => {
    for (const b of mine) await place(b.key, b.amount);
  };
  const clear = () => v.open && v.t.clearBets();
  return { chip, setChip, place, repeat, double, clear, canRepeat: last.current.bets.length > 0 && mine.length === 0, mine };
}

export function ChipRail({ chips, chip, setChip, disabled, size = 46 }) {
  return (
    <div className="flex items-center justify-center gap-1.5 overflow-x-auto px-1 py-2 sm:gap-2.5">
      {chips.map((c) => (
        <Chip key={c} value={c} size={size} selected={chip === c} disabled={disabled} onClick={() => (sfx.chip(), setChip(c))} />
      ))}
    </div>
  );
}

export function BetTools({ bets, open, className }) {
  const btn = "flex size-10 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white transition hover:bg-black/50 disabled:opacity-40";
  return (
    <div className={cn("flex items-center justify-center gap-3", className)}>
      <button type="button" className={btn} disabled={!open || !bets.mine.length} onClick={bets.clear} aria-label="Clear bets">
        <Eraser className="size-4" />
      </button>
      <button type="button" className={btn} disabled={!open || !bets.canRepeat} onClick={bets.repeat} aria-label="Repeat last bets">
        <Repeat2 className="size-4" />
      </button>
      <button type="button" className={cn(btn, "text-xs font-black")} disabled={!open || !bets.mine.length} onClick={bets.double} aria-label="Double bets">
        x2
      </button>
    </div>
  );
}

/** A stake badge on a bet spot. */
export function Stake({ amount, className }) {
  if (!amount) return null;
  return <span className={cn("ga-pop-in absolute -right-1.5 -top-2 z-10 rounded-full border-2 border-white bg-amber-500 px-1.5 text-[10px] font-black leading-4 text-white shadow-lg", className)}>{formatINR(amount).replace(".00", "")}</span>;
}

/**
 * The round's timer bar with its status line. While bets are open it runs
 * down the betting time; after the deal (`next`: { left, total }) it fills up
 * to the next round; in between (bets closed, cards or wheel still to come)
 * it shows a moving stripe, so the line is never a dead, empty bar.
 */
export function RoundTimer({ open, left, total, next, status, className }) {
  const waitingNext = !open && next && next.total > 0;
  return (
    <div className={cn("space-y-1", className)}>
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className={cn(open ? "text-emerald-300" : "text-amber-200")}>{status}</span>
        {open && <span className={cn("tabular-nums", left <= 3 ? "text-rose-300" : "text-white")}>{Math.ceil(left)}s</span>}
        {waitingNext && next.left > 0.2 && <span className="tabular-nums text-white/70">Next round {Math.ceil(next.left)}s</span>}
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-black/40">
        {open ? (
          <div className={cn("h-full rounded-full", left <= 3 ? "bg-rose-400" : "bg-emerald-400")} style={{ width: `${Math.min(100, (left / total) * 100)}%` }} />
        ) : waitingNext ? (
          <div className="h-full rounded-full bg-amber-300/80" style={{ width: `${Math.min(100, (1 - next.left / next.total) * 100)}%` }} />
        ) : (
          <div className="timer-indeterminate absolute inset-y-0 w-1/3 rounded-full bg-amber-300/70" />
        )}
      </div>
    </div>
  );
}

const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };

/** A die face: white with black pips (a red 1) or red with white pips. */
export function Die({ value, red, className, style }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={red ? "bz-red" : "bz-white"} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={red ? "#f87171" : "#ffffff"} />
          <stop offset="1" stopColor={red ? "#991b1b" : "#cbd5e1"} />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="20" fill={`url(#${red ? "bz-red" : "bz-white"})`} stroke={red ? "#7f1d1d" : "#64748b"} strokeWidth="3" />
      <rect x="10" y="8" width="80" height="20" rx="10" fill="#fff" opacity=".25" />
      {(PIPS[value] ?? []).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="8.5" fill={red ? "#fff" : value === 1 ? "#dc2626" : "#111827"} />
      ))}
    </svg>
  );
}

