import { useEffect, useRef, useState } from "react";
import { ChevronsDown, ChevronsUp } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const SPAN = 1000;
const DIGIT_H = 64;

/** One reel of the robot's display: spins and stops on `value`. */
function Reel({ value, spinKey, delay }) {
  const strip = useRef(null);
  const [shown, setShown] = useState(value ?? 0);
  useEffect(() => {
    if (value == null || !strip.current) return undefined;
    // 3 full turns then the digit; the strip repeats 0-9 four times.
    const to = 30 + value;
    const anim = strip.current.animate([{ transform: `translateY(${-shown * DIGIT_H}px)` }, { transform: `translateY(${-to * DIGIT_H}px)` }], {
      duration: 900 + delay,
      easing: "cubic-bezier(.2,.7,.25,1)",
      fill: "forwards",
    });
    anim.finished
      .then(() => {
        anim.cancel();
        setShown(value);
      })
      .catch(() => {});
    return () => anim.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey]);
  return (
    <div className="relative h-16 w-11 overflow-hidden rounded-lg bg-[linear-gradient(180deg,#020617,#0f172a_50%,#020617)] shadow-[inset_0_0_10px_rgba(34,211,238,.35)] sm:w-14">
      <div ref={strip} style={{ transform: `translateY(${-shown * DIGIT_H}px)` }}>
        {Array.from({ length: 40 }, (_, i) => (
          <div key={i} className="flex h-16 items-center justify-center font-mono text-[44px] font-black text-cyan-300 [text-shadow:0_0_12px_rgba(34,211,238,.9)]">
            {i % 10}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,.85),transparent_30%,transparent_70%,rgba(2,6,23,.85))]" />
    </div>
  );
}

function Robot({ mood, shaking, children }) {
  return (
    <div className={cn("relative mx-auto w-[min(92%,360px)]", shaking && "rb-shake")}>
      {/* Antenna */}
      <div className="absolute left-1/2 top-0 h-8 w-1.5 -translate-x-1/2 bg-slate-400">
        <span className={cn("absolute -top-3 left-1/2 size-5 -translate-x-1/2 rounded-full", mood === "win" ? "bg-emerald-400 shadow-[0_0_18px_#34d399]" : mood === "lose" ? "bg-rose-500 shadow-[0_0_18px_#f43f5e]" : "bg-amber-300 shadow-[0_0_14px_#fbbf24] ga-glow")} />
      </div>
      <div className="relative mt-7 rounded-[28px] border-4 border-slate-500 bg-[linear-gradient(180deg,#cbd5e1,#64748b)] p-3 shadow-[0_18px_30px_rgba(0,0,0,.55),inset_0_4px_0_rgba(255,255,255,.5)]">
        {/* Ears */}
        <span className="absolute -left-4 top-1/2 h-12 w-4 -translate-y-1/2 rounded-l-xl bg-slate-500" />
        <span className="absolute -right-4 top-1/2 h-12 w-4 -translate-y-1/2 rounded-r-xl bg-slate-500" />
        {/* Eyes */}
        <div className="mb-2 flex justify-center gap-10">
          {[0, 1].map((i) => (
            <span key={i} className="flex size-7 items-center justify-center rounded-full bg-slate-900">
              <span className={cn("size-3.5 rounded-full transition-colors", mood === "win" ? "bg-emerald-300" : mood === "lose" ? "bg-rose-400" : "bg-cyan-300")} />
            </span>
          ))}
        </div>
        {/* The display */}
        <div className="rounded-2xl border-2 border-slate-700 bg-slate-950 p-2">{children}</div>
        <div className="mx-auto mt-2 flex w-24 justify-between">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-2 w-3 rounded-sm bg-slate-700" />
          ))}
        </div>
      </div>
    </div>
  );
}

