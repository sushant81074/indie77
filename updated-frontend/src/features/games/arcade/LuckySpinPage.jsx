import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import {
  Cabinet,
  GamePage,
  ResultPlate,
  TopStrip,
  useFlash,
} from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { cn, formatINR } from "@/lib/utils";

// Prizes in the server's order, and where each sits on the wheel (clockwise
// from the top, as on the original): 50, 1, 5000, 5, 1000, 200, 10, 100 for
// a spin of 10.
const PRIZES = [0.1, 0.5, 1, 5, 10, 20, 100, 500];
const WHEEL = [5, 0.1, 500, 0.5, 100, 20, 1, 10];
const STEP = 45;
const BASES = [10, 50, 100, 500];
const short = (v) =>
  v >= 100000
    ? `${v / 100000}L`
    : v >= 1000
      ? `${+(v / 1000).toFixed(1)}K`
      : String(+v.toFixed(2));

const pt = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};
const sector = (r0, r1, a0, a1) => {
  const [x0, y0] = pt(r1, a0);
  const [x1, y1] = pt(r1, a1);
  const [x2, y2] = pt(r0, a1);
  const [x3, y3] = pt(r0, a0);
  return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3} Z`;
};

// Gold coins (a stack for the big prizes) for the inner ring.
function Coins({ m }) {
  const n = m >= 100 ? 4 : m >= 10 ? 3 : m >= 1 ? 2 : 1;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${(i - (n - 1) / 2) * 7} ${-i * 4})`}>
          <ellipse cx="0" cy="4" rx="11" ry="5" fill="#92400e" />
          <ellipse
            cx="0"
            cy="0"
            rx="11"
            ry="5"
            fill="url(#ls-coin)"
            stroke="#78350f"
            strokeWidth=".8"
          />
        </g>
      ))}
      {m >= 500 && (
        <path
          d="M-8 -26 L8 -26 L10 -16 L-10 -16 Z"
          fill="url(#ls-coin)"
          stroke="#78350f"
        />
      )}
    </g>
  );
}

