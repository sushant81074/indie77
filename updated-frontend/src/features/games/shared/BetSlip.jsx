import { useEffect, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

const AMOUNT_PRESETS = [1, 10, 100, 1000];
const DEFAULT_AMOUNT = 10;
const MULTIPLIERS = [1, 5, 10, 20, 50, 100];

export function MultiplierPicker({ value, onChange, className }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {MULTIPLIERS.map((multiplier) => (
        <button
          key={multiplier}
          type="button"
          onClick={() => onChange(multiplier)}
          className={cn(
            "h-8 min-w-12 rounded-md border px-2 text-xs font-semibold transition-colors",
            value === multiplier ? "border-primary bg-primary text-primary-foreground" : "bg-background/40 text-muted-foreground hover:text-foreground"
          )}
        >
          X {multiplier}
        </button>
      ))}
    </div>
  );
}

/**
 * Inline bet slip. The stake per bet is `amount × quantity`, where the
 * quantity is set by -/+ or the X buttons (`multiplier`, optionally
 * controlled by the page); `betCount` says how many bets the selection
 * places, for the total shown.
 */
export function BetSlip({
  title,
  children,
  betCount = 1,
  multiplier: controlledMultiplier,
  onMultiplierChange,
  onCancel,
  onSubmit,
  submitting,
}) {
  const [amount, setAmount] = useState(DEFAULT_AMOUNT);
  const [localMultiplier, setLocalMultiplier] = useState(1);
  const multiplier = controlledMultiplier ?? localMultiplier;
  const setMultiplier = onMultiplierChange ?? setLocalMultiplier;
  const total = amount * multiplier * betCount;

  // The slip opens under the board: bring its amount and Place button into
  // view (on a laptop it would otherwise sit below the fold).
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  return (
    <section ref={ref} className="surface-panel scroll-mb-4 animate-in fade-in-0 slide-in-from-bottom-2 space-y-5 border-primary/30 p-5 duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bet slip</p>
          {title && <p className="font-semibold">{title}</p>}
          {children}
        </div>
        <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={onCancel} aria-label="Close bet slip">
          <X />
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Amount (₹)</p>
          <div className="flex flex-wrap gap-1.5">
            {AMOUNT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(preset)}
                className={cn(
                  "h-8 min-w-12 rounded-md border px-2 text-xs font-semibold transition-colors",
                  amount === preset ? "border-primary bg-primary text-primary-foreground" : "bg-background/40 text-muted-foreground hover:text-foreground"
                )}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Quantity</p>
          <div className="flex h-8 items-center overflow-hidden rounded-md border">
            <button
              type="button"
              onClick={() => setMultiplier(Math.max(1, multiplier - 1))}
              className="flex h-full w-9 items-center justify-center bg-secondary text-foreground hover:bg-accent"
              aria-label="Decrease"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="flex-1 text-center font-semibold tabular-nums">{multiplier}</span>
            <button
              type="button"
              onClick={() => setMultiplier(multiplier + 1)}
              className="flex h-full w-9 items-center justify-center bg-secondary text-foreground hover:bg-accent"
              aria-label="Increase"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      <MultiplierPicker value={multiplier} onChange={setMultiplier} />

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button loading={submitting} onClick={() => onSubmit({ amount, multiplier, stake: amount * multiplier })}>
          Total Amount is ₹ {total}
        </Button>
      </div>
    </section>
  );
}
