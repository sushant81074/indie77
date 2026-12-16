import { useEffect, useState } from "react";
import { Eraser, Shuffle, Zap } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { ActionButton, BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { cn, formatINR } from "@/lib/utils";

const POOL = 36;
const MAX = 10;
const BALL_HUES = ["#f43f5e", "#f59e0b", "#22c55e", "#06b6d4", "#8b5cf6", "#ec4899"];

function Ball({ n, size = 40, hit }) {
  const hue = BALL_HUES[n % BALL_HUES.length];
  return (
    <span
      className={cn("ga-drop-in relative flex shrink-0 items-center justify-center rounded-full font-display font-black tabular-nums text-slate-900", hit && "ring-[3px] ring-amber-300 ring-offset-2 ring-offset-transparent")}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: `radial-gradient(circle at 32% 28%, #fff 0 12%, ${hue} 46%, #111 120%)`,
        boxShadow: `0 4px 10px rgba(0,0,0,.5), inset 0 -4px 8px rgba(0,0,0,.35)`,
      }}
    >
      <span className="flex size-[62%] items-center justify-center rounded-full bg-white/95 shadow-inner">{n}</span>
    </span>
  );
}

// Keno: pick 1 to 10 numbers from 36, bet, and 10 balls are drawn. The
// more of your numbers come up, the more you win (x100 for 10 of 10).
export default function KenoPage() {
  const game = useArcade("keno");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(10);
  const [picks, setPicks] = useState([]);
  const [drawn, setDrawn] = useState([]);
  const [drawing, setDrawing] = useState(false);
  const [fast, setFast] = useState(false);
  const [result, showResult] = useFlash(2400);
  const table = game.config?.info?.paytables?.[picks.length] ?? {};
  const hits = picks.filter((n) => drawn.includes(n)).length;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const toggle = (n) => {
    if (drawing) return;
    sfx.chip();
    setDrawn([]);
    setPicks((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length >= MAX ? p : [...p, n]));
  };
  const autoPick = () => {
    if (drawing) return;
    sfx.shuffle();
    setDrawn([]);
    const k = picks.length || 5;
    const pool = Array.from({ length: POOL }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    setPicks(pool.slice(0, k));
  };

  const play = async () => {
    if (drawing || instant.busy || !picks.length) return;
    setDrawn([]);
    const data = await instant.play({ amount, picks });
    if (!data) return;
    setDrawing(true);
    for (const n of data.draw.drawn) {
      await sleep(fast ? 90 : 330);
      setDrawn((d) => [...d, n]);
      if (picks.includes(n)) sfx.coin();
      else sfx.ball();
    }
    await sleep(fast ? 200 : 450);
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: `${data.hits} of ${picks.length}` });
    instant.shown();
    setDrawing(false);
  };

  const cabinet = (
    <Cabinet theme="neon">
      <TopStrip />
      <div className="px-3 pb-4 pt-2 sm:px-6 sm:pb-6">
        <Logo font="orbitron" finish="silver" className="text-[clamp(26px,min(7vw,6vh),58px)] [filter:drop-shadow(0_0_14px_rgba(129,140,248,.8))]">
          Keno
        </Logo>

        {/* The drawn balls. */}
        <div className="mx-auto mt-3 flex min-h-[48px] max-w-[760px] flex-wrap items-center justify-center gap-1 rounded-3xl border border-indigo-300/30 bg-black/40 px-2 py-1.5 shadow-[inset_0_0_20px_rgba(129,140,248,.25)] sm:gap-1.5">
          {drawn.length === 0 ? (
            <span className="text-xs font-semibold tracking-wider text-indigo-200/70">{picks.length ? `${picks.length} picked · 10 balls will be drawn` : "Pick up to 10 numbers"}</span>
          ) : (
            drawn.map((n) => <Ball key={n} n={n} size={30} hit={picks.includes(n)} />)
          )}
        </div>

        <div className="relative mx-auto mt-3 grid max-w-[760px] grid-cols-1 justify-center gap-3 md:grid-cols-[minmax(0,min(470px,calc(100dvh-470px)))_190px]">
          {/* The board. */}
          <div className="relative rounded-2xl border border-indigo-400/30 bg-[radial-gradient(100%_100%_at_50%_0%,rgba(99,102,241,.25),rgba(0,0,0,.35))] p-2 sm:p-3">
            <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
              {Array.from({ length: POOL }, (_, i) => i + 1).map((n) => {
                const picked = picks.includes(n);
                const out = drawn.includes(n);
                const hit = picked && out;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggle(n)}
                    disabled={drawing}
                    className={cn(
                      "ga-btn-3d relative flex aspect-square items-center justify-center rounded-xl font-display text-[clamp(14px,3.6vw,22px)] font-black tabular-nums transition-colors",
                      hit
                        ? "bg-gradient-to-b from-amber-200 via-amber-400 to-orange-600 text-amber-950"
                        : picked
                          ? "bg-gradient-to-b from-fuchsia-400 to-violet-700 text-white"
                          : out
                            ? "bg-gradient-to-b from-slate-500 to-slate-700 text-white/80"
                            : "bg-gradient-to-b from-[#2b347a] to-[#141a48] text-indigo-100",
                    )}
                  >
                    {hit && <span className="absolute inset-0 rounded-xl shadow-[0_0_18px_4px_rgba(251,191,36,.7)] ga-glow" />}
                    {out && !picked && <span className="absolute inset-[18%] rounded-full border-2 border-white/30" />}
                    <span className="relative">{n}</span>
                  </button>
                );
              })}
            </div>
            <ResultPlate result={result} />
          </div>

          {/* What this many picks pays. */}
          <div className="rounded-2xl border border-indigo-400/30 bg-black/35 p-2.5">
            <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-200/80">{picks.length ? `Pays for ${picks.length} pick${picks.length > 1 ? "s" : ""}` : "Pick numbers"}</p>
            <div className="grid grid-cols-3 gap-1 md:grid-cols-1">
              {Object.entries(table)
                .sort((a, b) => b[0] - a[0])
                .map(([h, m]) => (
                  <div
                    key={h}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2 py-1 text-xs",
                      drawn.length === 10 && hits === Number(h) ? "bg-gradient-to-r from-amber-300 to-amber-500 text-amber-950" : "bg-white/5 text-indigo-50",
                    )}
                  >
                    <span className="font-bold">{h} hit{Number(h) > 1 ? "s" : ""}</span>
                    <span className="font-display font-black tabular-nums">{fx(m)}</span>
                  </div>
                ))}
            </div>
            {drawn.length > 0 && <p className="mt-2 text-center font-display text-sm font-black text-amber-200">{hits} hit{hits === 1 ? "" : "s"}</p>}
          </div>
        </div>

        <div className="mx-auto mt-3 flex max-w-[760px] flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={autoPick} disabled={drawing} className="ga-btn-3d flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-400 to-indigo-700 px-3 text-xs font-black uppercase text-white">
            <Shuffle className="size-4" /> Auto pick
          </button>
          <button
            type="button"
            onClick={() => {
              setPicks([]);
              setDrawn([]);
            }}
            disabled={drawing || !picks.length}
            className="ga-btn-3d flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-b from-slate-500 to-slate-700 px-3 text-xs font-black uppercase text-white"
          >
            <Eraser className="size-4" /> Clear
          </button>
          <button
            type="button"
            onClick={() => setFast((f) => !f)}
            aria-pressed={fast}
            className={cn("ga-btn-3d flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-black uppercase", fast ? "bg-gradient-to-b from-amber-300 to-orange-600 text-amber-950" : "bg-gradient-to-b from-slate-500 to-slate-700 text-white")}
          >
            <Zap className="size-4" /> Turbo
          </button>
        </div>
        <div className="mx-auto mt-3 grid max-w-[760px] grid-cols-1 items-center gap-3 md:grid-cols-[1fr_220px]">
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={drawing || instant.busy} />
          <ActionButton tone="green" onClick={play} disabled={drawing || !picks.length || !game.config?.enabled} loading={instant.busy}>
            Bet · {formatINR(amount)}
          </ActionButton>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Pick 1 to 10 numbers from 1 to 36 (or let Auto pick choose), set your bet and press Bet: 10 balls are drawn. The table shows what each number of hits
          pays for the count you picked, up to x100 when all ten of ten come up.
        </p>
      }
      describe={(row) => `${row.result?.hits ?? 0} of ${row.params?.picks?.length ?? "?"}`}
    />
  );
}
