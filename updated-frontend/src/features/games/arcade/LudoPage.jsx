import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Minus, Plus, Settings } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { Cube } from "@/features/games/art/DieCube";
import { SHOW } from "@/features/games/art/die-faces";
import {
  GamePage,
  ResultPlate,
  fx,
  sleep,
  useFlash,
} from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/ui/dialog";

const N = 15; // the board is 15 x 15 squares
const C = 40; // one square in SVG units
const HOP_MS = 190;
// Fallback layout until the config arrives (the server's is what counts).
const FALLBACK_PATH = [
  [6, 13],
  [6, 12],
  [6, 11],
  [6, 10],
  [6, 9],
  [5, 8],
  [4, 8],
  [3, 8],
  [2, 8],
  [1, 8],
  [0, 8],
  [0, 7],
  [0, 6],
  [1, 6],
  [2, 6],
  [3, 6],
  [4, 6],
  [5, 6],
  [6, 5],
  [6, 4],
  [6, 3],
  [6, 2],
  [6, 1],
  [6, 0],
  [7, 0],
  [8, 0],
  [8, 1],
  [8, 2],
  [8, 3],
  [8, 4],
  [8, 5],
  [9, 6],
  [10, 6],
  [11, 6],
  [12, 6],
  [13, 6],
  [14, 6],
  [14, 7],
  [14, 8],
  [13, 8],
  [12, 8],
  [11, 8],
  [10, 8],
  [9, 8],
  [8, 9],
  [8, 10],
  [8, 11],
  [8, 12],
  [8, 13],
  [8, 14],
  [7, 14],
  [7, 13],
  [7, 12],
  [7, 11],
  [7, 10],
  [7, 9],
  [7, 7],
];
const FALLBACK_BOMBS = [8, 11, 18, 22, 26, 30, 38, 41, 48, 54];
const BETS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];

/** A multiplier as the tiles print it: 0.96x, 1.55x, 12.8x, 25x. */
const tileText = (v) => {
  const s = v >= 10 ? v.toFixed(1) : v.toFixed(2);
  return `${s.replace(/\.?0+$/, "")}x`;
};
const pctOf = ([c, r]) => ({
  left: `${((c + 0.5) / N) * 100}%`,
  top: `${((r + 0.5) / N) * 100}%`,
});

function BombIcon({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle
        cx="0"
        cy="3"
        r="11"
        fill="url(#ld-bomb)"
        stroke="#020617"
        strokeWidth="1.2"
      />
      <ellipse
        cx="-4"
        cy="-1"
        rx="3.5"
        ry="2.2"
        fill="#fff"
        opacity=".55"
        transform="rotate(-30 -4 -1)"
      />
      <rect x="-3" y="-11" width="6" height="5" rx="1" fill="#475569" />
      <path
        d="M0 -11 Q4 -17 9 -15"
        stroke="#a16207"
        strokeWidth="1.8"
        fill="none"
      />
      <circle cx="10" cy="-15.5" r="3.2" fill="#fde047" className="ga-glow" />
      <circle cx="10" cy="-15.5" r="1.6" fill="#fff" />
    </g>
  );
}

