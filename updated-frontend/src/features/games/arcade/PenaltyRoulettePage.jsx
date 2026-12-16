import { useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Repeat2, Undo2 } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import {
  GamePage,
  ResultPlate,
  floor2,
  sleep,
  useFlash,
} from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { Chip } from "@/features/games/tables/Chips";
import { Stake } from "@/features/games/tables/round-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const W = 600;
const H = 420;
const GOAL = { x: 60, y: 40, w: 480, h: 240 };
const CELL_W = GOAL.w / 6;
const CELL_H = GOAL.h / 4;
const SPOT = [300, 392];
const BLUE_FALLBACK = [1, 3, 5, 8, 10, 12, 13, 15, 17, 20, 22, 24];
const OUTSIDE = [
  ["8-1", "1st 8"],
  ["8-2", "2nd 8"],
  ["8-3", "3rd 8"],
  ["low", "1-12"],
  ["high", "13-24"],
  ["odd", "Odd"],
  ["even", "Even"],
  ["blue", "Blue"],
  ["yellow", "Yellow"],
  ["miss", "Miss"],
  ["save", "Save"],
];
const cellOf = (n) => {
  const r = Math.floor((n - 1) / 6);
  const c = (n - 1) % 6;
  return [GOAL.x + c * CELL_W + CELL_W / 2, GOAL.y + r * CELL_H + CELL_H / 2];
};
const pct = ([x, y]) => [`${(x / W) * 100}%`, `${(y / H) * 100}%`];

function Keeper() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-full w-full overflow-visible"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 8px 6px rgba(0,0,0,.45))" }}
    >
      <path
        d="M48 78 L42 112 M72 78 L78 112"
        stroke="#111827"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M40 40 Q60 32 80 40 L84 82 L36 82 Z"
        fill="#facc15"
        stroke="#854d0e"
        strokeWidth="2"
      />
      <text
        x="60"
        y="68"
        textAnchor="middle"
        fontSize="20"
        fontWeight="900"
        fill="#854d0e"
      >
        1
      </text>
      <path
        d="M40 44 L12 22 M80 44 L108 22"
        stroke="#facc15"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle
        cx="10"
        cy="20"
        r="8"
        fill="#22c55e"
        stroke="#14532d"
        strokeWidth="2"
      />
      <circle
        cx="110"
        cy="20"
        r="8"
        fill="#22c55e"
        stroke="#14532d"
        strokeWidth="2"
      />
      <circle
        cx="60"
        cy="24"
        r="13"
        fill="#e0a77a"
        stroke="#7c4a2a"
        strokeWidth="1.5"
      />
      <path d="M47 20 Q60 6 73 20" fill="#1f2937" />
    </svg>
  );
}

