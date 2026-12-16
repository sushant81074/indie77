import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { GamePage, ResultPlate, floor2, sleep, useFlash } from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const SPAN = 100000;
const CELL = 64; // px per digit in a reel (scaled with the machine)
const CHIPS = [100, 500, 1000, 5000];

// One reel: a column of 0-9 repeated, spun down to its digit.
function Reel({ digit, spinId, index, onStop }) {
  const ref = useRef(null);
  const at = useRef(0);
  const stopRef = useRef(onStop);
  stopRef.current = onStop;
  useLayoutEffect(() => {
    if (spinId == null || digit == null || !ref.current) return;
    const from = at.current;
    const turns = 3 + index;
    const to = turns * 10 + digit;
    const anim = ref.current.animate(
      [
        { transform: `translateY(${-from * CELL}px)`, filter: "blur(0px)" },
        { transform: `translateY(${-(from + (to - from) * 0.3) * CELL}px)`, filter: "blur(3px)", offset: 0.25 },
        { transform: `translateY(${-(to - 0.06) * CELL}px)`, filter: "blur(.5px)", offset: 0.9 },
        { transform: `translateY(${-to * CELL}px)`, filter: "blur(0px)" },
      ],
      { duration: 1300 + index * 380, easing: "cubic-bezier(.25,.1,.25,1)", fill: "forwards" },
    );
    anim.onfinish = () => {
      // Park on the same digit in the first set of ten, ready for the next spin.
      ref.current?.getAnimations().forEach((a) => a.cancel());
      if (ref.current) ref.current.style.transform = `translateY(${-digit * CELL}px)`;
      at.current = digit;
      stopRef.current?.(index);
    };
  }, [spinId, digit, index]);
  return (
    <div className="relative h-[64px] w-[52px] overflow-hidden rounded-lg bg-[linear-gradient(180deg,#d6d3d1_0%,#fafaf9_30%,#ffffff_50%,#fafaf9_70%,#a8a29e_100%)] shadow-[inset_0_6px_8px_rgba(0,0,0,.35),inset_0_-6px_8px_rgba(0,0,0,.35)] sm:w-[60px]">
      <div ref={ref} style={{ transform: "translateY(0px)" }}>
        {Array.from({ length: 80 }, (_, i) => (
          <div key={i} className="flex h-[64px] items-center justify-center font-['Lilita_One'] text-[44px] leading-none text-[#1c1917]">
            {i % 10}
          </div>
        ))}
      </div>
    </div>
  );
}

function Marquee({ lit }) {
  return (
    <div className="relative mx-auto -mb-2 w-[92%] rounded-t-[50%_40%] border-4 border-[#f5c451] bg-[radial-gradient(120%_120%_at_50%_100%,#7f1d1d_0%,#450a0a_70%)] px-4 pb-4 pt-5 text-center shadow-[0_0_30px_rgba(245,196,81,.35)]">
      {/* Chasing bulbs round the arch. */}
      <div className="pointer-events-none absolute inset-1 rounded-t-[50%_40%]">
        {Array.from({ length: 22 }, (_, i) => {
          const a = Math.PI - (i / 21) * Math.PI;
          return (
            <span
              key={i}
              className="absolute size-2 rounded-full"
              style={{
                left: `${50 + Math.cos(a) * 47}%`,
                top: `${62 - Math.sin(a) * 58}%`,
                background: (i + lit) % 3 === 0 ? "#fff7cc" : "#a16207",
                boxShadow: (i + lit) % 3 === 0 ? "0 0 8px #fde68a" : "none",
              }}
            />
          );
        })}
      </div>
      <p className="relative font-['Cinzel'] text-[clamp(18px,3vw,26px)] font-black leading-none tracking-[0.18em] text-transparent [-webkit-text-stroke:0] bg-gradient-to-b from-[#fff6cf] via-[#f5c451] to-[#a16207] bg-clip-text [filter:drop-shadow(0_2px_0_#3f0d0d)]">
        LUCKY
      </p>
      <p className="relative font-['Lilita_One'] text-[clamp(26px,4.6vw,40px)] leading-none tracking-wider text-white [text-shadow:0_0_12px_#fb7185,0_3px_0_#7f1d1d]">DIGITS</p>
    </div>
  );
}