/** The board: four coloured yards, the cross-shaped track with its multipliers and bombs, and the 30x home. */
function Board({ path, bombs, tiles, pos, visited, reachable, centreText }) {
  const bomb = new Set(bombs);
  const yard = (x, y, light, dark) => (
    <g>
      <rect
        x={x + 3}
        y={y + 3}
        width={6 * C - 6}
        height={6 * C - 6}
        rx="22"
        fill={dark}
      />
      <rect
        x={x + 3}
        y={y + 3}
        width={6 * C - 6}
        height={6 * C - 10}
        rx="22"
        fill={`url(#${light})`}
      />
      <rect
        x={x + 26}
        y={y + 26}
        width={6 * C - 52}
        height={6 * C - 52}
        rx="18"
        fill="#000"
        opacity=".12"
      />
    </g>
  );
  return (
    <svg
      viewBox={`0 0 ${N * C} ${N * C}`}
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        {[
          ["ld-red", "#f87171", "#dc2626"],
          ["ld-green", "#4ade80", "#16a34a"],
          ["ld-blue", "#60a5fa", "#2563eb"],
          ["ld-yellow", "#fde047", "#ca8a04"],
        ].map(([id, a, b]) => (
          <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
        ))}
        <linearGradient id="ld-tile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe5ee" />
        </linearGradient>
        <linearGradient id="ld-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#334155" />
          <stop offset="1" stopColor="#0f172a" />
        </linearGradient>
        <radialGradient id="ld-bomb" cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#64748b" />
          <stop offset=".6" stopColor="#1e293b" />
          <stop offset="1" stopColor="#020617" />
        </radialGradient>
        <radialGradient id="ld-home" cx=".4" cy=".3" r=".8">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset=".7" stopColor="#1d4ed8" />
          <stop offset="1" stopColor="#1e3a8a" />
        </radialGradient>
      </defs>
      <rect width={N * C} height={N * C} rx="18" fill="#0b1442" />
      {yard(0, 0, "ld-red", "#991b1b")}
      {yard(9 * C, 0, "ld-green", "#166534")}
      {yard(0, 9 * C, "ld-blue", "#1e40af")}
      {yard(9 * C, 9 * C, "ld-yellow", "#a16207")}
      {/* Coloured home lanes of the other three colours (decoration, as on a Ludo board) */}
      {[1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <rect
            x={i * C + 1}
            y={7 * C + 1}
            width={C - 2}
            height={C - 2}
            rx="4"
            fill="url(#ld-red)"
          />
          <rect
            x={7 * C + 1}
            y={i * C + 1}
            width={C - 2}
            height={C - 2}
            rx="4"
            fill="url(#ld-green)"
          />
          <rect
            x={(8 + i) * C + 1}
            y={7 * C + 1}
            width={C - 2}
            height={C - 2}
            rx="4"
            fill="url(#ld-yellow)"
          />
        </g>
      ))}
      {/* The blank square below Start */}
      <rect
        x={6 * C + 1}
        y={14 * C + 1}
        width={C - 2}
        height={C - 2}
        rx="4"
        fill="url(#ld-tile)"
      />
      {/* The track */}
      {path.slice(0, -1).map(([c, r], p) => {
        const x = c * C;
        const y = r * C;
        const isBomb = bomb.has(p);
        const home = p >= 51; // the blue home column
        const fill =
          p === 0
            ? "#bfdbfe"
            : isBomb
              ? "url(#ld-dark)"
              : home
                ? "url(#ld-blue)"
                : "url(#ld-tile)";
        return (
          <g key={p}>
            <rect
              x={x + 1}
              y={y + 1}
              width={C - 2}
              height={C - 2}
              rx="4"
              fill={fill}
              stroke={reachable.has(p) ? "#fbbf24" : "#94a3b8"}
              strokeOpacity={reachable.has(p) ? 1 : 0.35}
              strokeWidth={reachable.has(p) ? 2.4 : 1}
            />
            {visited.has(p) && p > 0 && !isBomb && (
              <rect
                x={x + 1}
                y={y + 1}
                width={C - 2}
                height={C - 2}
                rx="4"
                fill="#22c55e"
                opacity=".22"
              />
            )}
            {isBomb ? (
              <BombIcon x={x + C / 2} y={y + C / 2} s={0.95} />
            ) : p === 0 ? (
              <text
                x={x + C / 2}
                y={y + C / 2 + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="900"
                fill="#1e3a8a"
              >
                START
              </text>
            ) : (
              <text
                x={x + C / 2}
                y={y + C / 2 + 4.5}
                textAnchor="middle"
                fontSize={tileText(tiles[p] ?? 0).length > 5 ? 11.5 : 13.5}
                fontWeight="900"
                letterSpacing="-0.3"
                fill={home ? "#fff" : "#1e293b"}
                fontFamily="Outfit, sans-serif"
              >
                {tileText(tiles[p] ?? 0)}
              </text>
            )}
            {p === pos && pos > 0 && (
              <rect
                x={x + 1}
                y={y + 1}
                width={C - 2}
                height={C - 2}
                rx="4"
                fill="none"
                stroke="#fde047"
                strokeWidth="3"
              />
            )}
          </g>
        );
      })}
      {/* Home: the 30x centre */}
      <rect
        x={6 * C - 2}
        y={6 * C - 2}
        width={3 * C + 4}
        height={3 * C + 4}
        rx="26"
        fill="#0b1442"
      />
      <rect
        x={6 * C + 6}
        y={6 * C + 6}
        width={3 * C - 12}
        height={3 * C - 12}
        rx="22"
        fill="url(#ld-home)"
        stroke="#93c5fd"
        strokeWidth="3"
      />
      <rect
        x={6 * C + 14}
        y={6 * C + 12}
        width={3 * C - 28}
        height={18}
        rx="9"
        fill="#fff"
        opacity=".18"
      />
      <text
        x={7.5 * C}
        y={7.5 * C + 12}
        textAnchor="middle"
        fontSize="34"
        fontWeight="900"
        fill="#fff"
        fontFamily="Outfit, sans-serif"
        style={{ paintOrder: "stroke" }}
        stroke="#1e3a8a"
        strokeWidth="3"
      >
        {centreText}
      </text>
    </svg>
  );
}