function Wheel({ base, wheelRef, angle, landed }) {
  return (
    <div className="relative h-full w-full">
      <svg
        viewBox="0 0 400 400"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ls-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff2b3" />
            <stop offset=".35" stopColor="#d4a017" />
            <stop offset=".65" stopColor="#fde68a" />
            <stop offset="1" stopColor="#8a5a0b" />
          </linearGradient>
          <radialGradient id="ls-inner" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#36b37e" />
            <stop offset="1" stopColor="#0f5a3c" />
          </radialGradient>
          <radialGradient id="ls-coin" cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor="#fff7c2" />
            <stop offset=".5" stopColor="#fbbf24" />
            <stop offset="1" stopColor="#b45309" />
          </radialGradient>
          <radialGradient id="ls-knob" cx=".35" cy=".3" r=".75">
            <stop offset="0" stopColor="#a7f3d0" />
            <stop offset=".5" stopColor="#0d9488" />
            <stop offset="1" stopColor="#134e4a" />
          </radialGradient>
          <filter id="ls-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <circle
          cx="200"
          cy="200"
          r="198"
          fill="#fde68a"
          opacity=".35"
          filter="url(#ls-glow)"
        />
        <circle cx="200" cy="200" r="194" fill="url(#ls-rim)" />
        {Array.from({ length: 24 }, (_, i) => {
          const [x, y] = pt(186, i * 15);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3.4"
              fill="#fffbeb"
              className={i % 2 ? "ga-glow" : undefined}
            />
          );
        })}
      </svg>
      <div
        ref={wheelRef}
        className="absolute inset-0 will-change-transform"
        style={{ transform: `rotate(${angle}deg)` }}
      >
        <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
          {WHEEL.map((m, i) => {
            const a0 = i * STEP - STEP / 2;
            const a1 = a0 + STEP;
            const [tx, ty] = pt(150, i * STEP);
            const [cx, cy] = pt(98, i * STEP);
            return (
              <g key={i}>
                <path
                  d={sector(116, 178, a0, a1)}
                  fill={i % 2 ? "#fff3d1" : "#f6b445"}
                  stroke="#c2851a"
                  strokeWidth="2"
                />
                <path
                  d={sector(56, 116, a0, a1)}
                  fill="url(#ls-inner)"
                  stroke="#0b3d29"
                  strokeWidth="2"
                />
                {landed === i && (
                  <path
                    d={sector(56, 178, a0, a1)}
                    fill="#fff"
                    opacity=".4"
                    className="ew-breathe"
                  />
                )}
                <text
                  x={tx}
                  y={ty}
                  transform={`rotate(${i * STEP} ${tx} ${ty})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily="'Lilita One',sans-serif"
                  fontSize="30"
                  fill={i % 2 ? "#b45309" : "#7c2d12"}
                >
                  {short(base * m)}
                </text>
                <g transform={`translate(${cx} ${cy}) rotate(${i * STEP})`}>
                  <Coins m={m} />
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      <svg
        viewBox="0 0 400 400"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <circle
          cx="200"
          cy="200"
          r="56"
          fill="none"
          stroke="url(#ls-rim)"
          strokeWidth="6"
        />
        <circle
          cx="200"
          cy="200"
          r="34"
          fill="url(#ls-knob)"
          stroke="url(#ls-rim)"
          strokeWidth="6"
        />
        <path
          d="M200 140 L208 170 L200 178 L192 170 Z"
          fill="#fde68a"
          opacity=".85"
        />
        {/* Pointer: a red gem */}
        <g transform="translate(200 6)">
          <path
            d="M-20 0 L20 0 L0 40 Z"
            fill="url(#ls-rim)"
            stroke="#78350f"
            strokeWidth="2"
          />
          <path d="M-10 6 L10 6 L0 30 Z" fill="#ef4444" stroke="#7f1d1d" />
        </g>
      </svg>
    </div>
  );
}

// Lucky Spin: one spin at the chosen cost, or "Spin x30" at 30 times it for
// 30 times the prize. The wheel shows what each segment pays.
export default function LuckySpinPage() {
  const game = useArcade("luckyspin");
  const instant = useInstant(game);
  const [base, setBase] = useState(10);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState(null);
  const [result, showResult] = useFlash(2400);
  const wheelRef = useRef(null);

  useEffect(() => {
    if (game.config) setBase((b) => Math.max(b, game.config.min_bet));
  }, [game.config]);

  const spin = async (times) => {
    if (spinning || instant.busy) return;
    sfx.lever();
    setLanded(null);
    const data = await instant.play({ amount: base * times, times });
    if (!data) return;
    setSpinning(true);
    const at = WHEEL.indexOf(PRIZES[data.index]);
    const whir = loops.whir();
    const from = angle;
    const target = -at * STEP + (Math.random() - 0.5) * 26;
    const to = from - ((((from - target) % 360) + 360) % 360) - 360 * 6;
    const el = wheelRef.current;
    const anim = el?.animate(
      [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }],
      {
        duration: 5200,
        easing: "cubic-bezier(.1,.65,.06,1)",
        fill: "forwards",
      },
    );
    let last = null;
    const tick = setInterval(() => {
      if (!el) return;
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      const k = Math.floor(
        ((Math.atan2(m.b, m.a) * 180) / Math.PI + 22.5) / STEP,
      );
      if (k !== last) {
        last = k;
        sfx.wheelTick();
      }
    }, 30);
    await (anim?.finished ?? new Promise((r) => setTimeout(r, 5200)));
    clearInterval(tick);
    whir.stop?.(0.3);
    setAngle(to);
    setSpinning(false);
    setLanded(at);
    sfx.reelStop();
    const m = data.prize;
    if (m >= 100) voice.call("Jackpot!");
    // Prizes of x1 or less only return part (or all) of the cost: shown as
    // the amount back, not as a win.
    showResult({
      win: m > 1 ? data.payout : 0,
      multiplier: m,
      label: `${formatINR(data.payout)} back`,
    });
    instant.shown();
  };

  const cabinet = (
    <Cabinet
      theme="felt"
      style={{
        background:
          "linear-gradient(135deg,#7a5410,#f6dc8c 25%,#a87520 50%,#fbe7a1 75%,#6b4a10)",
      }}
    >
      {/* A casino salon: green walls, a table below */}
      <div className="absolute inset-0 bg-[radial-gradient(80%_55%_at_50%_30%,#1f6b52_0%,#0f3b2e_50%,#061a14_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[radial-gradient(70%_100%_at_50%_100%,#0c4a35,transparent)]" />
      <div className="relative">
        <TopStrip />
        <div className="relative mx-auto mt-1 flex flex-col items-center">
          <div className="z-10 -mb-5 flex items-center gap-1 rounded-full border-2 border-amber-300 bg-gradient-to-b from-[#b45309] to-[#7c2d12] px-5 py-1 shadow-[0_6px_16px_rgba(0,0,0,.5)]">
            <span className="font-['Lilita_One'] text-[clamp(20px,4.6vw,32px)] leading-none tracking-wide text-[#fff3c4] [text-shadow:0_2px_0_#7c2d12]">
              LUCKY SPIN
            </span>
          </div>
          <div className="relative aspect-square w-[min(84vw,50dvh,420px)]">
            <Wheel
              base={base}
              wheelRef={wheelRef}
              angle={angle}
              landed={landed}
            />
            <ResultPlate result={result} />
          </div>
          {/* Stand */}
          <div className="-mt-3 h-6 w-28 rounded-t-xl bg-gradient-to-b from-[#fde68a] to-[#a16207]" />
        </div>
        <div className="mx-auto max-w-md space-y-3 px-3 pb-5">
          <div className="flex items-center justify-center gap-2">
            <span className="text-[11px] font-bold text-emerald-100/70">
              Spin cost
            </span>
            {BASES.map((b) => (
              <button
                key={b}
                type="button"
                disabled={spinning}
                onClick={() => (sfx.chip(), setBase(b))}
                className={cn(
                  "ga-btn-3d rounded-full px-3 py-1 text-sm font-black",
                  base === b
                    ? "bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950"
                    : "bg-black/40 text-emerald-50",
                )}
              >
                {b}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[1, 30].map((times) => (
              <button
                key={times}
                type="button"
                onClick={() => spin(times)}
                disabled={spinning || instant.busy || !game.config?.enabled}
                className="ga-btn-3d flex h-14 flex-col items-center justify-center rounded-2xl border-2 border-lime-200 bg-gradient-to-b from-lime-300 to-green-600 text-white disabled:opacity-60"
              >
                <span className="font-['Lilita_One'] text-xl leading-none [text-shadow:0_2px_0_#14532d]">
                  SPIN×{times}
                </span>
                <span className="mt-0.5 flex items-center gap-1 text-[11px] font-black text-amber-100">
                  <svg
                    viewBox="0 0 10 10"
                    className="size-3"
                    aria-hidden="true"
                  >
                    <circle
                      cx="5"
                      cy="5"
                      r="4.5"
                      fill="#fbbf24"
                      stroke="#92400e"
                    />
                  </svg>
                  {formatINR(base * times)}
                </span>
              </button>
            ))}
          </div>
          <div className="rounded-2xl border border-emerald-300/20 bg-black/35 p-3">
            <p className="mb-1.5 text-center text-xs font-black uppercase tracking-wider text-amber-200">
              Prizes for SPIN×1 · SPIN×30
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
              {[...PRIZES].reverse().map((m) => (
                <div
                  key={m}
                  className="flex justify-between text-emerald-50/90"
                >
                  <span>x{m}</span>
                  <span className="tabular-nums">
                    {short(base * m)} ·{" "}
                    <b className="text-amber-200">{short(base * m * 30)}</b>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) =>
        `SPIN×${row.params?.times ?? 1} → x${row.result?.prize ?? "?"}`
      }
      rules={
        <p>
          Choose the spin cost and press SPIN×1, or SPIN×30 to spin at 30 times
          the cost for 30 times the prize. The wheel stops on one of eight
          prizes, from a tenth of the cost up to 500 times it, and that amount
          is paid to your wallet.
        </p>
      }
    />
  );
}
