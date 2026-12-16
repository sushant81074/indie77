import { useState } from "react";
import { Minus, Plus, Users, X } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { CricketPlayer, PlayerDefs } from "@/features/games/tables/CricketPlayers";
import { ORDER, useRollSpin } from "@/features/games/tables/use-roll-spin";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const colourOf = (n) => (n === 0 ? "yellow" : n <= 7 ? "blue" : "green");
const NAMES = { blue: "Blue", yellow: "Yellow", green: "Green" };
const TONE = {
  blue: { fill: ["#4f8df7", "#0c2766"], text: "text-sky-300", button: "from-[#5aa9ff] to-[#1f63d6]", lamp: "bg-sky-400 shadow-[0_0_10px_#38bdf8]" },
  yellow: { fill: ["#ffb347", "#9a3412"], text: "text-amber-300", button: "from-[#ffc062] to-[#e8780c]", lamp: "bg-amber-300 shadow-[0_0_10px_#fbbf24]" },
  green: { fill: ["#5fd772", "#0b4d22"], text: "text-emerald-300", button: "from-[#5ff07a] to-[#16a34a]", lamp: "bg-emerald-400 shadow-[0_0_10px_#4ade80]" },
};
const STEP = 360 / ORDER.length;
// A half wheel: the hub sits on the stage floor, only the top half shows.
const CX = 200;
const CY = 300;
const R = 272;
const RI = 158;
const VH = 236;

const pt = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const band = (a0, a1, r0 = RI, r1 = R) => {
  const [x0, y0] = pt(r1, a0);
  const [x1, y1] = pt(r1, a1);
  const [x2, y2] = pt(r0, a1);
  const [x3, y3] = pt(r0, a0);
  return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3} Z`;
};

function Floodlight({ x, flip }) {
  return (
    <g transform={`translate(${x} 34) scale(${flip ? -1 : 1} 1)`}>
      <path d="M0 0 L150 210 L60 210 Z" fill="url(#ss-beam)" opacity=".5" />
      <circle r="30" fill="#dbeafe" opacity=".14" />
      <rect x="-19" y="-16" width="38" height="30" rx="5" fill="#0f172a" stroke="#64748b" strokeWidth="1.2" transform="rotate(18)" />
      <g transform="rotate(18)">
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={-12.5 + (i % 4) * 8.3} cy={-8 + Math.floor(i / 4) * 8} r="3.3" fill="#fff" />
        ))}
      </g>
      <rect x="-2" y="14" width="4" height="40" fill="#334155" />
    </g>
  );
}

function Wheel({ pos, speed, landed, pocket }) {
  const rotation = -pos * STEP;
  const blur = Math.min(2.6, speed * 260);
  return (
    <svg viewBox={`0 0 400 ${VH}`} className="h-full w-full" aria-hidden="true">
      <defs>
        <PlayerDefs />
        {Object.entries(TONE).map(([k, t]) => (
          <radialGradient key={k} id={`ss-${k}`} cx={CX} cy={CY} r={R} gradientUnits="userSpaceOnUse">
            <stop offset={RI / R} stopColor={t.fill[1]} />
            <stop offset=".93" stopColor={t.fill[0]} />
            <stop offset="1" stopColor={t.fill[1]} />
          </radialGradient>
        ))}
        <radialGradient id="ss-beam" cx="0.1" cy="0" r="1.1">
          <stop offset="0" stopColor="#eff6ff" stopOpacity=".8" />
          <stop offset="1" stopColor="#eff6ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ss-pit" cx={CX} cy={CY} r={RI} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#020617" />
          <stop offset=".75" stopColor="#0b1222" />
          <stop offset="1" stopColor="#1e293b" />
        </radialGradient>
        <linearGradient id="ss-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2434" stopOpacity="0" />
          <stop offset=".35" stopColor="#1b2434" />
          <stop offset="1" stopColor="#141b28" />
        </linearGradient>
        <linearGradient id="ss-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".55" />
        </linearGradient>
        <filter id="ss-blur" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={`${blur} ${blur * 0.25}`} />
        </filter>
        <filter id="ss-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id="ss-top">
          <rect x="0" y="0" width="400" height={VH} />
        </clipPath>
        <linearGradient id="ss-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1a2233" stopOpacity=".95" />
          <stop offset=".2" stopColor="#1a2233" stopOpacity="0" />
          <stop offset=".8" stopColor="#1a2233" stopOpacity="0" />
          <stop offset="1" stopColor="#1a2233" stopOpacity=".95" />
        </linearGradient>
      </defs>
      <g clipPath="url(#ss-top)">
        {/* Rim light behind the wheel */}
        <circle cx={CX} cy={CY} r={R + 7} fill="#0b1222" stroke="#93c5fd" strokeOpacity=".35" strokeWidth="2" />
        <g transform={`rotate(${rotation} ${CX} ${CY})`} filter={blur > 0.25 ? "url(#ss-blur)" : undefined}>
          {ORDER.map((n, i) => {
            const colour = colourOf(n);
            const a0 = i * STEP - STEP / 2;
            const a1 = a0 + STEP;
            const won = landed && pocket === n;
            return (
              <g key={i}>
                <path d={band(a0, a1)} fill={`url(#ss-${colour})`} stroke="#0b1222" strokeWidth="2.2" />
                <path d={band(a0, a1, R - 7, R)} fill="#fff" opacity=".18" />
                {won && <path d={band(a0, a1)} fill="#fff" className="ew-breathe" opacity=".3" />}
                <g transform={`rotate(${i * STEP} ${CX} ${CY}) translate(${CX} ${CY - RI - 7}) scale(1.08)`}>
                  <CricketPlayer colour={colour} />
                </g>
              </g>
            );
          })}
        </g>
        <path d={band(-90, 90, RI - 1, RI + 22)} fill="url(#ss-shade)" opacity=".55" />
        <circle cx={CX} cy={CY} r={RI} fill="url(#ss-pit)" />
        <circle cx={CX} cy={CY} r={RI} fill="none" stroke="#475569" strokeOpacity=".6" strokeWidth="2" />
      </g>
      {/* The sides fade into the dark, the floor hides the rest */}
      <rect x="0" y="0" width="400" height={VH} fill="url(#ss-side)" />
      <rect x="0" y={VH - 46} width="400" height="46" fill="url(#ss-floor)" />
      <Floodlight x={34} />
      <Floodlight x={366} flip />
      {/* Pointer with the ball */}
      <g transform={`translate(${CX} 12)`} filter="url(#ss-glow)">
        <path d="M-13 0 Q0 -6 13 0 L2 30 Q0 33 -2 30 Z" fill="#f8fafc" stroke="#0b1222" strokeWidth="2" />
        <circle cx="0" cy="5" r="8.5" fill="url(#cp-ball)" stroke="#fff" strokeWidth="1.6" />
        <path d="M-5 3 Q0 7 5 3" stroke="#fde68a" strokeWidth=".9" fill="none" />
      </g>
    </svg>
  );
}

