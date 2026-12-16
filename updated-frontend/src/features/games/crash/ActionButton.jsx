import { Loader2 } from "lucide-react";

import "@/features/games/art/game-art.css";
import { cn } from "@/lib/utils";

const TONES = {
  bet: "from-emerald-400 via-emerald-500 to-green-700 shadow-[0_12px_30px_-12px_rgba(16,185,129,0.9)]",
  cancel: "from-rose-500 via-rose-600 to-red-800 shadow-[0_12px_30px_-12px_rgba(225,29,72,0.9)]",
  cashout: "from-amber-300 via-amber-500 to-orange-600 animate-cashout-pulse text-amber-950",
  over: "from-emerald-400 via-emerald-500 to-green-700 shadow-[0_12px_30px_-12px_rgba(16,185,129,0.9)]",
  under: "from-rose-500 via-rose-600 to-red-800 shadow-[0_12px_30px_-12px_rgba(225,29,72,0.9)]",
  idle: "from-slate-600 to-slate-800",
};

// The bet slip's flat button colours.
const SLIP_TONES = {
  bet: "bg-[#4f9a2c] enabled:hover:bg-[#59a933]",
  cancel: "bg-[#c8302c] enabled:hover:bg-[#d63a35]",
  cashout: "bg-[#e48a0e] enabled:hover:bg-[#f09a1e] animate-cashout-pulse",
  idle: "bg-[#3a3b3d]",
};

/**
 * The big button of a crash bet panel: a caption over a large value. `compact` is the bet
 * slip's flat version (BetSlip.jsx), which fills the slip's height.
 */
export function ActionButton({ tone, caption, value, note, busy, disabled, onClick, className, compact = false }) {
  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className={cn(
          "flex h-full min-h-[66px] w-full min-w-0 flex-col items-center justify-center rounded-2xl px-1.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.18)] transition-all duration-150 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60",
          SLIP_TONES[tone] ?? SLIP_TONES.bet,
          className,
        )}
      >
        {busy ? (
          <Loader2 className="size-6 animate-spin" />
        ) : (
          <>
            <span className="text-sm uppercase leading-none sm:text-xl">{caption}</span>
            <span className="mt-0.5 max-w-full truncate whitespace-nowrap text-base font-bold leading-tight tabular-nums sm:text-[26px]">{value}</span>
            {note && <span className="max-w-full truncate whitespace-nowrap text-[10px] leading-tight opacity-85 sm:text-xs">{note}</span>}
          </>
        )}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className={cn(
        "ga-btn-3d relative flex min-h-[84px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-b px-3 text-white transition-all duration-200",
        "enabled:hover:brightness-110 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55",
        TONES[tone],
        className,
      )}
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
      {busy ? (
        <Loader2 className="size-6 animate-spin" />
      ) : (
        <>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] opacity-90">{caption}</span>
          <span className="font-display text-xl font-black leading-tight tabular-nums sm:text-2xl">{value}</span>
          {note && <span className="whitespace-nowrap text-[10px] font-semibold opacity-80">{note}</span>}
        </>
      )}
    </button>
  );
}

/** The two-tab switch at the top of a bet panel. */
export function PanelTabs({ tabs, value, onChange }) {
  return (
    <div className="flex rounded-full bg-black/40 p-0.5 text-xs font-bold">
      {tabs.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={cn(
            "rounded-full px-4 py-1 transition-colors",
            value === key ? "bg-white/15 text-white shadow-inner" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const panelClass =
  "relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-black/55 to-black/75 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_10px_24px_rgba(0,0,0,.45)] backdrop-blur-sm sm:p-4";
