import { useEffect, useMemo, useRef } from "react";
import { Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { BetTools, ChipRail, Stake, useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const groupOf = (n) => (n === 0 || n === 5 ? "five" : n <= 4 ? "low" : "high");
const BALL = {
  five: ["#fff7c2", "#f59e0b", "#92400e"],
  low: ["#fecaca", "#dc2626", "#7f1d1d"],
  high: ["#bfdbfe", "#2563eb", "#1e3a8a"],
};

function Ball({ n, className, style }) {
  const [a, b, c] = BALL[groupOf(n)];
  return (
    <svg viewBox="0 0 40 40" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={`lb-${n}`} cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor={a} />
          <stop offset=".55" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill={`url(#lb-${n})`} />
      <circle cx="20" cy="20" r="9.5" fill="#fff" />
      <text x="20" y="24.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#111827" fontFamily="Inter,system-ui">
        {n}
      </text>
      <ellipse cx="13" cy="11" rx="5" ry="3" fill="#fff" opacity=".55" />
    </svg>
  );
}

// Lucky Ball: one ball, 0 to 9, is drawn from the globe each round. Bet on
// a number, 0/5, 1-4 or 6-9 before the draw.
export default function LuckyBallPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("luckyball", {
    onSettled: ({ paid, stake }) => {
      if (stake > 0) showResult({ win: paid, multiplier: paid / stake, label: "Not your ball" });
    },
  });
  const { t, open, left, sinceSettle } = v;
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const phase = res ? (sinceSettle < 2600 ? "mix" : "show") : open ? "idle" : "mix";
  const called = useRef(null);
  const odds = (k) => floor2(v.odds[k] ?? 0);
  // Balls tumbling in the globe.
  const tumbling = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ n: i % 10, x: 18 + ((i * 37) % 64), y: 40 + ((i * 23) % 40), d: 0.9 + ((i * 7) % 9) / 10 })), []);

  useEffect(() => {
    if (phase === "show" && res && called.current !== v.round?.round_no && sinceSettle < 5000) {
      called.current = v.round?.round_no;
      sfx.ball();
      voice.call(`Number ${res.number}`);
    }
  }, [phase, res, sinceSettle, v.round?.round_no]);

  const hit = (key) => res && phase === "show" && (key === `n${res.number}` || key === groupOf(res.number));
  const spot = (key, big, sub, className) => (
    <button
      key={key}
      type="button"
      disabled={!open || !t.config?.enabled}
      onClick={() => bets.place(key)}
      className={cn(
        "relative flex flex-col items-center justify-center rounded-xl border-2 transition enabled:hover:bg-teal-300/10",
        hit(key) ? "border-amber-300 bg-amber-300/25 shadow-[0_0_18px_rgba(252,211,77,.8)]" : "border-teal-200/25 bg-[#0b3b3a]/60",
        className,
      )}
    >
      <span className="text-[10px] font-bold tabular-nums text-teal-100/60">{formatINR(t.stakes[key]?.amount ?? 0).replace(".00", "")}</span>
      <span className="font-['Cinzel'] text-[clamp(20px,5vw,30px)] font-black leading-none text-teal-50">{big}</span>
      <span className="text-[10px] font-black text-amber-300">x{sub}</span>
      <Stake amount={v.myOn(key)} />
    </button>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] border-[3px] border-[#a0742e] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        <div className="absolute inset-0 bg-[radial-gradient(90%_55%_at_50%_10%,#7c4a22_0%,#3b2312_40%,#0d2d2b_62%,#06201f_100%)]" />
        <div className="relative">
          <header className="flex items-center justify-between px-3 pt-2.5">
            <span className="rounded-full bg-black/40 px-3 py-1 font-display text-sm font-black tabular-nums text-teal-100">{formatINR(profile?.user?.wallet_balance)}</span>
            <h1 className="select-none font-['Cinzel'] text-[clamp(18px,4vw,26px)] font-black tracking-[0.12em] ga-gold-text">LUCKY BALL</h1>
            <span className="flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-bold text-teal-100">
              <Users className="size-3.5" /> {v.players}
            </span>
          </header>
          <div className="relative mx-auto h-[clamp(190px,32dvh,280px)] w-full max-w-[600px]">
            {/* Draw clock */}
            <div className="absolute left-3 top-2 flex flex-col items-center">
              <div className="flex size-14 items-center justify-center rounded-full border-4 border-amber-400 bg-[radial-gradient(circle,#fffbeb,#fde68a)] shadow-[0_6px_12px_rgba(0,0,0,.5)]">
                <span className={cn("font-display text-xl font-black tabular-nums", open && left <= 3 ? "text-rose-600" : "text-stone-800")}>{open ? Math.ceil(left) : 0}</span>
              </div>
              <span className="mt-1 text-[10px] font-bold text-amber-200">Draw Time</span>
            </div>
            {/* The globe */}
            <div className="absolute left-1/2 top-2 aspect-square h-[78%] -translate-x-1/2">
              <div className="absolute inset-0 overflow-hidden rounded-full border-[3px] border-white/40 bg-[radial-gradient(circle_at_35%_30%,rgba(255,255,255,.45),rgba(186,230,253,.12)_45%,rgba(15,23,42,.35))] shadow-[inset_0_-10px_30px_rgba(0,0,0,.35),0_0_30px_rgba(94,234,212,.25)]">
                {tumbling.map((b, i) => (
                  <Ball
                    key={i}
                    n={b.n}
                    className="absolute size-[18%]"
                    style={{ left: `${b.x}%`, top: `${b.y}%`, animation: `lb-tumble ${phase === "mix" ? b.d * 0.45 : b.d * 2.4}s ease-in-out ${-i * 0.17}s infinite alternate` }}
                  />
                ))}
                <div className="absolute left-[18%] top-[10%] h-[30%] w-[22%] rotate-[-30deg] rounded-full bg-white/30 blur-[2px]" />
              </div>
              <div className="absolute -bottom-3 left-1/2 h-5 w-[46%] -translate-x-1/2 rounded-b-xl bg-gradient-to-b from-teal-700 to-teal-950" />
            </div>
            {/* Drawn ball */}
            {res && phase === "show" && (
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2" style={{ animation: "lb-drop .7s cubic-bezier(.3,1.5,.5,1) both" }}>
                <Ball n={res.number} className="size-[clamp(54px,12vw,72px)] drop-shadow-[0_0_18px_rgba(252,211,77,.9)]" />
              </div>
            )}
            {/* Last draws */}
            <div className="absolute right-2 top-2 flex flex-col gap-1">
              {t.history.slice(0, 6).map((h, i) => {
                const n = Number(String(h.winner).slice(1));
                return <Ball key={h.round_no} n={n} className={cn("size-7", i === 0 && "ring-2 ring-amber-300 rounded-full")} />;
              })}
            </div>
            <ResultPlate result={result} />
          </div>
          {!open && (
            <p className="mx-auto mt-1 w-fit rounded-full bg-black/50 px-4 py-1 font-display text-sm font-black text-amber-200">{phase === "show" && res ? `Ball ${res.number}` : "Drawing…"}</p>
          )}
          {/* The betting table */}
          <div className="space-y-1.5 p-3 sm:p-4">
            <div className="grid grid-cols-3 gap-1.5">
              {spot("low", "1-4", odds("low").toFixed(2), "h-16")}
              {spot("five", "0/5", odds("five").toFixed(2), "h-16")}
              {spot("high", "6-9", odds("high").toFixed(2), "h-16")}
            </div>
            <div className="grid grid-cols-5 gap-1.5">{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => spot(`n${n}`, n, odds(`n${n}`).toFixed(2), "h-[60px]"))}</div>
            <ChipRail chips={CHIPS} chip={bets.chip} setChip={bets.setChip} />
            <BetTools bets={bets} open={open} />
            <p className="text-center text-xs font-bold text-teal-100/70">
              {open ? `Bets close in ${Math.ceil(left)}s` : "Waiting for the next round"} · Your bet <span className="text-amber-300">{formatINR(v.staked)}</span>
            </p>
          </div>
        </div>
        <style>{`
          @keyframes lb-tumble { 0% { transform: translate(-30%, -60%) rotate(0deg) } 50% { transform: translate(40%, -140%) rotate(180deg) } 100% { transform: translate(-60%, 30%) rotate(360deg) } }
          @keyframes lb-drop { 0% { transform: translate(-50%, -260%) scale(.4); opacity: 0 } 100% { transform: translate(-50%, 0) scale(1); opacity: 1 } }
        `}</style>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Each round the globe draws one ball from 0 to 9. Before the draw time runs out, pick a chip and place it on a number (x{odds("n0").toFixed(2)}), on 0/5 (x
          {odds("five").toFixed(2)}) or on 1-4 or 6-9 (x{odds("low").toFixed(2)}). The amount over each spot is what everyone has bet on it this round.
        </p>
      </aside>
    </div>
  );
}
