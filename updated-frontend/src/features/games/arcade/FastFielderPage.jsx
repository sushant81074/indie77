import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, GamePage, ResultPlate, floor2, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

// The field: an oval seen from the stands. A hit of n (0.00-99.99) lands at
// the angle 180 + 3.6n degrees from the top, clockwise: 0 at the bottom,
// 25 on the left, 50 at the top and 75 on the right, like the original.
const CX = 200;
const CY = 150;
const RX = 172;
const RY = 92;
const at = (deg, k = 1) => {
  const a = (deg * Math.PI) / 180;
  return [CX + RX * k * Math.sin(a), CY - RY * k * Math.cos(a)];
};
const angleOf = (n) => 180 + n * 3.6;
const pie = (d0, d1) => {
  const [x0, y0] = at(d0);
  const [x1, y1] = at(d1);
  return `M${CX} ${CY} L${x0} ${y0} A${RX} ${RY} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1} ${y1} Z`;
};
// Eight fielders set round the ring; the nearest one chases the ball.
const FIELDERS = [20, 65, 110, 155, 205, 250, 295, 340].map((deg) => at(deg, 0.72));

function Fielder({ x, y, diving, tone }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="1" rx="6" ry="2" fill="#000" opacity=".35" />
      <g transform={diving ? "rotate(-70)" : undefined} style={{ transition: "transform .2s" }}>
        <rect x="-2.6" y="-13" width="5.2" height="9" rx="2" fill={tone} />
        <path d="M-2 -4 L-3 1 M2 -4 L3 1" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
        <circle cx="0" cy="-15.5" r="3" fill="#f1c27d" />
        <path d="M-3.2 -16.5 a3.2 3.2 0 0 1 6.4 0 Z" fill={tone} />
      </g>
    </g>
  );
}

