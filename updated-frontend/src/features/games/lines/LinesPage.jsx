import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";

import { linesApi } from "@/api/games";
import { applyWallet } from "@/features/account/profile-query";
import { BetConsole, ResultPlate, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { notifyError } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { requireOk } from "@/lib/query-ok";

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const lineChance = (target) => (101 - target) / 100;
const AUTO_COUNTS = [10, 25, 50];
const SWEEP_MS = 1150; // one line's run from 1 to its roll
const STAGGER_MS = 220; // each further line starts this much later
const pct = (n) => ((n - 1) / 99) * 100;
const easeOut = (t) => 1 - (1 - t) ** 3;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const LANE_TONES = ["from-cyan-400 to-sky-600", "from-fuchsia-400 to-violet-600", "from-amber-300 to-orange-600"];

/** Animates from 1 up to `roll` each time `runId` changes. */
function useSweep(roll, runId, delay) {
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (roll == null) {
      setPos(null);
      return undefined;
    }
    let frame;
    let startAt;
    const tick = (now) => {
      startAt ??= now + delay;
      const t = Math.min(1, Math.max(0, (now - startAt) / SWEEP_MS));
      setPos(1 + (roll - 1) * easeOut(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setPos(1);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [roll, runId, delay]);
  return pos;
}

/** One lane: a neon track, red below the target and green from it; drag the pin to set the target. */
function Lane({ index, target, onChange, onRemove, roll, runId, settled, disabled }) {
  const sweep = useSweep(roll, runId, index * STAGGER_MS);
  const pos = settled && roll != null ? roll : sweep;
  const live = pos != null;
  const passed = live && pos >= target;
  const done = settled && live;
  const reached = done && roll >= target;
  return (
    <div className={cn("relative rounded-2xl border bg-black/35 p-3 pt-2 transition-[border-color,box-shadow] duration-300", done ? (reached ? "border-emerald-400/80 shadow-[0_0_26px_rgba(52,211,153,.35)]" : "border-rose-500/70 shadow-[0_0_20px_rgba(244,63,94,.25)]") : "border-white/10")}>
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-black uppercase tracking-[0.18em]">
        <span className={cn("rounded-md bg-gradient-to-r px-2 py-0.5 text-white", LANE_TONES[index])}>Line {index + 1}</span>
        <span className="text-white/60">
          Target <span className="text-white">{target}</span> · {Math.round(lineChance(target) * 100)}%
        </span>
        {onRemove ? (
          <button type="button" disabled={disabled} onClick={onRemove} className="flex size-6 items-center justify-center rounded-full bg-rose-500/80 text-white disabled:opacity-40" aria-label="Remove line">
            <X className="size-3.5" />
          </button>
        ) : (
          <span className="size-6" />
        )}
      </div>
      <div className="relative h-12">
        {/* Track: red zone, green zone, scale */}
        <div className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 overflow-hidden rounded-full border border-white/25 shadow-[inset_0_2px_6px_rgba(0,0,0,.6)]">
          <div className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(135deg,#7f1d1d_0_7px,#b91c1c_7px_14px)]" style={{ width: `${pct(target)}%` }} />
          <div className={cn("absolute inset-y-0 right-0 bg-[repeating-linear-gradient(135deg,#065f46_0_7px,#10b981_7px_14px)] transition-[filter]", passed && "brightness-150")} style={{ left: `${pct(target)}%` }} />
          {live && <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-white/25 to-white/70" style={{ width: `${pct(pos)}%` }} />}
        </div>
        {[1, 25, 50, 75, 100].map((m) => (
          <span key={m} className="absolute top-0 -translate-x-1/2 text-[9px] font-bold text-white/40" style={{ left: `${pct(m)}%` }}>
            {m}
          </span>
        ))}
        {/* Target pin */}
        <div className="pointer-events-none absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${pct(target)}%` }}>
          <div className="h-9 w-1.5 rounded-full bg-amber-300 shadow-[0_0_12px_#fcd34d]" />
        </div>
        {/* The runner */}
        {live && (
          <div className="absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2" style={{ left: `${pct(pos)}%` }}>
            <div className={cn("flex size-10 items-center justify-center rounded-full border-2 font-display text-sm font-black tabular-nums text-white shadow-[0_0_18px_rgba(255,255,255,.55)] transition-colors", passed ? "border-emerald-100 bg-emerald-500" : "border-white bg-slate-900", done && "scale-110")}>
              {Math.floor(pos + 1e-9)}
            </div>
          </div>
        )}
        {/* Drag anywhere on the track to move the target */}
        <input
          type="range"
          min={2}
          max={98}
          value={target}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          className="absolute inset-0 z-30 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-default"
          aria-label={`Line ${index + 1} target`}
        />
      </div>
    </div>
  );
}

export default function LinesPage() {
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["lines", "config"], queryFn: requireOk(linesApi.getConfig, "The game's settings"), select: (res) => res?.data });
  const { data: rows = [] } = useQuery({ queryKey: ["lines", "history"], queryFn: () => linesApi.getHistory({ limit: 15 }), select: (res) => res?.data ?? [] });
  const { data: profile } = useBalancePolling();
  const [targets, setTargets] = useState([50]);
  const [amount, setAmount] = useState(10);
  const [run, setRun] = useState({ id: 0, result: null });
  const [settled, setSettled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autoLeft, setAutoLeft] = useState(0);
  const [flash, showFlash] = useFlash(2000);
  const stopAuto = useRef(false);

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  const rtp = config?.rtp ?? 0.93;
  const chance = targets.reduce((p, t) => p * lineChance(t), 1);
  const exact = rtp / chance;
  const multiplier = floor2(exact);
  const problem = !config
    ? "Loading…"
    : !config.enabled
      ? "Lines is closed right now."
      : multiplier < config.min_multiplier
        ? `The payout must be at least ${config.min_multiplier}x: raise a target.`
        : multiplier > config.max_multiplier
          ? `The payout can't pass ${config.max_multiplier}x: lower a target.`
          : amount * exact > config.max_win
            ? `The most a bet can win is ${formatINR(config.max_win)}.`
            : null;

  const editTargets = (next) => {
    setTargets(next);
    setRun((current) => ({ id: current.id + 1, result: null }));
    setSettled(false);
  };

  // Plays once: lines sweep left to right, then the wallet and the history
  // update from the reply (no refetch).
  const playOnce = async () => {
    const res = await linesApi.bet({ amount, targets });
    if (!res?.status) return false;
    setSettled(false);
    setRun((current) => ({ id: current.id + 1, result: res.data }));
    sfx.whoosh();
    await sleep(SWEEP_MS + STAGGER_MS * (targets.length - 1) + 150);
    setSettled(true);
    if (res.data.won) {
      sfx.win();
      voice.result({ win: res.data.payout, multiplier: res.data.payout / amount });
      showFlash({ win: res.data.payout, multiplier: res.data.payout / amount });
    } else {
      sfx.lose();
      showFlash({ win: 0, label: "Not this time" });
    }
    applyWallet(res);
    queryClient.setQueryData(["lines", "history"], (old) => {
      const row = { _id: `local-${Date.now()}`, targets: [...targets], values: res.data.values, amount, won: res.data.won, payout: res.data.payout };
      const list = old?.data ?? [];
      return { ...(old ?? {}), status: true, data: [row, ...list].slice(0, 15) };
    });
    return true;
  };

  const bet = async () => {
    if (problem) return notifyError(problem);
    setBusy(true);
    try {
      await playOnce();
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(false);
    }
  };

  const startAuto = async (count) => {
    if (problem) return notifyError(problem);
    stopAuto.current = false;
    setBusy(true);
    for (let left = count; left > 0 && !stopAuto.current; left -= 1) {
      setAutoLeft(left);
      try {
        if (!(await playOnce())) break;
      } catch {
        break;
      }
      await sleep(600);
    }
    setAutoLeft(0);
    setBusy(false);
  };

  const result = run.result;
  const showResult = settled && Boolean(result);

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[26px] border border-indigo-300/20 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        <div className="absolute inset-0 bg-[radial-gradient(110%_80%_at_50%_0%,#3730a3_0%,#1e1b4b_45%,#0b0a1f_100%)]" />
        <div className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(129,140,248,.25)_1px,transparent_1px),linear-gradient(90deg,rgba(129,140,248,.25)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:linear-gradient(180deg,transparent,black_30%,black_70%,transparent)]" />
        <div className="relative space-y-3 p-3 sm:p-5">
          <header className="flex items-center justify-between">
            <h1 className="font-['Orbitron'] text-[clamp(24px,5vw,36px)] font-black italic tracking-[0.12em] text-transparent [-webkit-text-stroke:1px_#c7d2fe] [text-shadow:0_0_18px_rgba(129,140,248,.9)]">LINES</h1>
            <span className="whitespace-nowrap rounded-full border border-indigo-300/30 bg-black/40 px-3 py-1 font-display text-sm font-black tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </header>
          {/* LED panel */}
          <div className="relative grid grid-cols-3 items-center rounded-2xl border-2 border-indigo-300/40 bg-[#0a0920] px-3 py-2 shadow-[inset_0_0_24px_rgba(99,102,241,.35)]">
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200/70">Chance</p>
              <p className="font-['Orbitron'] text-lg font-black text-white">{(chance * 100).toFixed(chance < 0.01 ? 3 : 1)}%</p>
            </div>
            <div className={cn("rounded-xl py-1 text-center transition-all duration-300", showResult && result.won ? "scale-105 bg-emerald-500/30" : showResult ? "bg-rose-500/20" : "")}>
              <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200/70">Payout</p>
              <p className="font-['Orbitron'] text-[clamp(22px,5vw,34px)] font-black leading-none text-amber-300 [text-shadow:0_0_14px_rgba(251,191,36,.7)]">{multiplier.toFixed(2)}x</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200/70">Win</p>
              <p className="font-['Orbitron'] text-lg font-black text-white">{formatINR(amount * exact).replace(".00", "")}</p>
            </div>
          </div>
          {/* The lanes */}
          <div className="relative space-y-2.5">
            {targets.map((target, i) => (
              <Lane
                key={i}
                index={i}
                target={target}
                disabled={busy}
                roll={result?.values[i] ?? null}
                runId={run.id}
                settled={settled}
                onChange={(value) => editTargets(targets.map((t, j) => (j === i ? value : t)))}
                onRemove={targets.length > 1 ? () => editTargets(targets.filter((_, j) => j !== i)) : null}
              />
            ))}
            {targets.length < (config?.max_lines ?? 3) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => (sfx.click(), editTargets([...targets, 50]))}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-300/40 py-2.5 text-xs font-black uppercase tracking-widest text-indigo-100 transition hover:bg-indigo-500/10 disabled:opacity-40"
              >
                <Plus className="size-4" /> Add line (all lines must reach their targets)
              </button>
            )}
            <ResultPlate result={flash} />
          </div>
          {/* Controls */}
          <BetConsole amount={amount} setAmount={setAmount} config={config} disabled={busy} label="Bet" />
          {problem && config && <p className="text-center text-xs font-bold text-rose-300">{problem}</p>}
          <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-2">
            {autoLeft ? (
              <button type="button" onClick={() => (stopAuto.current = true)} className="ga-btn-3d col-span-4 h-14 rounded-2xl bg-gradient-to-b from-rose-400 to-rose-600 font-display text-xl font-black text-white">
                Stop auto ({autoLeft} left)
              </button>
            ) : (
              <>
                <button type="button" onClick={bet} disabled={Boolean(problem) || busy} className="ga-btn-3d h-14 rounded-2xl bg-gradient-to-b from-emerald-300 to-emerald-600 font-display text-2xl font-black text-emerald-950 disabled:opacity-50">
                  BET
                </button>
                {AUTO_COUNTS.map((count) => (
                  <button key={count} type="button" disabled={Boolean(problem) || busy} onClick={() => startAuto(count)} className="h-14 rounded-2xl border border-indigo-300/30 bg-indigo-500/20 text-xs font-black uppercase text-indigo-100 disabled:opacity-40">
                    Auto
                    <span className="block text-base">{count}</span>
                  </button>
                ))}
              </>
            )}
          </div>
          {/* Recent rounds */}
          <div className="flex h-7 items-center gap-1 overflow-hidden">
            {rows.slice(0, 14).map((row) => (
              <span key={row._id} className={cn("shrink-0 rounded-md px-2 py-0.5 text-[11px] font-black tabular-nums", row.won ? "bg-emerald-400 text-emerald-950" : "bg-white/10 text-white/70")}>
                {row.won ? `x${floor2(row.payout / row.amount).toFixed(2)}` : row.values?.join("·")}
              </span>
            ))}
          </div>
        </div>
      </section>

      <aside className="space-y-4">
        <section className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
          <p className="text-sm font-semibold text-foreground">How to play</p>
          <p>
            Play one to three lines. Drag the gold pin on a line to set its target from 2 to 98: the line rolls a number from 1 to 100 and reaches the target if the roll
            is at least the target. You win the payout only if every line reaches its target, so more lines and higher targets pay more. Return to player{" "}
            {Math.round(rtp * 100)}%, payouts from 1.05x to 5,000x.
          </p>
        </section>
        <section className="surface-panel p-4">
          <p className="mb-2 text-sm font-semibold">My bets</p>
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No bets yet.</p>
          ) : (
            <div className="space-y-1 text-xs">
              {rows.map((row) => (
                <div key={row._id} className="flex items-center justify-between gap-3 rounded-md bg-secondary/40 px-3 py-1.5">
                  <span className="truncate text-muted-foreground">{row.targets.map((t, i) => `${row.values[i]}/${t}`).join(" · ")}</span>
                  <span className="tabular-nums">{formatINR(row.amount)}</span>
                  <span className={cn("w-20 text-right font-semibold tabular-nums", row.won ? "text-success" : "text-muted-foreground")}>{row.won ? `+${formatINR(row.payout)}` : "Lost"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
