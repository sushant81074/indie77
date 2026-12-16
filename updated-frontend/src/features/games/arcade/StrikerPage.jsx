import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import {
  GamePage,
  ResultPlate,
  fx,
  sleep,
  useFlash,
} from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

// The tower's scale in SVG units: 0 at the foot of the tube, 100 at its top.
const Y0 = 452;
const Y100 = 156;
const yOf = (v) => Y0 - ((Y0 - Y100) * v) / 100;
const MAX_WIDTH = 95;

function Star({ x, y, r, fill = "#facc15", stroke = "#92400e" }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`;
  }).join(" ");
  return (
    <polygon
      points={pts}
      fill={fill}
      stroke={stroke}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  );
}

/** The circus high striker: tower, crown and result ball, pad, mallet, cannon. */
function Tower({ puck, shown, hit, range, won, swing, padDown }) {
  const lamps = Array.from({ length: 12 }, (_, i) => 130 + i * 28);
  return (
    <svg viewBox="0 0 400 540" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="st-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#92400e" />
          <stop offset=".25" stopColor="#fde68a" />
          <stop offset=".5" stopColor="#f59e0b" />
          <stop offset=".75" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="st-board" x1="0" x2="1">
          <stop offset="0" stopColor="#f59e0b" />
          <stop offset=".5" stopColor="#fde047" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="st-tube" x1="0" x2="1">
          <stop offset="0" stopColor="#0b1a4a" />
          <stop offset=".5" stopColor="#1d4ed8" />
          <stop offset="1" stopColor="#0b1a4a" />
        </linearGradient>
        <radialGradient id="st-ball" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fecaca" />
          <stop offset=".45" stopColor="#ef4444" />
          <stop offset="1" stopColor="#7f1d1d" />
        </radialGradient>
        <radialGradient id="st-win" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#dcfce7" />
          <stop offset=".45" stopColor="#22c55e" />
          <stop offset="1" stopColor="#14532d" />
        </radialGradient>
        <linearGradient id="st-mallet" x1="0" x2="1">
          <stop offset="0" stopColor="#1e3a8a" />
          <stop offset=".5" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1e3a8a" />
        </linearGradient>
        <filter id="st-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Circus ring on the floor */}
      <ellipse
        cx="200"
        cy="500"
        rx="190"
        ry="34"
        fill="#1e1b4b"
        stroke="#facc15"
        strokeWidth="3"
        opacity=".9"
      />
      <ellipse cx="200" cy="500" rx="160" ry="24" fill="#312e81" />

      {/* Cannon (left) */}
      <g transform="translate(58 462) rotate(-28)">
        <rect
          x="-10"
          y="-22"
          width="92"
          height="44"
          rx="20"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="2"
        />
        <path
          d="M6 -14 L24 0 L12 6 L34 14"
          stroke="#facc15"
          strokeWidth="5"
          fill="none"
          strokeLinejoin="round"
        />
        <ellipse cx="82" cy="0" rx="9" ry="22" fill="#7f1d1d" />
        <ellipse cx="82" cy="0" rx="5" ry="14" fill="#1c1917" />
      </g>
      <circle
        cx="60"
        cy="476"
        r="24"
        fill="#7c2d12"
        stroke="#facc15"
        strokeWidth="4"
      />
      <Star x={60} y={476} r={12} />

      {/* Blue ball by the mallet (right; the mallet itself is drawn last) */}
      <circle
        cx="338"
        cy="458"
        r="36"
        fill="url(#st-mallet)"
        stroke="#172554"
        strokeWidth="2"
      />
      <path
        d="M306 446 Q338 432 370 446"
        stroke="#facc15"
        strokeWidth="5"
        fill="none"
      />

      {/* Tower body */}
      <rect
        x="132"
        y="118"
        width="136"
        height="350"
        rx="10"
        fill="url(#st-board)"
        stroke="#7c2d12"
        strokeWidth="3"
      />
      <rect x="132" y="118" width="16" height="350" fill="url(#st-gold)" />
      <rect x="252" y="118" width="16" height="350" fill="url(#st-gold)" />
      {lamps.map((y, i) => (
        <g key={i}>
          <circle
            cx="140"
            cy={y}
            r="3.6"
            fill={won ? "#4ade80" : "#fff7d6"}
            className={i % 2 ? "ga-glow" : undefined}
          />
          <circle
            cx="260"
            cy={y}
            r="3.6"
            fill={won ? "#4ade80" : "#fff7d6"}
            className={i % 2 ? undefined : "ga-glow"}
          />
        </g>
      ))}
      {/* Scale: tens on the left, fives on the right */}
      {Array.from({ length: 11 }, (_, i) => i * 10).map((v) => (
        <g key={v}>
          <text
            x="186"
            y={yOf(v) + 4}
            textAnchor="end"
            fontSize="13"
            fontWeight="900"
            fill="#7c2d12"
          >
            {v}
          </text>
          <line
            x1="190"
            x2="196"
            y1={yOf(v)}
            y2={yOf(v)}
            stroke="#7c2d12"
            strokeWidth="2"
          />
        </g>
      ))}
      {Array.from({ length: 10 }, (_, i) => i * 10 + 5).map((v) => (
        <g key={v}>
          <line
            x1="204"
            x2="210"
            y1={yOf(v)}
            y2={yOf(v)}
            stroke="#7c2d12"
            strokeWidth="2"
          />
          <text
            x="214"
            y={yOf(v) + 4}
            fontSize="13"
            fontWeight="900"
            fill="#7c2d12"
          >
            {v}
          </text>
        </g>
      ))}
      {/* The tube, your range on it, and the puck */}
      <rect
        x="196"
        y={Y100 - 6}
        width="8"
        height={Y0 - Y100 + 12}
        rx="4"
        fill="url(#st-tube)"
      />
      <rect
        x="193"
        y={yOf(range[1])}
        width="14"
        height={yOf(range[0] - 1) - yOf(range[1])}
        rx="3"
        fill="#22c55e"
        opacity=".55"
      />
      <rect
        x="198"
        y={yOf(puck)}
        width="4"
        height={Y0 - yOf(puck)}
        fill="#60a5fa"
        opacity=".8"
      />
      <g transform={`translate(200 ${yOf(puck)})`} filter="url(#st-glow)">
        <ellipse rx="15" ry="6" fill="#dc2626" stroke="#fff" strokeWidth="2" />
        <Star x={0} y={0} r={5} fill="#fde047" stroke="#92400e" />
      </g>

      {/* Base and pad */}
      <path
        d="M118 468 h164 l10 30 h-184 Z"
        fill="#1d4ed8"
        stroke="#facc15"
        strokeWidth="3"
      />
      <path
        d="M140 484 q60 -10 120 0"
        stroke="#facc15"
        strokeWidth="2"
        fill="none"
      />
      <ellipse
        cx="200"
        cy={padDown ? 470 : 466}
        rx="32"
        ry="10"
        fill="#7f1d1d"
      />
      <ellipse
        cx="200"
        cy={padDown ? 466 : 458}
        rx="30"
        ry="10"
        fill="#ef4444"
        stroke="#7f1d1d"
        strokeWidth="2"
        style={{ transition: "cy .1s" }}
      />
      <Star
        x={200}
        y={padDown ? 466 : 458}
        r={8}
        fill="#fde047"
        stroke="#92400e"
      />
      {hit && (
        <circle
          cx="200"
          cy="462"
          r="40"
          fill="#fde047"
          opacity=".35"
          className="ga-pop-in"
        />
      )}

      {/* Jester crown with bells, and the result ball */}
      <g transform="translate(200 82)">
        <path
          d="M-76 6 Q-70 -50 -30 -62 Q-20 -30 0 -20 Q20 -30 30 -62 Q70 -50 76 6 Z"
          fill="#facc15"
          stroke="#92400e"
          strokeWidth="3"
        />
        <path
          d="M-30 -62 Q-6 -78 0 -20 Q6 -78 30 -62"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="2"
        />
        {[
          [-76, 6],
          [-30, -62],
          [30, -62],
          [76, 6],
        ].map(([x, y]) => (
          <circle
            key={`${x}${y}`}
            cx={x}
            cy={y}
            r="8"
            fill="#2563eb"
            stroke="#172554"
            strokeWidth="2"
          />
        ))}
        <rect
          x="-70"
          y="4"
          width="140"
          height="16"
          rx="6"
          fill="#dc2626"
          stroke="#7f1d1d"
          strokeWidth="2"
        />
        <circle
          cx="0"
          cy="-2"
          r="40"
          fill={won === true ? "url(#st-win)" : "url(#st-ball)"}
          stroke="#fde68a"
          strokeWidth="4"
          filter={won ? "url(#st-glow)" : undefined}
        />
        <ellipse cx="-12" cy="-20" rx="14" ry="7" fill="#fff" opacity=".35" />
        <text
          x="0"
          y="10"
          textAnchor="middle"
          fontSize={shown >= 100 ? 26 : 32}
          fontWeight="900"
          fill="#fff"
          style={{ paintOrder: "stroke" }}
          stroke="#450a0a"
          strokeWidth="3"
        >
          {shown.toFixed(1)}
        </text>
      </g>

      {/* The mallet, drawn last so it stays in front of the tower when it strikes the pad */}
      <g
        style={{
          transformOrigin: "336px 470px",
          transform: `rotate(${swing}deg)`,
          transition:
            swing < 0
              ? "transform .2s cubic-bezier(.6,0,1,.6)"
              : swing > 0
                ? "transform .25s ease-out"
                : "transform .5s ease-out",
        }}
      >
        <rect
          x="331"
          y="300"
          width="10"
          height="170"
          rx="4"
          fill="#fde047"
          stroke="#92400e"
          strokeWidth="2"
        />
        <path
          d="M331 330 h10 M331 360 h10 M331 390 h10 M331 420 h10"
          stroke="#2563eb"
          strokeWidth="6"
        />
        <g transform="translate(336 296) rotate(-12)">
          <rect
            x="-46"
            y="-24"
            width="92"
            height="48"
            rx="10"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="2"
          />
          <rect x="-18" y="-24" width="36" height="48" fill="#facc15" />
          <ellipse
            cx="-46"
            cy="0"
            rx="8"
            ry="24"
            fill="#1d4ed8"
            stroke="#172554"
            strokeWidth="2"
          />
          <ellipse
            cx="46"
            cy="0"
            rx="8"
            ry="24"
            fill="#1d4ed8"
            stroke="#172554"
            strokeWidth="2"
          />
          <Star x={0} y={0} r={13} fill="#dc2626" stroke="#7f1d1d" />
        </g>
      </g>
    </svg>
  );
}

/** Two thumbs on one 1-100 track. */
function RangeSlider({ value, onChange, disabled }) {
  const [a, b] = value;
  const pct = (v) => ((v - 1) / 99) * 100;
  const thumb =
    "pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-9 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-9 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent";
  const knob = (v) => (
    <span
      className="pointer-events-none absolute top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-100 bg-gradient-to-b from-amber-300 to-orange-500 text-xs font-black text-amber-950 shadow-[0_3px_8px_rgba(0,0,0,.5)]"
      style={{ left: `${pct(v)}%` }}
    >
      {v}
    </span>
  );
  return (
    <div className="flex items-center gap-3">
      <span className="w-5 text-xs font-bold text-white/70">1</span>
      <div className={cn("relative h-10 flex-1", disabled && "opacity-60")}>
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-black/50" />
        <div
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-gradient-to-r from-amber-300 to-orange-500"
          style={{ left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` }}
        />
        {knob(a)}
        {knob(b)}
        <input
          type="range"
          min={1}
          max={100}
          value={a}
          disabled={disabled}
          onChange={(e) => onChange([Math.min(Number(e.target.value), b), b])}
          className={thumb}
          aria-label="From"
        />
        <input
          type="range"
          min={1}
          max={100}
          value={b}
          disabled={disabled}
          onChange={(e) => onChange([a, Math.max(Number(e.target.value), a)])}
          className={thumb}
          aria-label="To"
        />
      </div>
      <span className="w-7 text-right text-xs font-bold text-white/70">
        100
      </span>
    </div>
  );
}

