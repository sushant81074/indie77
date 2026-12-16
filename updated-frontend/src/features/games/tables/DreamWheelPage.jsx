import { useMemo } from "react";

import { useFlash } from "@/features/games/art/kit";
import { voice } from "@/features/games/art/voice";
import { useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { BetSpot, RoundShell, SegmentWheel, useWheelSpin } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
// Reveal timeline (ms after the round settles): boost, main wheel, bonus wheels.
const BOOST_MS = 1600;
const MAIN = { delay: BOOST_MS, spin: 4300 };
const ONE = { delay: 6600, spin: 3000 };
const TWO = { delay: 10600, spin: 3000 };

export function Sweet({ kind, size = 40 }) {
  const s = size;
  if (kind === "lolly")
    return (
      <g transform={`scale(${s / 40})`}>
        <rect x="-1.5" y="4" width="3" height="18" rx="1.5" fill="#f8fafc" />
        <circle r="13" fill="#f472b6" stroke="#831843" strokeWidth="1.5" />
        <path d="M0 0 m-9 0 a9 9 0 1 0 18 0 a6 6 0 1 0 -12 0 a3 3 0 1 0 6 0" stroke="#fff" strokeWidth="2.4" fill="none" />
      </g>
    );
  if (kind === "donut")
    return (
      <g transform={`scale(${s / 40})`}>
        <circle r="14" fill="#d97706" stroke="#78350f" strokeWidth="1.5" />
        <path d="M-12 -4 Q-6 -14 4 -13 Q13 -10 13 0 Q12 8 4 11 Q-8 13 -12 4 Z" fill="#c084fc" />
        <circle r="5" fill="#1e1b4b" stroke="#78350f" />
        {[[-7, -7], [6, -8], [8, 4], [-8, 5], [0, 9]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="4" height="1.6" rx=".8" fill={["#fde047", "#4ade80", "#60a5fa", "#fff", "#f87171"][i]} transform={`rotate(${i * 50} ${x} ${y})`} />
        ))}
      </g>
    );
  if (kind === "cupcake")
    return (
      <g transform={`scale(${s / 40})`}>
        <path d="M-11 2 L-8 16 L8 16 L11 2 Z" fill="#38bdf8" stroke="#075985" strokeWidth="1.5" />
        <path d="M-6 3 L-5 16 M0 3 L0 16 M6 3 L5 16" stroke="#075985" strokeWidth="1" />
        <path d="M-13 3 Q-14 -6 -6 -8 Q-4 -16 4 -13 Q12 -12 12 -4 Q15 1 13 3 Z" fill="#fbcfe8" stroke="#9d174d" strokeWidth="1.5" />
        <circle cx="1" cy="-15" r="3.5" fill="#dc2626" />
      </g>
    );
  if (kind === "star")
    return (
      <g transform={`scale(${s / 40})`}>
        <path d="M-17 -3 L-12 0 L-17 3 Z M17 -3 L12 0 L17 3 Z" fill="#fde047" stroke="#a16207" />
        <path d="M0 -14 L4 -5 L14 -5 L6 1 L9 11 L0 5 L-9 11 L-6 1 L-14 -5 L-4 -5 Z" fill="#facc15" stroke="#a16207" strokeWidth="1.5" />
        <circle cx="-2" cy="-4" r="2" fill="#fff" opacity=".8" />
      </g>
    );
  return (
    <g transform={`scale(${s / 40})`}>
      <path d="M-16 6 A16 16 0 0 1 16 6" stroke="#ef4444" strokeWidth="3.5" fill="none" />
      <path d="M-12.5 6 A12.5 12.5 0 0 1 12.5 6" stroke="#facc15" strokeWidth="3.5" fill="none" />
      <path d="M-9 6 A9 9 0 0 1 9 6" stroke="#22c55e" strokeWidth="3.5" fill="none" />
      <path d="M-5.5 6 A5.5 5.5 0 0 1 5.5 6" stroke="#3b82f6" strokeWidth="3.5" fill="none" />
      <text y="17" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" stroke="#581c87" strokeWidth="2" style={{ paintOrder: "stroke" }}>
        BONUS
      </text>
    </g>
  );
}

const SYMBOLS = {
  lolly: { name: "Lollipop", fill: ["#fbcfe8", "#be185d"], tone: "from-pink-400 to-pink-700" },
  donut: { name: "Donut", fill: ["#fde68a", "#b45309"], tone: "from-amber-400 to-amber-700" },
  cupcake: { name: "Cupcake", fill: ["#bae6fd", "#0369a1"], tone: "from-sky-400 to-sky-700" },
  star: { name: "Star Candy", fill: ["#fef08a", "#a16207"], tone: "from-yellow-300 to-yellow-600 !text-yellow-950" },
  bonus: { name: "Bonus", fill: ["#e9d5ff", "#6b21a8"], tone: "from-fuchsia-500 to-purple-800" },
};
const BONUS_FILLS = [
  ["#c4b5fd", "#4c1d95"],
  ["#a5f3fc", "#155e75"],
  ["#fbcfe8", "#9d174d"],
];