/** The blue pawn. */
function Pawn() {
  return (
    <svg
      viewBox="0 0 60 80"
      className="h-full w-full overflow-visible"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 6px 4px rgba(0,0,0,.55))" }}
    >
      <defs>
        <radialGradient id="ld-pawn" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#dbeafe" />
          <stop offset=".45" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1e3a8a" />
        </radialGradient>
      </defs>
      <ellipse cx="30" cy="72" rx="22" ry="7" fill="#1e3a8a" />
      <path
        d="M10 70 Q14 44 30 40 Q46 44 50 70 Z"
        fill="url(#ld-pawn)"
        stroke="#1e3a8a"
        strokeWidth="2"
      />
      <ellipse cx="30" cy="40" rx="12" ry="4" fill="#1d4ed8" />
      <circle
        cx="30"
        cy="24"
        r="15"
        fill="url(#ld-pawn)"
        stroke="#1e3a8a"
        strokeWidth="2"
      />
      <ellipse cx="24" cy="18" rx="5" ry="3.5" fill="#fff" opacity=".7" />
    </svg>
  );
}

// Ludo 30x: one token, one die. Each roll moves it round the board; land on
// a bomb and the bet is lost, cash out any time, reach the centre for 30x.
export default function LudoPage() {
  const game = useArcade("ludo30x");
  const { data: profile } = useBalancePolling();
  const step = useStepGame(game, (p) => p?.rolls?.length ?? 0, { defer: true });
  // What the board shows: the play as of the end of the last animation.
  const [play, setShown] = useState(null);
  const [pos, setPos] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [boom, setBoom] = useState(null);
  const [home, setHome] = useState(false);
  const [auto, setAuto] = useState(false);
  const [amount, setAmount] = useState(10);
  const [bets, setBetsOpen] = useState(false);
  const [result, showResult] = useFlash(2600);
  const cubeRef = useRef(null);
  const pawnRef = useRef(null);
  const info = game.config?.info;
  const path = info?.path ?? FALLBACK_PATH;
  const bombs = useMemo(() => info?.bombs ?? FALLBACK_BOMBS, [info]);
  const tiles = useMemo(() => info?.tiles ?? [], [info]);
  const centre = path.length - 1;
  const active = rolling || play?.status === "active";
  const lost = play?.status === "lost";
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 10000;
  const { data: history = [] } = useQuery({
    queryKey: ["arcade", "ludo30x", "history"],
    queryFn: () => game.api.getHistory({ limit: 15 }),
    select: (res) => res?.data ?? [],
  });

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  // A game left open picks up where its token stands.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !step.play || rolling) return;
    resumed.current = true;
    if (step.play.status === "active") {
      setShown(step.play);
      setPos(step.play.pos);
    }
  }, [step.play, rolling]);

  // Tiles the next roll can reach (lit while it is the player's turn).
  const reachable = useMemo(() => {
    const out = new Set();
    if (play?.status === "active" && !rolling)
      for (let d = 1; d <= 6; d += 1) out.add(Math.min(centre, pos + d));
    return out;
  }, [play?.status, rolling, pos, centre]);
  const visited = useMemo(
    () => new Set(Array.from({ length: pos + 1 }, (_, i) => i)),
    [pos],
  );

  const throwDie = async (n) => {
    const [bx, by] = SHOW[n];
    sfx.shuffle();
    const anim = cubeRef.current?.animate(
      [
        {
          transform: `translateY(0) rotateX(${20 + Math.random() * 40}deg) rotateY(${Math.random() * 60}deg)`,
        },
        {
          transform: `translateY(-26px) rotateX(${bx + 540}deg) rotateY(${by + 360}deg)`,
          offset: 0.45,
        },
        {
          transform: `translateY(0) rotateX(${bx + 1080}deg) rotateY(${by + 720}deg)`,
        },
      ],
      { duration: 780, easing: "cubic-bezier(.2,.6,.3,1)", fill: "forwards" },
    );
    await (anim?.finished.catch(() => {}) ?? sleep(780));
    sfx.thud();
  };

  const hopTo = async (p) => {
    setPos(p);
    pawnRef.current?.animate(
      [
        { transform: "translateY(0) scale(1)" },
        { transform: "translateY(-38%) scale(1.08)" },
        { transform: "translateY(0) scale(1)" },
      ],
      { duration: HOP_MS, easing: "ease-out" },
    );
    sfx.tick();
    await sleep(HOP_MS + 20);
  };

  // One roll: the die, then the token square by square, then a bomb or home.
  const roll = async () => {
    if (rolling || step.busy) return null;
    setRolling(true);
    const data = await step.act({});
    if (!data) {
      setRolling(false);
      return null;
    }
    const last = data.rolls[data.rolls.length - 1];
    await throwDie(last.roll);
    for (let p = last.from + 1; p <= last.to; p += 1) await hopTo(p);
    if (data.status === "lost") {
      setBoom(last.to);
      sfx.boom();
      voice.call("Boom!", { interrupt: false });
      pawnRef.current?.animate(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(1.5) rotate(25deg)", opacity: 0.9, offset: 0.3 },
          { transform: "scale(0) rotate(90deg)", opacity: 0 },
        ],
        { duration: 650, fill: "forwards" },
      );
      await sleep(450);
      showResult({ win: 0, label: "Bomb! Round over" });
    } else if (data.status !== "active") {
      setHome(true);
      sfx.win();
      voice.call(data.pos === centre ? "Thirty times! Home!" : "Cashed out", {
        interrupt: false,
      });
      showResult({ win: data.payout, multiplier: data.multiplier });
    } else sfx.coin();
    setShown(data);
    step.release();
    setRolling(false);
    return data;
  };

  // The dice button: a new game (the bet buys the first roll) or the next roll.
  const onDice = async () => {
    if (rolling || step.busy) return;
    if (play?.status === "active") return roll();
    sfx.click();
    setBoom(null);
    setHome(false);
    setPos(0);
    pawnRef.current?.getAnimations().forEach((a) => a.cancel());
    resumed.current = true;
    const data = await step.start({ amount });
    step.release();
    if (!data) return null;
    setShown(data);
    voice.goodLuck();
    return roll();
  };

  // Auto roll: keeps rolling while the game runs.
  useEffect(() => {
    if (!auto || rolling || play?.status !== "active") return undefined;
    const t = setTimeout(() => roll(), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, rolling, play?.status, play?.rolls?.length]);
  useEffect(() => {
    if (play && play.status !== "active") setAuto(false);
  }, [play]);

  const cashOut = async () => {
    if (!play?.can_collect || rolling || step.busy) return;
    sfx.register();
    const data = await step.collect();
    step.release();
    if (data) setShown(data);
    if (data && data.status !== "active") {
      voice.cashOut();
      showResult({ win: data.payout, multiplier: data.multiplier });
    }
  };

  const nudge = (d) => {
    sfx.click();
    const i = BETS.findIndex((b) => b >= amount);
    const next =
      d > 0
        ? BETS[
            Math.min(
              BETS.length - 1,
              (i === -1 ? BETS.length - 1 : BETS[i] === amount ? i : i - 1) + 1,
            )
          ]
        : BETS[Math.max(0, (i === -1 ? BETS.length : i) - 1)];
    setAmount(Math.min(max, Math.max(min, next ?? amount)));
  };

  const centreValue = tiles[centre] ?? 30;
  const centreText = `${Math.round(centreValue * 100) / 100}x`.replace(
    /\.0+x$/,
    "x",
  );
  const currentMult =
    play?.status === "active" || play?.status === "collected"
      ? (play?.multiplier ?? 0)
      : 0;
  const rolls = play?.rolls ?? [];
  const yardBox =
    "absolute flex flex-col items-center justify-center gap-1 text-center text-white";

  const cabinet = (
    <section className="relative overflow-hidden rounded-[24px] border border-amber-500/30 bg-[radial-gradient(120%_80%_at_50%_0%,#3a2a14_0%,#1c140b_45%,#0b0805_100%)] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      {/* Top bar */}
      <header className="flex items-center justify-between px-3 pt-3">
        <span
          className="flex size-10 items-center justify-center rounded-full border-2 border-amber-600/70 bg-black/40 text-amber-100"
          aria-hidden="true"
        >
          <Settings className="size-5" />
        </span>
        <span className="whitespace-nowrap rounded-full border-2 border-amber-600/70 bg-black/50 px-6 py-1 font-display text-lg font-black tabular-nums text-amber-100">
          {formatINR(profile?.user?.wallet_balance)}
        </span>
        <button
          type="button"
          onClick={() => setBetsOpen(true)}
          className="flex size-10 items-center justify-center rounded-full border-2 border-amber-600/70 bg-black/40 text-amber-100"
          aria-label="My bets"
        >
          <ClipboardList className="size-5" />
        </button>
      </header>
      <div className="grid grid-cols-1 items-center gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(230px,250px)]">
        <div className="flex flex-col items-center">
          {/* Title */}
          <h1 className="relative mb-2 select-none font-['Lilita_One'] text-[clamp(28px,6vw,44px)] leading-none tracking-wide [filter:drop-shadow(0_3px_0_#3b1d06)]">
            <span className="bg-gradient-to-b from-[#fff7c2] via-[#fbbf24] to-[#b45309] bg-clip-text text-transparent">
              LUDO 30X
            </span>
            <span
              className="absolute -top-2 left-[34%] text-[0.42em]"
              aria-hidden="true"
            >
              💣
            </span>
          </h1>
          {/* The board in its gold frame */}
          <div className="relative w-[min(100%,calc(100dvh-250px),600px)] rounded-[22px] bg-[linear-gradient(135deg,#fde68a,#b45309_30%,#fbbf24_55%,#92400e)] p-[1.6%] shadow-[0_18px_40px_rgba(0,0,0,.6)]">
            <div className="relative aspect-square w-full overflow-hidden rounded-[18px]">
              <Board
                path={path}
                bombs={bombs}
                tiles={tiles}
                pos={pos}
                visited={visited}
                reachable={reachable}
                centreText={centreText}
              />
              {/* The four yards' panels, as on the original */}
              <div
                className={yardBox}
                style={{ left: "4%", top: "4%", width: "32%", height: "32%" }}
              >
                <p className="text-[clamp(10px,2.4vw,15px)] font-bold">
                  Round ID
                </p>
                <p className="font-display text-[clamp(10px,2.2vw,14px)] font-black tabular-nums opacity-90">
                  {play?._id
                    ? `#${String(play._id).slice(-6).toUpperCase()}`
                    : "—"}
                </p>
              </div>
              <div
                className={yardBox}
                style={{ right: "4%", top: "4%", width: "32%", height: "32%" }}
              >
                <p className="text-[clamp(10px,2.4vw,15px)] font-bold">
                  Withdrawable
                </p>
                <p className="font-display text-[clamp(14px,3.6vw,24px)] font-black tabular-nums">
                  {formatINR(
                    play?.status === "active" ? (play.win ?? 0) : 0,
                  ).replace(".00", "")}
                </p>
              </div>
              <div
                className={yardBox}
                style={{
                  left: "4%",
                  bottom: "4%",
                  width: "32%",
                  height: "32%",
                }}
              >
                <p className="text-[clamp(10px,2.4vw,15px)] font-bold">
                  Current Multiplier
                </p>
                <p className="flex items-center gap-1 rounded-lg bg-black/25 px-2 py-0.5 font-display text-[clamp(14px,3.6vw,24px)] font-black tabular-nums">
                  <span aria-hidden="true">🪙</span>{" "}
                  {currentMult ? fx(currentMult) : "0"}
                </p>
              </div>
              <div
                className={yardBox}
                style={{
                  right: "4%",
                  bottom: "4%",
                  width: "32%",
                  height: "32%",
                }}
              >
                <p className="text-[clamp(10px,2.4vw,15px)] font-bold">
                  Previous Moves
                </p>
                <div className="flex max-w-full flex-wrap justify-center gap-0.5 px-1">
                  {rolls.slice(-8).map((r, i) => (
                    <span
                      key={i}
                      className={cn(
                        "flex size-[clamp(14px,3.4vw,22px)] items-center justify-center rounded bg-white font-black text-slate-900 text-[clamp(9px,2vw,12px)]",
                        lost &&
                          i === rolls.slice(-8).length - 1 &&
                          "bg-rose-500 text-white",
                      )}
                    >
                      {r.roll}
                    </span>
                  ))}
                </div>
              </div>
              {/* Bomb blast */}
              {boom != null && (
                <div
                  className="pointer-events-none absolute z-30 size-[20%] -translate-x-1/2 -translate-y-1/2"
                  style={pctOf(path[boom])}
                >
                  <svg
                    viewBox="-50 -50 100 100"
                    className="ld-boom h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 12 }, (_, i) => {
                      const a = (i / 12) * Math.PI * 2;
                      return (
                        <path
                          key={i}
                          d={`M0 0 L${Math.cos(a) * 46} ${Math.sin(a) * 46}`}
                          stroke={i % 2 ? "#fde047" : "#f97316"}
                          strokeWidth="6"
                          strokeLinecap="round"
                        />
                      );
                    })}
                    <circle r="26" fill="#f97316" />
                    <circle r="16" fill="#fde047" />
                    <circle r="8" fill="#fff" />
                  </svg>
                </div>
              )}
              {/* Home celebration */}
              {home && (
                <div className="ld-home pointer-events-none absolute left-1/2 top-1/2 z-20 size-[26%] -translate-x-1/2 -translate-y-1/2 rounded-3xl border-4 border-amber-200 shadow-[0_0_40px_12px_rgba(251,191,36,.7)]" />
              )}
              {/* The token */}
              <div
                className="absolute z-20 size-[6.6%] -translate-x-1/2 -translate-y-[62%] transition-[left,top] ease-out"
                style={{
                  ...pctOf(path[Math.min(pos, centre)]),
                  transitionDuration: `${HOP_MS}ms`,
                }}
              >
                <div ref={pawnRef} className="h-full w-full">
                  <Pawn />
                </div>
              </div>
              <ResultPlate result={result} />
            </div>
          </div>
        </div>
        {/* Controls */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-center">
            <p className="text-sm font-semibold text-amber-100/70">
              Bet Amount
            </p>
            <div className="mt-1 flex items-center gap-4">
              <button
                type="button"
                disabled={active}
                onClick={() => nudge(-1)}
                className="flex size-12 items-center justify-center rounded-full border-2 border-amber-600/60 bg-black/50 text-white disabled:opacity-40"
                aria-label="Lower bet"
              >
                <Minus className="size-6" />
              </button>
              <input
                value={amount}
                inputMode="decimal"
                disabled={active}
                onChange={(e) =>
                  setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)
                }
                onBlur={() => setAmount((a) => Math.min(max, Math.max(min, a)))}
                className="w-24 bg-transparent text-center font-display text-2xl font-black text-white outline-none"
                aria-label="Bet amount"
              />
              <button
                type="button"
                disabled={active}
                onClick={() => nudge(1)}
                className="flex size-12 items-center justify-center rounded-full border-2 border-amber-600/60 bg-black/50 text-white disabled:opacity-40"
                aria-label="Raise bet"
              >
                <Plus className="size-6" />
              </button>
            </div>
          </div>
          <div className="flex w-full max-w-[420px] items-center justify-between gap-2 rounded-[999px] bg-[linear-gradient(180deg,#3a3026,#1c160f)] p-2 shadow-[inset_0_2px_0_rgba(255,255,255,.08)]">
            <button
              type="button"
              onClick={() => setBetsOpen(true)}
              className="flex size-[clamp(64px,18vw,84px)] flex-col items-center justify-center rounded-full border-2 border-amber-600/60 bg-black/40 font-display text-sm font-black leading-tight text-amber-50"
            >
              MY
              <span>Bets</span>
            </button>
            <button
              type="button"
              onClick={onDice}
              disabled={rolling || Boolean(step.busy) || !game.config?.enabled}
              className={cn(
                "relative flex size-[clamp(96px,28vw,124px)] items-center justify-center rounded-full border-[6px] border-amber-200/80 bg-[radial-gradient(circle_at_40%_35%,#f0a35b,#b45309_70%,#7c2d12)] shadow-[0_10px_24px_rgba(0,0,0,.6),inset_0_-6px_0_rgba(0,0,0,.25)] transition active:scale-95 disabled:opacity-80",
                !active && !rolling && "ld-pulse",
              )}
              aria-label={active ? "Roll the dice" : "Bet and roll"}
            >
              <span className="[perspective:400px]">
                <Cube size={50} cubeRef={cubeRef} />
              </span>
              {!active && (
                <span className="absolute -bottom-1 rounded-full bg-black/70 px-2 text-[10px] font-black uppercase tracking-wider text-amber-100">
                  Bet & roll
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={cashOut}
              disabled={
                !play?.can_collect ||
                rolling ||
                Boolean(step.busy) ||
                play?.status !== "active"
              }
              className="flex size-[clamp(64px,18vw,84px)] flex-col items-center justify-center rounded-full border-2 border-emerald-400/70 bg-gradient-to-b from-emerald-500 to-emerald-800 font-display text-xs font-black leading-tight text-white disabled:border-amber-600/40 disabled:from-[#3f3a33] disabled:to-[#26221d] disabled:text-white/40"
            >
              CASH
              <span>OUT</span>
              {play?.status === "active" && play?.can_collect && (
                <span className="text-[10px] tabular-nums">
                  {formatINR(play.win ?? 0).replace(".00", "")}
                </span>
              )}
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-amber-100/80">
            Auto Roll
            <button
              type="button"
              onClick={() => setAuto((a) => !a)}
              disabled={play?.status !== "active" && !auto}
              className={cn(
                "relative h-6 w-11 rounded-full transition disabled:opacity-40",
                auto ? "bg-emerald-500" : "bg-white/20",
              )}
              aria-pressed={auto}
              aria-label="Auto roll"
            >
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-white transition-all",
                  auto ? "left-[22px]" : "left-0.5",
                )}
              />
            </button>
          </label>
          <p className="max-w-[360px] text-center text-[11px] leading-snug text-amber-100/60">
            {rolling
              ? "Rolling…"
              : active
                ? `Next roll can reach up to ${fx(Math.max(0, ...[...reachable].map((p) => tiles[p] ?? 0)))}. Bombs end the round.`
                : `Tap the dice: your bet buys the first roll. Reach the centre for ${centreText}.`}
          </p>
        </div>
      </div>
      <Dialog open={bets} onOpenChange={setBetsOpen}>
        <DialogContent className="max-w-[calc(100vw-24px)] sm:max-w-md">
          <DialogTitle>My bets</DialogTitle>
          <DialogDescription className="sr-only">
            Your last Ludo 30x games
          </DialogDescription>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No games yet.</p>
          ) : (
            <div className="max-h-[60dvh] space-y-1 overflow-y-auto text-xs">
              {history.map((row) => (
                <div
                  key={row._id}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-md bg-secondary/40 px-3 py-1.5"
                >
                  <span className="truncate text-muted-foreground">
                    {row.result?.bombed
                      ? `bomb on tile ${row.result.bombed}`
                      : row.result?.pos === centre
                        ? "home 30x"
                        : `tile ${row.result?.pos ?? 0}`}{" "}
                    · {row.result?.rolls?.length ?? 0} rolls
                  </span>
                  <span className="tabular-nums">{formatINR(row.amount)}</span>
                  <span
                    className={cn(
                      "w-20 text-right font-semibold tabular-nums",
                      row.payout > row.amount
                        ? "text-success"
                        : row.payout > 0
                          ? "text-amber-300"
                          : "text-muted-foreground",
                    )}
                  >
                    {row.payout > 0 ? formatINR(row.payout) : "Lost"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <style>{`
        @keyframes ld-boom-kf { 0% { transform: scale(.1); opacity: 1 } 50% { transform: scale(1.15); opacity: 1 } 100% { transform: scale(1.4); opacity: 0 } }
        .ld-boom { animation: ld-boom-kf .9s ease-out forwards; }
        @keyframes ld-home-kf { 0%,100% { opacity: .35 } 50% { opacity: 1 } }
        .ld-home { animation: ld-home-kf .7s ease-in-out 5; }
        @keyframes ld-pulse-kf { 0%,100% { box-shadow: 0 10px 24px rgba(0,0,0,.6), 0 0 0 0 rgba(251,191,36,.6) } 50% { box-shadow: 0 10px 24px rgba(0,0,0,.6), 0 0 0 12px rgba(251,191,36,0) } }
        .ld-pulse { animation: ld-pulse-kf 1.6s ease-out infinite; }
      `}</style>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) =>
        `${row.result?.bombed ? `bomb on tile ${row.result.bombed}` : row.result?.pos === centre ? "home 30x" : `tile ${row.result?.pos ?? 0}`} · ${row.result?.rolls?.length ?? 0} rolls`
      }
      rules={
        <p>
          Set your bet and tap the dice: the bet buys the first roll and your
          blue token moves that many tiles from Start round the board. After
          each roll, roll again or cash out the multiplier on the tile your
          token stands on. Land on a bomb and the round is over and the bet
          lost. Any roll that reaches the centre takes you home for {centreText}
          , paid at once. Every tile&apos;s multiplier is set so each roll is
          fair: wherever you stop, the game returns{" "}
          {Math.round((game.config?.rtp ?? 0.93) * 100)}% on average. Auto Roll
          keeps rolling until you switch it off, cash out, or the round ends.
        </p>
      }
    />
  );
}