// Robo Dice: set the chance (2%-95%), then Roll Under or Roll Over; the
// robot rolls a number from 000 to 999.
export default function RoboDicePage() {
  const game = useArcade("robodice");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [ways, setWays] = useState(500);
  const [number, setNumber] = useState(null);
  const [spinKey, setSpinKey] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [mood, setMood] = useState(null);
  const [lastSide, setLastSide] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(1600);
  const rtp = game.config?.rtp ?? 0.93;
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;
  const multiplier = (rtp * SPAN) / ways;
  const digits = number == null ? [null, null, null] : String(number).padStart(3, "0").split("").map(Number);

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const roll = async (side) => {
    if (rolling || instant.busy) return;
    setMood(null);
    setLastSide(side);
    const data = await instant.play({ amount, side, ways });
    if (!data) return;
    setRolling(true);
    sfx.swoosh();
    setNumber(data.draw.number);
    setSpinKey((k) => k + 1);
    await sleep(1450);
    setMood(data.won ? "win" : "lose");
    if (data.won) sfx.coin();
    else sfx.lose();
    showResult(data.won ? { win: data.payout, multiplier: data.payout / data.stake } : { win: 0, label: `Rolled ${String(data.draw.number).padStart(3, "0")}` });
    setHistory((h) => [{ n: data.draw.number, won: data.won }, ...h].slice(0, 14));
    instant.shown();
    setRolling(false);
  };

  const pct = (ways / SPAN) * 100;
  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border border-cyan-400/25 bg-[radial-gradient(120%_80%_at_50%_0%,#0e3a4d_0%,#082230_50%,#030b12_100%)] p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] sm:p-5">
      <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(34,211,238,.18)_1px,transparent_1px),linear-gradient(90deg,rgba(34,211,238,.18)_1px,transparent_1px)] [background-size:28px_28px]" />
      <div className="relative flex items-center justify-between">
        <h1 className="font-display text-2xl font-black tracking-wide text-cyan-300 [text-shadow:0_0_14px_rgba(34,211,238,.7)]">ROBO DICE</h1>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/85">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </div>
      <div className="relative py-4">
        <Robot mood={mood} shaking={rolling}>
          <div className="flex justify-center gap-1.5">
            {digits.map((d, i) => (
              <Reel key={i} value={d} spinKey={spinKey} delay={i * 220} />
            ))}
          </div>
        </Robot>
        <ResultPlate result={result} />
      </div>
      {/* The line: Under wins left of it, Over right of the mirror line */}
      <div className="relative rounded-2xl border border-white/10 bg-black/35 p-3">
        <div className="flex items-center justify-between text-[11px] font-bold text-white/60">
          <span>000</span>
          <span>
            Chance <span className="text-white">{(ways / 10).toFixed(0)}%</span>
          </span>
          <span>999</span>
        </div>
        <div className="relative mt-2 h-3 rounded-full bg-white/10">
          <div className="absolute inset-y-0 left-0 rounded-l-full bg-sky-400/80" style={{ width: `${pct}%` }} />
          <div className="absolute inset-y-0 right-0 rounded-r-full bg-rose-500/80" style={{ width: `${pct}%`, opacity: pct > 50 ? 0.55 : 1 }} />
          {number != null && !rolling && <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 transition-[left] duration-500" style={{ left: `${(number / (SPAN - 1)) * 100}%` }} />}
        </div>
        <input
          type="range"
          min={20}
          max={950}
          step={10}
          value={ways}
          disabled={rolling}
          onChange={(e) => setWays(Number(e.target.value))}
          className="mt-3 w-full accent-cyan-400"
          aria-label="Win chance"
        />
        <div className="mt-2 grid grid-cols-3 text-center">
          <div>
            <p className="font-display text-xl font-black text-white">{fx(multiplier)}</p>
            <p className="text-[11px] text-white/55">Multiplier</p>
          </div>
          <div>
            <p className="font-display text-xl font-black text-white">{formatINR(amount * multiplier)}</p>
            <p className="text-[11px] text-white/55">Win</p>
          </div>
          <div>
            <p className="font-display text-xl font-black text-white">
              &lt;{String(ways).padStart(3, "0")} · &gt;{String(SPAN - ways - 1).padStart(3, "0")}
            </p>
            <p className="text-[11px] text-white/55">Under · Over</p>
          </div>
        </div>
      </div>
      {/* Bet */}
      <div className="mt-3 grid gap-2 rounded-2xl border border-white/10 bg-black/35 p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex h-12 items-center gap-1 rounded-xl bg-white/10 px-2">
          <button type="button" onClick={() => setAmount((a) => Math.max(min, Math.floor(a / 2)))} className="rounded-lg bg-white/10 px-2 py-1 text-sm font-bold text-white/80">
            ½
          </button>
          <input
            value={amount}
            inputMode="decimal"
            disabled={rolling}
            onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
            onBlur={() => setAmount((a) => Math.min(max, Math.max(min, a)))}
            className="min-w-0 flex-1 bg-transparent text-center font-bold tabular-nums text-white outline-none"
            aria-label="Bet amount"
          />
          <button type="button" onClick={() => setAmount((a) => Math.min(max, a * 2))} className="rounded-lg bg-white/10 px-2 py-1 text-sm font-bold text-white/80">
            2x
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            ["under", "Roll Under", ChevronsDown, "from-sky-300 to-sky-600 text-sky-950"],
            ["over", "Roll Over", ChevronsUp, "from-rose-300 to-rose-600 text-rose-950"],
          ].map(([side, label, Icon, tone]) => (
            <button
              key={side}
              type="button"
              disabled={rolling || instant.busy || !game.config?.enabled}
              onClick={() => roll(side)}
              className={cn("ga-btn-3d flex h-12 min-w-[132px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b font-display text-base font-black disabled:opacity-60", tone, lastSide === side && rolling && "ring-2 ring-white")}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex gap-1 overflow-hidden">
        {history.map((h, i) => (
          <span key={i} className={cn("shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-black", h.won ? "bg-emerald-400/90 text-emerald-950" : "bg-white/10 text-white/70")}>
            {String(h.n).padStart(3, "0")}
          </span>
        ))}
      </div>
      <style>{`
        @keyframes rb-shake-kf { 0%,100% { transform: translate(0,0) rotate(0) } 20% { transform: translate(-3px,1px) rotate(-1.2deg) } 40% { transform: translate(3px,-1px) rotate(1.2deg) } 60% { transform: translate(-2px,0) rotate(-.8deg) } 80% { transform: translate(2px,1px) rotate(.8deg) } }
        .rb-shake { animation: rb-shake-kf .18s linear 6; }
      `}</style>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Drag the slider to set your chance from 2% to 95%; the multiplier is {Math.round(rtp * 100)}% divided by the chance. Then press Roll Under or Roll Over: the
          robot rolls a number from 000 to 999. Roll Under wins when the number is below the chance line (a 50% chance wins on 000-499), Roll Over when it is that far
          from the top (500-999).
        </p>
      }
      describe={(row) => `${row.params?.side} ${(row.params?.ways ?? 0) / 10}% · rolled ${String(row.result?.draw?.number ?? "?").padStart(3, "0")} · ${fx(row.multiplier ?? 0)}`}
    />
  );
}
