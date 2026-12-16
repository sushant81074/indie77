import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eraser, Play, X } from "lucide-react";

import { arcadeApi } from "@/api/games";
import { refreshProfile, setWallet } from "@/features/account/profile-query";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { CHIP_VALUES, Chip } from "@/features/games/tables/Chips";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";
import { requireOk } from "@/lib/query-ok";

export const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
export const fx = (value) => `${floor2(value).toFixed(2)}x`;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A game's API, config and how a reply updates the page: `settled(res)` sets
 * the wallet the reply carries and puts the finished game at the top of the
 * history list, with no request (it falls back to re-reading only for a
 * reply without them).
 */
export function useArcade(key) {
  const api = useMemo(() => arcadeApi(key), [key]);
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["arcade", key, "config"], queryFn: requireOk(api.getConfig, "The game's settings"), select: (res) => res?.data });
  const addHistory = (row) => {
    if (!row?._id) return false;
    let hit = false;
    queryClient.setQueriesData({ queryKey: ["arcade", key, "history"] }, (old) => {
      if (!old?.data) return old;
      hit = true;
      return { ...old, data: [row, ...old.data.filter((r) => r._id !== row._id)].slice(0, 50) };
    });
    return hit;
  };
  const settled = (res) => {
    if (!setWallet(res?.wallet)) refreshProfile();
    const row = res?.data?.history;
    const ended = !res || (res.data?.status != null && res.data.status !== "active");
    if (row ? !addHistory(row) : ended) queryClient.invalidateQueries({ queryKey: ["arcade", key, "history"] });
  };
  return { key, api, config, settled, addHistory };
}

/** Runs one request at a time, remembering which one is busy. */
export function useBusy() {
  const [busy, setBusy] = useState(null);
  const run = async (name, action) => {
    setBusy(name);
    try {
      return await action();
    } catch {
      return null;
    } finally {
      setBusy(null);
    }
  };
  return [busy, run];
}