// Dream Wheel: a shared round on a wheel of four sweets and Bonus. When
// betting closes one sweet is boosted (its win multiplied x2 to x10). Bonus
// opens a 30-sector bonus wheel, whose Bonus sectors open a second one
// paying x10 to x100.
export default function DreamWheelPage() {
  const [result, showResult] = useFlash(2800);
  const v = useRoundView("dreamwheel", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const bets = useChipBets(v, CHIPS);
  const info = v.t.config?.info;
  const order = useMemo(() => info?.order ?? [], [info]);
  const one = useMemo(() => info?.bonus_one ?? [], [info]);
  const two = useMemo(() => info?.bonus_two ?? [], [info]);
  const unit = (v.odds.bonus ?? 10) / (info?.bonus_unit ?? 10);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const since = v.sinceSettle ?? Infinity;
  const main = useWheelSpin(v, { count: Math.max(1, order.length), indexOf: (r) => r.segment, delayMs: MAIN.delay, spinMs: MAIN.spin, onLand: (r) => voice.call(r.symbol === "bonus" ? "Bonus!" : SYMBOLS[r.symbol].name) });
  const bonusView = { round: res?.bonus ? v.round : null, sinceSettle: v.sinceSettle };
  const first = useWheelSpin(bonusView, { count: Math.max(1, one.length), indexOf: (r) => r.bonus.one, delayMs: ONE.delay, spinMs: ONE.spin, turns: 4, onLand: (r) => voice.call(r.bonus.two != null ? "Super bonus!" : `Times ${r.bonus.value}`) });
  const secondView = { round: res?.bonus?.two != null ? v.round : null, sinceSettle: v.sinceSettle };
  const second = useWheelSpin(secondView, { count: Math.max(1, two.length), indexOf: (r) => r.bonus.two, delayMs: TWO.delay, spinMs: TWO.spin, turns: 4, onLand: (r) => voice.call(`Times ${r.bonus.value}`) });

  const boostShown = res && since >= 200 ? res.boost : null;
  const stage = res?.bonus?.two != null && since >= TWO.delay - 600 ? 2 : res?.bonus && since >= ONE.delay - 600 ? 1 : 0;
  const landed = main.landed ? res?.symbol : null;
  const mainSegs = useMemo(() => order.map((k) => ({ fill: SYMBOLS[k].fill, content: <Sweet kind={k} size={34} /> })), [order]);
  const oneSegs = useMemo(
    () =>
      one.map((val, i) => ({
        fill: val == null ? ["#fde047", "#a16207"] : BONUS_FILLS[i % 3],
        content:
          val == null ? (
            <Sweet kind="bonus" size={30} />
          ) : (
            <text y="6" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff" stroke="#1e1b4b" strokeWidth="3" style={{ paintOrder: "stroke" }}>
              x{+(val * unit).toFixed(2)}
            </text>
          ),
      })),
    [one, unit],
  );
  const twoSegs = useMemo(
    () =>
      two.map((val, i) => ({
        fill: val >= 50 ? ["#fde047", "#b45309"] : BONUS_FILLS[i % 3],
        content: (
          <text y="6" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff" stroke="#1e1b4b" strokeWidth="3" style={{ paintOrder: "stroke" }}>
            x{+(val * unit).toFixed(2)}
          </text>
        ),
      })),
    [two, unit],
  );

  const status = v.open
    ? "Place your bets"
    : !res
      ? "No more bets"
      : since < MAIN.delay
        ? `Boost! ${SYMBOLS[res.boost.symbol].name} x${res.boost.k}`
        : main.spinning
          ? "Spinning…"
          : stage === 2 && !second.landed
            ? "Super bonus wheel…"
            : stage >= 1 && !first.landed
              ? "Bonus wheel…"
              : landed === "bonus" && (first.landed || second.landed)
                ? `Bonus x${+(res.bonus.value * unit).toFixed(2)}`
                : landed
                  ? `${SYMBOLS[landed].name} wins`
                  : "Next round soon";

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(110%_80%_at_50%_0%,#7e22ce_0%,#3b0764_45%,#14021f_100%)]"
      title={
        <span className="font-['Lilita_One'] text-[clamp(20px,4.4vw,30px)] leading-none text-white [text-shadow:0_2px_0_#3b0764,0_0_18px_rgba(244,114,182,.6)]">
          DREAM <span className="bg-gradient-to-r from-pink-300 via-amber-200 to-sky-300 bg-clip-text text-transparent">WHEEL</span>
        </span>
      }
      history={v.t.history.slice(0, 20).map((h, i) => (
        <span key={h.round_no} className={cn("flex size-7 shrink-0 items-center justify-center rounded-full bg-black/30", i === 0 && "ring-2 ring-white")}>
          <svg viewBox="-20 -20 40 40" className="size-6" aria-hidden="true">
            {SYMBOLS[h.winner] && <Sweet kind={h.winner} size={30} />}
          </svg>
        </span>
      ))}
      stage={
        <div className="relative mx-auto w-[min(88%,420px,44dvh)] py-4">
          {/* Clouds */}
          <div className="pointer-events-none absolute -left-10 top-6 h-16 w-32 rounded-full bg-white/10 blur-xl" />
          <div className="pointer-events-none absolute -right-8 bottom-10 h-16 w-28 rounded-full bg-pink-300/10 blur-xl" />
          <div className={cn("transition-all duration-500", stage > 0 && "scale-75 opacity-0")}>
            {mainSegs.length > 0 && <SegmentWheel id="dw" segments={mainSegs} pos={main.pos} speed={main.speed} highlight={main.landed ? main.index : null} rim="#f9a8d4" labelRadius={0.78} hub={<span className="font-['Lilita_One'] text-xs text-purple-950">DREAM</span>} />}
          </div>
          {stage === 1 && (
            <div className="ga-pop-in absolute inset-0 py-4">
              <SegmentWheel id="dw1" segments={oneSegs} pos={first.pos} speed={first.speed} highlight={first.landed ? first.index : null} rim="#a78bfa" labelRadius={0.8} hub={<span className="font-['Lilita_One'] text-xs text-purple-950">BONUS</span>} />
            </div>
          )}
          {stage === 2 && (
            <div className="ga-pop-in absolute inset-0 py-4">
              <SegmentWheel id="dw2" segments={twoSegs} pos={second.pos} speed={second.speed} highlight={second.landed ? second.index : null} rim="#fde047" labelRadius={0.8} hub={<span className="font-['Lilita_One'] text-[10px] text-amber-950">SUPER</span>} />
            </div>
          )}
          {boostShown && since < MAIN.delay + 400 && (
            <div className="ga-pop-in absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-3xl border-2 border-amber-200 bg-purple-950/85 px-6 py-3 shadow-[0_0_40px_rgba(250,204,21,.5)]">
              <svg viewBox="-20 -20 40 40" className="size-16" aria-hidden="true">
                <Sweet kind={boostShown.symbol} size={36} />
              </svg>
              <span className="font-['Lilita_One'] text-3xl text-amber-300">BOOST x{boostShown.k}</span>
            </div>
          )}
        </div>
      }
      rules={
        <p>
          Bet on one or more symbols before the countdown ends. When betting closes, one of the four sweets is boosted: if the wheel stops on it, its win is multiplied by
          the boost (x2 to x10). The wheel has 30 sectors: Lollipop, Donut and Cupcake 8 each, Star Candy 4 and Bonus 2. Bonus opens a bonus wheel of 30 sectors paying x
          {+(5 * unit).toFixed(2)} to x{+(25 * unit).toFixed(2)}; its 3 Bonus sectors open the super wheel paying up to x{+(100 * unit).toFixed(2)}.
        </p>
      }
    >
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {Object.keys(SYMBOLS).map((k) => {
          const boosted = boostShown?.symbol === k;
          return (
            <BetSpot
              key={k}
              small
              label={SYMBOLS[k].name}
              odds={k === "bonus" ? null : boosted ? (v.odds[k] ?? 0) * boostShown.k : v.odds[k]}
              tone={SYMBOLS[k].tone}
              mine={v.myOn(k)}
              stake={v.t.stakes[k]}
              disabled={!v.open || !v.t.config?.enabled}
              won={landed === k && (k !== "bonus" || first.landed)}
              dim={landed && landed !== k}
              className={cn(boosted && "ring-2 ring-amber-300")}
              onClick={() => bets.place(k)}
            >
              <svg viewBox="-20 -20 40 40" className="size-7" aria-hidden="true">
                <Sweet kind={k} size={32} />
              </svg>
              {k === "bonus" && <span className="text-[10px] font-black text-amber-200">up to x{+(100 * unit).toFixed(0)}</span>}
              {boosted && <span className="absolute -left-1 -top-2 rounded-full bg-amber-300 px-1.5 text-[9px] font-black text-amber-950">x{boostShown.k}</span>}
            </BetSpot>
          );
        })}
      </div>
    </RoundShell>
  );
}
