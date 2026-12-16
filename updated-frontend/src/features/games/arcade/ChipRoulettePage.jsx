import { useEffect, useMemo, useRef, useState } from "react";
import { Eraser, Repeat2, RotateCw, Undo2 } from "lucide-react";
import { useParams } from "react-router-dom";

import { useArcade } from "@/features/games/arcade/shared";
import {
  GamePage,
  ResultPlate,
  TopStrip,
  floor2,
  sleep,
  useFlash,
} from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { Chip } from "@/features/games/tables/Chips";
import { cn, formatINR } from "@/lib/utils";

const FILL = { red: "#d7192a", black: "#151515", green: "#0f8a3c" };
const CHIPS = {
  miniroulette: [10, 20, 50, 100, 500],
  flashroulette: [20, 50, 100, 500, 1000],
};
const setKey = (list) => `n-${[...list].sort((a, b) => a - b).join(".")}`;

const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
};
const pocket = (r0, r1, a0, a1) => {
  const [x0, y0] = polar(r1, a0);
  const [x1, y1] = polar(r1, a1);
  const [x2, y2] = polar(r0, a1);
  const [x3, y3] = polar(r0, a0);
  return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3} Z`;
};

// Mini table: evens on top, odds below. Chip spots (numbers, x %, y % of the
// number grid) for splits between neighbours and corners where four meet.
const MINI_ROWS = [
  [2, 4, 6, 8, 10, 12],
  [1, 3, 5, 7, 9, 11],
];
const MINI_SPOTS = MINI_ROWS[0].flatMap((top, i) => {
  const x = ((i + 0.5) / 6) * 100;
  const xe = ((i + 1) / 6) * 100;
  const out = [[[top, MINI_ROWS[1][i]], x, 50]];
  if (i < 5)
    out.push(
      [[top, MINI_ROWS[0][i + 1]], xe, 25],
      [[MINI_ROWS[1][i], MINI_ROWS[1][i + 1]], xe, 75],
      [
        [top, MINI_ROWS[0][i + 1], MINI_ROWS[1][i], MINI_ROWS[1][i + 1]],
        xe,
        50,
      ],
    );
  return out;
});
// Flash table: columns are streets (1-2-3 bottom to top), the top row is 3 6 9 12.
const at = (c, r) => c * 3 + r + 1;
const fx = (c) => ((c + 0.5) / 4) * 100;
const fy = (r) => ((2 - r + 0.5) / 3) * 100;
const FLASH_SPOTS = [0, 1, 2, 3].flatMap((c) => [
  ...[0, 1, 2].flatMap((r) => [
    ...(r < 2
      ? [[[at(c, r), at(c, r + 1)], fx(c), (fy(r) + fy(r + 1)) / 2]]
      : []),
    ...(c < 3
      ? [[[at(c, r), at(c + 1, r)], (fx(c) + fx(c + 1)) / 2, fy(r)]]
      : []),
    ...(r < 2 && c < 3
      ? [
          [
            [at(c, r), at(c, r + 1), at(c + 1, r), at(c + 1, r + 1)],
            (fx(c) + fx(c + 1)) / 2,
            (fy(r) + fy(r + 1)) / 2,
          ],
        ]
      : []),
  ]),
  // A street of three: the bottom edge of its column.
  [[at(c, 0), at(c, 1), at(c, 2)], fx(c), 99],
]);

/** Mini Roulette's flat wheel: big red and black segments, a white hub with a spinner. */
function MiniWheel({ order, colours, wheelRef, ballRef, ballInRef, landed }) {
  const step = 360 / order.length;
  return (
    <div className="relative aspect-square w-full">
      <div className="absolute inset-0 rounded-full bg-[#0b5a28] shadow-[inset_0_0_30px_rgba(0,0,0,.55),0_10px_24px_rgba(0,0,0,.45)]" />
      <div ref={wheelRef} className="absolute inset-[5%] will-change-transform">
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          {order.map((num, i) => {
            const a0 = i * step - step / 2;
            const [tx, ty] = polar(78, i * step);
            return (
              <g key={num}>
                <path
                  d={pocket(44, 100, a0, a0 + step)}
                  fill={FILL[colours[num]]}
                />
                <path
                  d={pocket(44, 66, a0, a0 + step)}
                  fill="#000"
                  opacity=".18"
                />
                {landed === num && (
                  <path
                    d={pocket(44, 100, a0, a0 + step)}
                    fill="#fff"
                    opacity=".35"
                    className="ew-breathe"
                  />
                )}
                <text
                  x={tx}
                  y={ty}
                  transform={`rotate(${i * step} ${tx} ${ty})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="Outfit"
                  fontWeight="800"
                  fontSize="17"
                  fill="#fff"
                >
                  {num}
                </text>
              </g>
            );
          })}
          <circle
            cx="100"
            cy="100"
            r="44"
            fill="#d9c9cf"
            stroke="#8b7a80"
            strokeWidth="3"
          />
          <circle cx="100" cy="100" r="36" fill="#eee4e7" />
          {[0, 90, 180, 270].map((d) => {
            const [x, y] = polar(16, d);
            return (
              <g key={d}>
                <line
                  x1="100"
                  y1="100"
                  x2={x}
                  y2={y}
                  stroke="#111"
                  strokeWidth="4"
                />
                <circle cx={x} cy={y} r="5" fill="#111" />
              </g>
            );
          })}
          <circle cx="100" cy="100" r="8" fill="#111" />
        </svg>
      </div>
      {/* The ball runs round the rim, then drops onto the numbers */}
      <div
        ref={ballRef}
        className="pointer-events-none absolute inset-0 will-change-transform"
      >
        <div
          ref={ballInRef}
          className="absolute left-1/2 top-[1.5%] size-[5.5%] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#d1d5db_60%,#9ca3af)] shadow-[0_2px_3px_rgba(0,0,0,.6)]"
        />
      </div>
      <div className="absolute left-1/2 top-[-1%] h-0 w-0 -translate-x-1/2 border-x-[9px] border-t-[16px] border-x-transparent border-t-amber-300 drop-shadow-[0_2px_2px_rgba(0,0,0,.6)]" />
    </div>
  );
}

