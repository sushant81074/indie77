import { useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, Users, X } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { N, ORDER, useRollSpin } from "@/features/games/tables/use-roll-spin";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const colourOf = (n) => (n === 0 ? "green" : n <= 7 ? "red" : "black");
const NAMES = { red: "Red", green: "Green", black: "Black" };
const TILE = {
  red: "bg-[linear-gradient(160deg,#ff6b81_0%,#e11d48_45%,#9f1239_100%)] shadow-[0_8px_18px_-6px_rgba(225,29,72,.8),inset_0_2px_0_rgba(255,255,255,.45)]",
  black: "bg-[linear-gradient(160deg,#4b5563_0%,#1f2937_45%,#0b0f19_100%)] shadow-[0_8px_18px_-6px_rgba(0,0,0,.9),inset_0_2px_0_rgba(255,255,255,.25)]",
  green: "bg-[linear-gradient(160deg,#6ee7b7_0%,#10b981_45%,#065f46_100%)] shadow-[0_8px_22px_-4px_rgba(16,185,129,.9),inset_0_2px_0_rgba(255,255,255,.5)]",
};
const DOT = { red: "bg-rose-500", black: "bg-slate-700 ring-1 ring-white/20", green: "bg-emerald-400" };
const REPEAT = 12;

function Strip({ pos, speed, landed, pocket }) {
  const box = useRef(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const unit = width < 480 ? 62 : 86;
  const size = unit - 10;
  // Tile `pos` sits under the pointer in the middle; a couple of laps of
  // tiles before it so the strip is always full.
  const base = 2 * N;
  const x = width / 2 - (base + pos) * unit - size / 2;
  const blur = Math.min(5, speed * unit * 9);
  return (
    <div ref={box} className="relative h-[clamp(92px,15vh,128px)] overflow-hidden" style={{ maskImage: "linear-gradient(90deg,transparent,black 10%,black 90%,transparent)" }}>
      <div
        className="absolute top-1/2 flex -translate-y-1/2 will-change-transform"
        style={{ transform: `translate3d(${x}px,-50%,0)`, gap: unit - size, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}
      >
        {Array.from({ length: N * REPEAT }, (_, i) => {
          const n = ORDER[i % N];
          const colour = colourOf(n);
          const hit = landed && pocket === n && i === base + Math.round(pos);
          return (
            <div
              key={i}
              className={cn("flex shrink-0 items-center justify-center rounded-2xl font-display font-black text-white transition-transform duration-300", TILE[colour], hit && "scale-110 ring-4 ring-amber-300")}
              style={{ width: size, height: size, fontSize: size * 0.36 }}
            >
              {n}
            </div>
          );
        })}
      </div>
      {/* The pointer: a gold needle across the strip. */}
      <div className="pointer-events-none absolute inset-y-1 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_14px_#fbbf24]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-0 w-0 -translate-x-1/2 border-x-[9px] border-t-[12px] border-x-transparent border-t-amber-300" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[12px] border-x-transparent border-b-amber-300" />
    </div>
  );
}

// Double Roll: choose red, green or black, place the bet, watch the roll.
export default function DoubleRollPage() {
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(50);
  const [pick, setPick] = useState(null);
  const [result, showResult] = useFlash(2400);
  const v = useRoundView("doubleroll");
  const { t, open, left, staked } = v;
  const roll = useRollSpin(v, {
    colourOf,
    names: NAMES,
    onLand: (colour) => {
      const stake = v.staked;
      if (!stake) return;
      const win = v.myOn(colour) * (v.odds[colour] ?? 0);
      showResult({ win, multiplier: win / stake, label: `${NAMES[colour]} wins` });
    },
  });
  const min = t.config?.min_bet ?? 10;
  const max = t.config?.max_bet ?? 10000;
  const nudge = (d) => {
    sfx.click();
    setAmount((a) => Math.min(max, Math.max(min, a + d * (a >= 1000 ? 500 : a >= 100 ? 50 : 10))));
  };
  const place = async () => {
    if (!open || !pick) return;
    await t.placeBet(pick, amount);
  };
  const total = t.config?.betting_seconds ?? 15;

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[920px] overflow-hidden rounded-[26px] border border-white/10 bg-[#07080d] shadow-[0_30px_60px_-20px_rgba(0,0,0,.9)]">
        {/* Ambient light: red on the left, green on the right. */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_8%_20%,rgba(225,29,72,.28),transparent_70%),radial-gradient(50%_60%_at_92%_20%,rgba(16,185,129,.26),transparent_70%),radial-gradient(80%_60%_at_50%_120%,rgba(251,191,36,.12),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[.06] [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_1.5px)] [background-size:22px_22px]" />
        <header className="relative flex items-center justify-between gap-3 px-3 pt-3 sm:px-5">
          <div className="flex select-none items-baseline gap-1 font-['Lilita_One'] text-[clamp(24px,4vw,34px)] leading-none">
            <span className="text-white [text-shadow:0_0_14px_rgba(255,255,255,.35)]">Double</span>
            <span className="bg-gradient-to-b from-[#fff1a8] to-[#f59e0b] bg-clip-text text-transparent [filter:drop-shadow(0_0_10px_rgba(251,191,36,.45))]">ROLL</span>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-white/70">
            Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </span>
        </header>

        <div className="relative mt-3">
          <Strip pos={roll.pos} speed={roll.speed} landed={roll.landed} pocket={roll.pocket} />
          <ResultPlate result={result} />
        </div>

        {/* Countdown and the last results. */}
        <div className="relative mx-3 mt-3 flex flex-wrap items-center justify-between gap-2 sm:mx-5">
          <div className="flex items-center gap-2">
            {open ? (
              <>
                <span className="font-display text-2xl font-black tabular-nums text-white">{left.toFixed(1)}</span>
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10 sm:w-40">
                  <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-rose-400" style={{ width: `${(left / total) * 100}%` }} />
                </div>
              </>
            ) : (
              <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-black text-white/85">
                {roll.spinning ? "Rolling…" : roll.landed ? `${NAMES[colourOf(roll.pocket)]} wins` : "Bets closed"}
              </span>
            )}
          </div>
          <div className="flex max-w-full items-center gap-1 overflow-hidden rounded-full border border-white/10 bg-black/40 px-2 py-1">
            {t.history.slice(0, 16).map((h) => (
              <span key={h.round_no} className={cn("size-4 shrink-0 rounded-full", DOT[h.winner])} />
            ))}
          </div>
        </div>

        <div className="relative grid grid-cols-1 gap-3 p-3 sm:p-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Bet panel */}
          <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => setAmount(min)} className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white/70">
                min
              </button>
              <button type="button" onClick={() => nudge(-1)} className="flex size-8 items-center justify-center rounded-lg bg-white/10 text-white" aria-label="Lower bet">
                <Minus className="size-4" />
              </button>
              <div className="text-center">
                <p className="text-[10px] text-white/50">Bet amount</p>
                <p className="font-display text-lg font-black tabular-nums text-amber-300">{amount.toFixed(2)}</p>
              </div>
              <button type="button" onClick={() => nudge(1)} className="flex size-8 items-center justify-center rounded-lg bg-white/10 text-white" aria-label="Raise bet">
                <Plus className="size-4" />
              </button>
              <button type="button" onClick={() => setAmount(max)} className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white/70">
                max
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["red", "green", "black"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setPick(c);
                  }}
                  className={cn("flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-black text-white transition-all", TILE[c], pick === c ? "scale-105 ring-2 ring-amber-300" : "opacity-80")}
                >
                  <span className={cn("size-2.5 rounded-full border border-white/80", pick === c && "bg-white")} />x{floor2(v.odds[c] ?? (c === "green" ? 13.95 : 1.99)).toFixed(2)}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!open || !pick || !t.config?.enabled}
              onClick={place}
              className="ga-btn-3d h-12 w-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 font-display text-base font-black text-amber-950 disabled:bg-none disabled:bg-white/10 disabled:text-white/40"
            >
              {!pick ? "Choose colour" : open ? `Place bet on ${NAMES[pick]}` : "Wait for the next round"}
            </button>
            {open && staked > 0 && (
              <button type="button" onClick={() => t.clearBets()} className="mx-auto flex items-center gap-1 text-xs font-bold text-white/60">
                <X className="size-3.5" /> Cancel my bets ({formatINR(staked)})
              </button>
            )}
          </div>
          {/* Who is on each colour */}
          <div className="grid grid-cols-3 gap-2">
            {["red", "green", "black"].map((c) => (
              <div key={c} className={cn("rounded-2xl border border-white/10 bg-white/[.04] p-2 transition-shadow", roll.landed && colourOf(roll.pocket) === c && "shadow-[0_0_24px_rgba(251,191,36,.45)] ring-2 ring-amber-300")}>
                <div className={cn("mb-2 flex items-center justify-between rounded-lg px-2 py-1 text-[11px] font-black text-white", TILE[c])}>
                  <span className="flex items-center gap-1">
                    <Users className="size-3" /> {t.stakes[c]?.players ?? 0}
                  </span>
                  <span className="tabular-nums">{formatINR(t.stakes[c]?.amount ?? 0)}</span>
                </div>
                <p className="text-center text-[10px] text-white/50">Your bet</p>
                <p className="text-center font-display text-sm font-black tabular-nums text-white">{v.myOn(c) > 0 ? formatINR(v.myOn(c)) : "—"}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Choose a colour, set your amount and place the bet before the timer runs out. Then the strip of 15 tiles rolls under the gold pointer: 7 red (1-7), 7 black
          (8-14) and one green 0. Red and black pay x{floor2(v.odds.red ?? 1.99).toFixed(2)}, green pays x{floor2(v.odds.green ?? 13.95).toFixed(2)}. The dots show the
          last rounds.
        </p>
      </aside>
    </div>
  );
}
