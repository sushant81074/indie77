import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { ActionButton, BetConsole, Cabinet, GamePage, ResultPlate, TopStrip, fx, useFlash } from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { cn, formatINR } from "@/lib/utils";

const YELLOW = [1, 2, 4, 6, 7];
const colourOf = (n) => (YELLOW.includes(n) ? "yellow" : "orange");
const FILL = { yellow: ["#fff3a0", "#facc15", "#a16207"], orange: ["#ffc58a", "#f97316", "#9a3412"] };
const STEP = 36;
const GROUPS = [
  ["low", "1-5"],
  ["odd", "Odd"],
  ["yellow", ""],
  ["orange", ""],
  ["even", "Even"],
  ["high", "6-10"],
];
const labelOf = (bet) => (bet?.startsWith("n") ? `Number ${bet.slice(1)}` : bet === "yellow" ? "Yellow" : bet === "orange" ? "Orange" : GROUPS.find(([k]) => k === bet)?.[1]);

const pt = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};

// The idol at the hub: a golden mask with emerald eyes.
function Idol({ spinning }) {
  return (
    <g>
      <circle cx="200" cy="200" r="78" fill="url(#mi-hub)" stroke="#fde68a" strokeWidth="3" />
      <g className={spinning ? "ew-swirl-fast" : "ew-swirl"} opacity=".35">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M200 200 L200 128" stroke="#fde68a" strokeWidth="2" transform={`rotate(${i * 30} 200 200)`} />
        ))}
      </g>
      <path d="M200 140 Q244 146 246 190 Q246 236 200 262 Q154 236 154 190 Q156 146 200 140 Z" fill="url(#mi-gold)" stroke="#78350f" strokeWidth="2" />
      <path d="M168 150 L200 126 L232 150" fill="url(#mi-gold)" stroke="#78350f" strokeWidth="2" />
      <circle cx="200" cy="132" r="6" fill="#10b981" stroke="#064e3b" />
      {[180, 220].map((x) => (
        <g key={x}>
          <path d={`M${x - 14} 190 Q${x} 178 ${x + 14} 190 Q${x} 198 ${x - 14} 190 Z`} fill="#064e3b" />
          <circle cx={x} cy="189" r="5" fill="#34d399" className="ga-glow" />
        </g>
      ))}
      <path d="M200 196 L193 220 L207 220 Z" fill="#b45309" />
      <path d="M184 234 Q200 244 216 234" stroke="#78350f" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M170 160 Q200 150 230 160" stroke="#fff7d6" strokeWidth="2" opacity=".6" fill="none" />
    </g>
  );
}

function Defs() {
  return (
    <defs>
      {Object.entries(FILL).map(([k, [a, b, c]]) => (
        <radialGradient key={k} id={`mi-${k}`} cx="200" cy="200" r="190" gradientUnits="userSpaceOnUse">
          <stop offset=".45" stopColor={c} />
          <stop offset=".8" stopColor={b} />
          <stop offset="1" stopColor={a} />
        </radialGradient>
      ))}
      <radialGradient id="mi-hub" cx=".5" cy=".4" r=".6">
        <stop offset="0" stopColor="#4c1d95" />
        <stop offset="1" stopColor="#1e0b3a" />
      </radialGradient>
      <linearGradient id="mi-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff2b0" />
        <stop offset=".4" stopColor="#f5b52e" />
        <stop offset="1" stopColor="#8a5a0b" />
      </linearGradient>
      <linearGradient id="mi-rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fde68a" />
        <stop offset=".5" stopColor="#a16207" />
        <stop offset="1" stopColor="#fef3c7" />
      </linearGradient>
    </defs>
  );
}

