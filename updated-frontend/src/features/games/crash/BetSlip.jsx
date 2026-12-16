import { Minus, Plus, RotateCw, X } from "lucide-react";

import { amountDown, amountUp, floor2, multiplierDown, multiplierUp } from "@/features/games/crash/crash-math";
import { cn, formatINR } from "@/lib/utils";

const short = (value) => (value >= 1000 ? `${value / 1000}K` : String(value));

/**
 * One crash bet slip, shared by every crash game and Aviator. It is compact enough for two
 * slips to fit under the stage on a phone: a − amount + pill over four quick amounts, the big
 * button beside them, and under both an Autoplay switch (a bet every round) and Auto Cash Out
 * (opens a multiplier to cash out at, with − and + to step it).
 *  - `amount`: { value, onChange, min, max, presets (four) }
 *  - `auto`: { autoBet, setAutoBet, autoOn, setAutoOn, autoValue, setAutoValue, minAuto, autoValid }
 *  - `locked`: a bet is in, so the amount and auto cash-out can't change.
 */
export function BetSlip({ lastWin, amount, action, auto, locked }) {
  const { value, onChange, min, max, presets } = amount;
  const clamp = (next) => Math.min(max ?? next, Math.max(min ?? 1, Math.round(next)));
  const { autoBet, setAutoBet, autoOn, setAutoOn, autoValue, setAutoValue, minAuto, autoValid } = auto;
  const quick = (presets?.length ? presets : [min ?? 10, 100, 500, 1000]).slice(0, 4);
  const multStep = "flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0f0f10] text-white/90 transition-colors hover:bg-white/15 disabled:opacity-40";
  // − and + step the auto cash-out multiplier (0.10 under 3x, 0.50 under 10x, then 1 and 10).
  const nudge = (move) => setAutoValue((current) => Math.max(minAuto, move(Math.max(minAuto, Number(current) || minAuto), minAuto)).toFixed(2));
  const step = "flex size-7 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10 disabled:opacity-40 sm:size-8";

  return (
    <section className="relative rounded-2xl bg-[#1b1c1e] p-2 text-white shadow-[0_10px_24px_rgba(0,0,0,.45)] sm:rounded-3xl sm:p-3">
      {lastWin && (
        <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 animate-stage-in whitespace-nowrap rounded-full bg-[#2a6b16] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-lg sm:text-[11px]">
          Won {formatINR(lastWin.payout)} at {Number(lastWin.at).toFixed(2)}x
        </span>
      )}
      <div className="grid grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] gap-x-2 gap-y-1.5 sm:gap-x-3 sm:gap-y-2">
        <div className="flex h-9 items-center rounded-full bg-[#0f0f10] px-1 sm:h-11 sm:px-1.5">
          <button type="button" className={step} disabled={locked} onClick={() => onChange(clamp(amountDown(value)))} aria-label="Less">
            <Minus className="size-4" strokeWidth={2.5} />
          </button>
          <input
            value={value}
            disabled={locked}
            inputMode="numeric"
            onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, "")) || 0)}
            onBlur={() => onChange(clamp(value))}
            className="w-0 min-w-0 flex-1 bg-transparent text-center text-base font-medium tabular-nums text-white outline-none disabled:opacity-70 sm:text-xl"
            aria-label="Bet amount"
          />
          <button type="button" className={step} disabled={locked} onClick={() => onChange(clamp(amountUp(value)))} aria-label="More">
            <Plus className="size-4" strokeWidth={2.5} />
          </button>
        </div>
        <div className="row-span-2">{action}</div>
        <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
          {quick.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={locked}
              onClick={() => onChange(clamp(preset))}
              className={cn(
                "h-6 min-w-0 rounded-full bg-[#0f0f10] text-[11px] tabular-nums transition-colors disabled:opacity-40 sm:h-7 sm:text-sm",
                value === preset ? "text-white ring-1 ring-white/25" : "text-white/80 hover:text-white",
              )}
            >
              {short(preset)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setAutoBet(!autoBet)}
          className={cn(
            "flex h-7 min-w-0 items-center justify-center gap-1.5 rounded-full text-xs transition-colors sm:h-8 sm:text-base",
            autoBet ? "bg-[#4f9a2c]/25 text-[#a8e88a] ring-1 ring-[#4f9a2c]" : "bg-[#2f3032] text-white/90 hover:bg-[#3a3b3d]",
          )}
          aria-pressed={autoBet}
        >
          <RotateCw className={cn("size-3.5 shrink-0 sm:size-4", autoBet && "animate-spin [animation-duration:2.5s]")} />
          <span className="truncate">{autoBet ? "Stop autoplay" : "Autoplay"}</span>
        </button>
        {autoOn ? (
          <div
            className={cn(
              "flex h-7 min-w-0 items-center justify-center gap-0.5 rounded-full bg-[#2f3032] px-1 text-[11px] ring-1 sm:h-8 sm:text-sm",
              autoValid ? "ring-[#e48a0e]/70" : "ring-rose-500",
            )}
            title={autoValid ? undefined : `Auto cash out must be ${minAuto.toFixed(2)}x or more`}
          >
            <button type="button" className={multStep} disabled={locked || Number(autoValue) <= minAuto} onClick={() => nudge(multiplierDown)} aria-label="Lower auto cash out">
              <Minus className="size-3" strokeWidth={3} />
            </button>
            <input
              value={autoValue}
              disabled={locked}
              inputMode="decimal"
              onChange={(event) => setAutoValue(event.target.value.replace(/[^\d.]/g, ""))}
              onBlur={() => setAutoValue((current) => Math.max(minAuto, floor2(Number(current) || minAuto)).toFixed(2))}
              className="w-11 min-w-0 rounded-md bg-[#0f0f10] px-0.5 text-center font-bold tabular-nums text-white outline-none disabled:opacity-60"
              aria-label="Auto cash out multiplier"
            />
            <span className="text-white/70">x</span>
            <button type="button" className={multStep} disabled={locked} onClick={() => nudge(multiplierUp)} aria-label="Raise auto cash out">
              <Plus className="size-3" strokeWidth={3} />
            </button>
            <button type="button" disabled={locked} onClick={() => setAutoOn(false)} className="ml-0.5 flex size-4 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white disabled:opacity-40" aria-label="Turn auto cash out off">
              <X className="size-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={locked}
            onClick={() => setAutoOn(true)}
            className="flex h-7 min-w-0 items-center justify-center rounded-full bg-[#2f3032] text-xs text-white/90 transition-colors hover:bg-[#3a3b3d] disabled:opacity-50 sm:h-8 sm:text-base"
          >
            <span className="truncate">Auto Cash Out</span>
          </button>
        )}
      </div>
    </section>
  );
}