function Field({ line, run, odds }) {
  const [t, setT] = useState(null); // 0..1 of the flight, then fielder run
  const raf = useRef(0);
  useEffect(() => {
    if (!run) return undefined;
    const start = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 1900);
      setT(k);
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [run]);

  const split = angleOf(line);
  const [ux, uy] = at((180 + split) / 2, 0.55);
  const [ox, oy] = at((split + 540) / 2, 0.55);
  let ball = null;
  let fielder = null;
  if (run && t != null) {
    const [lx, ly] = at(angleOf(run.hit), run.reach);
    const flight = Math.min(1, t / 0.55);
    const ease = 1 - (1 - flight) ** 1.6;
    const x = CX + (lx - CX) * ease;
    const y = CY + (ly - CY) * ease;
    const h = flight < 1 ? 4 * 70 * flight * (1 - flight) : Math.max(0, 6 * Math.sin(((t - 0.55) / 0.12) * Math.PI)) * (t < 0.67 ? 1 : 0);
    ball = { x, y, h, landed: flight >= 1 };
    const nearest = FIELDERS.reduce((best, f) => (Math.hypot(f[0] - lx, f[1] - ly) < Math.hypot(best[0] - lx, best[1] - ly) ? f : best));
    const chase = Math.min(1, Math.max(0, (t - 0.25) / 0.6));
    fielder = { from: nearest, x: nearest[0] + (lx - 6 - nearest[0]) * chase, y: nearest[1] + (ly - nearest[1]) * chase, diving: chase > 0.9, land: [lx, ly] };
  }
  const won = run?.won;
  const showPin = run && t != null && t > 0.62;

  return (
    <svg viewBox="0 0 400 270" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ff-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1530" />
          <stop offset="1" stopColor="#16264d" />
        </linearGradient>
        <radialGradient id="ff-beam" cx="0.5" cy="0" r="1">
          <stop offset="0" stopColor="#e0f2fe" stopOpacity=".55" />
          <stop offset="1" stopColor="#e0f2fe" stopOpacity="0" />
        </radialGradient>
        <pattern id="ff-mow" width="26" height="270" patternUnits="userSpaceOnUse">
          <rect width="13" height="270" fill="#fff" opacity=".07" />
        </pattern>
        <linearGradient id="ff-soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c4a25" />
          <stop offset="1" stopColor="#3b2210" />
        </linearGradient>
        <clipPath id="ff-oval">
          <ellipse cx={CX} cy={CY} rx={RX} ry={RY} />
        </clipPath>
      </defs>
      <rect width="400" height="270" fill="url(#ff-sky)" opacity=".0" />
      {/* Stands with crowd lights behind the field. */}
      <path d="M10 104 Q200 26 390 104 L380 150 H20 Z" fill="#0c1733" opacity=".9" />
      {Array.from({ length: 90 }, (_, i) => {
        const x = (i * 37) % 400;
        const y = 70 + ((i * 53) % 46) - Math.sin((x / 400) * Math.PI) * 34;
        return <circle key={i} cx={x} cy={y} r={0.9 + (i % 3) * 0.3} fill={["#fde68a", "#93c5fd", "#fca5a5", "#ffffff"][i % 4]} opacity={0.35 + ((i * 7) % 5) / 10} />;
      })}
      {/* Floodlights. */}
      {[
        [70, 22, 1],
        [330, 22, -1],
      ].map(([x, y, d]) => (
        <g key={x}>
          <path d={`M${x} ${y} L${x + d * 150} 210 L${x + d * 40} 220 Z`} fill="url(#ff-beam)" opacity=".5" />
          <rect x={x - 14} y={y - 8} width="28" height="14" rx="2" fill="#1e293b" stroke="#64748b" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} cx={x - 10 + (i % 4) * 6.6} cy={y - 4 + Math.floor(i / 4) * 6} r="2.4" fill="#f8fafc" />
          ))}
          <rect x={x - 1.5} y={y + 6} width="3" height="40" fill="#334155" />
        </g>
      ))}
      {/* The oval: soil edge, then the grass in two colours. */}
      <ellipse cx={CX} cy={CY + 12} rx={RX} ry={RY} fill="url(#ff-soil)" />
      <ellipse cx={CX} cy={CY + 9} rx={RX} ry={RY} fill="#5b3a1e" />
      <g clipPath="url(#ff-oval)">
        <path d={pie(180, split)} fill="#1f74b8" style={{ transition: "d .25s" }} />
        <path d={pie(split, 540)} fill="#2f8f3c" style={{ transition: "d .25s" }} />
        <rect width="400" height="270" fill="url(#ff-mow)" />
        <ellipse cx={CX} cy={CY} rx={RX * 0.5} ry={RY * 0.5} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" strokeDasharray="4 4" />
      </g>
      <ellipse cx={CX} cy={CY} rx={RX - 3} ry={RY - 2} fill="none" stroke="#fff" strokeWidth="2" opacity=".85" />
      {/* Line markers. */}
      {[0, 25, 50, 75].map((n) => {
        const [x, y] = at(angleOf(n), 0.9);
        return (
          <text key={n} x={x} y={y} textAnchor="middle" dominantBaseline="central" fill="#fff" opacity=".75" style={{ font: "700 9px Outfit" }}>
            {n}
          </text>
        );
      })}
      {(() => {
        const [x0, y0] = at(split, 0.08);
        const [x1, y1] = at(split, 1);
        return <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#fff" strokeWidth="2" strokeDasharray="5 4" opacity=".9" />;
      })()}
      {/* Pitch and stumps. */}
      <g>
        <polygon points={`${CX - 34},${CY - 8} ${CX + 34},${CY - 8} ${CX + 38},${CY + 8} ${CX - 38},${CY + 8}`} fill="#d9b77e" />
        <line x1={CX - 27} y1={CY - 8} x2={CX - 29} y2={CY + 8} stroke="#fff" strokeWidth="1" />
        <line x1={CX + 27} y1={CY - 8} x2={CX + 29} y2={CY + 8} stroke="#fff" strokeWidth="1" />
        {[-31, 31].map((dx) => (
          <g key={dx}>
            {[-3, 0, 3].map((s) => (
              <rect key={s} x={CX + dx + s - 0.7} y={CY - 13} width="1.4" height="12" fill="#f5e6c8" />
            ))}
          </g>
        ))}
      </g>
      {/* Fielders. */}
      {FIELDERS.map((f, i) =>
        fielder && f === fielder.from ? null : <Fielder key={i} x={f[0]} y={f[1]} tone="#0f172a" />,
      )}
      {fielder && <Fielder x={fielder.x} y={fielder.y} diving={fielder.diving} tone="#facc15" />}
      {/* Odds on each side, over the players. */}
      {[
        [ux, uy, odds.under, "#0c4a6e"],
        [ox, oy, odds.over, "#14532d"],
      ].map(([x, y, text, tone]) => (
        <g key={tone} transform={`translate(${x} ${y})`}>
          <rect x="-30" y="-13" width="60" height="26" rx="13" fill={tone} opacity=".8" stroke="#fff" strokeOpacity=".35" />
          <text textAnchor="middle" dominantBaseline="central" fill="#fff" style={{ font: "900 17px Outfit" }}>
            x{text}
          </text>
        </g>
      ))}
      {/* The ball and its shadow. */}
      {ball && (
        <g>
          <ellipse cx={ball.x} cy={ball.y + 2} rx={4 - ball.h / 50} ry={1.6} fill="#000" opacity={0.45 - ball.h / 300} />
          <circle cx={ball.x} cy={ball.y - ball.h} r={4 + ball.h / 45} fill="#c81e1e" stroke="#7f1d1d" strokeWidth="1" />
          <path d={`M${ball.x - 3} ${ball.y - ball.h} q3 -2 6 0`} stroke="#fde68a" strokeWidth=".8" fill="none" />
        </g>
      )}
      {showPin && fielder && (
        <g transform={`translate(${fielder.land[0]} ${fielder.land[1] - 14})`} className="ga-pop-in" style={{ transformBox: "fill-box", transformOrigin: "center bottom" }}>
          <rect x="-24" y="-16" width="48" height="18" rx="9" fill={won ? "#facc15" : "#0f172a"} stroke="#fff" strokeWidth="1.2" />
          <text x="0" y="-7" textAnchor="middle" dominantBaseline="central" fill={won ? "#1c1300" : "#fff"} style={{ font: "900 11px Outfit" }}>
            {run.hit.toFixed(2)}
          </text>
          <path d="M-4 2 L0 8 L4 2 Z" fill={won ? "#facc15" : "#0f172a"} />
        </g>
      )}
    </svg>
  );
}