// Three layers: the rim (fixed), the numbered disc (an HTML layer turned
// about its centre, smooth on every browser) and the idol and arrow on top.
function Wheel({ angle, spinRef, landed, spinning }) {
  return (
    <div className="relative h-full w-full">
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <Defs />
        <circle cx="200" cy="200" r="196" fill="url(#mi-rim)" />
        <circle cx="200" cy="200" r="186" fill="#1e0b3a" />
        {Array.from({ length: 30 }, (_, i) => {
          const [x, y] = pt(191, i * 12);
          return <circle key={i} cx={x} cy={y} r="3" fill="#fff7d6" className={i % 2 ? "ga-glow" : undefined} />;
        })}
      </svg>
      <div ref={spinRef} className="absolute inset-0 will-change-transform" style={{ transform: `rotate(${angle}deg)` }}>
        <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => {
            const n = i + 1;
            const a0 = i * STEP - STEP / 2;
            const a1 = a0 + STEP;
            const [x0, y0] = pt(182, a0);
            const [x1, y1] = pt(182, a1);
            const [tx, ty] = pt(140, i * STEP);
            return (
              <g key={n}>
                <path d={`M200 200 L${x0} ${y0} A182 182 0 0 1 ${x1} ${y1} Z`} fill={`url(#mi-${colourOf(n)})`} stroke="#3b0764" strokeWidth="3" />
                {landed === n && <path d={`M200 200 L${x0} ${y0} A182 182 0 0 1 ${x1} ${y1} Z`} fill="#fff" opacity=".35" className="ew-breathe" />}
                <text x={tx} y={ty} transform={`rotate(${i * STEP} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="central" fontFamily="'Lilita One',sans-serif" fontSize="38" fill="#3b0764" stroke="#fff7d6" strokeWidth="1.2">
                  {n}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <svg viewBox="0 0 400 400" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <Idol spinning={spinning} />
        <g transform="translate(200 4)">
          <path d="M-16 0 L16 0 L0 34 Z" fill="url(#mi-gold)" stroke="#78350f" strokeWidth="2" />
          <circle cy="4" r="5" fill="#10b981" />
        </g>
      </svg>
    </div>
  );
}

// Magic Idol: pick a number (x9.30) or a group (x1.86), then spin.
export default function MagicIdolPage() {
  const game = useArcade("magicidol");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(10);
  const [bet, setBet] = useState(null);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2300);
  const spinRef = useRef(null);
  const rtp = game.config?.rtp ?? 0.93;
  const pay = (b) => (b?.startsWith("n") ? rtp * 10 : rtp * 2);

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const spin = async () => {
    if (!bet || spinning || instant.busy) return;
    sfx.lever();
    setLanded(null);
    const data = await instant.play({ amount, bet });
    if (!data) return;
    const n = data.draw.number;
    setSpinning(true);
    const whir = loops.whir();
    // Number n sits at (n-1) x 36 degrees; bring it to the arrow after 5 turns.
    const from = angle;
    const target = -(n - 1) * STEP + (Math.random() - 0.5) * 20;
    const to = from - (((from - target) % 360) + 360) % 360 - 360 * 5;
    const el = spinRef.current;
    const anim = el?.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: 4600, easing: "cubic-bezier(.12,.62,.08,1)", fill: "forwards" });
    let lastTick = Math.floor(from / STEP);
    const tick = setInterval(() => {
      const m = el && new DOMMatrixReadOnly(getComputedStyle(el).transform);
      if (!m) return;
      const deg = (Math.atan2(m.b, m.a) * 180) / Math.PI;
      const k = Math.floor(deg / STEP);
      if (k !== lastTick) {
        lastTick = k;
        sfx.wheelTick();
      }
      whir.set?.(Math.min(1, Math.abs(m.b) + 0.2));
    }, 40);
    await (anim?.finished ?? new Promise((r) => setTimeout(r, 4600)));
    clearInterval(tick);
    whir.stop?.(0.3);
    setAngle(to);
    setSpinning(false);
    setLanded(n);
    sfx.reelStop();
    voice.call(`${n}, ${colourOf(n)}`);
    setHistory((h) => [n, ...h].slice(0, 12));
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: `${n} · ${colourOf(n)}` });
    instant.shown();
  };

  const pickBet = (b) => {
    if (spinning) return;
    sfx.click();
    setBet(b);
  };

  const cabinet = (
    <Cabinet theme="neon" style={{ background: "linear-gradient(135deg,#7a5410,#f6dc8c 25%,#a87520 50%,#fbe7a1 75%,#6b4a10)" }}>
      <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_35%,#5b21b6_0%,#2e1065_45%,#0c0420_100%)]" />
      <div className="ga-noise absolute inset-0 opacity-40" />
      {Array.from({ length: 26 }, (_, i) => (
        <span key={i} className="ga-glow absolute size-1 rounded-full bg-amber-100" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 60}%`, animationDelay: `${(i % 7) * 0.3}s` }} />
      ))}
      <div className="relative">
        <TopStrip />
        <h1 className="mt-1 select-none text-center font-['Cinzel'] text-[clamp(24px,4.6vw,40px)] font-black leading-none tracking-[0.1em] ga-gold-text">MAGIC IDOL</h1>
        <div className="grid grid-cols-1 items-center gap-3 px-3 pb-4 pt-2 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="flex flex-col items-center gap-2">
            {/* Last results, newest first */}
            <div className="flex h-8 max-w-full items-center gap-1 overflow-hidden rounded-full bg-black/35 px-2">
              {history.length === 0 && <span className="px-2 text-[11px] text-violet-200/60">Last results</span>}
              {history.map((n, i) => (
                <span
                  key={`${history.length - i}`}
                  className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black", colourOf(n) === "yellow" ? "bg-yellow-400 text-yellow-950" : "bg-orange-500 text-orange-950", i === 0 && "ring-2 ring-white")}
                >
                  {n}
                </span>
              ))}
            </div>
            <div className="relative aspect-square w-[min(68vw,30dvh,420px)] md:w-[min(100%,58dvh,440px)]">
              <Wheel angle={angle} spinRef={spinRef} landed={landed} spinning={spinning} />
              <ResultPlate result={result} />
            </div>
          </div>
          <div className="space-y-2.5">
            <div className="flex justify-between rounded-xl bg-black/40 px-4 py-1.5 text-xs">
              <span className="text-violet-200/80">
                Your selection <b className="ml-1 text-white">{bet ? labelOf(bet) : "—"}</b>
              </span>
              <span className="text-violet-200/80">
                Possible win <b className="ml-1 text-amber-300">{bet ? formatINR(amount * pay(bet)) : "—"}</b>
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={spinning}
                  onClick={() => pickBet(`n${n}`)}
                  className={cn(
                    "ga-btn-3d h-10 rounded-lg font-['Lilita_One'] text-lg",
                    colourOf(n) === "yellow" ? "bg-gradient-to-b from-yellow-200 to-yellow-500 text-yellow-950" : "bg-gradient-to-b from-orange-300 to-orange-600 text-orange-950",
                    bet === `n${n}` && "ring-[3px] ring-white",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {GROUPS.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  disabled={spinning}
                  onClick={() => pickBet(k)}
                  className={cn(
                    "ga-btn-3d h-10 rounded-lg text-xs font-black uppercase sm:text-sm",
                    k === "yellow" ? "bg-gradient-to-b from-yellow-200 to-yellow-500 text-yellow-950" : k === "orange" ? "bg-gradient-to-b from-orange-300 to-orange-600 text-orange-950" : "bg-gradient-to-b from-violet-500 to-violet-800 text-white",
                    bet === k && "ring-[3px] ring-white",
                  )}
                >
                  {label || (k === "yellow" ? "Yel" : "Org")}
                </button>
              ))}
            </div>
            <p className="text-center text-[11px] text-violet-200/70">
              Numbers pay {fx(rtp * 10)} · groups pay {fx(rtp * 2)}
            </p>
            <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={spinning} compact />
            <ActionButton tone="gold" className="w-full" onClick={spin} disabled={!bet || spinning || instant.busy || !game.config?.enabled} loading={instant.busy}>
              {bet ? "Bet & spin" : "Please select an event"}
            </ActionButton>
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `${labelOf(row.params?.bet) ?? "Bet"} → ${row.result?.draw?.number ?? "?"}`}
      rules={
        <p>
          The wheel holds the numbers 1 to 10: 1, 2, 4, 6 and 7 are yellow, 3, 5, 8, 9 and 10 orange. Choose one number ({fx(rtp * 10)}) or 1-5, 6-10, Odd, Even, Yellow or
          Orange ({fx(rtp * 2)}), set the amount and spin. You win if the arrow stops on your pick.
        </p>
      }
    />
  );
}
