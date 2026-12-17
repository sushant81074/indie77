import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { Cabinet, GamePage, ResultPlate, TopStrip, sleep, useFlash } from "@/features/games/art/kit";
import { rectIn } from "@/features/games/shared/fit-window";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { cn, formatINR } from "@/lib/utils";

const RISKS = ["low", "medium", "high"];
const CUPS = {
  1: { low: [1.5], medium: [3], high: [6] },
  2: { low: [1.4, 2], medium: [2, 4], high: [3, 8] },
  3: { low: [1.5, 1.2, 2], medium: [3, 2, 4], high: [5, 3, 10] },
  4: { low: [1.2, 1.5, 1.8, 2.5], medium: [2, 3, 4, 6], high: [3, 5, 10, 20] },
  5: { low: [1.1, 1.3, 1.5, 2, 3], medium: [1.5, 2.5, 4, 6, 10], high: [2, 5, 10, 25, 50] },
};
const AUTO = [10, 25, 50, 100];
const cupX = (n, i) => (n === 1 ? 50 : 16 + (68 * i) / (n - 1));

function PopcornCup({ glow }) {
  return (
    <svg viewBox="0 0 60 70" className="h-full w-full" aria-hidden="true" style={{ filter: glow ? "drop-shadow(0 0 10px #fde047)" : "drop-shadow(0 6px 6px rgba(0,0,0,.45))" }}>
      <defs>
        <clipPath id="pc-cup">
          <path d="M8 14 L52 14 L45 68 L15 68 Z" />
        </clipPath>
      </defs>
      {/* Popcorn heaped on top */}
      {[
        [16, 12],
        [26, 8],
        [36, 9],
        [45, 13],
        [21, 4],
        [33, 2],
        [40, 5],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y + 4} r="7" fill={i % 2 ? "#fff7d6" : "#fde68a"} stroke="#d4a017" strokeWidth=".8" />
      ))}
      <g clipPath="url(#pc-cup)">
        <rect x="0" y="14" width="60" height="56" fill="#fff" />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={i * 13 + 2} y="14" width="6.5" height="56" fill="#dc2626" />
        ))}
        <rect x="0" y="14" width="60" height="6" fill="#b91c1c" />
      </g>
      <path d="M8 14 L52 14 L45 68 L15 68 Z" fill="none" stroke="#7f1d1d" strokeWidth="1.5" />
    </svg>
  );
}

// A popped corn following its path (a list of [x, y, rotate, offset, easing]
// points in stage pixels), from the kettle to a cup or the pile.
function Kernel({ k }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const frames = k.path.map(([x, y, r, offset, easing, scale = 1]) => ({ transform: `translate(${x - 14}px, ${y - 14}px) rotate(${r}deg) scale(${scale})`, offset, easing, opacity: 1 }));
    frames[0].opacity = 0;
    frames[1].opacity = 1;
    if (k.cup >= 0) frames.push({ ...frames.at(-1), opacity: 0, offset: 1 });
    el.animate(frames, { duration: k.duration, delay: k.delay, fill: "both" });
  }, [k]);
  return (
    <span ref={ref} className="pointer-events-none absolute left-0 top-0 z-10 block size-[28px] drop-shadow-[0_2px_2px_rgba(0,0,0,.35)]" style={{ opacity: 0 }}>
      <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
        <circle cx="9" cy="10" r="6" fill="#fffbea" stroke="#e0b44a" strokeWidth=".8" />
        <circle cx="15" cy="9" r="5.5" fill="#fff4c4" stroke="#e0b44a" strokeWidth=".8" />
        <circle cx="12" cy="15" r="6" fill="#fde68a" stroke="#d4a017" strokeWidth=".8" />
      </svg>
    </span>
  );
}