// Fast Fielder: set the line, then bet Under (blue) or Over (green).
export default function FastFielderPage() {
  const game = useArcade("fastfielder");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [line, setLine] = useState(50);
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const [auto, setAuto] = useState(null); // { side, left }
  const [autoOpen, setAutoOpen] = useState(false);
  const [rounds, setRounds] = useState(10);
  const [result, showResult] = useFlash(1700);
  const rtp = game.config?.rtp ?? 0.93;
  const odds = { under: floor2(rtp / (line / 100)).toFixed(2), over: floor2(rtp / ((100 - line) / 100)).toFixed(2) };

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const nudge = (d) => {
    sfx.tick();
    setLine((l) => Math.min(95, Math.max(5, Math.round((l + d) * 10) / 10)));
  };

  const play = async (side) => {
    if (busy || instant.busy) return false;
    setBusy(true);
    const data = await instant.play({ amount, line, side });
    if (!data) {
      setBusy(false);
      return false;
    }
    const hit = data.draw.hit;
    // How far out it goes is only for show.
    setRun({ hit, won: data.won, reach: 0.6 + ((hit * 7.3) % 1) * 0.3, id: Date.now() });
    sfx.bat();
    await sleep(1050);
    sfx.ball();
    await sleep(500);
    if (data.won) sfx.crowd(0.08);
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: `Hit ${hit.toFixed(2)}` });
    setHistory((h) => [{ hit, won: data.won, side, id: data.round_id ?? Date.now() }, ...h].slice(0, 16));
    instant.shown();
    await sleep(500);
    setBusy(false);
    return true;
  };

  useEffect(() => {
    if (!auto || busy) return undefined;
    if (auto.left === 0) {
      setAuto(null);
      return undefined;
    }
    const t = setTimeout(async () => {
      const ok = await play(auto.side);
      setAuto((a) => (a && ok ? { ...a, left: a.left === Infinity ? Infinity : a.left - 1 } : null));
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, busy]);

  const press = (side) => {
    if (auto) return setAuto(null);
    if (autoOpen) {
      setAutoOpen(false);
      return setAuto({ side, left: rounds });
    }
    return play(side);
  };

  const cabinet = (
    <section className="relative overflow-hidden rounded-[24px] border border-sky-300/15 bg-[linear-gradient(180deg,#131d3b_0%,#0d1530_60%,#0a1026_100%)] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      <header className="flex items-center justify-between gap-3 border-b border-white/5 px-3 py-2 sm:px-4">
        <div className="flex select-none items-center gap-1.5 font-['Lilita_One'] text-[clamp(20px,3.6vw,28px)] italic leading-none tracking-wide">
          <span className="bg-gradient-to-b from-[#ffe08a] to-[#f59e0b] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#7c2d12)]">FAST</span>
          <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
            <circle cx="10" cy="10" r="8.5" fill="#dc2626" stroke="#7f1d1d" />
            <path d="M4 6 Q10 10 4 14 M16 6 Q10 10 16 14" stroke="#fde68a" strokeWidth="1" fill="none" />
          </svg>
          <span className="bg-gradient-to-b from-white to-slate-300 bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#0f172a)]">FIELDER</span>
        </div>
        <span className="rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-sky-100/80">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </header>
      <div className="flex h-9 items-center gap-1 overflow-hidden px-3 sm:px-4">
        {history.length === 0 && <span className="text-xs text-white/35">Results show here</span>}
        {history.map((h) => (
          <span
            key={h.id}
            className={cn(
              "ga-pop-in shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black tabular-nums",
              h.won ? (h.side === "under" ? "bg-sky-500 text-white" : "bg-emerald-500 text-white") : "bg-white/10 text-white/55",
            )}
          >
            {h.hit.toFixed(2)}
          </span>
        ))}
      </div>
      <div className="relative mx-auto h-[clamp(190px,calc(100dvh-470px),360px)] w-full max-w-[600px] px-2">
        <Field line={line} run={run} odds={odds} key={run?.id ?? "idle"} />
        <ResultPlate result={result} />
      </div>
      <div className="space-y-3 px-3 pb-4 pt-2 sm:px-5">
        <div className="flex items-center justify-between text-sm font-black">
          <span className="text-sky-400">Under {line.toFixed(1)}</span>
          <span className="text-[11px] font-semibold text-white/50">Win chance {line.toFixed(1)}% / {(100 - line).toFixed(1)}%</span>
          <span className="text-emerald-400">Over {line.toFixed(1)}</span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => nudge(-0.1)} disabled={busy || Boolean(auto) || line <= 5} className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-40" aria-label="Lower the line">
            <ChevronLeft className="size-5" />
          </button>
          <div className="relative h-9 flex-1">
            <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 overflow-hidden rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(34,197,94,.5)]">
              <div className="h-full bg-sky-500" style={{ width: `${((line - 5) / 90) * 100}%` }} />
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={0.1}
              value={line}
              disabled={busy || Boolean(auto)}
              onChange={(e) => {
                setLine(Number(e.target.value));
                sfx.tick();
              }}
              className="absolute inset-0 w-full cursor-pointer opacity-0"
              aria-label="Line"
            />
            <span
              className="pointer-events-none absolute top-1/2 flex h-9 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border border-white/20 bg-[#1e2a4f] text-xs font-black tabular-nums text-white shadow-[0_4px_10px_rgba(0,0,0,.5)]"
              style={{ left: `${((line - 5) / 90) * 100}%` }}
            >
              {Math.round(line)}
            </span>
          </div>
          <button type="button" onClick={() => nudge(0.1)} disabled={busy || Boolean(auto) || line >= 95} className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-40" aria-label="Raise the line">
            <ChevronRight className="size-5" />
          </button>
        </div>
        <BetConsole compact amount={amount} setAmount={setAmount} config={game.config} disabled={busy || Boolean(auto)} label="Bet amount" />
        {autoOpen && !auto && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-black/30 p-2 text-xs font-bold text-white">
            <span className="text-white/60">Auto rounds</span>
            {[10, 25, 50, 100, Infinity].map((n) => (
              <button key={n} type="button" onClick={() => setRounds(n)} className={cn("rounded-lg px-2.5 py-1", rounds === n ? "bg-amber-400 text-amber-950" : "bg-white/10")}>
                {n === Infinity ? "∞" : n}
              </button>
            ))}
            <span className="w-full text-center text-[11px] font-semibold text-white/50">Now press Under or Over to start</span>
          </div>
        )}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={() => press("under")}
            disabled={(busy && !auto) || !game.config?.enabled || (auto && auto.side !== "under")}
            className="ga-btn-3d h-14 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 font-display text-lg font-black text-white disabled:opacity-50"
          >
            {auto?.side === "under" ? `Stop (${auto.left === Infinity ? "∞" : auto.left})` : "Bet Under"}
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              if (auto) setAuto(null);
              else setAutoOpen((o) => !o);
            }}
            className={cn("flex size-11 items-center justify-center rounded-full border-2 font-black", autoOpen || auto ? "border-amber-200 bg-amber-400 text-amber-950" : "border-white/20 bg-[#1e2a4f] text-white")}
            aria-label="Auto play"
          >
            A
          </button>
          <button
            type="button"
            onClick={() => press("over")}
            disabled={(busy && !auto) || !game.config?.enabled || (auto && auto.side !== "over")}
            className="ga-btn-3d h-14 rounded-2xl bg-gradient-to-b from-emerald-400 to-green-600 font-display text-lg font-black text-white disabled:opacity-50"
          >
            {auto?.side === "over" ? `Stop (${auto.left === Infinity ? "∞" : auto.left})` : "Bet Over"}
          </button>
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
          Drag the line from 5 to 95 to set the blue (Under) and green (Over) parts of the field, then bet. The batsman hits the ball to a number from 0.00 to 99.99
          round the field: Under wins below the line, Over at the line or above. The smaller your part of the field, the more it pays. Auto plays your side for the
          number of rounds you pick.
        </p>
      }
      describe={(row) => `${row.params?.side} ${row.params?.line} · hit ${row.result?.draw?.hit?.toFixed?.(2) ?? "?"}`}
    />
  );
}
