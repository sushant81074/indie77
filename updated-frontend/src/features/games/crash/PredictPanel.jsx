import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { ActionButton, panelClass } from "@/features/games/crash/ActionButton";
import { AmountInput } from "@/features/games/crash/AmountInput";
import { floor2, predictionOdds } from "@/features/games/crash/crash-math";
import { cn, formatINR } from "@/lib/utils";

const QUICK = [1.5, 2, 5, 10];

/**
 * A 5X Aviator panel: pick a target, then bet the plane flies past it
 * (Over) or crashes before it (Under). Settled when the flight ends.
 */
export function PredictPanel({ game, clock, slot }) {
  const { config, round, mine } = game;
  const [amount, setAmount] = useState(10);
  const [target, setTarget] = useState(5);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  const roundNo = round?.round_no ?? 0;
  const bet = mine.find((b) => b.slot === slot && b.status === "active" && (b.round_no === roundNo || b.round_no === roundNo + 1));
  const settled = mine.find((b) => b.slot === slot && ["won", "lost"].includes(b.status) && b.round_no === roundNo);
  const odds = config ? predictionOdds(config.rtp, target) : { over: 0, under: 0 };
  const setClamped = (value) => setTarget(Math.min(config?.max_target ?? 100, Math.max(config?.min_target ?? 1.01, floor2(value))));
  const step = target >= 10 ? 1 : 0.1;

  const place = async (side) => {
    setBusy(side);
    try {
      await game.placeBet({ amount, slot, side, target });
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };
  const cancel = async () => {
    setBusy("cancel");
    try {
      await game.cancelBet(bet._id);
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(null);
    }
  };

  const sideButton = (side, label) => {
    const value = floor2(odds[side]);
    return (
      <ActionButton
        tone={side}
        caption={label}
        value={value >= 1.01 ? `${value.toFixed(2)}x` : "—"}
        note={value >= 1.01 ? `Win ${formatINR(amount * odds[side])}` : null}
        busy={busy === side}
        disabled={Boolean(bet) || value < 1.01 || !config?.enabled}
        onClick={() => place(side)}
      />
    );
  };

  const stepper = "flex size-9 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/20 disabled:opacity-40";
  return (
    <section className={panelClass}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Fly past</span>
        <div className="flex h-11 items-center gap-1 rounded-xl border border-white/10 bg-black/40 px-1">
          <button type="button" className={stepper} disabled={Boolean(bet)} onClick={() => setClamped(target - step)} aria-label="Lower target">
            <Minus className="size-3.5" />
          </button>
          <input
            value={target}
            disabled={Boolean(bet)}
            inputMode="decimal"
            onChange={(event) => setTarget(event.target.value.replace(/[^\d.]/g, ""))}
            onBlur={() => setClamped(Number(target) || 2)}
            className="w-16 bg-transparent text-center font-display text-xl font-black tabular-nums outline-none"
            aria-label="Target multiplier"
          />
          <button type="button" className={stepper} disabled={Boolean(bet)} onClick={() => setClamped(Number(target) + step)} aria-label="Raise target">
            <Plus className="size-3.5" />
          </button>
        </div>
        <span className="font-display text-lg font-black text-muted-foreground">x</span>
        <div className="ml-auto flex gap-1">
          {QUICK.map((value) => (
            <button
              key={value}
              type="button"
              disabled={Boolean(bet)}
              onClick={() => setTarget(value)}
              className={cn(
                "h-8 rounded-lg border px-2.5 text-xs font-bold transition-colors",
                Number(target) === value ? "border-rose-400 bg-rose-500/20 text-rose-100" : "border-white/10 text-muted-foreground hover:text-foreground",
              )}
            >
              {value}x
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3">
        <AmountInput value={amount} onChange={setAmount} min={config?.min_bet} max={config?.max_bet} disabled={Boolean(bet)} />
        {bet ? (
          <ActionButton
            tone="cancel"
            caption={`${bet.prediction.side === "over" ? "Over" : "Under"} ${bet.prediction.target}x`}
            value={bet.round_no === roundNo && clock.phase !== "betting" ? `Pays ${formatINR(bet.amount * bet.prediction.odds)}` : "Cancel"}
            note={`${formatINR(bet.amount)}${bet.round_no === roundNo ? "" : " · next round"}`}
            busy={busy === "cancel"}
            disabled={bet.round_no === roundNo && clock.phase !== "betting"}
            onClick={cancel}
          />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {sideButton("over", "Over")}
            {sideButton("under", "Under")}
          </div>
        )}
      </div>
      {settled && (
        <p className={cn("mt-3 text-xs font-semibold", settled.status === "won" ? "text-emerald-300" : "text-muted-foreground")}>
          Last round: {settled.prediction?.side === "over" ? "Over" : "Under"} {settled.prediction?.target}x ·{" "}
          {settled.status === "won" ? `won ${formatINR(settled.payout)}` : "lost"}
        </p>
      )}
    </section>
  );
}
