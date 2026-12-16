import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { Cabinet, GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const LEVELS = ["easy", "medium", "hard"];
const DEFAULT_RINGS = { easy: [0.2, 2, 5, 10], medium: [0.5, 3, 10, 25], hard: [1, 8, 25, 100] };
// Ring radii on the target (outer edge), outer to bull.
const RADII = [100, 74, 50, 26];
const RING_FILL = ["url(#fa-wood)", "#e9d8b4", "#4b5563", "#dc2626"];
const LABEL_FILL = ["#fef3c7", "#fff", "#5eead4", "#fde047"];
const BET_STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

// Where an arrow lands on ring r (or just off the target when r < 0), as
// an offset from the target centre.
const spot = (ring) => {
  const a = Math.random() * Math.PI * 2;
  if (ring < 0) {
    const d = 116 + Math.random() * 16;
    return [Math.cos(a) * d, Math.min(70, Math.sin(a) * d)];
  }
  const outer = RADII[ring];
  const inner = RADII[ring + 1] ?? 0;
  const d = inner + 5 + Math.random() * Math.max(2, outer - inner - 10);
  return [Math.cos(a) * d, Math.sin(a) * d];
};

// The bow, where every arrow starts (target coordinates).
const BOW = [0, 222];
const deg = (dx, dy) => (Math.atan2(dy, dx) * 180) / Math.PI;

// An arrow pointing along +x: the head at (0, 0), the fletching at the tail.
function ArrowShape({ miss }) {
  return (
    <g>
      <path d="M-58 0 L-4 0" stroke="url(#fa-shaft)" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M-56 -1 L-6 -1" stroke="#f1c48c" strokeOpacity=".6" strokeWidth="1" strokeLinecap="round" />
      <path d="M0 0 L-10 -5 L-8 0 L-10 5 Z" fill="#cbd5e1" stroke="#475569" strokeWidth=".8" />
      <path d="M-50 0 L-60 -7 L-48 -1 M-50 0 L-60 7 L-48 1" stroke={miss ? "#94a3b8" : "#ef4444"} strokeWidth="3.4" strokeLinejoin="round" fill="none" />
      <path d="M-56 0 L-66 -7 M-56 0 L-66 7" stroke={miss ? "#cbd5e1" : "#fca5a5"} strokeWidth="2.6" />
    </g>
  );
}

// An arrow on its way: from the bow, on a gentle arc, shrinking with
// distance, to its spot; a miss carries on past the target and fades.
function FlyingArrow({ h, flight }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const [x0, y0] = BOW;
    const { x, y } = h;
    const mx = (x0 + x) / 2;
    const my = (y0 + y) / 2 - 34;
    const a0 = deg(mx - x0, my - y0);
    const a1 = deg(x - mx, y - my);
    const frames = [
      { transform: `translate(${x0}px, ${y0}px) rotate(${a0}deg) scale(1.55)`, opacity: 0 },
      { transform: `translate(${x0 + (mx - x0) * 0.25}px, ${y0 + (my - y0) * 0.25}px) rotate(${a0}deg) scale(1.4)`, opacity: 1, offset: 0.1 },
      { transform: `translate(${mx}px, ${my}px) rotate(${(a0 + a1) / 2}deg) scale(1.08)`, offset: 0.5 },
      { transform: `translate(${x}px, ${y}px) rotate(${a1}deg) scale(.82)`, opacity: 1, offset: h.ring < 0 ? 0.82 : 1 },
    ];
    if (h.ring < 0) frames.push({ transform: `translate(${x + (x - mx) * 0.5}px, ${y + (y - my) * 0.5}px) rotate(${a1}deg) scale(.6)`, opacity: 0 });
    el.animate(frames, { duration: flight, delay: h.delay, easing: "cubic-bezier(.3,.5,.45,1)", fill: "both" });
  }, [h, flight]);
  return (
    <g ref={ref} style={{ opacity: 0 }}>
      {/* Motion streak behind the arrow */}
      <path d="M-62 0 L-150 0" stroke="url(#fa-streak)" strokeWidth="5" strokeLinecap="round" />
      <ArrowShape miss={h.ring < 0} />
    </g>
  );
}

