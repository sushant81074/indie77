import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { ActionButton, BetConsole, GamePage, Logo, ResultPlate, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { CrashRenderer } from "@/features/games/crash/stage/engine";
import { createScene } from "@/features/games/crash/stage/scenes";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

// 2.00x is the lowest cash-out in every crash game.
const MIN_TARGET = 2;
const QUICK = [2, 3, 5, 10, 50, 100];
const clampTarget = (v) => Math.min(1000, Math.max(MIN_TARGET, Math.round(v * 100) / 100));

// Rider: set a target multiplier and ride. One click places the bet; the
// ride runs to its result at once: reach the target and the bet pays it.
export default function RiderPage() {
  const game = useArcade("rider");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [target, setTarget] = useState(2);
  const [targetText, setTargetText] = useState("2.00");
  const [riding, setRiding] = useState(false);
  const [shownM, setShownM] = useState(1);
  const [outcome, setOutcome] = useState(null); // { result, won }
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2200);
  const canvasRef = useRef(null);
  const state = useRef({ phase: "betting", multiplier: 1, elapsed: 0, growth: 0.3, markers: [] });
  const rtp = game.config?.rtp ?? 0.93;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  // The neon road, drawn every frame from `state`.
  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = new CrashRenderer(canvas, createScene("bike"));
    let frame;
    const loop = () => {
      renderer.render(state.current);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const observer = new ResizeObserver(() => renderer.resize());
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    state.current.markers = [{ m: target, label: `Target ${target.toFixed(2)}x`, color: "#22d3ee" }];
  }, [target]);

  const setT = (v) => {
    const t = clampTarget(v);
    setTarget(t);
    setTargetText(t.toFixed(2));
  };

  const ride = async () => {
    if (riding || instant.busy) return;
    const data = await instant.play({ amount, target });
    if (!data) return;
    setRiding(true);
    setOutcome(null);
    sfx.engine();
    const end = data.result;
    // Longer rides for bigger results, never more than ~3 s.
    const duration = end <= 1 ? 0 : Math.min(3000, 900 + 520 * Math.log(end));
    const growth = end <= 1 ? 1 : Math.log(end) / (duration / 1000);
    const started = performance.now();
    let crossed = false;
    await new Promise((resolve) => {
      const step = () => {
        const t = Math.min(duration, performance.now() - started);
        const m = duration ? Math.exp(growth * (t / 1000)) : 1;
        state.current = { ...state.current, phase: "flying", growth, elapsed: t, multiplier: m };
        setShownM(m);
        if (!crossed && m >= target && data.won) {
          crossed = true;
          sfx.coin();
        }
        if (t >= duration) resolve();
        else requestAnimationFrame(step);
      };
      step();
    });
    setShownM(end);
    if (!data.won) {
      state.current = { ...state.current, phase: "crashed", multiplier: end };
      sfx.crash();
    }
    setOutcome({ result: end, won: data.won });
    showResult({ win: data.payout, multiplier: data.won ? data.payout / data.stake : 0, label: `Wiped out at ${fx(end)}` });
    setHistory((h) => [{ m: end, won: data.won }, ...h].slice(0, 18));
    instant.shown();
    setTimeout(() => {
      state.current = { ...state.current, phase: "betting", multiplier: 1, elapsed: 0 };
      setRiding(false);
      setShownM(1);
    }, 1700);
  };

  const chance = Math.min(1, rtp / target);
  const colour = outcome ? (outcome.won ? "#4ade80" : "#fb7185") : shownM >= target ? "#4ade80" : "#ffffff";

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border-2 border-fuchsia-500/50 bg-[#0b0326] shadow-[0_0_40px_rgba(217,70,239,.25),0_30px_60px_-20px_rgba(0,0,0,.85)]">
      <div className="flex items-center justify-between px-3 pt-3 sm:px-5">
        <Logo font="orbitron" finish="silver" className="text-[clamp(22px,4.5vw,34px)] italic [filter:drop-shadow(0_0_10px_rgba(244,114,182,.9))]">
          Rider
        </Logo>
        <div className="rounded-full border border-fuchsia-400/50 bg-black/50 px-3 py-1 text-xs font-bold text-fuchsia-100">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </div>
      </div>
      <div className="flex gap-1 overflow-hidden px-3 pt-2 sm:px-5">
        {history.map((h, i) => (
          <span key={i} className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums", h.won ? "bg-emerald-400/20 text-emerald-300" : "bg-rose-500/15 text-rose-300")}>
            {fx(h.m)}
          </span>
        ))}
      </div>

      {/* The road. */}
      <div className="relative mx-3 mt-2 max-w-[calc(100%-1.5rem)] overflow-hidden rounded-2xl border border-fuchsia-400/30 sm:mx-5 sm:max-w-[calc(100%-2.5rem)]" style={{ aspectRatio: "16 / 8", maxHeight: "calc(100dvh - 360px)", minHeight: 190 }}>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p
            className="font-['Orbitron'] text-[clamp(44px,11vw,110px)] font-black italic leading-none tabular-nums"
            style={{ color: colour, textShadow: `0 0 30px ${colour}aa, 0 6px 22px rgba(0,0,0,.7)` }}
          >
            {fx(shownM)}
          </p>
          {outcome && (
            <p className={cn("ga-pop-in mt-2 rounded-full px-4 py-1 text-xs font-black uppercase tracking-[0.3em]", outcome.won ? "bg-emerald-500 text-emerald-950" : "bg-rose-600 text-white")}>
              {outcome.won ? `Target ${fx(target)} reached` : "Wiped out"}
            </p>
          )}
        </div>
        <ResultPlate result={result} />
      </div>

      {/* Bet and target. */}
      <div className="grid grid-cols-1 gap-3 p-3 sm:p-5 lg:grid-cols-[1fr_1fr_220px] lg:items-end">
        <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={riding || instant.busy} label="Bet" />
        <div className="space-y-1.5">
          <div className="flex h-12 items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-black/50 px-1.5 sm:h-14">
            <button type="button" disabled={riding} onClick={() => setT(target - (target > 10 ? 1 : 0.1))} className="ga-btn-3d flex size-9 items-center justify-center rounded-lg bg-gradient-to-b from-cyan-400 to-cyan-700 text-white" aria-label="Lower target">
              <Minus className="size-4" />
            </button>
            <label className="flex flex-1 flex-col items-center">
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-200/70">Target</span>
              <input
                value={targetText}
                disabled={riding}
                inputMode="decimal"
                onChange={(e) => setTargetText(e.target.value.replace(/[^\d.]/g, ""))}
                onBlur={() => setT(Number(targetText) || 2)}
                className="w-full bg-transparent text-center font-['Orbitron'] text-lg font-black tabular-nums text-cyan-100 outline-none"
                aria-label="Target multiplier"
              />
            </label>
            <button type="button" disabled={riding} onClick={() => setT(target + (target >= 10 ? 1 : 0.1))} className="ga-btn-3d flex size-9 items-center justify-center rounded-lg bg-gradient-to-b from-cyan-400 to-cyan-700 text-white" aria-label="Raise target">
              <Plus className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {QUICK.map((q) => (
              <button key={q} type="button" disabled={riding} onClick={() => setT(q)} className={cn("h-7 rounded-md border text-[11px] font-bold", target === q ? "border-cyan-300 bg-cyan-400/20 text-cyan-100" : "border-white/10 text-white/60")}>
                {q}x
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] text-white/70">
            <span>
              Win chance <b className="text-white">{(chance * 100).toFixed(2)}%</b>
            </span>
            <span>
              Pays <b className="text-white">{formatINR(amount * target)}</b>
            </span>
          </div>
          <ActionButton tone="green" className="w-full !bg-gradient-to-b !from-lime-300 !via-lime-400 !to-green-600 !text-green-950 ![text-shadow:none]" onClick={ride} disabled={riding || !game.config?.enabled} loading={instant.busy}>
            Place bet
          </ActionButton>
        </div>
      </div>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Set your target multiplier (2.00x to 1000x) and press Place bet. The ride runs straight to its result: if it reaches your target, you win your bet times
          the target. The higher the target, the lower the chance (shown under the target).
        </p>
      }
      describe={(row) => `Target ${fx(row.params?.target ?? 0)} · ride ${fx(row.result?.result ?? 0)}`}
    />
  );
}