// Striker: choose a number or a range on the 1-100 scale and strike; the
// puck rises to a number from 0.1 to 100.0. One click per round.
export default function StrikerPage() {
  const game = useArcade("striker");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [range, setRange] = useState([40, 60]);
  const [puck, setPuck] = useState(0);
  const [shown, setShown] = useState(0);
  const [won, setWon] = useState(null);
  const [swing, setSwing] = useState(0);
  const [hit, setHit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(1800);
  const frame = useRef(0);
  const rtp = game.config?.rtp ?? 0.93;
  const width = range[1] - range[0] + 1;
  const tooWide = width > MAX_WIDTH;
  const odds = rtp / (width / 100);
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // The puck shoots up and eases onto its number; the ball counts with it.
  const rise = (to) =>
    new Promise((resolve) => {
      const T = 700 + to * 14;
      const start = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - start) / T);
        const v = to * (1 - (1 - k) ** 3);
        setPuck(v);
        setShown(Math.round(v * 10) / 10);
        if (k < 1) frame.current = requestAnimationFrame(tick);
        else resolve();
      };
      frame.current = requestAnimationFrame(tick);
    });

  const strike = async () => {
    if (busy || instant.busy || tooWide) return false;
    setWon(null);
    const data = await instant.play({ amount, from: range[0], to: range[1] });
    if (!data) return false;
    setBusy(true);
    // The puck drops back, the mallet swings and hits the pad.
    setPuck(0);
    setShown(0);
    // Wind up, then bring the mallet down on the pad.
    setSwing(24);
    await sleep(260);
    setSwing(-82);
    await sleep(200);
    sfx.thud();
    setHit(true);
    await sleep(90);
    setHit(false);
    setSwing(0);
    sfx.whoosh();
    await rise(data.draw.number);
    setWon(data.won);
    if (data.won) {
      sfx.coin();
      voice.call(`${data.draw.number}`);
    } else sfx.lose();
    showResult(
      data.won
        ? { win: data.payout, multiplier: data.payout / data.stake }
        : { win: 0, label: `Puck on ${data.draw.number.toFixed(1)}` },
    );
    setHistory((h) =>
      [{ n: data.draw.number, won: data.won }, ...h].slice(0, 16),
    );
    instant.shown();
    setBusy(false);
    return true;
  };

  useEffect(() => {
    if (!auto || busy) return undefined;
    const t = setTimeout(async () => {
      if (!(await strike())) setAuto(false);
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, busy]);

  const nudge = (d) => {
    sfx.click();
    setAmount((a) =>
      Math.min(
        max,
        Math.max(min, a + d * (a >= 1000 ? 100 : a >= 100 ? 10 : 1)),
      ),
    );
  };

  const cabinet = (
    <section className="relative overflow-hidden rounded-[24px] border border-amber-300/20 bg-[#1a0b2e] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      {/* The circus tent: night sky with string lights and red curtains */}
      <div className="absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_30%,#6d28d9_0%,#3b0764_45%,#14061f_100%)]" />
      <div className="absolute inset-x-0 top-0 h-[60%] opacity-60 [background-image:radial-gradient(#fff_1px,transparent_1.5px)] [background-size:34px_30px]" />
      <svg
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-24 w-full"
        aria-hidden="true"
      >
        {[0, 1].map((k) => (
          <path
            key={k}
            d={k ? "M0 10 Q200 90 400 10" : "M0 40 Q200 120 400 40"}
            stroke="#fde68a"
            strokeOpacity=".5"
            strokeWidth="1"
            fill="none"
          />
        ))}
        {Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          const x = t * 400;
          const y = 10 + 160 * t * (1 - t);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3"
              fill="#fde68a"
              className={i % 2 ? "ga-glow" : undefined}
            />
          );
        })}
      </svg>
      <div className="absolute inset-y-0 left-0 w-[16%] bg-[repeating-linear-gradient(90deg,#991b1b_0_14px,#dc2626_14px_28px)] [clip-path:polygon(0_0,100%_0,40%_100%,0_100%)] opacity-90" />
      <div className="absolute inset-y-0 right-0 w-[16%] bg-[repeating-linear-gradient(90deg,#991b1b_0_14px,#dc2626_14px_28px)] [clip-path:polygon(0_0,100%_0,100%_100%,60%_100%)] opacity-90" />

      <div className="relative">
        <header className="flex items-center justify-between px-3 pt-2.5">
          <h1 className="font-['Lilita_One'] text-[clamp(22px,5vw,32px)] italic leading-none text-amber-300 [text-shadow:0_3px_0_#7f1d1d,0_0_16px_rgba(251,191,36,.6)]">
            STRIKER
          </h1>
          <span className="whitespace-nowrap rounded-full bg-black/45 px-3 py-1 font-display text-sm font-black tabular-nums text-white">
            {formatINR(profile?.user?.wallet_balance)}
          </span>
        </header>
        <div className="mx-3 mt-2 flex h-7 items-center gap-1 overflow-hidden">
          {history.map((h, i) => (
            <span
              key={i}
              className={cn(
                "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black tabular-nums",
                h.won
                  ? "bg-emerald-400 text-emerald-950"
                  : "bg-black/40 text-white/80",
                i === 0 && "ring-1 ring-white",
              )}
            >
              {h.n.toFixed(1)}
            </span>
          ))}
        </div>
        {/* Scene and bet panel: stacked on phones, side by side on wider screens, sized to the screen height */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(280px,320px)] md:items-center md:gap-2 md:px-3 md:pb-3">
          <div className="relative mx-auto h-[clamp(240px,38dvh,440px)] w-full max-w-[460px] md:h-[min(560px,calc(100dvh-190px))] md:min-h-[360px]">
            <Tower
              puck={puck}
              shown={shown}
              hit={hit}
              range={range}
              won={won}
              swing={swing}
              padDown={hit}
            />
            <ResultPlate result={result} />
          </div>

          {/* The bet panel */}
          <div className="space-y-2 rounded-t-3xl border-t border-amber-300/20 bg-[#0d1530]/95 p-3 md:rounded-3xl md:border">
            <p className="text-center text-[11px] font-black uppercase tracking-[0.2em] text-amber-300">
              {busy ? "Strike!" : "Place your bet"}
            </p>
            <div className="grid grid-cols-3 rounded-xl bg-black/35 py-2 text-center">
              <div>
                <p className="text-[10px] font-bold uppercase text-white/55">
                  Odd
                </p>
                <p className="font-display text-base font-black text-white">
                  {tooWide ? "—" : fx(odds)}
                </p>
              </div>
              <div className="border-x border-white/10">
                <p className="text-[10px] font-bold uppercase text-white/55">
                  Payout
                </p>
                <p className="font-display text-base font-black text-white">
                  {tooWide ? "—" : formatINR(amount * odds)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-white/55">
                  Chance
                </p>
                <p className="font-display text-base font-black text-white">
                  {width}%
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-black/35 px-3 py-1">
              <RangeSlider
                value={range}
                onChange={setRange}
                disabled={busy || auto}
              />
              <div className="flex flex-wrap justify-center gap-1 pb-1.5">
                {[
                  [1, 50],
                  [40, 60],
                  [51, 100],
                  [80, 100],
                  [91, 100],
                ].map(([a, b]) => (
                  <button
                    key={a}
                    type="button"
                    disabled={busy || auto}
                    onClick={() => (sfx.click(), setRange([a, b]))}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-bold",
                      range[0] === a && range[1] === b
                        ? "bg-amber-400 text-amber-950"
                        : "bg-white/10 text-white/80",
                    )}
                  >
                    {a}-{b}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={busy || auto}
                  onClick={() => (sfx.click(), setRange([range[1], range[1]]))}
                  className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/80"
                >
                  Single {range[1]}
                </button>
              </div>
              {tooWide && (
                <p className="pb-1 text-center text-[11px] font-bold text-rose-300">
                  A range can cover at most {MAX_WIDTH} numbers.
                </p>
              )}
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <div className="flex h-12 items-center rounded-xl bg-black/40">
                <button
                  type="button"
                  disabled={busy || auto}
                  onClick={() => nudge(-1)}
                  className="flex h-full w-11 items-center justify-center text-white"
                  aria-label="Lower bet"
                >
                  <Minus className="size-4" />
                </button>
                <input
                  value={amount}
                  inputMode="decimal"
                  disabled={busy || auto}
                  onChange={(e) =>
                    setAmount(
                      Number(e.target.value.replace(/[^\d.]/g, "")) || 0,
                    )
                  }
                  onBlur={() =>
                    setAmount((a) => Math.min(max, Math.max(min, a)))
                  }
                  className="min-w-0 flex-1 bg-transparent text-center font-display text-lg font-black text-white outline-none"
                  aria-label="Bet amount"
                />
                <button
                  type="button"
                  disabled={busy || auto}
                  onClick={() => nudge(1)}
                  className="flex h-full w-11 items-center justify-center text-white"
                  aria-label="Raise bet"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAuto((x) => !x)}
                className="flex h-12 items-center gap-2 rounded-xl bg-black/40 px-3 text-xs font-bold text-white"
              >
                Auto Bet
                <span
                  className={cn(
                    "relative h-5 w-9 rounded-full transition",
                    auto ? "bg-emerald-500" : "bg-white/20",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-0.5 size-4 rounded-full bg-white transition-all",
                      auto ? "left-[18px]" : "left-0.5",
                    )}
                  />
                </span>
              </button>
            </div>
            <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.6fr)] gap-1.5">
              {[
                ["Min", () => setAmount(min)],
                [
                  "1/2",
                  () => setAmount((a) => Math.max(min, Math.floor(a / 2))),
                ],
                ["x2", () => setAmount((a) => Math.min(max, a * 2))],
                ["Max", () => setAmount(max)],
              ].map(([label, fn]) => (
                <button
                  key={label}
                  type="button"
                  disabled={busy || auto}
                  onClick={() => (sfx.click(), fn())}
                  className="h-12 rounded-xl bg-white/10 text-sm font-bold text-white/85 hover:bg-white/15"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={strike}
                disabled={
                  busy ||
                  auto ||
                  instant.busy ||
                  tooWide ||
                  !game.config?.enabled
                }
                className="ga-btn-3d h-12 rounded-xl bg-gradient-to-b from-lime-400 to-green-600 font-display text-xl font-black text-white disabled:opacity-60"
              >
                BET
              </button>
            </div>
          </div>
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
          Drag the two sliders to choose a range on the 1-100 scale (both on the
          same number for a single number), set your bet and press BET. The
          mallet strikes and the puck rises to a number from 0.1 to 100.0, every
          tenth equally likely. You win when it lands inside your range (a range
          a-b covers everything above a-1 up to b): the payout is{" "}
          {Math.round(rtp * 100)}% divided by the chance, so 40-60 (21%) pays{" "}
          {fx(rtp / 0.21)} and a single number (1%) pays {fx(rtp * 100)}. Auto
          Bet keeps striking with the same range until you switch it off.
        </p>
      }
      describe={(row) =>
        `${row.params?.from}-${row.params?.to} · puck ${row.result?.draw?.number?.toFixed?.(1) ?? "?"} · ${fx(row.multiplier ?? 0)}`
      }
    />
  );
}