function Countdown({ open, left, total, next, spinning, landed, pocket }) {
  // Betting time running down, then filling up again towards the next round.
  const k = open ? left / total : next?.total ? Math.min(1, 1 - next.left / next.total) : 0;
  const c = 2 * Math.PI * 22;
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[linear-gradient(180deg,#232c3d,#1a2130)] px-4 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]">
      <svg viewBox="0 0 52 52" className="size-12 shrink-0 -rotate-90" aria-hidden="true">
        <circle cx="26" cy="26" r="22" fill="none" stroke="#0f172a" strokeWidth="6" />
        <circle cx="26" cy="26" r="22" fill="none" stroke="url(#ss-ring)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * k} ${c}`} className="transition-[stroke-dasharray] duration-200 ease-linear" />
        <defs>
          <linearGradient id="ss-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#38bdf8" />
            <stop offset=".5" stopColor="#facc15" />
            <stop offset="1" stopColor="#4ade80" />
          </linearGradient>
        </defs>
      </svg>
      <div className="min-w-0 text-left">
        <p className="font-display text-lg font-black leading-tight text-white">
          {open ? `${Math.ceil(left)}s` : spinning ? "Spinning…" : landed ? `${NAMES[colourOf(pocket)]} wins` : "Next round soon"}
        </p>
        <p className="text-[11px] font-semibold text-slate-400">{open ? "Place your bets" : spinning ? "No more bets" : "Get ready"}</p>
      </div>
    </div>
  );
}

// Spin Strike: a shared round on a half wheel of 15 sectors (7 blue, 7
// green, 1 yellow). Pick a colour and bet before the countdown ends.
export default function SpinStrikePage() {
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [result, showResult] = useFlash(2400);
  const v = useRoundView("spinstrike");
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
  const place = async (colour) => {
    if (!open) return;
    await t.placeBet(colour, amount);
  };
  const pays = (c) => floor2(v.odds[c] ?? (c === "yellow" ? 13.95 : 1.99));
  const COLS = ["blue", "yellow", "green"];

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] border border-white/10 bg-[radial-gradient(110%_70%_at_50%_18%,#3a4a66_0%,#243047_45%,#161d2b_100%)] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        <header className="flex items-center justify-between gap-3 px-3 pt-2.5 sm:px-4">
          <span className="rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-slate-300">
            <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </span>
          <div className="flex select-none items-center gap-0.5 font-['Lilita_One'] text-[clamp(22px,3.6vw,30px)] italic leading-none">
            <span className="bg-gradient-to-b from-[#ffe08a] to-[#f97316] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#7c2d12)]">SPIN</span>
            <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
              <circle cx="10" cy="10" r="8.5" fill="#dc2626" stroke="#fff" strokeWidth="1.2" />
              <path d="M4 6 Q10 10 4 14 M16 6 Q10 10 16 14" stroke="#fde68a" strokeWidth="1" fill="none" />
            </svg>
            <span className="bg-gradient-to-b from-white to-slate-300 bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#0f172a)]">STRIKE</span>
          </div>
          <span className="w-[70px]" />
        </header>
        {/* Past results, newest on the right, underlined */}
        <div className="mx-3 mt-2 flex h-9 items-center justify-end gap-3 overflow-hidden rounded-xl bg-black/25 px-3 sm:mx-4">
          {t.history
            .slice(0, 14)
            .reverse()
            .map((h, i, list) => (
              <span key={h.round_no} className={cn("shrink-0 text-xs font-black", TONE[h.winner]?.text, i === list.length - 1 && "border-b-2 border-current pb-0.5")}>
                x{h.winner === "yellow" ? pays("yellow").toFixed(0) : 2}
              </span>
            ))}
        </div>
        <div className="relative mx-auto aspect-[400/236] w-full max-w-[600px] max-h-[44dvh]">
          <Wheel pos={roll.pos} speed={roll.speed} landed={roll.landed} pocket={roll.pocket} />
          <ResultPlate result={result} />
        </div>
        <div className="space-y-3 p-3 sm:p-4">
          {/* Players and totals per colour */}
          <div className="grid grid-cols-3 gap-2">
            {COLS.map((c) => (
              <div key={c} className="flex items-end justify-between rounded-xl bg-black/25 px-2.5 py-1.5">
                <div>
                  <p className={cn("font-display text-base font-black leading-none tabular-nums", TONE[c].text)}>{t.stakes[c]?.players ?? 0}</p>
                  <p className="mt-0.5 flex items-center gap-0.5 text-[10px] text-slate-400">
                    <Users className="size-2.5" /> Players
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn("font-display text-sm font-black leading-none tabular-nums", TONE[c].text)}>{formatINR(t.stakes[c]?.amount ?? 0)}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">Total</p>
                </div>
              </div>
            ))}
          </div>
          {/* Bet amount: Min − amount + Max */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex h-12 items-center overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,#2b3549,#1d2535)] shadow-[0_4px_0_#0b1020]">
              <button type="button" onClick={() => (sfx.click(), setAmount(min))} className="h-full flex-1 text-sm font-bold text-slate-300 hover:text-white">
                Min
              </button>
              <span className="h-6 w-px bg-white/15" />
              <button type="button" onClick={() => nudge(-1)} className="flex h-full flex-1 items-center justify-center text-white" aria-label="Lower bet">
                <Minus className="size-4" />
              </button>
            </div>
            <div className="min-w-[96px] text-center">
              <p className="text-[10px] font-semibold text-slate-400">Bet Amount</p>
              <p className="font-display text-xl font-black tabular-nums text-white">{amount.toFixed(2)}</p>
            </div>
            <div className="flex h-12 items-center overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(180deg,#2b3549,#1d2535)] shadow-[0_4px_0_#0b1020]">
              <button type="button" onClick={() => nudge(1)} className="flex h-full flex-1 items-center justify-center text-white" aria-label="Raise bet">
                <Plus className="size-4" />
              </button>
              <span className="h-6 w-px bg-white/15" />
              <button type="button" onClick={() => (sfx.click(), setAmount(max))} className="h-full flex-1 text-sm font-bold text-slate-300 hover:text-white">
                Max
              </button>
            </div>
          </div>
          {/* The three bets, with a lamp lit under the colours you backed */}
          <div className="grid grid-cols-3 gap-2">
            {COLS.map((c) => (
              <div key={c} className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  disabled={!open || !t.config?.enabled}
                  onClick={() => place(c)}
                  className={cn(
                    "ga-btn-3d relative flex h-14 w-full flex-col items-center justify-center rounded-2xl bg-gradient-to-b text-white transition active:translate-y-0.5 disabled:opacity-55",
                    TONE[c].button,
                  )}
                >
                  <span className="font-display text-xl font-black leading-none [text-shadow:0_2px_0_rgba(0,0,0,.25)]">X{c === "yellow" ? pays(c).toFixed(2) : pays(c).toFixed(2)}</span>
                  <span className="text-[10px] font-bold opacity-90">{v.myOn(c) > 0 ? `Your bet ${formatINR(v.myOn(c))}` : NAMES[c]}</span>
                </button>
                <span className={cn("h-1.5 w-8 rounded-full bg-black/50 transition", v.myOn(c) > 0 && TONE[c].lamp)} />
              </div>
            ))}
          </div>
          <Countdown open={open} left={left} next={v.next} total={t.config?.betting_seconds ?? 15} spinning={roll.spinning} landed={roll.landed} pocket={roll.pocket} />
          {open && staked > 0 && (
            <button type="button" onClick={() => t.clearBets()} className="mx-auto flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/80">
              <X className="size-3.5" /> Cancel my bets ({formatINR(staked)})
            </button>
          )}
        </div>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Choose a colour and place your bet before the countdown ends: blue and green pay x{pays("blue").toFixed(2)}, yellow pays x{pays("yellow").toFixed(2)}. The
          wheel then spins and stops on one of its 15 sectors (7 blue fielders, 7 green bowlers and 1 yellow batsman). You can cancel your bets with the Cancel button until
          the wheel starts. Past results run along the top.
        </p>
      </aside>
    </div>
  );
}