function Kicker({ kicking }) {
  return (
    <svg
      viewBox="0 0 80 120"
      className={cn("h-full w-full overflow-visible", kicking && "pr-kick")}
      aria-hidden="true"
    >
      <circle cx="40" cy="18" r="11" fill="#c68a5c" />
      <path d="M30 14 Q40 2 50 14" fill="#111827" />
      <path
        d="M28 32 Q40 26 52 32 L54 70 L26 70 Z"
        fill="#dc2626"
        stroke="#7f1d1d"
        strokeWidth="1.5"
      />
      <text
        x="40"
        y="58"
        textAnchor="middle"
        fontSize="16"
        fontWeight="900"
        fill="#fff"
      >
        10
      </text>
      <path
        d="M30 70 L26 110"
        stroke="#f8fafc"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <g className="pr-leg" style={{ transformOrigin: "48px 70px" }}>
        <path
          d="M48 70 L56 110"
          stroke="#f8fafc"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M52 110 L64 112"
          stroke="#111827"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M28 36 L14 58 M52 36 L66 58"
        stroke="#dc2626"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Penalty Roulette: chips on numbers or outside boxes, then the penalty is
// taken: it hits one of 24 numbered spots, misses, or is saved.
export default function PenaltyRoulettePage() {
  const game = useArcade("penaltyroulette");
  const instant = useInstant(game);
  const [chip, setChip] = useState(10);
  const [stakes, setStakes] = useState({});
  const [moves, setMoves] = useState([]);
  const [last, setLast] = useState(null);
  const [shooting, setShooting] = useState(false);
  const [kicking, setKicking] = useState(false);
  const [landed, setLanded] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2600);
  const ballRef = useRef(null);
  const keeperRef = useRef(null);
  const choices = useMemo(() => game.config?.choices ?? [], [game.config]);
  const odds = Object.fromEntries(choices.map((c) => [c.key, c.odds]));
  const blue = game.config?.info?.blue ?? BLUE_FALLBACK;
  const total = Object.values(stakes).reduce((s, v) => s + v, 0);
  const max = game.config?.max_bet ?? 20000;
  const covers = (k) => {
    if (/^n\d+$/.test(k)) return [Number(k.slice(1))];
    const all = Array.from({ length: 24 }, (_, i) => i + 1);
    return {
      "8-1": all.slice(0, 8),
      "8-2": all.slice(8, 16),
      "8-3": all.slice(16),
      low: all.slice(0, 12),
      high: all.slice(12),
      odd: all.filter((n) => n % 2),
      even: all.filter((n) => n % 2 === 0),
      blue,
      yellow: all.filter((n) => !blue.includes(n)),
      miss: ["miss"],
      save: ["save"],
    }[k];
  };

  useEffect(() => {
    if (game.config) setChip((c) => Math.max(c, game.config.min_bet));
  }, [game.config]);

  const place = (k) => {
    if (shooting) return;
    sfx.chip();
    setLanded(null);
    setStakes((s) => ({ ...s, [k]: Math.min(max, (s[k] ?? 0) + chip) }));
    setMoves((m) => [...m, [k, chip]]);
  };
  const undo = () => {
    const lastMove = moves.at(-1);
    if (!lastMove || shooting) return;
    setMoves((m) => m.slice(0, -1));
    setStakes((s) => {
      const next = { ...s, [lastMove[0]]: s[lastMove[0]] - lastMove[1] };
      if (next[lastMove[0]] <= 0) delete next[lastMove[0]];
      return next;
    });
  };

  const shoot = async () => {
    if (shooting || instant.busy || !total) return;
    const bets = Object.entries(stakes).map(([choice, amount]) => ({
      choice,
      amount,
    }));
    const data = await instant.play({ bets });
    if (!data) return;
    setLast({ stakes, moves });
    setShooting(true);
    setLanded(null);
    const outcome = data.draw.outcome;
    // Where the ball goes and where the keeper dives.
    const save = outcome === "save";
    const miss = outcome === "miss";
    const saveAt = cellOf(
      1 +
        6 * (1 + Math.floor(Math.random() * 3)) +
        (Math.random() < 0.5 ? 0 : 5),
    );
    const target = miss
      ? [Math.random() < 0.5 ? 22 : 578, 14 + Math.random() * 20]
      : save
        ? saveAt
        : cellOf(outcome);
    const diveTo = save
      ? saveAt
      : miss
        ? cellOf(Math.random() < 0.5 ? 13 : 18)
        : cellOf(target[0] < W / 2 ? 18 : 13);
    // Run-up and strike.
    setKicking(true);
    sfx.swoosh();
    await sleep(520);
    sfx.thud();
    const T = 900;
    const [sx, sy] = pct(SPOT);
    const [tx, ty] = pct(target);
    const mid = [
      `${((SPOT[0] + target[0]) / 2 / W) * 100}%`,
      `${((Math.min(SPOT[1], target[1]) - 60) / H) * 100}%`,
    ];
    ballRef.current?.animate(
      [
        {
          left: sx,
          top: sy,
          transform: "translate(-50%,-50%) scale(1) rotate(0deg)",
        },
        {
          left: mid[0],
          top: mid[1],
          transform: "translate(-50%,-50%) scale(.72) rotate(360deg)",
          offset: 0.5,
        },
        {
          left: tx,
          top: ty,
          transform: "translate(-50%,-50%) scale(.5) rotate(720deg)",
        },
      ],
      { duration: T, easing: "cubic-bezier(.25,.5,.4,1)", fill: "forwards" },
    );
    const dx = ((diveTo[0] - W / 2) / W) * 100;
    const dy = ((diveTo[1] - 236) / H) * 100;
    keeperRef.current?.animate(
      [
        { transform: "translate(-50%,-50%) rotate(0deg)" },
        // The keeper is 16% of the pitch wide and 24% tall; translate % is of the keeper.
        {
          transform: `translate(calc(-50% + ${(dx * 0.3) / 0.16}%),-55%) rotate(${dx > 0 ? 8 : -8}deg)`,
          offset: 0.35,
        },
        {
          transform: `translate(calc(-50% + ${dx / 0.16}%), calc(-50% + ${dy / 0.24}%)) rotate(${dx > 0 ? 70 : -70}deg)`,
        },
      ],
      {
        duration: T * 0.95,
        delay: 120,
        easing: "cubic-bezier(.3,.6,.4,1)",
        fill: "forwards",
      },
    );
    await sleep(T + 80);
    setKicking(false);
    if (save) {
      sfx.thud();
      ballRef.current?.animate(
        [{ top: ty }, { top: `${((target[1] + 120) / H) * 100}%` }],
        { duration: 500, easing: "cubic-bezier(.5,0,1,1)", fill: "forwards" },
      );
      voice.call("Saved!");
    } else if (miss) {
      sfx.lose();
      voice.call("Missed!");
    } else {
      sfx.boom();
      voice.call(`Goal! ${outcome}`);
    }
    await sleep(500);
    setLanded(outcome);
    setHistory((h) => [outcome, ...h].slice(0, 16));
    const m = data.payout / data.stake;
    showResult({
      win: m > 1 ? data.payout : 0,
      multiplier: m,
      label:
        data.payout > 0
          ? `${formatINR(data.payout)} back`
          : save
            ? "Saved"
            : miss
              ? "Missed"
              : `${outcome} · no win`,
    });
    instant.shown();
    setStakes({});
    setMoves([]);
    await sleep(900);
    keeperRef.current?.getAnimations().forEach((a) => a.cancel());
    ballRef.current?.getAnimations().forEach((a) => a.cancel());
    setShooting(false);
  };

  const won = (k) => landed != null && !shooting && covers(k)?.includes(landed);
  const tone = (n) => (blue.includes(n) ? "blue" : "yellow");

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[#0b2a17] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      <header className="flex items-center justify-between px-3 pt-2.5">
        <h1 className="font-['Lilita_One'] text-[clamp(18px,4.2vw,28px)] leading-none text-white [text-shadow:0_2px_0_#052e16]">
          PENALTY <span className="text-amber-300">ROULETTE</span>
        </h1>
        <div className="flex gap-1 overflow-hidden">
          {history.slice(0, 8).map((h, i) => (
            <span
              key={i}
              className={cn(
                "flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[10px] font-black",
                h === "miss"
                  ? "bg-slate-500 text-white"
                  : h === "save"
                    ? "bg-emerald-500 text-white"
                    : tone(h) === "blue"
                      ? "bg-sky-500 text-white"
                      : "bg-amber-300 text-amber-950",
              )}
            >
              {h === "miss" ? "M" : h === "save" ? "S" : h}
            </span>
          ))}
        </div>
      </header>
      {/* Pitch and board: stacked on phones, side by side on wider screens, sized to the screen height */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.35fr)_minmax(270px,300px)] md:items-center md:gap-2 md:pr-3">
        {/* The pitch and goal */}
        <div className="relative mx-auto mt-2 aspect-[600/420] w-full max-w-[760px] md:max-w-[min(100%,calc((100dvh-190px)*1.43))]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="pr-grass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#15803d" />
                <stop offset="1" stopColor="#14532d" />
              </linearGradient>
              <pattern
                id="pr-net"
                width="12"
                height="12"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 0 L12 12 M12 0 L0 12"
                  stroke="#fff"
                  strokeOpacity=".22"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width={W} height={H} fill="url(#pr-grass)" />
            {Array.from({ length: 7 }, (_, i) => (
              <rect
                key={i}
                y={GOAL.y + GOAL.h + i * 22}
                width={W}
                height="11"
                fill="#fff"
                opacity=".03"
              />
            ))}
            {/* Stands behind */}
            <rect width={W} height={GOAL.y + 8} fill="#0f172a" />
            {Array.from({ length: 60 }, (_, i) => (
              <circle
                key={i}
                cx={6 + i * 10}
                cy={10 + (i % 3) * 9}
                r="3.5"
                fill={["#f87171", "#60a5fa", "#fbbf24", "#e2e8f0"][i % 4]}
                opacity=".55"
              />
            ))}
            {/* Goal with numbered spots */}
            <rect
              x={GOAL.x}
              y={GOAL.y}
              width={GOAL.w}
              height={GOAL.h}
              fill="url(#pr-net)"
            />
            {Array.from({ length: 24 }, (_, i) => {
              const n = i + 1;
              const [cx, cy] = cellOf(n);
              const hit = landed === n;
              return (
                <g key={n}>
                  <rect
                    x={cx - CELL_W / 2 + 3}
                    y={cy - CELL_H / 2 + 3}
                    width={CELL_W - 6}
                    height={CELL_H - 6}
                    rx="8"
                    fill={tone(n) === "blue" ? "#2563eb" : "#facc15"}
                    opacity={hit ? 0.95 : 0.55}
                    stroke={hit ? "#fff" : "none"}
                    strokeWidth="3"
                  />
                  <text
                    x={cx}
                    y={cy + 9}
                    textAnchor="middle"
                    fontSize="26"
                    fontWeight="900"
                    fill={tone(n) === "blue" ? "#fff" : "#713f12"}
                  >
                    {n}
                  </text>
                </g>
              );
            })}
            <path
              d={`M${GOAL.x} ${GOAL.y + GOAL.h} V${GOAL.y} H${GOAL.x + GOAL.w} V${GOAL.y + GOAL.h}`}
              fill="none"
              stroke="#f8fafc"
              strokeWidth="10"
              strokeLinejoin="round"
            />
            <path
              d={`M0 ${GOAL.y + GOAL.h + 3} H${W}`}
              stroke="#fff"
              strokeOpacity=".7"
              strokeWidth="3"
            />
            <path
              d={`M110 ${GOAL.y + GOAL.h + 3} V${GOAL.y + GOAL.h + 70} H${W - 110} V${GOAL.y + GOAL.h + 3}`}
              fill="none"
              stroke="#fff"
              strokeOpacity=".6"
              strokeWidth="3"
            />
            <circle cx={SPOT[0]} cy={SPOT[1] + 8} r="5" fill="#fff" />
          </svg>
          <div
            ref={keeperRef}
            className="absolute z-10 h-[24%] w-[16%] -translate-x-1/2 -translate-y-1/2"
            style={{ left: "50%", top: `${(236 / H) * 100}%` }}
          >
            <Keeper />
          </div>
          <div
            className="absolute z-10 h-[24%] w-[10%]"
            style={{ left: "38%", top: "70%" }}
          >
            <Kicker kicking={kicking} />
          </div>
          <div
            ref={ballRef}
            className="absolute z-20 size-[6.5%] -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(SPOT[0] / W) * 100}%`,
              top: `${(SPOT[1] / H) * 100}%`,
            }}
          >
            <svg
              viewBox="0 0 40 40"
              className="h-full w-full"
              aria-hidden="true"
              style={{ filter: "drop-shadow(0 4px 3px rgba(0,0,0,.5))" }}
            >
              <circle
                cx="20"
                cy="20"
                r="18"
                fill="#fff"
                stroke="#111827"
                strokeWidth="1.5"
              />
              <path d="M20 10 L28 16 L25 26 L15 26 L12 16 Z" fill="#111827" />
              <path
                d="M20 10 V2 M28 16 L37 13 M25 26 L30 35 M15 26 L10 35 M12 16 L3 13"
                stroke="#111827"
                strokeWidth="1.5"
              />
            </svg>
          </div>
          {landed === "miss" && (
            <span className="ga-pop-in absolute left-1/2 top-[40%] z-30 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1 font-display text-xl font-black text-white">
              MISS
            </span>
          )}
          {landed === "save" && (
            <span className="ga-pop-in absolute left-1/2 top-[40%] z-30 -translate-x-1/2 rounded-full bg-emerald-600/90 px-4 py-1 font-display text-xl font-black text-white">
              SAVED
            </span>
          )}
          <ResultPlate result={result} />
        </div>
        {/* The betting board */}
        <div className="space-y-2 bg-black/30 p-3 md:rounded-2xl">
          <div className="grid grid-cols-6 gap-1">
            {Array.from({ length: 24 }, (_, i) => {
              const k = `n${i + 1}`;
              const n = i + 1;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={shooting || !game.config?.enabled}
                  onClick={() => place(k)}
                  className={cn(
                    "relative h-10 rounded-lg font-display text-base font-black transition sm:h-11 md:h-9",
                    tone(n) === "blue"
                      ? "bg-gradient-to-b from-sky-500 to-blue-700 text-white"
                      : "bg-gradient-to-b from-amber-200 to-amber-400 text-amber-950",
                    won(k) && "ring-4 ring-white",
                  )}
                >
                  {n}
                  <Stake amount={stakes[k]} />
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
            {OUTSIDE.map(([k, label]) => (
              <button
                key={k}
                type="button"
                disabled={shooting || !game.config?.enabled}
                onClick={() => place(k)}
                className={cn(
                  "relative flex h-11 flex-col items-center justify-center rounded-lg border border-white/15 text-white transition",
                  k === "blue"
                    ? "bg-blue-700/70"
                    : k === "yellow"
                      ? "bg-amber-500/60"
                      : k === "save"
                        ? "bg-emerald-700/70"
                        : k === "miss"
                          ? "bg-slate-600/70"
                          : "bg-black/30",
                  won(k) && "ring-4 ring-white",
                )}
              >
                <span className="text-xs font-black">{label}</span>
                <span className="text-[10px] font-bold text-amber-200">
                  x{floor2(odds[k] ?? 0).toFixed(2)}
                </span>
                <Stake amount={stakes[k]} />
              </button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-1.5 overflow-x-auto py-1">
            {CHIPS.map((c) => (
              <Chip
                key={c}
                value={c}
                size={40}
                selected={chip === c}
                disabled={shooting}
                onClick={() => (sfx.chip(), setChip(c))}
              />
            ))}
          </div>
          <div className="grid grid-cols-[auto_auto_auto_1fr] items-center gap-2">
            {[
              [Undo2, undo, "Undo", !moves.length],
              [
                Eraser,
                () => (setStakes({}), setMoves([])),
                "Clear",
                !moves.length,
              ],
              [
                Repeat2,
                () => last && (setStakes(last.stakes), setMoves(last.moves)),
                "Repeat last bets",
                !last || moves.length > 0,
              ],
            ].map(([Icon, onClick, label, off]) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                disabled={shooting || off}
                aria-label={label}
                className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white disabled:opacity-40"
              >
                <Icon className="size-4" />
              </button>
            ))}
            <button
              type="button"
              onClick={shoot}
              disabled={
                shooting || instant.busy || !total || !game.config?.enabled
              }
              className="ga-btn-3d h-12 rounded-2xl bg-gradient-to-b from-emerald-300 to-emerald-600 font-display text-lg font-black text-emerald-950 disabled:opacity-60"
            >
              SHOOT {total > 0 && `· ${formatINR(total)}`}
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes pr-run { 0% { transform: translate(0,0) } 100% { transform: translate(75%, 4%) } }
        .pr-kick { animation: pr-run .5s ease-in forwards; }
        @keyframes pr-leg-kf { 0%, 70% { transform: rotate(0) } 90% { transform: rotate(-55deg) } 100% { transform: rotate(-30deg) } }
        .pr-kick .pr-leg { animation: pr-leg-kf .6s ease-out forwards; }
      `}</style>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Choose a chip and tap numbers or boxes, then Shoot. The penalty lands
          on one of 24 numbered spots in the goal, misses, or is saved: all 26
          results are equally likely. A number pays x
          {floor2(odds.n1 ?? 0).toFixed(2)}; 1st/2nd/3rd 8 pay x
          {floor2(odds["8-1"] ?? 0).toFixed(2)}; 1-12, 13-24, Odd, Even, Blue
          and Yellow pay x{floor2(odds.blue ?? 0).toFixed(2)}; Miss and Save pay
          x{floor2(odds.miss ?? 0).toFixed(2)}. A miss or a save loses every
          number bet.
        </p>
      }
      describe={(row) =>
        `${row.result?.draw?.outcome ?? "?"} · ${(row.params?.bets ?? []).length} bet${(row.params?.bets ?? []).length === 1 ? "" : "s"}`
      }
    />
  );
}