function Target({ rings, hits, flying, flight, pulse, drawn }) {
  return (
    <svg viewBox="-150 -140 300 400" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="fa-wood" cx=".5" cy=".5" r=".5">
          <stop offset=".6" stopColor="#c27b3d" />
          <stop offset="1" stopColor="#7c3f12" />
        </radialGradient>
        <linearGradient id="fa-leg" x1="0" x2="1">
          <stop offset="0" stopColor="#5b2f0e" />
          <stop offset=".5" stopColor="#9a5a26" />
          <stop offset="1" stopColor="#4a250a" />
        </linearGradient>
        <linearGradient id="fa-shaft" gradientUnits="userSpaceOnUse" x1="-58" y1="0" x2="-4" y2="0">
          <stop offset="0" stopColor="#5b3412" />
          <stop offset="1" stopColor="#c08a4a" />
        </linearGradient>
        <linearGradient id="fa-streak" gradientUnits="userSpaceOnUse" x1="-62" y1="0" x2="-150" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="fa-grass" cx=".5" cy=".3" r=".7">
          <stop offset="0" stopColor="#6fc35a" />
          <stop offset=".7" stopColor="#3f8f35" />
          <stop offset="1" stopColor="#2f6b2a" stopOpacity="0" />
        </radialGradient>
        <filter id="fa-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodOpacity=".45" />
        </filter>
      </defs>
      {/* The patch of meadow the easel stands on, with its shadow */}
      <ellipse cx="0" cy="236" rx="190" ry="34" fill="url(#fa-grass)" />
      <ellipse cx="0" cy="226" rx="120" ry="12" fill="#000" opacity=".22" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = -170 + i * 16 + (i % 3) * 4;
        const y = 222 + (i % 4) * 7;
        return <path key={i} d={`M${x} ${y} l3 -11 l2 11 m1 0 l4 -8 l1 8`} stroke={i % 2 ? "#15803d" : "#22c55e"} strokeWidth="2" fill="none" strokeLinecap="round" />;
      })}
      {/* Easel legs, planted in the grass */}
      <path d="M-40 60 L-104 228 L-86 230 L-24 66 Z" fill="url(#fa-leg)" />
      <path d="M40 60 L104 228 L86 230 L24 66 Z" fill="url(#fa-leg)" />
      <path d="M-8 80 L-7 222 L7 222 L8 80 Z" fill="url(#fa-leg)" />
      <path d="M-62 150 L62 150" stroke="#4a250a" strokeWidth="6" strokeLinecap="round" />
      <g key={pulse.key} className={pulse.key ? "fa-jolt" : undefined}>
        <g filter="url(#fa-shadow)">
          <circle r="108" fill="#6b3410" />
          {RADII.map((r, i) => (
            <circle key={r} r={r} fill={RING_FILL[i]} stroke={i === 0 ? "#3f1d06" : "#1f2937"} strokeOpacity=".5" strokeWidth="2" />
          ))}
          {[86, 92, 98].map((r) => (
            <circle key={r} r={r} fill="none" stroke="#7c3f12" strokeOpacity=".35" strokeWidth="1" strokeDasharray="22 9" />
          ))}
          <circle r="26" fill="none" stroke="#fde047" strokeOpacity=".5" strokeWidth="2" />
        </g>
        {/* The ring just hit lights up */}
        {pulse.ring >= 0 && <circle r={RADII[pulse.ring] - 1} fill="none" stroke="#fef08a" strokeWidth="5" className="fa-ring" />}
        {rings.map((m, i) => (
          <text key={i} x="0" y={i === 3 ? 7 : -(RADII[i] + (RADII[i + 1] ?? 0)) / 2 + 6} textAnchor="middle" fontFamily="'Lilita One',sans-serif" fontSize={i === 3 ? 20 : 15} fill={LABEL_FILL[i]} stroke="#000" strokeOpacity=".35" strokeWidth=".6">
            X{m}
          </text>
        ))}
        {/* Arrows stuck in the target: a short shaft pointing back at the bow */}
        {hits.map((h) =>
          h.ring < 0 ? (
            <text key={h.id} x={h.x} y={h.y} textAnchor="middle" fontFamily="'Lilita One',sans-serif" fontSize="16" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1" className="fa-label">
              MISS
            </text>
          ) : (
            <g key={h.id} transform={`translate(${h.x} ${h.y})`}>
              <g transform={`rotate(${deg(BOW[0] - h.x, BOW[1] - h.y)})`}>
                <g className="fa-wobble">
                  <circle r="3.4" fill="#1c1917" />
                  <path d="M0 0 L26 0" stroke="#7c4a1d" strokeWidth="3.6" strokeLinecap="round" />
                  <path d="M2 -1 L24 -1" stroke="#d6a066" strokeWidth="1.1" strokeLinecap="round" />
                  <path d="M22 0 L30 -6 L20 -1 M22 0 L30 6 L20 1" stroke="#ef4444" strokeWidth="3.4" fill="none" strokeLinejoin="round" />
                </g>
              </g>
              <text y="-12" textAnchor="middle" fontFamily="'Lilita One',sans-serif" fontSize="18" fill="#fde047" stroke="#000" strokeWidth="1.1" className="fa-label">
                x{h.m}
              </text>
            </g>
          ),
        )}
      </g>
      {/* The bow at the bottom: its string draws back as an arrow leaves */}
      <g transform={`translate(${BOW[0]} ${BOW[1] + 18})`}>
        <path d="M-70 0 Q0 -46 70 0" fill="none" stroke="#5b2f0e" strokeWidth="9" strokeLinecap="round" />
        <path d="M-70 0 Q0 -46 70 0" fill="none" stroke="#a16207" strokeWidth="3.5" strokeLinecap="round" />
        <path d={drawn ? "M-68 1 L0 26 L68 1" : "M-68 1 L0 1 L68 1"} stroke="#f8fafc" strokeWidth="1.6" fill="none" style={{ transition: "d .12s ease-out" }} />
        <rect x="-8" y="-30" width="16" height="16" rx="4" fill="#3f1d06" />
      </g>
      {flying.map((h) => (
        <FlyingArrow key={h.id} h={h} flight={flight} />
      ))}
    </svg>
  );
}