function History({ game, describe }) {
  const { data: rows = [] } = useQuery({
    queryKey: ["arcade", game.key, "history"],
    queryFn: () => game.api.getHistory({ limit: 12 }),
    select: (res) => res?.data ?? [],
  });
  return (
    <section className="surface-panel p-5">
      <p className="mb-2 text-sm font-semibold">My games</p>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No games yet.</p>
      ) : (
        <div className="space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row._id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-md bg-secondary/40 px-3 py-1.5">
              <span className="truncate text-muted-foreground">{describe(row)}</span>
              <span className="tabular-nums">{formatINR(row.amount)}</span>
              <span
                className={cn(
                  "w-20 text-right font-semibold tabular-nums",
                  row.payout > row.amount ? "text-success" : row.payout > 0 ? "text-amber-300" : "text-muted-foreground",
                )}
              >
                {row.payout > 0 ? formatINR(row.payout) : "Lost"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** The page: the game's stage, then the wallet, controls, rules and history. */
export function ArcadeLayout({ game, stage, controls, rules, describe }) {
  const { data: profile } = useBalancePolling();
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        {stage}
        {game.config && !game.config.enabled && (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{game.config.name} is closed right now.</p>
        )}
      </div>
      <aside className="space-y-4">
        <section className="surface-panel space-y-4 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Wallet</p>
            <p className="text-gold-gradient font-display text-lg font-bold">{formatINR(profile?.user?.wallet_balance)}</p>
          </div>
          {controls}
        </section>
        <section className="surface-panel space-y-2 p-5 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">How it works</p>
          {rules}
          {game.config && (
            <p>
              Return to player {Math.round(game.config.rtp * 100)}%. Bets ₹{game.config.min_bet} to ₹{game.config.max_bet.toLocaleString("en-IN")}, up to{" "}
              {formatINR(game.config.max_win)} a game.
            </p>
          )}
        </section>
        <History game={game} describe={describe} />
      </aside>
    </div>
  );
}

/** Adds a chip to a bet slip (chips on the same choice add up). */
export const addToSlip = (slip, choice, amount) => {
  const found = slip.find((b) => b.choice === choice);
  return found ? slip.map((b) => (b.choice === choice ? { ...b, amount: b.amount + amount } : b)) : [...slip, { choice, amount }];
};

/** Chips, the slip, its total and Play. */
export function SlipPanel({ game, slip, setSlip, chip, setChip, onPlay, busy, labelOf, disabled }) {
  const odds = (choice) => game.config?.choices?.find((c) => c.key === choice)?.odds ?? game.oddsOf?.(choice) ?? 0;
  const total = slip.reduce((s, b) => s + b.amount, 0);
  const best = slip.reduce((s, b) => s + b.amount * odds(b.choice), 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-center gap-1.5">
        {CHIP_VALUES.map((value) => (
          <Chip key={value} value={value} size={40} selected={chip === value} onClick={() => setChip(value)} disabled={disabled} />
        ))}
      </div>
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-2 scrollbar-thin">
        {slip.length === 0 ? (
          <p className="py-3 text-center text-xs text-muted-foreground">Tap the board to add bets.</p>
        ) : (
          slip.map((bet) => (
            <div key={bet.choice} className="flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1.5 text-xs">
              <span className="flex-1 truncate font-semibold">{labelOf(bet.choice)}</span>
              <span className="text-amber-200 tabular-nums">{fx(odds(bet.choice))}</span>
              <span className="w-16 text-right tabular-nums">{formatINR(bet.amount)}</span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                disabled={disabled}
                onClick={() => setSlip(slip.filter((b) => b.choice !== bet.choice))}
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          Stake <span className="font-semibold text-foreground">{formatINR(total)}</span>
        </span>
        <span>
          Best case <span className="font-semibold text-foreground">{formatINR(best)}</span>
        </span>
      </div>
      <div className="flex gap-2">
        <Button
          size="lg"
          className="h-12 flex-1 bg-none bg-gradient-to-b from-amber-300 to-orange-600 font-black text-amber-950"
          disabled={!slip.length || disabled || !game.config?.enabled}
          loading={busy === "play"}
          onClick={onPlay}
        >
          <Play /> Play {formatINR(total)}
        </Button>
        <Button variant="outline" size="lg" className="h-12" disabled={!slip.length || disabled} onClick={() => setSlip([])}>
          <Eraser />
        </Button>
      </div>
    </div>
  );
}

/** A ladder of multipliers, the current step lit. */
export function Ladder({ values, reached, accent = "#fbbf24" }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {values.map((value, i) => (
        <span
          key={i}
          className={cn(
            "rounded-lg border px-2 py-1 text-[11px] font-black tabular-nums transition-all duration-300",
            i < reached ? "border-transparent text-black" : i === reached ? "animate-pulse border-white/40 text-white" : "border-white/10 text-white/50",
          )}
          style={i < reached ? { background: accent } : undefined}
        >
          {fx(value)}
        </span>
      ))}
    </div>
  );
}

/** Stake controls shared by the step games. */
export function StakeRow({ amount, setAmount, config, disabled }) {
  const clamp = (value) => Math.min(config?.max_bet ?? value, Math.max(config?.min_bet ?? 1, Math.round(value)));
  return (
    <div className="space-y-2">
      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-1.5">
        {[
          ["½", () => setAmount(clamp(amount / 2))],
          ["−", () => setAmount(clamp(amount - (amount > 100 ? 10 : 1)))],
        ].map(([label, fn]) => (
          <button
            key={label}
            type="button"
            disabled={disabled}
            onClick={fn}
            className="flex size-8 items-center justify-center rounded-lg bg-white/10 font-bold hover:bg-white/20 disabled:opacity-40"
          >
            {label}
          </button>
        ))}
        <input
          value={amount}
          disabled={disabled}
          inputMode="numeric"
          onChange={(event) => setAmount(Number(event.target.value.replace(/\D/g, "")) || 0)}
          onBlur={() => setAmount(clamp(amount))}
          className="min-w-0 flex-1 bg-transparent text-center font-display text-lg font-black tabular-nums outline-none"
          aria-label="Bet amount"
        />
        {[
          ["+", () => setAmount(clamp(amount + (amount >= 100 ? 10 : 1)))],
          ["2×", () => setAmount(clamp(amount * 2))],
        ].map(([label, fn]) => (
          <button
            key={label}
            type="button"
            disabled={disabled}
            onClick={fn}
            className="flex size-8 items-center justify-center rounded-lg bg-white/10 font-bold hover:bg-white/20 disabled:opacity-40"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[10, 50, 100, 500].map((value) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            onClick={() => setAmount(clamp(value))}
            className={cn(
              "h-7 rounded-lg border text-xs font-semibold disabled:opacity-40",
              amount === value ? "border-amber-300 bg-amber-300/15" : "border-white/10 text-muted-foreground",
            )}
          >
            ₹{value}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A full-width gradient action button. */
export function BigButton({ tone = "gold", children, ...props }) {
  const tones = {
    gold: "from-amber-300 to-orange-600 text-amber-950",
    green: "from-emerald-400 to-green-700 text-white",
    red: "from-rose-500 to-red-800 text-white",
  };
  return (
    <Button size="lg" className={cn("h-14 w-full bg-none bg-gradient-to-b text-base font-black", tones[tone])} {...props}>
      {children}
    </Button>
  );
}
