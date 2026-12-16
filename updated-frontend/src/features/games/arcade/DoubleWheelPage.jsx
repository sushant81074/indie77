import { useEffect, useRef, useState } from "react";
import { Eraser, Repeat2 } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { Cabinet, GamePage, ResultPlate, TopStrip, floor2, useFlash } from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { Chip } from "@/features/games/tables/Chips";
import { cn, formatINR } from "@/lib/utils";

// Same layouts as the server (game info overrides them when loaded).
const LEFT = [4, 6, "W", 4, 15, 6, 4, 25, "W", 4, 6, 55, 4, "W", 15, 6, 4, 25, "W", 6, 4, 15, "W", 6, 4];
const RIGHT = [6, 4, "W", 15, 4, 6, "W", 4, 25, 6, 4, "W", 55, 4, 6, 15, "W", 4, 6, 25, 4, "W", 15, 4, 6];
const STEP = 360 / 25;
const SEG = {
  4: ["#5eead4", "#0f766e", "x4"],
  6: ["#fde047", "#ca8a04", "x6"],
  15: ["#f87171", "#b91c1c", "x15"],
  25: ["#fdba74", "#ea580c", "x25"],
  55: ["#a5b4fc", "#4338ca", "x55"],
  W: ["#475569", "#0f172a", "WILD"],
};
const MARKETS = [
  ["diff", "Different", "from-fuchsia-400 via-amber-300 to-cyan-400"],
  ["x4", "x4", "from-teal-300 to-teal-600"],
  ["x6", "x6", "from-yellow-300 to-yellow-600"],
  ["x15", "x15", "from-red-400 to-red-700"],
  ["x25", "x25", "from-orange-300 to-orange-600"],
  ["x55", "x55", "from-indigo-400 to-indigo-700"],
];
const CHIPS = [10, 50, 100, 500, 1000];
const label = (s) => (s === "W" ? "Wild" : `x${s}`);

const pt = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};