// Forest Arrow: pick a difficulty, a bet per arrow and 1-10 arrows, then tap
// (one volley) or hold (volley after volley) the round button.
export default function ForestArrowPage() {
  const game = useArcade("forestarrow");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [level, setLevel] = useState("easy");
  const [bet, setBet] = useState(20);
  const [arrows, setArrows] = useState(1);
  const [fast, setFast] = useState(false);
  const [hits, setHits] = useState([]);
  const [flying, setFlying] = useState([]);
  const [shooting, setShooting] = useState(false);
  const [result, showResult] = useFlash(1800);
  const holding = useRef(false);
  const holdTimer = useRef(0);
  const nextId = useRef(1);
  const rings = game.config?.info?.levels?.[level]?.rings ?? DEFAULT_RINGS[level];
  const total = Math.round(bet * arrows * 100) / 100;
  const maxArrows = game.config?.info?.max_arrows ?? 10;

  useEffect(() => {
    if (game.config) setBet((b) => Math.max(b, game.config.min_bet));
  }, [game.config]);

  const [pulse, setPulse] = useState({ key: 0, ring: -1 });
  const [drawn, setDrawn] = useState(false);

  // One volley: each arrow leaves the bow in turn, flies and sticks where
  // the server says; the result shows once the last one lands.
  const volley = async () => {
    const data = await instant.play({ amount: total, level, arrows });
    if (!data) return false;
    const gap = fast ? 130 : 320;
    const flight = fast ? 380 : 760;
    const landed = data.rings.map((ring, i) => {
      const [x, y] = spot(ring);
      return { id: nextId.current++, ring, m: data.each[i], x, y, delay: i * gap };
    });
    setFlying(landed);
    landed.forEach((h) => {
      setTimeout(() => setDrawn(true), Math.max(0, h.delay - 120));
      setTimeout(() => {
        setDrawn(false);
        sfx.whoosh();
      }, h.delay);
      setTimeout(() => {
        setHits((old) => [...old, h].slice(-30));
        if (h.ring >= 0) {
          sfx.thud();
          setPulse({ key: h.id, ring: h.ring });
          if (h.ring === 3) sfx.coin();
        } else sfx.swoosh();
      }, h.delay + flight);
    });
    await sleep(flight + (landed.length - 1) * gap + 120);
    setFlying([]);
    const m = data.payout / data.stake;
    if (data.each.some((x) => x >= (rings[3] ?? 10))) voice.call("Bullseye!");
    // Only more than the stake back is a win; less is shown as the amount back.
    showResult({ win: data.payout > data.stake ? data.payout : 0, multiplier: m, label: data.payout > 0 ? `${formatINR(data.payout)} back` : "Missed" });
    instant.shown();
    await sleep(fast ? 500 : 1100);
    return true;
  };

  const shoot = async () => {
    if (shooting) return;
    setShooting(true);
    setHits([]);
    let go = true;
    while (go) {
      go = (await volley()) && holding.current;
      if (go) setHits([]);
    }
    setShooting(false);
  };

  const down = () => {
    if (shooting || !game.config?.enabled) return;
    holding.current = false;
    holdTimer.current = setTimeout(() => (holding.current = true), 450);
    sfx.click();
    shoot();
  };
  const up = () => {
    clearTimeout(holdTimer.current);
    holding.current = false;
  };

  const stepBet = (d) => {
    sfx.click();
    const i = BET_STEPS.findIndex((v) => v >= bet);
    const next = BET_STEPS[Math.min(BET_STEPS.length - 1, Math.max(0, (i < 0 ? BET_STEPS.length - 1 : i) + d))];
    setBet(Math.min(game.config?.max_bet ?? 20000, Math.max(game.config?.min_bet ?? 10, next)));
  };

  const cabinet = (
    <Cabinet theme="felt" className="select-none" style={{ background: "linear-gradient(135deg,#3b2410,#a0682e 25%,#5a3a1a 50%,#c08440 75%,#2a180a)" }}>
      {/* Sky, mountains, pines and meadow */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#5fb6f0_0%,#a7dcf7_40%,#cfeccf_62%,#5aa04a_63%,#2f6b2a_100%)]" />
      <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {[
          [60, 40, 0.9],
          [250, 25, 1.2],
          [340, 60, 0.7],
        ].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`} opacity=".95" className="ga-float" style={{ animationDuration: `${7 + i * 2}s` }}>
            <ellipse cx="0" cy="0" rx="34" ry="14" fill="#fff" />
            <ellipse cx="20" cy="-8" rx="22" ry="14" fill="#fff" />
            <ellipse cx="-18" cy="-4" rx="18" ry="11" fill="#fff" />
          </g>
        ))}
        <path d="M0 190 L70 110 L130 170 L200 90 L280 175 L340 120 L400 170 L400 200 L0 200 Z" fill="#7aa6c6" opacity=".7" />
        {Array.from({ length: 14 }, (_, i) => {
          const x = i * 30 + (i % 2) * 8;
          const h = 70 + (i % 3) * 22;
          return <path key={i} d={`M${x} 196 L${x + 14} ${196 - h} L${x + 28} 196 Z`} fill={i % 2 ? "#1f5130" : "#25633a"} />;
        })}
      </svg>
      <div className="relative">
        <header className="flex items-center justify-between px-3 pt-3 sm:px-5">
          <div className="flex select-none items-center gap-1.5 rounded-xl bg-black/35 px-2.5 py-1 backdrop-blur">
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#c27b3d" />
              <circle cx="12" cy="12" r="6.5" fill="#e9d8b4" />
              <circle cx="12" cy="12" r="3" fill="#dc2626" />
              <path d="M12 12 L22 2" stroke="#3f1d06" strokeWidth="1.6" />
            </svg>
            <span className="font-['Lilita_One'] text-lg leading-none text-white">
              FOREST <span className="text-amber-300">ARROW</span>
            </span>
          </div>
          <label className="flex items-center gap-2 rounded-full bg-black/35 px-2.5 py-1 text-[10px] font-bold uppercase text-white backdrop-blur">
            Fast game
            <button type="button" role="switch" aria-checked={fast} onClick={() => setFast((f) => !f)} className={cn("relative h-5 w-9 rounded-full transition", fast ? "bg-lime-500" : "bg-white/30")}>
              <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-all", fast ? "left-[18px]" : "left-0.5")} />
            </button>
          </label>
        </header>
        <div className="relative mx-auto mt-1 h-[clamp(270px,50dvh,470px)] w-full max-w-[520px]">
          <Target rings={rings} hits={hits} flying={flying} flight={fast ? 380 : 760} pulse={pulse} drawn={drawn} />
          <ResultPlate result={result} />
        </div>
        {/* Wooden console */}
        <div className="mx-auto max-w-xl space-y-2 px-3 pb-4 sm:px-5">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-[#3b1d08] bg-gradient-to-b from-[#8a4f22] to-[#5c3012] p-2 shadow-[0_6px_0_#2a1405]">
            <div className="rounded-lg bg-[#2a1405]/80 px-3 py-1.5">
              <p className="text-[10px] font-semibold text-amber-100/70">Total Bet</p>
              <p className="font-display text-base font-black tabular-nums text-white">{formatINR(total)}</p>
            </div>
            <div className="rounded-lg bg-[#2a1405]/80 px-3 py-1.5">
              <p className="text-[10px] font-semibold text-amber-100/70">Balance</p>
              <p className="truncate font-display text-base font-black tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</p>
            </div>
          </div>
          <div className="rounded-2xl border-2 border-[#3b1d08] bg-gradient-to-b from-[#6b3a17] to-[#3f200a] p-2.5 shadow-[0_6px_0_#2a1405]">
            <p className="mb-1 text-[11px] font-bold text-amber-100/80">Difficulty</p>
            <div className="grid grid-cols-3 gap-1.5">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  disabled={shooting}
                  onClick={() => (sfx.click(), setLevel(l), setHits([]))}
                  className={cn("h-9 rounded-lg text-sm font-black capitalize transition", level === l ? "bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950" : "bg-black/35 text-amber-100/80")}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="flex items-center justify-between rounded-xl bg-black/35 px-3 py-1.5">
                <div>
                  <p className="text-[10px] font-bold text-amber-100/70">BET</p>
                  <p className="font-display text-base font-black tabular-nums text-white">{bet}</p>
                </div>
                <div className="flex flex-col">
                  <button type="button" disabled={shooting} onClick={() => stepBet(1)} className="text-amber-100" aria-label="Raise bet">
                    <ChevronUp className="size-4" />
                  </button>
                  <button type="button" disabled={shooting} onClick={() => stepBet(-1)} className="text-amber-100" aria-label="Lower bet">
                    <ChevronDown className="size-4" />
                  </button>
                </div>
              </div>
              <button
                type="button"
                onPointerDown={down}
                onPointerUp={up}
                onPointerLeave={up}
                onPointerCancel={up}
                onContextMenu={(e) => e.preventDefault()}
                disabled={!game.config?.enabled}
                className={cn(
                  "relative flex size-[76px] flex-col items-center justify-center rounded-full border-4 border-[#3b1d08] bg-[radial-gradient(circle_at_40%_30%,#86efac,#16a34a_55%,#14532d)] font-display text-[11px] font-black uppercase leading-tight text-white shadow-[0_6px_0_#14532d,0_0_24px_rgba(74,222,128,.5)] transition active:translate-y-1 active:shadow-[0_2px_0_#14532d] disabled:opacity-60",
                  shooting && "animate-pulse",
                )}
              >
                Tap
                <span className="text-[9px] opacity-80">or</span>
                Hold
              </button>
              <div className="flex items-center justify-between rounded-xl bg-black/35 px-3 py-1.5">
                <div className="flex flex-col">
                  <button type="button" disabled={shooting} onClick={() => (sfx.click(), setArrows((a) => Math.min(maxArrows, a + 1)))} className="text-amber-100" aria-label="More arrows">
                    <ChevronUp className="size-4" />
                  </button>
                  <button type="button" disabled={shooting} onClick={() => (sfx.click(), setArrows((a) => Math.max(1, a - 1)))} className="text-amber-100" aria-label="Fewer arrows">
                    <ChevronDown className="size-4" />
                  </button>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-amber-100/70">ARROWS</p>
                  <p className="font-display text-base font-black tabular-nums text-white">{arrows}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes fa-jolt { 0% { transform: translate(0, 0) } 30% { transform: translate(0, -3px) } 60% { transform: translate(1.5px, 1px) } 100% { transform: translate(0, 0) } }
        .fa-jolt { animation: fa-jolt .28s ease-out; }
        @keyframes fa-ring { from { opacity: 1; stroke-width: 7 } to { opacity: 0; stroke-width: 1 } }
        .fa-ring { animation: fa-ring .6s ease-out forwards; }
        @keyframes fa-wobble { 0% { transform: rotate(0) } 20% { transform: rotate(9deg) } 40% { transform: rotate(-6deg) } 60% { transform: rotate(4deg) } 80% { transform: rotate(-2deg) } 100% { transform: rotate(0) } }
        .fa-wobble { animation: fa-wobble .5s ease-out; transform-box: fill-box; transform-origin: 0 50%; }
        @keyframes fa-label { 0% { transform: translateY(6px) scale(.4); opacity: 0 } 25% { transform: translateY(-6px) scale(1.5); opacity: 1 } 60% { transform: translateY(-2px) scale(1) } 100% { transform: translateY(0) scale(.85); opacity: .95 } }
        .fa-label { animation: fa-label 1s cubic-bezier(.2,.9,.3,1.2) both; transform-box: fill-box; transform-origin: center; }
      `}</style>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `${row.params?.level ?? ""} · ${row.params?.arrows ?? 1} arrow${(row.params?.arrows ?? 1) > 1 ? "s" : ""} → ${fx(row.multiplier ?? 0)}`}
      rules={
        <p>
          Choose a difficulty, your bet per arrow and how many arrows to shoot (1 to {maxArrows}); the total bet is bet x arrows. Tap the button for one volley, or hold it to
          keep shooting. Each arrow pays its bet times the ring it hits: {rings.map((m) => `x${m}`).join(", ")} on {level}; a miss pays nothing. Harder levels pay more for
          the inner rings but miss more often.
        </p>
      }
    />
  );
}