function Machine({ digits, spinId, onStop, lever, win }) {
  const [lit, setLit] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLit((l) => l + 1), spinId != null && !win ? 120 : 420);
    return () => clearInterval(t);
  }, [spinId, win]);
  return (
    <div className="relative mx-auto w-[min(100%,420px)]">
      <Marquee lit={lit} />
      <div className="relative rounded-[22px] border-4 border-[#f5c451] bg-[linear-gradient(180deg,#e7e5e4_0%,#a8a29e_18%,#57534e_60%,#292524_100%)] p-3 shadow-[0_20px_40px_rgba(0,0,0,.6),inset_0_2px_0_rgba(255,255,255,.6)]">
        <div className={cn("relative rounded-xl bg-[linear-gradient(180deg,#1c1917,#0c0a09)] p-2 ring-2 ring-[#7f1d1d]", win && "shadow-[0_0_30px_rgba(253,224,71,.7)]")}>
          <div className="flex justify-center gap-1.5">
            {digits.map((d, i) => (
              <Reel key={i} index={i} digit={d} spinId={spinId} onStop={onStop} />
            ))}
          </div>
          {/* Pay-line arrows and glass sheen. */}
          <span className="absolute left-0 top-1/2 h-0 w-0 -translate-y-1/2 border-y-[9px] border-l-[12px] border-y-transparent border-l-rose-500" />
          <span className="absolute right-0 top-1/2 h-0 w-0 -translate-y-1/2 border-y-[9px] border-r-[12px] border-y-transparent border-r-rose-500" />
          <span className="pointer-events-none absolute inset-2 rounded-lg bg-[linear-gradient(180deg,rgba(255,255,255,.18),transparent_40%)]" />
        </div>
        <div className="mt-3 flex items-center justify-center gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <span key={i} className="size-2.5 rounded-full" style={{ background: (i + lit) % 2 ? "#fde047" : "#78350f", boxShadow: (i + lit) % 2 ? "0 0 8px #fde047" : "none" }} />
          ))}
        </div>
        <div className="mx-auto mt-2 h-3 w-1/2 rounded-full bg-black/60 shadow-[inset_0_2px_3px_rgba(0,0,0,.8)]" />
      </div>
      {/* The lever. */}
      <div className="absolute -right-5 top-[46%] h-24 w-6 origin-bottom sm:-right-7" style={{ transform: `rotate(${lever ? 150 : 0}deg)`, transition: lever ? "transform .25s ease-in" : "transform .6s cubic-bezier(.34,1.56,.64,1)" }}>
        <div className="absolute bottom-0 left-1/2 h-20 w-2 -translate-x-1/2 rounded-full bg-gradient-to-r from-stone-400 via-stone-100 to-stone-500" />
        <div className="absolute -top-2 left-1/2 size-7 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fecaca,#dc2626_55%,#7f1d1d)] shadow-lg" />
      </div>
      <div className="absolute -right-3 top-[66%] h-8 w-5 rounded-md bg-gradient-to-b from-stone-300 to-stone-600 sm:-right-5" />
    </div>
  );
}