/** Flash Roulette's casino wheel: wooden bowl, chrome ring, pockets and a turret; the ball drops in. */
function FlashWheel({ order, colours, wheelRef, ballRef, ballInRef, landed }) {
  const step = 360 / order.length;
  return (
    <div className="relative aspect-square w-full">
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="fr-wood" cx=".5" cy=".5" r=".5">
            <stop offset=".82" stopColor="#8a4b1c" />
            <stop offset="1" stopColor="#3b1a06" />
          </radialGradient>
          <linearGradient id="fr-chrome" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f8fafc" />
            <stop offset=".5" stopColor="#8a96a8" />
            <stop offset="1" stopColor="#e2e8f0" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="99" fill="url(#fr-wood)" />
        <circle cx="100" cy="100" r="88" fill="url(#fr-chrome)" />
        <circle cx="100" cy="100" r="82" fill="#26282c" />
        {Array.from({ length: 8 }, (_, i) => {
          const [x, y] = polar(85, i * 45 + 22);
          return (
            <path
              key={i}
              d={`M${x - 3} ${y} l3 -3 l3 3 l-3 3 Z`}
              fill="#cbd5e1"
            />
          );
        })}
      </svg>
      <div
        ref={wheelRef}
        className="absolute inset-[10%] will-change-transform"
      >
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          {order.map((num, i) => {
            const a0 = i * step - step / 2;
            const [tx, ty] = polar(84, i * step);
            return (
              <g key={num}>
                <path
                  d={pocket(52, 100, a0, a0 + step)}
                  fill={FILL[colours[num]]}
                  stroke="#cfd6df"
                  strokeWidth="1.4"
                />
                <path
                  d={pocket(52, 70, a0, a0 + step)}
                  fill="#000"
                  opacity=".25"
                />
                {landed === num && (
                  <path
                    d={pocket(52, 100, a0, a0 + step)}
                    fill="#fff"
                    opacity=".35"
                    className="ew-breathe"
                  />
                )}
                <text
                  x={tx}
                  y={ty}
                  transform={`rotate(${i * step} ${tx} ${ty})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="Georgia, serif"
                  fontWeight="900"
                  fontSize="19"
                  fill="#fff"
                >
                  {num}
                </text>
              </g>
            );
          })}
          <circle cx="100" cy="100" r="52" fill="url(#fr-chrome)" />
          <circle cx="100" cy="100" r="42" fill="#9aa3ae" />
          {[0, 90, 180, 270].map((d) => {
            const [x, y] = polar(30, d);
            return (
              <path
                key={d}
                d={`M100 100 L${x} ${y}`}
                stroke="#e5e7eb"
                strokeWidth="6"
                strokeLinecap="round"
              />
            );
          })}
          <circle
            cx="100"
            cy="100"
            r="11"
            fill="#e5e7eb"
            stroke="#64748b"
            strokeWidth="2"
          />
        </svg>
      </div>
      <div
        ref={ballRef}
        className="pointer-events-none absolute inset-0 will-change-transform"
      >
        <div
          ref={ballInRef}
          className="absolute left-1/2 top-[6.5%] size-[5%] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#d1d5db_60%,#9ca3af)] shadow-[0_2px_3px_rgba(0,0,0,.6)]"
        />
      </div>
      <div className="absolute left-1/2 top-[1%] h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[12px] border-x-transparent border-t-amber-300 drop-shadow" />
    </div>
  );
}

// Mini Roulette and Flash Roulette: single-player roulettes laid out as on
// the originals. Pick a chip, place it on the table, then spin.
export default function ChipRoulettePage({ gameKey: fixed }) {
  const params = useParams();
  const key = fixed ?? params.game;
  const mini = key === "miniroulette";
  const game = useArcade(key);
  const instant = useInstant(game);
  const chips = CHIPS[key] ?? CHIPS.miniroulette;
  const [chip, setChip] = useState(chips[0]);
  const [stakes, setStakes] = useState({});
  const [moves, setMoves] = useState([]);
  const [last, setLast] = useState(null);
  const [landed, setLanded] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2600);
  const wheelRef = useRef(null);
  const ballRef = useRef(null);
  const ballInRef = useRef(null);
  const angle = useRef(0);
  const info = game.config?.info;
  const choices = useMemo(() => game.config?.choices ?? [], [game.config]);
  const order = info?.order ?? [];
  const colours = info?.colours ?? {};
  const byKey = useMemo(
    () => Object.fromEntries(choices.map((c) => [c.key, c])),
    [choices],
  );
  const total = Object.values(stakes).reduce((s, v) => s + v, 0);
  const max = game.config?.max_bet ?? 20000;

  useEffect(() => {
    if (game.config) setChip((c) => Math.max(c, game.config.min_bet));
  }, [game.config]);

  const place = (k) => {
    if (spinning || !byKey[k]) return;
    sfx.chip();
    setStakes((s) => ({ ...s, [k]: Math.min(max, (s[k] ?? 0) + chip) }));
    setMoves((m) => [...m, [k, chip]]);
    setLanded(null);
  };
  const undo = () => {
    const lastMove = moves.at(-1);
    if (!lastMove || spinning) return;
    setMoves((m) => m.slice(0, -1));
    setStakes((s) => {
      const next = { ...s, [lastMove[0]]: (s[lastMove[0]] ?? 0) - lastMove[1] };
      if (next[lastMove[0]] <= 0) delete next[lastMove[0]];
      return next;
    });
  };

  const spin = async () => {
    if (spinning || instant.busy || !total) return;
    const bets = Object.entries(stakes).map(([choice, amount]) => ({
      choice,
      amount,
    }));
    const data = await instant.play({ bets });
    if (!data) return;
    setLast({ stakes, moves });
    setSpinning(true);
    setLanded(null);
    const n = order.length;
    const step = 360 / n;
    const index = order.indexOf(data.draw.number);
    const whir = loops.whir();
    // The wheel turns clockwise and stops with the pocket under the pointer.
    const from = angle.current;
    const to = from + 360 * 5 + ((((-index * step - from) % 360) + 360) % 360);
    const T = mini ? 4600 : 5400;
    const a = wheelRef.current?.animate(
      [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }],
      { duration: T, easing: "cubic-bezier(.15,.55,.2,1)", fill: "forwards" },
    );
    // The ball runs the other way round the rim, then hops down into the pocket at the pointer.
    const drop = mini ? 190 : 150;
    ballRef.current?.animate(
      [{ transform: "rotate(0deg)" }, { transform: `rotate(${-360 * 6}deg)` }],
      { duration: T, easing: "cubic-bezier(.2,.55,.25,1)", fill: "forwards" },
    );
    ballInRef.current?.animate(
      [
        { transform: "translate(-50%, 0)" },
        { transform: "translate(-50%, 0)", offset: 0.62 },
        {
          transform: `translate(-50%, ${drop}%)`,
          offset: 0.78,
          easing: "cubic-bezier(.3,1.6,.5,1)",
        },
        { transform: `translate(-50%, ${drop - 40}%)`, offset: 0.86 },
        { transform: `translate(-50%, ${drop + 5}%)` },
      ],
      { duration: T, fill: "forwards" },
    );
    const ticks = setInterval(() => sfx.wheelTick(), 120);
    setTimeout(() => clearInterval(ticks), T * 0.8);
    await (a?.finished.catch(() => {}) ?? sleep(T));
    whir.stop?.(0.3);
    angle.current = to % 360;
    sfx.ball();
    const num = data.draw.number;
    setLanded(num);
    setSpinning(false);
    voice.call(`${num}${colours[num] && num !== 0 ? `, ${colours[num]}` : ""}`);
    setHistory((h) => [num, ...h].slice(0, 14));
    const m = data.payout / data.stake;
    showResult({
      win: m > 1 ? data.payout : 0,
      multiplier: m,
      label:
        data.payout > 0 ? `${formatINR(data.payout)} back` : `${num} · no win`,
    });
    instant.shown();
    setStakes({});
    setMoves([]);
  };

  const wins = (k) =>
    landed != null && !spinning && byKey[k]?.numbers?.includes(landed);
  const chipMark = (k) =>
    stakes[k] ? (
      <span className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-dashed border-white bg-amber-500 text-[9px] font-black text-white shadow-lg">
        {stakes[k] >= 1000 ? `${stakes[k] / 1000}K` : stakes[k]}
      </span>
    ) : null;
  const cell = (k, body, className, style) => (
    <button
      key={k}
      type="button"
      disabled={spinning || !byKey[k]}
      onClick={() => place(k)}
      title={
        byKey[k]
          ? `${byKey[k].label} · x${floor2(byKey[k].odds).toFixed(2)}`
          : undefined
      }
      className={cn(
        "relative flex items-center justify-center transition enabled:hover:brightness-125",
        wins(k) && "z-10 ring-4 ring-inset ring-amber-300",
        className,
      )}
      style={style}
    >
      {body}
      {chipMark(k)}
    </button>
  );

  // A chip spot on a line between numbers (split) or where four meet (corner): x, y in % of the number grid.
  const spot = (numbers, x, y) => {
    const k = setKey(numbers);
    if (!byKey[k]) return null;
    return (
      <button
        key={k}
        type="button"
        disabled={spinning}
        onClick={() => place(k)}
        title={`${numbers.join("/")} · x${floor2(byKey[k].odds).toFixed(2)}`}
        aria-label={`Bet ${numbers.join(", ")}`}
        className={cn(
          "absolute z-10 size-[clamp(18px,4.4vw,26px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/0 transition hover:border-white/80 hover:bg-white/25",
          wins(k) && "bg-amber-300/70",
        )}
        style={{ left: `${x}%`, top: `${y}%` }}
      >
        {chipMark(k)}
      </button>
    );
  };
  const miniSpots = MINI_SPOTS.map(([nums, x, y]) => spot(nums, x, y));

  // Mini: two rows of numbered discs (evens on top) and the outside row.
  const miniBoard = (
    <div className="overflow-hidden rounded-xl border-2 border-white/60">
      <div className="relative">
        {miniSpots}
        {MINI_ROWS.map((row) => (
          <div
            key={row[0]}
            className="grid grid-cols-6 border-b border-white/40"
          >
            {row.map((n) =>
              cell(
                setKey([n]),
                <span
                  className="flex aspect-square w-[78%] max-w-[52px] items-center justify-center rounded-full font-display text-[clamp(15px,3.6vw,21px)] font-black text-white shadow-[inset_0_-3px_0_rgba(0,0,0,.35),0_2px_4px_rgba(0,0,0,.4)]"
                  style={{ background: FILL[colours[n]] }}
                >
                  {n}
                </span>,
                "h-[clamp(48px,11vw,64px)] border-r border-white/40 last:border-r-0",
              ),
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-6">
        {[
          [
            "low",
            <span key="l" className="text-xs font-bold text-white/80">
              1-6
            </span>,
          ],
          [
            "even",
            <span
              key="e"
              className="font-display text-[clamp(14px,3.6vw,22px)] font-semibold text-white/85"
            >
              Even
            </span>,
          ],
          [
            "black",
            <span
              key="b"
              className="size-8 rounded-full bg-[#151515] shadow-[inset_0_-3px_0_rgba(255,255,255,.12)]"
            />,
          ],
          [
            "red",
            <span
              key="r"
              className="size-8 rounded-full bg-[#d7192a] shadow-[inset_0_-3px_0_rgba(0,0,0,.3)]"
            />,
          ],
          [
            "odd",
            <span
              key="o"
              className="font-display text-[clamp(14px,3.6vw,22px)] font-semibold text-white/85"
            >
              Odd
            </span>,
          ],
          [
            "high",
            <span key="h" className="text-xs font-bold text-white/80">
              7-12
            </span>,
          ],
        ].map(([k, body]) =>
          cell(
            k,
            body,
            "h-[clamp(46px,10vw,58px)] border-r border-white/40 last:border-r-0",
          ),
        )}
      </div>
    </div>
  );

  // Flash: three rows (3 6 9 12 / 2 5 8 11 / 1 4 7 10), six lines and "2 to 1" on the right, then Even, Red, Black, Odd and 0.
  const rows = [
    [3, 6, 9, 12],
    [2, 5, 8, 11],
    [1, 4, 7, 10],
  ];
  const sixes = [
    setKey([1, 2, 3, 4, 5, 6]),
    setKey([4, 5, 6, 7, 8, 9]),
    setKey([7, 8, 9, 10, 11, 12]),
  ];
  const flashSpots = FLASH_SPOTS.map(([nums, x, y]) => spot(nums, x, y));

  const flashBoard = (
    <div className="overflow-hidden rounded-lg border-2 border-white/70 bg-white/70">
      <div className="relative grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.05fr)_minmax(0,1.05fr)] gap-[2px]">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-10 [&>button]:pointer-events-auto"
          style={{ width: `${(4 / 6.1) * 100}%` }}
        >
          {flashSpots}
        </div>
        {rows.map((row, r) => [
          ...row.map((n) =>
            cell(
              setKey([n]),
              <span className="font-['Georgia'] text-[clamp(17px,4.4vw,26px)] font-black text-white">
                {n}
              </span>,
              "h-[clamp(44px,10vw,58px)]",
              { background: FILL[colours[n]] },
            ),
          ),
          cell(
            sixes[r],
            <span className="font-['Georgia'] text-[clamp(12px,3vw,16px)] font-bold text-white">
              {["1-6", "4-9", "7-12"][r]}
            </span>,
            "h-[clamp(44px,10vw,58px)] bg-[#0f7a35]",
          ),
          cell(
            setKey(rows[r]),
            <span className="font-['Georgia'] text-[clamp(12px,3vw,16px)] font-bold text-white">
              2to1
            </span>,
            "h-[clamp(44px,10vw,58px)] bg-[#0f7a35]",
          ),
        ])}
      </div>
      <div className="mt-[2px] grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,2.1fr)] gap-[2px]">
        {cell(
          "even",
          <span className="font-['Georgia'] text-[clamp(11px,2.8vw,14px)] font-bold text-white">
            EVEN
          </span>,
          "h-[clamp(40px,9vw,50px)] bg-[#0f7a35]",
        )}
        {cell(
          "red",
          <span className="size-4 rotate-45 bg-[#d7192a]" />,
          "h-[clamp(40px,9vw,50px)] bg-[#0f7a35]",
        )}
        {cell(
          "black",
          <span className="size-4 rotate-45 bg-[#151515]" />,
          "h-[clamp(40px,9vw,50px)] bg-[#0f7a35]",
        )}
        {cell(
          "odd",
          <span className="font-['Georgia'] text-[clamp(11px,2.8vw,14px)] font-bold text-white">
            ODD
          </span>,
          "h-[clamp(40px,9vw,50px)] bg-[#0f7a35]",
        )}
        {cell(
          setKey([0]),
          <span className="font-['Georgia'] text-[clamp(17px,4.4vw,26px)] font-black text-white">
            0
          </span>,
          "h-[clamp(40px,9vw,50px)] bg-[#0f8a3c]",
        )}
      </div>
    </div>
  );

  const odds = (k) => floor2(byKey[k]?.odds ?? 0).toFixed(2);
  const cabinet = (
    <section
      className={cn(
        // overflow-clip (not hidden) lets the chip bar stick to the screen on phones.
        "relative overflow-clip rounded-[22px] border-4 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]",
        mini
          ? "border-[#0b4d23] bg-[#1b7a3a]"
          : "border-[#063d1c] bg-[radial-gradient(110%_70%_at_50%_20%,#25a050,#137a36_55%,#0b5a27)]",
      )}
    >
      <div className="relative">
        <TopStrip>
          <span
            className={cn(
              "font-black leading-none text-white",
              mini
                ? "font-display text-[clamp(16px,4vw,26px)]"
                : "font-['Lilita_One'] text-[clamp(16px,4vw,26px)] italic [text-shadow:0_2px_0_#7f1d1d]",
            )}
          >
            {mini ? (
              "MINI ROULETTE"
            ) : (
              <>
                Flash <span className="text-rose-400">ROULETTE</span>
              </>
            )}
          </span>
        </TopStrip>
        <div className="grid grid-cols-1 items-center gap-3 px-3 pb-4 pt-2 sm:px-5 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="flex flex-col items-center gap-2">
            <div className="relative w-[min(72vw,34dvh,360px)] md:w-[min(100%,54dvh,400px)]">
              {mini ? (
                <MiniWheel
                  order={order}
                  colours={colours}
                  wheelRef={wheelRef}
                  ballRef={ballRef}
                  ballInRef={ballInRef}
                  landed={spinning ? null : landed}
                />
              ) : (
                <FlashWheel
                  order={order}
                  colours={colours}
                  wheelRef={wheelRef}
                  ballRef={ballRef}
                  ballInRef={ballInRef}
                  landed={spinning ? null : landed}
                />
              )}
              <ResultPlate result={result} />
            </div>
            <div className="flex h-7 max-w-full items-center gap-1 overflow-hidden">
              {history.map((n, i) => (
                <span
                  key={history.length - i}
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white",
                    i === 0 && "ring-2 ring-amber-300",
                  )}
                  style={{ background: FILL[colours[n]] }}
                >
                  {n}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold text-white/85">
              <span>
                Bet:{" "}
                <span className="tabular-nums">
                  {formatINR(total).replace(".00", "")}
                </span>
              </span>
              <span className="text-[11px] text-white/70">
                Number x{odds(setKey([1]))} · split x
                {odds(mini ? setKey([1, 2]) : setKey([1, 2]))} · corner x
                {odds(mini ? setKey([1, 2, 3, 4]) : setKey([1, 2, 4, 5]))} ·{" "}
                {mini
                  ? `others x${odds("even")}`
                  : `2to1 x${odds(setKey(rows[0]))} · six line x${odds(sixes[0])} · Red x${odds("red")}`}
              </span>
            </div>
            {mini ? miniBoard : flashBoard}
            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={spinning || !moves.length}
                onClick={undo}
                className="flex items-center gap-1 rounded-full border border-white/30 bg-black/20 px-3 py-1 text-xs font-bold text-white disabled:opacity-40"
              >
                <Undo2 className="size-3.5" /> Back
              </button>
              <button
                type="button"
                disabled={spinning || !last || total > 0}
                onClick={() =>
                  last &&
                  (sfx.chip(), setStakes(last.stakes), setMoves(last.moves))
                }
                className="flex items-center gap-1 rounded-full border border-white/30 bg-black/20 px-3 py-1 text-xs font-bold text-white disabled:opacity-40"
              >
                <Repeat2 className="size-3.5" /> Repeat
              </button>
              <button
                type="button"
                disabled={spinning || !total}
                onClick={() => (sfx.click(), setStakes({}), setMoves([]))}
                className="flex items-center gap-1 rounded-full border border-white/30 bg-black/20 px-3 py-1 text-xs font-bold text-white disabled:opacity-40"
              >
                <Eraser className="size-3.5" /> Clear
              </button>
            </div>
            {/* Chips and Spin: pinned to the bottom of the screen on phones while the board scrolls. */}
            <div className="sticky bottom-2 z-20 flex items-center gap-2 rounded-2xl bg-black/70 p-2 shadow-[0_-6px_20px_rgba(0,0,0,.35)] backdrop-blur md:static md:bg-black/25 md:shadow-none">
              <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-x-auto">
                {chips.map((c) => (
                  <Chip
                    key={c}
                    value={c}
                    size={42}
                    selected={chip === c}
                    disabled={spinning}
                    onClick={() => (sfx.chip(), setChip(c))}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={spin}
                disabled={
                  spinning || instant.busy || !total || !game.config?.enabled
                }
                className="ga-btn-3d flex size-16 shrink-0 items-center justify-center rounded-full border-4 border-emerald-200/70 bg-gradient-to-b from-emerald-500 to-emerald-800 text-white disabled:opacity-50"
                aria-label="Spin"
              >
                <RotateCw
                  className={cn("size-7", spinning && "animate-spin")}
                />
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
      describe={(row) =>
        `${row.result?.draw?.number ?? "?"} · ${(row.params?.bets ?? []).length} bet${(row.params?.bets ?? []).length === 1 ? "" : "s"}`
      }
      rules={
        mini ? (
          <p>
            Just like classic roulette, on a wheel of 12 numbers (1 to 12), half
            red and half black. Select a chip and place it on a number, 1-6 or
            7-12, Even or Odd, or Red or Black, then press spin. A number pays x
            {odds(setKey([1]))}; the others pay x{odds("even")}. Every bet
            returns {Math.round((game.config?.rtp ?? 0.93) * 100)}% on average.
          </p>
        ) : (
          <p>
            A roulette wheel of 13 slots, 0 to 12; the ball lands in one of
            them. Place chips on a number, a six line (1-6, 4-9, 7-12), a row (2
            to 1), Even / Odd or Red / Black, then spin. A number pays x
            {odds(setKey([1]))}, a row x{odds(setKey(rows[0]))}, a six line x
            {odds(sixes[0])} and the outside bets x{odds("red")}; 0 loses every
            outside bet.
          </p>
        )
      }
    />
  );
}