// One wheel. Segment i sits `i` steps clockwise from the pointer, which is
// at 3 o'clock for the left wheel and 9 o'clock for the right.
function Wheel({ layout, side, wheelRef, angle, landed }) {
  const base = side === "left" ? 90 : 270;
  return (
    <div className="relative aspect-square w-full">
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          {Object.entries(SEG).map(([k, [a, b]]) => (
            <radialGradient key={k} id={`dw-${k}`} cx="200" cy="200" r="190" gradientUnits="userSpaceOnUse">
              <stop offset=".3" stopColor={b} />
              <stop offset=".85" stopColor={a} />
              <stop offset="1" stopColor={b} />
            </radialGradient>
          ))}
          <linearGradient id="dw-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e2e8f0" />
            <stop offset=".5" stopColor="#64748b" />
            <stop offset="1" stopColor="#f8fafc" />
          </linearGradient>
        </defs>
        <circle cx="200" cy="200" r="198" fill="url(#dw-rim)" />
        <circle cx="200" cy="200" r="190" fill="#0b1220" />
        {Array.from({ length: 25 }, (_, i) => {
          const [x, y] = pt(194, i * STEP);
          return <circle key={i} cx={x} cy={y} r="2.6" fill="#f8fafc" className={i % 2 ? "ga-glow" : undefined} />;
        })}
      </svg>
      <div ref={wheelRef} className="absolute inset-[3%] will-change-transform" style={{ transform: `rotate(${angle}deg)` }}>
        <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
          {layout.map((s, i) => {
            const mid = base + i * STEP;
            const [x0, y0] = pt(198, mid - STEP / 2);
            const [x1, y1] = pt(198, mid + STEP / 2);
            const [tx, ty] = pt(150, mid);
            return (
              <g key={i}>
                <path d={`M200 200 L${x0} ${y0} A198 198 0 0 1 ${x1} ${y1} Z`} fill={`url(#dw-${s})`} stroke="#0b1220" strokeWidth="2.5" />
                {landed === i && <path d={`M200 200 L${x0} ${y0} A198 198 0 0 1 ${x1} ${y1} Z`} fill="#fff" opacity=".4" className="ew-breathe" />}
                <text
                  x={tx}
                  y={ty}
                  transform={`rotate(${mid - 90} ${tx} ${ty})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="'Lilita One',sans-serif"
                  fontSize={s === "W" ? 17 : 22}
                  fill={s === "W" ? "#fde68a" : "#fff"}
                  stroke="#0b1220"
                  strokeWidth="1"
                >
                  {SEG[s][2]}
                </text>
              </g>
            );
          })}
          <circle cx="200" cy="200" r="62" fill="#0f172a" stroke="#94a3b8" strokeWidth="4" />
          <circle cx="200" cy="200" r="44" fill="url(#dw-rim)" />
          <circle cx="200" cy="200" r="34" fill="#1e293b" />
        </svg>
      </div>
    </div>
  );
}

// Double Wheel: put chips on one or more markets, then spin both wheels.
export default function DoubleWheelPage() {
  const game = useArcade("doublewheel");
  const instant = useInstant(game);
  const [chip, setChip] = useState(10);
  const [stakes, setStakes] = useState({});
  const [last, setLast] = useState({});
  const [angles, setAngles] = useState([0, 0]);
  const [landed, setLanded] = useState([null, null]);
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2600);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const left = game.config?.info?.left ?? LEFT;
  const right = game.config?.info?.right ?? RIGHT;
  const odds = Object.fromEntries((game.config?.choices ?? []).map((c) => [c.key, c.odds]));
  const total = Object.values(stakes).reduce((s, v) => s + v, 0);
  const max = game.config?.max_bet ?? 20000;

  useEffect(() => {
    if (game.config) setChip((c) => Math.max(c, game.config.min_bet));
  }, [game.config]);

  const add = (key) => {
    if (spinning) return;
    sfx.chip();
    setStakes((s) => ({ ...s, [key]: Math.min(max, (s[key] ?? 0) + chip) }));
  };

  const spinTo = (ref, from, index, dir, ms) => {
    // The left wheel turns anticlockwise, the right clockwise, 5 turns or more.
    const target = -index * STEP;
    const to = dir < 0 ? from - ((((from - target) % 360) + 360) % 360) - 360 * 5 : from + ((((target - from) % 360) + 360) % 360) + 360 * 5;
    const anim = ref.current?.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: ms, easing: "cubic-bezier(.12,.6,.08,1)", fill: "forwards" });
    return { to, done: anim?.finished.catch(() => {}) };
  };

  const spin = async () => {
    if (spinning || instant.busy || !total) return;
    const bets = Object.entries(stakes)
      .filter(([, v]) => v > 0)
      .map(([choice, amount]) => ({ choice, amount }));
    sfx.lever();
    setLanded([null, null]);
    const data = await instant.play({ bets });
    if (!data) return;
    setLast(stakes);
    setSpinning(true);
    const whir = loops.whir();
    const ticks = setInterval(() => sfx.wheelTick(), 90);
    const a = spinTo(leftRef, angles[0], data.draw.l, -1, 4300);
    const b = spinTo(rightRef, angles[1], data.draw.r, 1, 5000);
    await a.done;
    sfx.reelStop();
    setLanded((l) => [data.draw.l, l[1]]);
    await b.done;
    clearInterval(ticks);
    whir.stop?.(0.3);
    sfx.reelStop();
    setAngles([a.to, b.to]);
    setLanded([data.draw.l, data.draw.r]);
    setSpinning(false);
    const { left: L, right: R } = data.draw;
    voice.call(L === "W" && R === "W" ? "Double wild" : `${label(L)} and ${label(R)}`);
    setHistory((h) => [[L, R], ...h].slice(0, 10));
    const m = data.payout / data.stake;
    showResult({ win: m > 1 ? data.payout : 0, multiplier: m, label: data.payout > 0 ? `${formatINR(data.payout)} back` : "No match" });
    instant.shown();
  };

  const winsOn = (key) => {
    if (landed[0] == null || landed[1] == null || spinning) return false;
    const L = left[landed[0]];
    const R = right[landed[1]];
    if (key === "diff") return L !== "W" && R !== "W" && L !== R;
    const n = Number(key.slice(1));
    return (L === n && (R === n || R === "W")) || (R === n && L === "W");
  };

  const cabinet = (
    <Cabinet theme="steel" style={{ background: "linear-gradient(135deg,#94a3b8,#f8fafc 25%,#64748b 50%,#e2e8f0 75%,#475569)" }}>
      <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_35%,#1e4a5f_0%,#0f2a3a_50%,#071620_100%)]" />
      <div className="relative">
        <TopStrip />
        <div className="mt-1 flex justify-center">
          <div className="rounded-full border-4 border-amber-300 bg-[radial-gradient(circle_at_50%_30%,#a855f7,#6d28d9)] px-5 py-1 shadow-[0_6px_16px_rgba(0,0,0,.5)]">
            <p className="font-['Lilita_One'] text-[clamp(18px,4vw,28px)] leading-none text-white [text-shadow:0_2px_0_#3b0764]">
              DOUBLE <span className="text-amber-300">WHEEL</span>
            </p>
          </div>
        </div>
        {/* The two wheels meet at the pointers in the middle */}
        <div className="relative mx-auto mt-2 w-full max-w-[760px] overflow-hidden px-1">
          <div className="relative flex items-center justify-center">
            <div className="w-[80%] shrink-0 -translate-x-[6%] sm:w-[60%] md:w-[52%] md:max-w-[400px]">
              <Wheel layout={left} side="left" wheelRef={leftRef} angle={angles[0]} landed={landed[0]} />
            </div>
            <div className="w-[80%] shrink-0 translate-x-[6%] sm:w-[60%] md:w-[52%] md:max-w-[400px]">
              <Wheel layout={right} side="right" wheelRef={rightRef} angle={angles[1]} landed={landed[1]} />
            </div>
            {/* Pointers */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center">
              <svg viewBox="0 0 80 30" className="w-[clamp(54px,12vw,90px)] drop-shadow-[0_4px_6px_rgba(0,0,0,.6)]" aria-hidden="true">
                <defs>
                  <linearGradient id="dw-ptr" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#f8fafc" />
                    <stop offset="1" stopColor="#94a3b8" />
                  </linearGradient>
                </defs>
                <path d="M0 15 L30 4 L30 26 Z" fill="url(#dw-ptr)" stroke="#334155" />
                <path d="M80 15 L50 4 L50 26 Z" fill="url(#dw-ptr)" stroke="#334155" />
                <circle cx="40" cy="15" r="11" fill="#22d3ee" stroke="#f8fafc" strokeWidth="3" className={spinning ? "ga-glow" : undefined} />
              </svg>
            </div>
            <ResultPlate result={result} />
          </div>
        </div>
        {/* Last results */}
        <div className="mx-auto mt-1 flex h-7 max-w-[760px] items-center justify-center gap-1.5 overflow-hidden px-3">
          {history.map(([l, r], i) => (
            <span key={history.length - i} className={cn("flex shrink-0 items-center gap-0.5 rounded-full bg-black/40 px-1.5 py-0.5 text-[10px] font-black", i === 0 && "ring-1 ring-amber-300")}>
              <span style={{ color: SEG[l][0] }}>{label(l)}</span>
              <span className="text-white/40">|</span>
              <span style={{ color: SEG[r][0] }}>{label(r)}</span>
            </span>
          ))}
        </div>
        <div className="space-y-2 p-3 sm:p-4">
          <div className="grid grid-cols-6 gap-1.5">
            {MARKETS.map(([key, name, tone]) => (
              <button
                key={key}
                type="button"
                disabled={spinning}
                onClick={() => add(key)}
                className={cn("relative flex flex-col items-center gap-1 rounded-xl p-1 transition", winsOn(key) && "bg-amber-300/25 ring-2 ring-amber-300")}
                aria-label={`Bet on ${name}`}
              >
                <span className={cn("w-full rounded-md bg-black/45 py-0.5 text-center text-[11px] font-black tabular-nums", stakes[key] ? "text-amber-300" : "text-slate-400")}>{stakes[key] ? formatINR(stakes[key]).replace(".00", "") : "—"}</span>
                <span className={cn("ga-btn-3d flex h-11 w-full flex-col items-center justify-center rounded-lg bg-gradient-to-b text-white", tone)}>
                  <span className="font-['Lilita_One'] text-[clamp(12px,3.2vw,17px)] leading-none [text-shadow:0_1px_0_rgba(0,0,0,.5)]">{key === "diff" ? "DIFF" : name}</span>
                  <span className="text-[9px] font-black leading-none opacity-90">pays x{floor2(odds[key] ?? 0).toFixed(2)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-1.5 overflow-x-auto py-1 sm:gap-2.5">
            {CHIPS.map((c) => (
              <Chip key={c} value={c} size={40} selected={chip === c} disabled={spinning} onClick={() => (sfx.chip(), setChip(c))} />
            ))}
          </div>
          <div className="grid grid-cols-[auto_auto_1fr_auto] items-center gap-2">
            <button type="button" disabled={spinning || !total} onClick={() => (sfx.click(), setStakes({}))} className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white disabled:opacity-40" aria-label="Clear bets">
              <Eraser className="size-4" />
            </button>
            <button type="button" disabled={spinning || !Object.keys(last).length} onClick={() => (sfx.click(), setStakes(last))} className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white disabled:opacity-40" aria-label="Repeat last bets">
              <Repeat2 className="size-4" />
            </button>
            <div className="rounded-xl bg-black/40 px-3 py-1.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total bet</p>
              <p className="font-display text-lg font-black tabular-nums text-white">{formatINR(total)}</p>
            </div>
            <button
              type="button"
              onClick={spin}
              disabled={spinning || instant.busy || !total || !game.config?.enabled}
              className="ga-btn-3d h-14 w-[clamp(100px,26vw,170px)] rounded-2xl bg-gradient-to-b from-lime-300 to-green-600 font-display text-xl font-black text-white [text-shadow:0_2px_0_#14532d] disabled:opacity-50"
            >
              SPIN
            </button>
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `${row.result?.draw ? `${label(row.result.draw.left)} | ${label(row.result.draw.right)}` : ""} · ${(row.params?.bets ?? []).map((b) => (b.choice === "diff" ? "Diff" : b.choice)).join(", ")}`}
      rules={
        <>
          <p>
            Two wheels of 25 segments spin together: each has eight x4, six x6, three x15, two x25, one x55 and five Wild. Put chips on any of the six markets, then spin.
          </p>
          <p>
            x4, x6, x15, x25 or x55 wins when both wheels stop on that number, or one does and the other stops on Wild. Different wins when the wheels stop on two
            different numbers (a Wild on either wheel loses it). Two Wilds win nothing. Every payout comes from the exact segment counts.
          </p>
        </>
      }
    />
  );
}
