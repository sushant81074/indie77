import { useEffect, useRef, useState } from "react";
import { ChevronsDown, ChevronsUp } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { GamePage, ResultPlate, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const chanceOf = (side, n) => (side === "over" ? (100 - n) / 100 : (n - 1) / 100);

// Dice: pick a number (2-98) and Over or Under; a number 1-100 is rolled.
export default function DicePage() {
  const game = useArcade("dice");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [number, setNumber] = useState(50);
  const [side, setSide] = useState("under");
  const [rolled, setRolled] = useState(null);
  const [shown, setShown] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [won, setWon] = useState(null);
  const [autoLeft, setAutoLeft] = useState(0);
  const [autoCount, setAutoCount] = useState(5);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(1400);
  const frame = useRef(0);
  const rtp = game.config?.rtp ?? 0.93;
  const chance = chanceOf(side, number);
  const multiplier = chance > 0 ? rtp / chance : 0;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  // Count up to the rolled number.
  const animateTo = (target) =>
    new Promise((resolve) => {
      const start = performance.now();
      const from = shown ?? 50;
      cancelAnimationFrame(frame.current);
      const tick = (now) => {
        const k = Math.min(1, (now - start) / 650);
        const eased = 1 - (1 - k) ** 3;
        setShown(Math.round(from + (target - from) * eased));
        if (k < 1) frame.current = requestAnimationFrame(tick);
        else resolve();
      };
      frame.current = requestAnimationFrame(tick);
    });

  const bet = async () => {
    if (rolling || instant.busy) return false;
    setWon(null);
    const data = await instant.play({ amount, number, side });
    if (!data) return false;
    setRolling(true);
    sfx.tick();
    await animateTo(data.draw.roll);
    setRolled(data.draw.roll);
    setWon(data.won);
    if (data.won) sfx.coin();
    else sfx.lose();
    if (data.payout > 0) showResult({ win: data.payout, multiplier: data.payout / data.stake });
    setHistory((h) => [{ n: data.draw.roll, won: data.won }, ...h].slice(0, 16));
    instant.shown();
    setRolling(false);
    return true;
  };

  useEffect(() => {
    if (autoLeft <= 0 || rolling) return undefined;
    const t = setTimeout(async () => {
      if (await bet()) setAutoLeft((n) => (n === Infinity ? n : n - 1));
      else setAutoLeft(0);
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLeft, rolling]);

  const pct = ((number - 2) / 96) * 100;
  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border border-violet-400/25 bg-[radial-gradient(120%_80%_at_50%_0%,#3b1d5c_0%,#1a0b2c_55%,#0d0517_100%)] p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] sm:p-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-black tracking-wide text-amber-300 [text-shadow:0_0_14px_rgba(251,191,36,.6)]">DICE ⬢</h1>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/85">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </div>

      {/* Numbers */}
      <div className="relative mt-3 overflow-hidden rounded-2xl bg-[radial-gradient(60%_80%_at_50%_50%,rgba(139,92,246,.25),transparent)] py-5">
        <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:repeating-linear-gradient(60deg,transparent_0_30px,rgba(255,255,255,.06)_30px_31px),repeating-linear-gradient(-60deg,transparent_0_30px,rgba(255,255,255,.06)_30px_31px)]" />
        <div className="relative grid grid-cols-[1fr_auto_1fr] items-center">
          <div className="text-center">
            <p className="font-display text-[clamp(54px,12vw,96px)] font-black leading-none tabular-nums text-white [text-shadow:0_4px_0_rgba(0,0,0,.35)]">{number}</p>
            <p className="mt-1 text-sm font-semibold text-white/60">Your Number</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={cn("h-4 w-6 rounded-sm transition-colors", side === "over" ? "bg-rose-500" : "bg-white/25")} />
            <span className={cn("h-4 w-6 rounded-sm transition-colors", side === "under" ? "bg-sky-400" : "bg-white/25")} />
          </div>
          <div className="text-center">
            <p className={cn("font-display text-[clamp(54px,12vw,96px)] font-black leading-none tabular-nums transition-colors", won == null ? "text-white" : won ? "text-emerald-300" : "text-rose-400")}>{shown ?? rolled ?? "—"}</p>
            <p className="mt-1 text-sm font-semibold text-white/60">Rolled Number</p>
          </div>
        </div>
        <ResultPlate result={result} />
      </div>

      {/* Stats */}
      <div className="mt-3 grid grid-cols-3 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div>
          <p className="font-display text-2xl font-black text-white">x{(Math.floor(multiplier * 100) / 100).toString()}</p>
          <p className="text-xs text-white/55">Multiplier</p>
        </div>
        <div className="text-center">
          <p className="font-display text-2xl font-black text-white">{formatINR(amount * multiplier).replace("₹", "")}</p>
          <p className="text-xs text-white/55">Possible Payout</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-black text-white">{Math.round(chance * 100)}%</p>
          <p className="text-xs text-white/55">Win Chance</p>
        </div>
      </div>

      {/* Slider */}
      <div className="mt-3 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div className="flex items-center gap-3">
          <span className="w-8 text-sm font-bold text-white/80">{number}</span>
          <div className="relative h-8 flex-1">
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" style={{ background: side === "under" ? `linear-gradient(90deg,#38bdf8 ${pct}%,#e11d48 ${pct}%)` : `linear-gradient(90deg,#e11d48 ${pct}%,#38bdf8 ${pct}%)` }} />
            {rolled != null && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 transition-[left] duration-500" style={{ left: `${rolled}%` }} />}
            <input
              type="range"
              min={2}
              max={98}
              value={number}
              disabled={rolling || autoLeft > 0}
              onChange={(e) => setNumber(Number(e.target.value))}
              className="absolute inset-0 w-full cursor-pointer appearance-none bg-transparent [&::-webkit-slider-thumb]:size-8 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-lg [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-slate-300"
              aria-label="Your number"
            />
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
          {[
            ["under", "Under", ChevronsDown],
            ["over", "Over", ChevronsUp],
          ].map(([key, label, Icon]) => (
            <button key={key} type="button" disabled={rolling || autoLeft > 0} onClick={() => setSide(key)} className={cn("flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-bold", side === key ? "bg-white/15 text-white" : "text-white/55")}>
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* Bet */}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div className="space-y-1.5">
          <div className="flex h-11 items-center rounded-xl bg-white/10 px-3">
            <input
              value={amount}
              inputMode="decimal"
              disabled={rolling || autoLeft > 0}
              onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
              className="min-w-0 flex-1 bg-transparent font-bold tabular-nums text-white outline-none"
              aria-label="Bet amount"
            />
            <button type="button" onClick={() => setAmount((a) => Math.max(game.config?.min_bet ?? 1, a - 1))} className="px-2 text-white/70">
              −
            </button>
            <button type="button" onClick={() => setAmount((a) => Math.min(game.config?.max_bet ?? a + 1, a + 1))} className="px-2 text-white/70">
              +
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => setAmount((a) => Math.max(game.config?.min_bet ?? 1, Math.floor(a / 2)))} className="h-8 rounded-lg bg-white/10 text-sm font-bold text-white/80">
              /2
            </button>
            <button type="button" onClick={() => setAmount((a) => Math.min(game.config?.max_bet ?? a * 2, a * 2))} className="h-8 rounded-lg bg-white/10 text-sm font-bold text-white/80">
              x2
            </button>
          </div>
        </div>
        {autoLeft > 0 ? (
          <button type="button" onClick={() => setAutoLeft(0)} className="ga-btn-3d h-full min-h-20 w-24 rounded-2xl bg-gradient-to-b from-rose-400 to-rose-600 font-display text-lg font-black text-white sm:w-44">
            Stop {autoLeft === Infinity ? "∞" : autoLeft}
          </button>
        ) : (
          <button type="button" onClick={bet} disabled={rolling || !game.config?.enabled} className="ga-btn-3d h-full min-h-20 w-24 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 font-display text-xl font-black text-amber-950 sm:w-44 sm:text-2xl">
            Bet ⬢
          </button>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 p-2">
        <span className="text-sm font-bold text-white/70">Autobet</span>
        <div className="ml-auto flex gap-1.5">
          {[5, 10, 25, Infinity].map((n) => (
            <button key={n} type="button" onClick={() => setAutoCount(n)} className={cn("h-9 min-w-10 rounded-lg px-2 text-sm font-bold", autoCount === n ? "bg-white/20 text-white" : "bg-white/5 text-white/70")}>
              {n === Infinity ? "∞" : n}
            </button>
          ))}
          <button type="button" disabled={autoLeft > 0 || rolling} onClick={() => setAutoLeft(autoCount)} className="h-9 rounded-lg bg-amber-400 px-3 text-sm font-black text-amber-950">
            Start
          </button>
        </div>
      </div>
      <div className="mt-2 flex gap-1 overflow-hidden">
        {history.map((h, i) => (
          <span key={i} className={cn("shrink-0 rounded-md px-2 py-0.5 text-[11px] font-black tabular-nums", h.won ? "bg-emerald-400/90 text-emerald-950" : "bg-white/10 text-white/70")}>
            {h.n}
          </span>
        ))}
      </div>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Drag the slider to choose your number and pick Under or Over; the multiplier, win chance and possible payout update as you go. Press Bet: a number
          from 1 to 100 is rolled. Under wins if it is below your number, Over if it is above. Autobet plays 5, 10, 25 or endless rounds in a row.
        </p>
      }
      describe={(row) => `${row.params?.side} ${row.params?.number} · rolled ${row.result?.draw?.roll ?? "?"} · ${fx(row.multiplier ?? 0)}`}
    />
  );
}
