import { Minus, Plus } from "lucide-react";

import { amountDown, amountUp } from "@/features/games/crash/crash-math";
import { cn } from "@/lib/utils";

// Bet amount with -/+ (steps that grow with the amount), halve/double and quick amounts.
export function AmountInput({ value, onChange, min, max, disabled, presets = [10, 50, 100, 500] }) {
  const clamp = (next) => Math.min(max ?? next, Math.max(min ?? 1, Math.round(next)));
  // 20 up to 100, 50 up to 500, 100 up to 1,000, then bigger steps (crash-math.js).
  const less = () => onChange(clamp(amountDown(value)));
  const more = () => onChange(clamp(amountUp(value)));
  const input = (className) => (
    <input
      value={value}
      disabled={disabled}
      inputMode="numeric"
      onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, "")) || 0)}
      onBlur={() => onChange(clamp(value))}
      className={className}
      aria-label="Bet amount"
    />
  );

  const button = "flex size-8 items-center justify-center rounded-md bg-secondary text-foreground hover:bg-accent disabled:opacity-50";
  return (
    <div className="space-y-2">
      <div className="flex h-10 items-center gap-1.5 rounded-lg border bg-background/60 px-1.5">
        <button type="button" className={button} disabled={disabled} onClick={less} aria-label="Less">
          <Minus className="size-3.5" />
        </button>
        {input("min-w-[3.5rem] flex-1 bg-transparent text-center text-base font-bold tabular-nums outline-none")}
        <button type="button" className={button} disabled={disabled} onClick={more} aria-label="More">
          <Plus className="size-3.5" />
        </button>
        <button type="button" className={cn(button, "w-9 text-xs font-bold")} disabled={disabled} onClick={() => onChange(clamp(value / 2))}>
          ½
        </button>
        <button type="button" className={cn(button, "w-9 text-xs font-bold")} disabled={disabled} onClick={() => onChange(clamp(value * 2))}>
          2×
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={disabled}
            onClick={() => onChange(clamp(preset))}
            className={cn(
              "h-7 min-w-0 whitespace-nowrap rounded-md border px-0.5 text-[11px] font-semibold tabular-nums transition-colors disabled:opacity-50",
              value === preset ? "border-primary bg-primary/15" : "text-muted-foreground hover:text-foreground",
            )}
          >
            ₹{preset}
          </button>
        ))}
      </div>
    </div>
  );
}