// Lucky Digits (the number slot): pick a payout and High or Low, then spin
// the five reels to a number from 00000 to 99999.
export default function LuckyDigitsPage() {
  const game = useArcade("luckydigits");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(20);
  const [payout, setPayout] = useState(2);
  const [side, setSide] = useState("high");
  const [digits, setDigits] = useState([0, 0, 0, 0, 0]);
  const [spinId, setSpinId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lever, setLever] = useState(false);
  const [history, setHistory] = useState([]);
  const [last, setLast] = useState(null);
  const [result, showResult] = useFlash(1900);
  const stops = useRef(null);
  const rtp = game.config?.rtp ?? 0.93;
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 25000;
  const k = Math.min(SPAN - 1, Math.max(1, Math.round((SPAN * rtp) / payout)));
  const exact = (rtp * SPAN) / k;
  const lowBelow = k;
  const highAbove = SPAN - k - 1;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.min(game.config.max_bet, Math.max(a, game.config.min_bet)));
  }, [game.config]);

  const setPay = (v) => setPayout(Math.min(100, Math.max(1.01, Math.round(v * 100) / 100)));
  const stepPay = (d) => {
    sfx.tick();
    setPay(payout + d * (payout >= 10 ? 1 : payout >= 3 ? 0.5 : 0.1));
  };
  const setBet = (v) => setAmount(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));

  const spin = async () => {
    if (busy || instant.busy) return;
    setBusy(true);
    setLast(null);
    setLever(true);
    sfx.lever();
    const data = await instant.play({ amount, payout, side });
    setTimeout(() => setLever(false), 260);
    if (!data) {
      setBusy(false);
      return;
    }
    const n = data.draw.number;
    const target = String(n).padStart(5, "0").split("").map(Number);
    const whir = loops.motor();
    const done = new Promise((resolve) => {
      let left = 5;
      stops.current = () => {
        sfx.reelStop();
        left -= 1;
        if (left === 0) resolve();
      };
    });
    setDigits(target);
    setSpinId(Date.now());
    await Promise.race([done, sleep(4200)]);
    whir.stop(0.1);
    setLast({ n, won: data.won });
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: String(n).padStart(5, "0") });
    setHistory((h) => [{ n, won: data.won, id: Date.now() }, ...h].slice(0, 14));
    instant.shown();
    await sleep(350);
    setBusy(false);
  };

  const cabinet = (
    <section className="relative overflow-clip rounded-[24px] border border-[#f5c451]/30 bg-[radial-gradient(100%_80%_at_30%_0%,#4a1030_0%,#1f0a1f_45%,#0d0612_100%)] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      {/* Art-deco fans in the backdrop. */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[.08]"
        style={{ backgroundImage: "repeating-conic-gradient(from 0deg at 50% 110%, #f5c451 0deg 2deg, transparent 2deg 9deg)" }}
      />
      <header className="relative flex items-center justify-between gap-3 border-b border-[#f5c451]/15 px-3 py-2 sm:px-4">
        <div className="flex select-none items-center gap-2">
          <svg viewBox="0 0 40 40" className="size-8" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="url(#ld-coin)" stroke="#7c4a03" strokeWidth="2" />
            <defs>
              <radialGradient id="ld-coin" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="#fff3c4" />
                <stop offset="0.5" stopColor="#f5c451" />
                <stop offset="1" stopColor="#a16207" />
              </radialGradient>
            </defs>
            <text x="20" y="21" textAnchor="middle" dominantBaseline="central" fill="#7f1d1d" style={{ font: "900 22px 'Lilita One'" }}>
              7
            </text>
          </svg>
          <span className="whitespace-nowrap font-['Cinzel'] text-[clamp(16px,3vw,24px)] font-black tracking-[0.08em] text-transparent bg-gradient-to-b from-[#fff6cf] via-[#f5c451] to-[#a16207] bg-clip-text">LUCKY DIGITS</span>
        </div>
        <span className="whitespace-nowrap rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-amber-100/80">
          <span className="hidden sm:inline">Balance </span>
          <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </header>
      <div className="relative grid grid-cols-1 gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="relative flex flex-col justify-center gap-3 px-6 sm:px-8">
          <div className="flex h-7 items-center gap-1 overflow-hidden">
            {history.map((h) => (
              <span key={h.id} className={cn("ga-pop-in shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black tabular-nums", h.won ? "bg-amber-400 text-amber-950" : "bg-white/10 text-white/60")}>
                {String(h.n).padStart(5, "0")}
              </span>
            ))}
          </div>
          <Machine digits={digits} spinId={spinId} onStop={() => stops.current?.()} lever={lever} win={last?.won} />
          {/* Where the number fell on 00000-99999, with the two winning zones. */}
          <div className="relative mx-auto mt-1 h-3 w-full max-w-[420px] rounded-full bg-white/10">
            <div className={cn("absolute inset-y-0 left-0 rounded-l-full", side === "low" ? "bg-sky-400" : "bg-sky-400/30")} style={{ width: `${(k / SPAN) * 100}%` }} />
            <div className={cn("absolute inset-y-0 right-0 rounded-r-full", side === "high" ? "bg-fuchsia-400" : "bg-fuchsia-400/30")} style={{ width: `${(k / SPAN) * 100}%` }} />
            {last && <span className="ga-pop-in absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 shadow-[0_0_10px_#fbbf24]" style={{ left: `${(last.n / (SPAN - 1)) * 100}%` }} />}
          </div>
          <div className="mx-auto flex w-full max-w-[420px] justify-between text-[10px] font-bold text-white/45">
            <span>00000</span>
            <span>99999</span>
          </div>
          <ResultPlate result={result} />
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/35 p-3">
          <div>
            <p className="mb-1 text-[11px] font-semibold text-white/60">Pick a side · win chance {((k / SPAN) * 100).toFixed(2)}%</p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
              {[
                ["high", `Higher than ${highAbove}`],
                ["low", `Lower than ${lowBelow}`],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    sfx.click();
                    setSide(key);
                  }}
                  className={cn("rounded-lg px-2 py-2 text-xs font-black tabular-nums transition-colors", side === key ? (key === "high" ? "bg-fuchsia-500 text-white" : "bg-sky-500 text-white") : "text-white/60 hover:text-white")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold text-white/60">Payout (x1.01 to x100)</p>
            <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1">
              <button type="button" disabled={busy || payout <= 1.01} onClick={() => stepPay(-1)} className="flex size-9 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-40" aria-label="Lower payout">
                <ChevronLeft className="size-5" />
              </button>
              <input
                inputMode="decimal"
                value={payout}
                disabled={busy}
                onChange={(e) => setPay(Number(e.target.value) || 1.01)}
                className="min-w-0 flex-1 bg-transparent text-center font-display text-xl font-black tabular-nums text-white outline-none"
                aria-label="Payout"
              />
              <button type="button" disabled={busy || payout >= 100} onClick={() => stepPay(1)} className="flex size-9 items-center justify-center rounded-lg bg-white/10 text-white disabled:opacity-40" aria-label="Raise payout">
                <ChevronRight className="size-5" />
              </button>
            </div>
            <p className="mt-1 text-[10px] text-white/45">Pays exactly x{floor2(exact).toFixed(2)}</p>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-semibold text-white/60">
              <span>Amount</span>
              <span>
                {min} - {max}
              </span>
            </div>
            <div className="grid grid-cols-[1fr_auto_auto] gap-1">
              <input
                inputMode="decimal"
                value={amount}
                disabled={busy}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                onBlur={() => setBet(amount)}
                className="min-w-0 rounded-lg bg-black/40 px-3 py-2 text-center font-display text-lg font-black tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-amber-300"
                aria-label="Amount"
              />
              <button type="button" disabled={busy} onClick={() => setBet(amount / 2)} className="rounded-lg bg-white/10 px-3 text-sm font-black text-white">
                /2
              </button>
              <button type="button" disabled={busy} onClick={() => setBet(amount * 2)} className="rounded-lg bg-white/10 px-3 text-sm font-black text-white">
                x2
              </button>
            </div>
            <div className="mt-1 grid grid-cols-4 gap-1">
              {CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    sfx.chip();
                    setBet(c);
                  }}
                  className={cn("rounded-lg py-1.5 text-xs font-black", amount === c ? "bg-amber-400 text-amber-950" : "bg-white/10 text-white")}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={spin}
            disabled={busy || !game.config?.enabled || !(amount >= min)}
            className="ga-btn-3d sticky bottom-2 z-20 h-14 w-full rounded-2xl bg-[linear-gradient(90deg,#ec4899,#f97316,#eab308)] font-display text-lg font-black uppercase tracking-wider text-white shadow-[0_-6px_20px_rgba(0,0,0,.4)] disabled:opacity-60 lg:static lg:shadow-none"
          >
            {busy ? "Spinning…" : "Spin machine"}
          </button>
          <p className="text-center text-[11px] text-white/50">
            Win {formatINR(amount * floor2(exact))} on {side === "high" ? `${highAbove + 1} or more` : `${lowBelow - 1} or less`}
          </p>
        </div>
      </div>
    </section>
  );

  return (
    <GamePage
      wide
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Choose the payout you want, from x1.01 to x100, and whether the machine&apos;s number will be higher or lower. The payout sets the winning range: the bigger the
          payout, the narrower the range. Spin the machine: five reels stop one by one on a number from 00000 to 99999. Land in your range and the bet pays your
          payout.
        </p>
      }
      describe={(row) => `${row.params?.side} x${row.params?.payout} · ${String(row.result?.draw?.number ?? "?").padStart(5, "0")}`}
    />
  );
}
