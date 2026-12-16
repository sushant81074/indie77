import { useMemo } from "react";
import { Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { BetTools, ChipRail, useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { useWheelSpin } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 2000];
const RUNS = { six: "6", four: "4", three: "3", two: "2", one: "1", zero: "0" };
const CALL = { six: "It's a six!", four: "Four!", three: "Three runs", two: "Two runs", one: "Single", zero: "Dot ball" };

const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};

/** The wheel as on the original: a grass face in a gold rim, runs round the edge, the countdown in the hub. */
function GrassWheel({ order, pos, speed, landed, centre }) {
  const n = order.length;
  const step = 360 / n;
  const blur = Math.min(2.2, speed * 220);
  return (
    <div className="relative aspect-square w-full">
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="cw-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff1c1" />
            <stop offset=".35" stopColor="#d99a2b" />
            <stop offset=".65" stopColor="#8a5410" />
            <stop offset="1" stopColor="#f6d27a" />
          </linearGradient>
        </defs>
        <circle cx="200" cy="200" r="198" fill="url(#cw-gold)" />
        <circle cx="200" cy="200" r="186" fill="#3b2508" />
        <circle cx="200" cy="200" r="180" fill="url(#cw-gold)" opacity=".7" />
      </svg>
      <div className="absolute inset-[11%] rounded-full" style={{ transform: `rotate(${-pos * step}deg)`, filter: blur > 0.3 ? `blur(${blur * 0.35}px)` : undefined }}>
        <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
          <defs>
            <pattern id="cw-grass" width="26" height="400" patternUnits="userSpaceOnUse">
              <rect width="13" height="400" fill="#2f7d32" />
              <rect x="13" width="13" height="400" fill="#3b8f3e" />
            </pattern>
            <radialGradient id="cw-shade" cx=".5" cy=".5" r=".5">
              <stop offset=".6" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".35" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="200" r="200" fill="url(#cw-grass)" />
          <circle cx="200" cy="200" r="200" fill="url(#cw-shade)" />
          {order.map((shot, i) => {
            const [x0, y0] = polar(200, i * step - step / 2);
            const [x1, y1] = polar(98, i * step - step / 2);
            const [tx, ty] = polar(166, i * step);
            const win = landed === i;
            return (
              <g key={i}>
                <line x1={x1} y1={y1} x2={x0} y2={y0} stroke="#e8f5e9" strokeOpacity=".55" strokeWidth="2" />
                {win && <path d={`M${polar(200, i * step - step / 2).join(" ")} A200 200 0 0 1 ${polar(200, i * step + step / 2).join(" ")} L${polar(98, i * step + step / 2).join(" ")} A98 98 0 0 0 ${polar(98, i * step - step / 2).join(" ")} Z`} fill="#fde68a" opacity=".45" className="ew-breathe" />}
                <text x={tx} y={ty} transform={`rotate(${i * step} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="central" fontFamily="Georgia, serif" fontWeight="900" fontSize="36" fill="#fff6dc" stroke="#7a4a0c" strokeWidth="2.5" style={{ paintOrder: "stroke" }}>
                  {RUNS[shot]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {/* Hub */}
      <div className="absolute inset-[31%] flex items-center justify-center rounded-full border-[6px] border-[#1d2a4a] bg-[radial-gradient(circle_at_40%_35%,#fff8e6,#f3d8a4_60%,#c99550)] shadow-[0_0_0_4px_#d99a2b,0_8px_18px_rgba(0,0,0,.5)]">
        {centre}
      </div>
      {/* Pointer */}
      <svg viewBox="0 0 30 44" className="absolute left-1/2 top-[-3%] h-[11%] -translate-x-1/2 drop-shadow-[0_3px_3px_rgba(0,0,0,.6)]" aria-hidden="true">
        <path d="M15 42 L3 14 A12 12 0 1 1 27 14 Z" fill="#f8fafc" stroke="#7a4a0c" strokeWidth="2" />
        <circle cx="15" cy="12" r="6" fill="#dc2626" />
      </svg>
    </div>
  );
}

// Cricket Wheel: a shared round on a wheel of 21 run segments. Bet on the
// runs before the timer ends; the wheel picks the ball.
export default function CricketWheelPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("cricketwheel", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const { t, open, left } = v;
  const bets = useChipBets(v, CHIPS);
  const order = useMemo(() => t.config?.info?.order ?? [], [t.config]);
  const spin = useWheelSpin(v, { count: Math.max(1, order.length), indexOf: (r) => r.segment, onLand: (r) => voice.call(CALL[r.shot] ?? "") });
  const landed = spin.landed ? v.round?.result?.shot : null;
  const centre = open ? (
    <div className="text-center leading-none">
      <p className="font-['Georgia'] text-[clamp(30px,9vw,54px)] font-black tabular-nums text-[#5b3408]">{String(Math.ceil(left)).padStart(2, "0")}</p>
      <p className="text-[clamp(8px,2vw,11px)] font-black tracking-widest text-[#7a4a0c]">BET TIME</p>
    </div>
  ) : landed ? (
    <div className="ga-pop-in text-center leading-none">
      <p className="font-['Georgia'] text-[clamp(30px,9vw,54px)] font-black text-[#5b3408]">{RUNS[landed]}</p>
      <p className="text-[clamp(8px,2vw,11px)] font-black tracking-widest text-[#7a4a0c]">{landed === "zero" ? "DOT BALL" : landed === "one" ? "RUN" : "RUNS"}</p>
    </div>
  ) : (
    <p className="text-center text-[clamp(9px,2.2vw,12px)] font-black tracking-widest text-[#7a4a0c]">{spin.spinning ? "SPINNING" : "NO MORE BETS"}</p>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[720px] overflow-hidden rounded-[24px] border border-white/10 bg-[#0d1528] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        {/* Floodlit stadium behind the wheel */}
        <div className="absolute inset-x-0 top-0 h-[56%] bg-[radial-gradient(80%_60%_at_50%_100%,#1f6f3a_0%,#0e2a1a_45%,#060b16_100%)]" />
        <div className="absolute left-[6%] top-[4%] size-24 rounded-full bg-[radial-gradient(circle,rgba(219,234,254,.7),transparent_60%)]" />
        <div className="absolute right-[6%] top-[4%] size-24 rounded-full bg-[radial-gradient(circle,rgba(219,234,254,.7),transparent_60%)]" />
        <div className="relative">
          <header className="flex items-center justify-between px-3 pt-3">
            <span className="whitespace-nowrap rounded-full border-2 border-[#d99a2b] bg-[#f6e3bd] px-3 py-0.5 font-display text-sm font-black tabular-nums text-[#5b3408]">{formatINR(profile?.user?.wallet_balance)}</span>
            <h1 className="font-['Lilita_One'] text-[clamp(18px,4.4vw,28px)] leading-none text-white [text-shadow:0_2px_0_#000]">
              CRICKET <span className="text-amber-300">WHEEL</span>
            </h1>
            <span className="flex items-center gap-1 rounded-full border-2 border-[#d99a2b] bg-[#f6e3bd] px-2 py-0.5 text-xs font-black text-[#5b3408]">
              <Users className="size-3.5" /> {v.players}
            </span>
          </header>
          <div className="relative mx-auto mt-3 w-[min(84vw,44dvh,400px)]">
            {order.length > 0 && <GrassWheel order={order} pos={spin.pos} speed={spin.speed} landed={spin.landed ? spin.index : null} centre={centre} />}
            <ResultPlate result={result} />
          </div>
          {/* History */}
          <div className="mx-auto mt-3 flex w-[min(92%,460px)] items-center gap-1 rounded-xl border border-[#d99a2b]/50 bg-black/40 px-2 py-1">
            <span className="shrink-0 text-[10px] font-black tracking-widest text-[#f6d27a]">HISTORY</span>
            <div className="flex min-w-0 flex-1 gap-1 overflow-hidden">
              {t.history.slice(0, 14).map((h, i) => (
                <span key={h.round_no} className={cn("flex size-6 shrink-0 items-center justify-center rounded-full font-['Georgia'] text-xs font-black", h.winner === "six" ? "bg-amber-400 text-amber-950" : h.winner === "four" ? "bg-sky-400 text-sky-950" : "bg-white/15 text-white", i === 0 && "ring-2 ring-white")}>
                  {RUNS[h.winner] ?? "?"}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-3 space-y-2.5 bg-[linear-gradient(180deg,#1b2440,#0f1629)] p-3 sm:p-4">
            <div className="grid grid-cols-3 gap-2">
              {["six", "four", "three", "two", "one", "zero"].map((k) => {
                const win = landed === k;
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={!open || !t.config?.enabled}
                    onClick={() => bets.place(k)}
                    className={cn(
                      "relative flex min-h-[84px] flex-col items-center justify-center rounded-2xl border-2 border-[#3a4670] bg-[linear-gradient(180deg,#2b3557,#1a2140)] text-white transition enabled:hover:border-[#d99a2b]",
                      win && "border-amber-300 shadow-[0_0_24px_rgba(252,211,77,.5)]",
                      landed && !win && "opacity-55",
                    )}
                  >
                    <span className="absolute right-2 top-1.5 text-[11px] font-black text-white/80">{floor2(v.odds[k] ?? 0).toFixed(1)}x</span>
                    <span className="bg-gradient-to-b from-[#fff3d0] to-[#e3a43b] bg-clip-text font-['Georgia'] text-[clamp(32px,8vw,44px)] font-black leading-none text-transparent">{RUNS[k]}</span>
                    <span className="mt-1 rounded-full bg-white/10 px-2 text-[9px] font-black tracking-wider text-white/75">TAP TO BET · {t.stakes[k]?.players ?? 0}</span>
                    {v.myOn(k) > 0 && <span className="ga-pop-in absolute -left-1 -top-1.5 rounded-full border-2 border-white bg-amber-500 px-1.5 text-[10px] font-black leading-4 text-white">{formatINR(v.myOn(k)).replace(".00", "")}</span>}
                  </button>
                );
              })}
            </div>
            <ChipRail chips={CHIPS} chip={bets.chip} setChip={bets.setChip} />
            <BetTools bets={bets} open={open} />
            <p className="text-center text-xs font-bold text-white/60">
              Total bet <span className="text-amber-300">{formatINR(v.staked)}</span>
            </p>
          </div>
        </div>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Spin the wheel, hit a six! The wheel has 21 segments: 0 six times, 1 five times, 2 four times, 3 three times, 4 twice and 6 once. While the bet time counts
          down, tap the runs you think the wheel will stop on; each pays by how rare it is, from x{floor2(v.odds.zero ?? 0).toFixed(2)} for 0 to x
          {floor2(v.odds.six ?? 0).toFixed(2)} for a six. You can back several in one round.
        </p>
      </aside>
    </div>
  );
}