function Stepper({ label, value, onPrev, onNext, disabled }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#1a1f2b] p-1.5 text-center">
      <div className="flex items-center justify-between gap-1">
        <button type="button" disabled={disabled} onClick={onPrev} className="flex size-7 items-center justify-center rounded-full bg-white/10 text-white disabled:opacity-40" aria-label={`Less ${label}`}>
          <ChevronLeft className="size-4" />
        </button>
        <span className="truncate font-display text-sm font-black capitalize text-lime-300">{value}</span>
        <button type="button" disabled={disabled} onClick={onNext} className="flex size-7 items-center justify-center rounded-full bg-white/10 text-white disabled:opacity-40" aria-label={`More ${label}`}>
          <ChevronRight className="size-4" />
        </button>
      </div>
      <p className="mt-1 text-[10px] font-semibold text-slate-400">{label}</p>
    </div>
  );
}

// Popcorn: choose the risk, 1-5 corns and 1-5 cups, then pop. Each corn
// that lands in a cup pays its share of the bet times that cup's number.
export default function PopcornPage() {
  const game = useArcade("popcorn");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(20);
  const [risk, setRisk] = useState("medium");
  const [corns, setCorns] = useState(3);
  const [cups, setCups] = useState(3);
  const [falling, setFalling] = useState([]);
  const [landed, setLanded] = useState({});
  const [pouring, setPouring] = useState(false);
  const [auto, setAuto] = useState(0);
  const [autoPick, setAutoPick] = useState(10);
  const [result, showResult] = useFlash(1700);
  const autoLeft = useRef(0);
  const stage = useRef(null);
  const cupEls = useRef([]);
  const nextId = useRef(1);
  const pays = (game.config?.info?.cups ?? CUPS)[cups][risk];
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const pop = async () => {
    setLanded({});
    const data = await instant.play({ amount, risk, corns, cups });
    if (!data) return false;
    setPouring(true);
    sfx.pump();
    // Where things are on screen right now: the kettle's mouth, each cup's
    // mouth and the pile.
    const { width: W, height: H } = rectIn(stage.current, stage.current);
    const mouths = cupEls.current.slice(0, cups).map((el) => {
      const r = rectIn(el, stage.current);
      return { x: r.left + r.width / 2, y: r.top + r.height * 0.16, w: r.width };
    });
    const pileY = H * 0.9;
    const startX = W * 0.56;
    const startY = H * 0.2;
    const T = 1700;
    const list = data.landed.map((cup, i) => {
      const u = (data.wobble?.[i] ?? 500) / 1000;
      let endX;
      let endY;
      if (cup >= 0) {
        endX = mouths[cup].x + (u - 0.5) * mouths[cup].w * 0.3;
        endY = mouths[cup].y;
      } else {
        // On the pile, between two cups (or beside a single one).
        const j = i % Math.max(1, cups - 1);
        endX = cups === 1 ? (u < 0.5 ? W * 0.22 : W * 0.78) : (mouths[j].x + mouths[j + 1].x) / 2;
        endY = pileY;
      }
      // Pop up out of the kettle, off a glass wall, a smaller hop, then down.
      const wallX = endX < W / 2 ? W * 0.06 : W * 0.94;
      const hopX = (wallX + endX) / 2;
      const spin = u < 0.5 ? -1 : 1;
      const path = [
        [startX, startY, 0, 0, "cubic-bezier(.2,.8,.4,1)", 0.4],
        [startX + (u - 0.5) * W * 0.25, H * 0.05, 120 * spin, 0.16, "cubic-bezier(.55,0,.9,.55)"],
        [wallX, H * (0.38 + u * 0.12), 300 * spin, 0.48, "cubic-bezier(.1,.5,.5,1)"],
        [hopX, Math.min(endY, H * 0.5) - H * 0.1, 420 * spin, 0.66, "cubic-bezier(.55,0,.95,.6)"],
        [endX, endY, 560 * spin, cup >= 0 ? 0.9 : 0.95, "ease-out", cup >= 0 ? 0.85 : 1],
      ];
      if (cup < 0) path.push([endX + (u - 0.5) * 10, endY - 4, 590 * spin, 1, "linear"]);
      return { id: nextId.current++, cup, path, duration: T, delay: 220 + i * 360 };
    });
    setFalling(list);
    list.forEach((k) => {
      setTimeout(() => sfx.pop(), k.delay);
      setTimeout(() => sfx.tick(), k.delay + T * 0.48);
      setTimeout(() => {
        if (k.cup >= 0) {
          sfx.coin();
          setLanded((l) => ({ ...l, [k.cup]: (l[k.cup] ?? 0) + 1 }));
        } else sfx.thud();
      }, k.delay + T * (k.cup >= 0 ? 0.9 : 0.95));
    });
    await sleep(list.at(-1).delay + T + 150);
    setPouring(false);
    const m = data.payout / data.stake;
    if (m >= 5) voice.call("Pop pop pop!");
    // Only more than the stake back is a win; less is shown as the amount back.
    showResult({ win: m > 1 ? data.payout : 0, multiplier: m, label: data.payout > 0 ? `${formatINR(data.payout)} back` : "All in the pile" });
    instant.shown();
    await sleep(900);
    setFalling([]);
    return true;
  };

  const run = async () => {
    if (pouring || instant.busy) return;
    sfx.click();
    await pop();
  };

  const startAuto = async () => {
    if (auto) {
      autoLeft.current = 0;
      return;
    }
    autoLeft.current = autoPick;
    setAuto(autoPick);
    while (autoLeft.current > 0) {
      const ok = await pop();
      if (!ok) break;
      autoLeft.current -= 1;
      setAuto(autoLeft.current);
      await sleep(300);
    }
    autoLeft.current = 0;
    setAuto(0);
  };

  const cycle = (list, value, d) => list[(list.indexOf(value) + d + list.length) % list.length];
  const busy = pouring || instant.busy || auto > 0;

  const cabinet = (
    <Cabinet theme="midnight" style={{ background: "linear-gradient(135deg,#7f1d1d,#fca5a5 25%,#b91c1c 50%,#fecaca 75%,#7f1d1d)" }}>
      <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_30%,#1d3557_0%,#0f1d33_55%,#070d18_100%)]" />
      <div className="relative">
        <TopStrip />
        {/* The machine */}
        <div className="mx-auto mt-2 w-full max-w-[560px] px-3">
          <div className="relative rounded-t-2xl bg-[repeating-linear-gradient(90deg,#dc2626_0_22px,#fbbf24_22px_44px)] px-3 pb-2 pt-3 shadow-[0_6px_0_#7f1d1d]">
            <div className="mx-auto w-fit rounded-xl border-4 border-[#7f1d1d] bg-[#b91c1c] px-5 py-1 shadow-[inset_0_0_12px_rgba(0,0,0,.5)]">
              <p className="font-['Lilita_One'] text-[clamp(24px,5vw,38px)] leading-none tracking-[0.12em] text-[#fde68a] [text-shadow:0_3px_0_#7f1d1d,0_0_16px_rgba(253,230,138,.7)]">POPCORN</p>
            </div>
            <div className="absolute inset-x-0 -bottom-3 flex justify-between px-1">
              {Array.from({ length: 14 }, (_, i) => (
                <span key={i} className="h-4 w-[7%] rounded-b-full bg-[#dc2626] even:bg-[#fbbf24]" />
              ))}
            </div>
          </div>
          <div className="relative flex border-x-[10px] border-[#b91c1c] bg-[#b91c1c]">
            {[0, 1].map((side) => (
              <div key={side} className={cn("absolute top-3 flex flex-col gap-3", side ? "-right-[17px]" : "-left-[17px]")}>
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className={cn("size-3.5 rounded-full bg-amber-100 shadow-[0_0_8px_#fde68a]", (i + side) % 2 && "ga-glow")} />
                ))}
              </div>
            ))}
            <div ref={stage} className="relative h-[clamp(230px,40dvh,340px)] w-full overflow-hidden bg-[radial-gradient(90%_70%_at_50%_10%,#3d5a80_0%,#1d2d44_60%,#0f1a2b_100%)] shadow-[inset_0_0_30px_rgba(0,0,0,.6)]">
              {/* Glass glare */}
              <div className="pointer-events-none absolute inset-y-0 left-[12%] w-[18%] skew-x-[-12deg] bg-white/5" />
              {/* Kettle */}
              <div className="absolute left-1/2 top-0 h-[10%] w-1.5 -translate-x-1/2 bg-slate-400" />
              <svg viewBox="0 0 120 70" className={cn("absolute left-1/2 top-[8%] w-[28%] -translate-x-1/2 transition-transform duration-300", pouring && "rotate-[14deg]")} aria-hidden="true">
                <defs>
                  <linearGradient id="pc-steel" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#f1f5f9" />
                    <stop offset=".5" stopColor="#94a3b8" />
                    <stop offset="1" stopColor="#475569" />
                  </linearGradient>
                </defs>
                {[20, 34, 48, 62, 76, 90].map((x, i) => (
                  <circle key={x} cx={x + 5} cy={14 - (i % 2) * 4} r="8" fill={i % 2 ? "#fff7d6" : "#fde68a"} />
                ))}
                <path d="M10 18 L110 18 L100 58 Q60 70 20 58 Z" fill="url(#pc-steel)" stroke="#334155" strokeWidth="2" />
                <ellipse cx="60" cy="18" rx="50" ry="6" fill="#cbd5e1" stroke="#334155" strokeWidth="2" />
                <path d="M110 26 L118 22" stroke="#dc2626" strokeWidth="5" strokeLinecap="round" />
              </svg>
              {/* Popcorn pile on the floor */}
              <div className="absolute inset-x-0 bottom-0 h-[16%] bg-[radial-gradient(circle_at_10%_40%,#fff7d6_0_7px,transparent_8px),radial-gradient(circle_at_30%_30%,#fde68a_0_8px,transparent_9px),radial-gradient(circle_at_55%_45%,#fff7d6_0_7px,transparent_8px),radial-gradient(circle_at_80%_35%,#fde68a_0_8px,transparent_9px),linear-gradient(180deg,#f5c542,#c98a0c)] [background-size:44px_30px,52px_28px,40px_32px,48px_26px,100%_100%]" />
              {/* Cups */}
              {pays.map((m, i) => (
                <div key={`${cups}-${i}`} className="absolute bottom-[10%] z-20 w-[15%] max-w-[78px] -translate-x-1/2" style={{ left: `${cupX(cups, i)}%` }}>
                  <div ref={(el) => (cupEls.current[i] = el)} className={cn("aspect-[6/7]", landed[i] > 0 && "pc-catch")} key={landed[i] ?? 0}>
                    <PopcornCup glow={landed[i] > 0} />
                  </div>
                  {landed[i] > 0 && <span className="ga-pop-in absolute -top-3 right-0 rounded-full bg-lime-400 px-1.5 text-[11px] font-black text-lime-950">×{landed[i]}</span>}
                </div>
              ))}
              {falling.map((k) => (
                <Kernel key={k.id} k={k} />
              ))}
              <ResultPlate result={result} />
            </div>
          </div>
          {/* Multipliers under the cups */}
          <div className="relative h-9 rounded-b-xl bg-[#7f1d1d] shadow-[0_6px_0_#450a0a]">
            {pays.map((m, i) => (
              <span key={i} className={cn("absolute top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-sm font-black text-white", landed[i] > 0 && "text-lime-300")} style={{ left: `${cupX(cups, i)}%` }}>
                {m.toFixed(2)}x
              </span>
            ))}
          </div>
        </div>
        <div className="mx-auto max-w-[560px] space-y-2 p-3 sm:p-4">
          <button
            type="button"
            onClick={run}
            disabled={busy || !game.config?.enabled}
            className="ga-btn-3d h-14 w-full rounded-2xl bg-gradient-to-b from-lime-300 to-lime-500 font-display text-2xl font-black text-[#1a2e05] disabled:opacity-60"
          >
            {pouring ? "Popping…" : "Bet"}
          </button>
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1a1f2b] px-3 py-2">
            <span className="text-xs text-slate-400">Bet</span>
            <input
              value={amount}
              inputMode="decimal"
              disabled={busy}
              onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
              onBlur={() => setAmount((a) => Math.min(max, Math.max(min, a)))}
              className="w-24 bg-transparent text-center font-display text-lg font-black text-lime-300 outline-none"
              aria-label="Bet amount"
            />
            <div className="flex gap-1.5">
              <button type="button" disabled={busy} onClick={() => (sfx.click(), setAmount((a) => Math.max(min, Math.round(a / 2))))} className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white" aria-label="Halve">
                <Minus className="size-4" />
              </button>
              <button type="button" disabled={busy} onClick={() => (sfx.click(), setAmount((a) => Math.min(max, a * 2)))} className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white" aria-label="Double">
                <Plus className="size-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <Stepper label="Game Risk" value={{ low: "Low", medium: "Med", high: "High" }[risk]} disabled={busy} onPrev={() => (sfx.click(), setRisk((r) => cycle(RISKS, r, -1)))} onNext={() => (sfx.click(), setRisk((r) => cycle(RISKS, r, 1)))} />
            <Stepper label="Number of Corns" value={corns} disabled={busy} onPrev={() => (sfx.click(), setCorns((c) => Math.max(1, c - 1)))} onNext={() => (sfx.click(), setCorns((c) => Math.min(5, c + 1)))} />
            <Stepper label="Number of Cups" value={cups} disabled={busy} onPrev={() => (sfx.click(), setCups((c) => Math.max(1, c - 1)), setLanded({}))} onNext={() => (sfx.click(), setCups((c) => Math.min(5, c + 1)), setLanded({}))} />
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1a1f2b] p-1.5">
            <span className="px-1.5 text-xs font-bold text-violet-300">Autoplay</span>
            {AUTO.map((n) => (
              <button key={n} type="button" disabled={auto > 0} onClick={() => setAutoPick(n)} className={cn("flex-1 rounded-lg py-1.5 text-xs font-bold", autoPick === n ? "bg-violet-500 text-white" : "bg-white/5 text-slate-300")}>
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={startAuto}
              disabled={!game.config?.enabled || (!auto && (pouring || instant.busy))}
              className={cn("rounded-lg px-3 py-1.5 text-xs font-black uppercase", auto ? "bg-rose-500 text-white" : "bg-violet-600 text-white")}
            >
              {auto ? `Stop ${auto}` : "Start"}
            </button>
          </div>
          <style>{`@keyframes pc-catch { 0% { transform: scale(1) } 35% { transform: scale(1.12, .9) } 70% { transform: scale(.96, 1.05) } 100% { transform: scale(1) } } .pc-catch { animation: pc-catch .35s ease-out; transform-origin: 50% 100%; }`}</style>
          <p className="text-center text-[11px] text-slate-400">Each corn carries {formatINR(amount / corns)} of the bet</p>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `${row.params?.corns ?? 1} corn · ${row.params?.cups ?? 1} cup · ${row.params?.risk ?? ""}`}
      rules={
        <p>
          Corns pop out of the kettle and fall to the bottom of the machine. Choose 1 to 5 corns, 1 to 5 cups and Low, Medium or High risk; the cups and their multipliers
          change with your choice. The bet is split evenly between the corns: a corn that lands in a cup pays its share times that cup&apos;s multiplier, a corn that lands
          on the popcorn pile pays nothing. Autoplay plays 10 to 100 rounds in a row.
        </p>
      }
    />
  );
}
