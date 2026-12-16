import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { Die, RoundTimer } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const RANGES = [
  ["r5", 5, 9],
  ["r10", 10, 14],
  ["r15", 15, 20],
  ["r21", 21, 25],
  ["r26", 26, 30],
];
const TOTALS = Array.from({ length: 26 }, (_, i) => i + 5);
// Ways to roll each total with five dice (out of 7776).
const WAYS = (() => {
  let ways = { 0: 1 };
  for (let d = 0; d < 5; d += 1) {
    const next = {};
    for (const [s, w] of Object.entries(ways)) for (let f = 1; f <= 6; f += 1) next[Number(s) + f] = (next[Number(s) + f] ?? 0) + w;
    ways = next;
  }
  return ways;
})();
const keyOf = (set) => {
  const list = [...set].sort((a, b) => a - b);
  const range = RANGES.find(([, a, b]) => list.length === b - a + 1 && list[0] === a && list.at(-1) === b);
  return range ? range[0] : `s-${list.join(".")}`;
};
const totalsOfKey = (key) => {
  const range = RANGES.find(([k]) => k === key);
  if (range) return TOTALS.filter((n) => n >= range[1] && n <= range[2]);
  return key.startsWith("s-") ? key.slice(2).split(".").map(Number) : [];
};

function Chest({ open }) {
  // Drawn in a frame tall enough for the lid when it swings open behind the chest.
  return (
    <svg viewBox="0 -40 160 160" className="h-full w-full overflow-visible drop-shadow-[0_16px_14px_rgba(0,0,0,.55)]" aria-hidden="true">
      <defs>
        <linearGradient id="md-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b45f25" />
          <stop offset="1" stopColor="#5a2a0c" />
        </linearGradient>
        <linearGradient id="md-inner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b1a06" />
          <stop offset="1" stopColor="#7a3a12" />
        </linearGradient>
        <linearGradient id="md-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#a16207" />
          <stop offset=".5" stopColor="#fde68a" />
          <stop offset="1" stopColor="#a16207" />
        </linearGradient>
        <radialGradient id="md-light" cx=".5" cy="1" r=".8">
          <stop offset="0" stopColor="#fef9c3" stopOpacity=".95" />
          <stop offset="1" stopColor="#fde047" stopOpacity="0" />
        </radialGradient>
      </defs>
      {open && <path d="M22 60 L-30 -60 L190 -60 L138 60 Z" fill="url(#md-light)" className="ga-glow" />}
      {open && (
        <g className="md-lid-open">
          {/* The lid, swung back on its hinge: its inside faces us */}
          <path d="M14 56 L6 -22 Q80 -40 154 -22 L146 56 Z" fill="url(#md-wood)" stroke="#3b1a06" strokeWidth="2" />
          <path d="M22 54 L16 -14 Q80 -30 144 -14 L138 54 Z" fill="url(#md-inner)" />
          <path d="M6 -22 Q80 -40 154 -22 L152 -14 Q80 -32 8 -14 Z" fill="url(#md-gold)" />
          {[44, 116].map((x) => (
            <path key={x} d={`M${x - 5} 56 L${x - 7 + (x < 80 ? -3 : 3)} -28 L${x + 3 + (x < 80 ? -3 : 3)} -28 L${x + 5} 56 Z`} fill="url(#md-gold)" opacity=".85" />
          ))}
        </g>
      )}
      {/* Inside of the chest, then its front */}
      {open && <rect x="20" y="50" width="120" height="10" rx="3" fill="#1c0a02" />}
      <rect x="18" y="56" width="124" height="58" rx="6" fill="url(#md-wood)" stroke="#3b1a06" strokeWidth="2" />
      {[44, 116].map((x) => (
        <rect key={x} x={x - 5} y="56" width="10" height="58" fill="url(#md-gold)" />
      ))}
      <rect x="18" y="56" width="124" height="8" fill="url(#md-gold)" />
      <rect x="70" y="60" width="20" height="16" rx="3" fill="url(#md-gold)" stroke="#78350f" />
      {!open && (
        <g>
          {/* Closed lid */}
          <path d="M18 56 L18 34 Q80 6 142 34 L142 56 Z" fill="url(#md-wood)" stroke="#3b1a06" strokeWidth="2" />
          {[44, 116].map((x) => (
            <path key={x} d={`M${x - 5} 56 L${x - 5} ${x < 80 ? 24 : 24} L${x + 5} ${x < 80 ? 22 : 26} L${x + 5} 56 Z`} fill="url(#md-gold)" />
          ))}
          <rect x="70" y="44" width="20" height="18" rx="3" fill="url(#md-gold)" stroke="#78350f" />
          <circle cx="80" cy="52" r="3.5" fill="#7c3aed" />
        </g>
      )}
      <style>{`@keyframes md-lid-kf{from{transform:scaleY(.25)}to{transform:scaleY(1)}} .md-lid-open{transform-box:fill-box;transform-origin:50% 100%;animation:md-lid-kf .45s cubic-bezier(.3,1.4,.5,1) both}`}</style>
    </svg>
  );
}

// Magic Dice: five dice come out of the chest each round; bet on the
// total (5-30): a range, or any set of totals you tap.
export default function MagicDicePage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("magicdice", {
    onSettled: ({ paid, stake }) => {
      if (stake > 0) showResult({ win: paid, multiplier: paid / stake, label: "Not this time" });
    },
  });
  const { t, open, left, sinceSettle } = v;
  const [picked, setPicked] = useState(new Set());
  const [amount, setAmount] = useState(10);
  const rtp = t.config?.rtp ?? 0.93;
  const min = t.config?.min_bet ?? 10;
  const max = t.config?.max_bet ?? 20000;
  const chance = useMemo(() => [...picked].reduce((s, n) => s + WAYS[n], 0) / 7776, [picked]);
  const multiplier = chance > 0 ? rtp / chance : 0;
  const res = v.round?.status === "settled" ? v.round.result : null;
  const phase = res ? (sinceSettle < 700 ? "open" : sinceSettle < 2600 ? "fly" : "show") : "closed";
  const called = useRef(null);

  useEffect(() => {
    const no = v.round?.round_no;
    if (phase === "open" && called.current !== `o${no}`) {
      called.current = `o${no}`;
      sfx.swell();
    }
    if (phase === "show" && called.current !== `s${no}` && res && sinceSettle < 4500) {
      called.current = `s${no}`;
      sfx.reelStop();
      voice.call(`Total ${res.total}`);
    }
  }, [phase, res, sinceSettle, v.round?.round_no]);

  const toggle = (n) => {
    sfx.click();
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  };
  const pickRange = (a, b) => {
    sfx.click();
    setPicked(new Set(TOTALS.filter((n) => n >= a && n <= b)));
  };
  const placeBet = async () => {
    if (!open || !picked.size || chance >= 1) return;
    await t.placeBet(keyOf(picked), amount);
  };
  const nudge = (d) => {
    sfx.click();
    setAmount((a) => Math.min(max, Math.max(min, a + d * (a >= 1000 ? 100 : 10))));
  };
  const myBets = t.mine.filter((b) => b.round_no === v.round?.round_no);
  const winning = (key) => res && phase === "show" && totalsOfKey(key).includes(res.total);

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] border border-violet-300/20 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        {/* A crystal cave */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#3b2a63_0%,#4c3a7a_35%,#8b6aa8_62%,#e7b8c9_74%,#2a1e45_75%,#1b1430_100%)]" />
        <svg viewBox="0 0 400 260" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[60%] w-full opacity-90" aria-hidden="true">
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} d={`M${i * 40 - 10} 0 L${i * 40 + 12} ${60 + (i % 3) * 35} L${i * 40 + 30} 0 Z`} fill={i % 2 ? "#2e2150" : "#3a2b62"} />
          ))}
          {[60, 150, 300, 350].map((x, i) => (
            <path key={x} d={`M${x} 260 L${x + 10} ${200 - i * 12} L${x + 20} 260 Z`} fill="#c084fc" opacity=".5" className="ga-glow" style={{ animationDelay: `${i * 0.4}s` }} />
          ))}
        </svg>
        <div className="relative">
          <header className="flex items-center justify-between px-3 pt-2.5">
            <div className="select-none font-['Lilita_One'] leading-none [filter:drop-shadow(0_2px_0_#3b0764)]">
              <span className="block text-[clamp(22px,4.5vw,30px)] italic text-[#fbbf24]">Magic</span>
              <span className="block text-[clamp(22px,4.5vw,30px)] text-[#e9d5ff]">DICE</span>
            </div>
            <span className="rounded-full bg-black/40 px-3 py-1 font-display text-sm font-black tabular-nums text-amber-300">{formatINR(profile?.user?.wallet_balance)}</span>
          </header>
          <div className="relative mx-auto flex h-[clamp(200px,34dvh,300px)] w-full max-w-[620px]">
            <div className="absolute bottom-3 left-1/2 h-[62%] w-[34%] max-w-[190px] -translate-x-1/2">
              <Chest open={phase !== "closed"} />
            </div>
            {/* Five dice, out of the chest and into a row */}
            {res &&
              phase !== "open" &&
              res.dice.map((d, i) => (
                <div
                  key={`${v.round?.round_no}-${i}`}
                  className="absolute bottom-[38%] left-1/2 size-[clamp(36px,8vw,52px)]"
                  style={{ "--tx": `${(i - 2) * 125}%`, "--ty": `${-110 - (i % 2) * 40}%`, animation: `md-fly .9s cubic-bezier(.2,.8,.3,1.1) ${i * 140}ms both` }}
                >
                  <Die value={d} className="h-full w-full drop-shadow-[0_8px_8px_rgba(0,0,0,.5)]" />
                </div>
              ))}
            {res && phase === "show" && (
              <div className="ga-pop-in absolute left-1/2 top-2 -translate-x-1/2 rounded-2xl border-2 border-amber-300 bg-black/60 px-5 py-1 text-center backdrop-blur">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80">Total</p>
                <p className="font-['Lilita_One'] text-3xl leading-none text-amber-300">{res.total}</p>
              </div>
            )}
            {/* Past totals */}
            <div className="absolute right-2 top-1 flex flex-col gap-0.5 rounded-lg bg-black/45 p-1">
              {t.history.slice(0, 8).map((h, i) => (
                <span key={h.round_no} className={cn("w-7 rounded text-center text-xs font-black tabular-nums", i === 0 ? "bg-amber-400 text-amber-950" : "text-violet-100")}>
                  {h.winner}
                </span>
              ))}
            </div>
            <ResultPlate result={result} />
          </div>
          <div className="space-y-2 bg-gradient-to-b from-[#1b1430]/40 to-[#120d22] px-3 pb-4 pt-2 sm:px-4">
            <RoundTimer open={open} next={v.next} left={left} total={t.config?.betting_seconds ?? 15} status={open ? "Choose your totals" : phase === "show" ? `Total ${res?.total}` : "The chest opens…"} />
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[11px] font-bold text-violet-200/80">Multiplier</p>
                <p className="font-display text-lg font-black text-white">x{floor2(multiplier).toFixed(2)}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-bold text-violet-200/80">Win amount</p>
                <p className="font-display text-lg font-black text-amber-300">{formatINR(amount * multiplier)}</p>
              </div>
            </div>
            {/* The 26 totals, tap to choose */}
            <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1">
              {TOTALS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => toggle(n)}
                  className={cn(
                    "h-8 rounded-md text-[11px] font-black tabular-nums transition",
                    picked.has(n) ? "bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950" : "bg-white/10 text-violet-100 hover:bg-white/20",
                    res && phase === "show" && res.total === n && "ring-2 ring-lime-400",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-[repeat(5,minmax(0,1fr))_auto] gap-1.5">
              {RANGES.map(([k, a, b]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => pickRange(a, b)}
                  className={cn("rounded-lg py-2 text-xs font-black", keyOf(picked) === k ? "bg-violet-500 text-white" : "bg-white/10 text-violet-100", winning(k) && "ring-2 ring-lime-400")}
                >
                  {a} - {b}
                </button>
              ))}
              <button type="button" onClick={() => (sfx.click(), setPicked(new Set()))} className="flex items-center justify-center rounded-lg bg-white/10 px-2.5 text-violet-100" aria-label="Clear picks">
                <RotateCcw className="size-4" />
              </button>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_clamp(84px,24vw,150px)] gap-2">
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center overflow-hidden rounded-xl bg-white/10">
                  <button type="button" onClick={() => nudge(-1)} className="flex h-11 w-11 items-center justify-center text-white" aria-label="Lower amount">
                    <Minus className="size-4" />
                  </button>
                  <input
                    value={amount}
                    inputMode="decimal"
                    onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
                    onBlur={() => setAmount((a) => Math.min(max, Math.max(min, a)))}
                    className="h-11 min-w-0 flex-1 bg-transparent text-center font-display text-lg font-black text-white outline-none"
                    aria-label="Bet amount"
                  />
                  <button type="button" onClick={() => nudge(1)} className="flex h-11 w-11 items-center justify-center text-white" aria-label="Raise amount">
                    <Plus className="size-4" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    ["Min", () => min],
                    ["x3", (a) => a * 3],
                    ["1/2", (a) => a / 2],
                    ["x2", (a) => a * 2],
                  ].map(([label, f]) => (
                    <button key={label} type="button" onClick={() => (sfx.click(), setAmount((a) => Math.min(max, Math.max(min, Math.round(f(a) * 100) / 100))))} className="rounded-lg bg-white/10 py-1.5 text-xs font-bold text-violet-100">
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={placeBet}
                disabled={!open || !picked.size || chance >= 1 || !t.config?.enabled}
                className="ga-btn-3d w-full rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-700 font-display text-xl font-black text-white disabled:opacity-50"
              >
                BET
              </button>
            </div>
            {myBets.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {myBets.map((b) => (
                  <span key={b.key} className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", winning(b.key) ? "bg-lime-400 text-lime-950" : "bg-white/10 text-violet-100")}>
                    {totalsOfKey(b.key).length > 4 ? `${totalsOfKey(b.key)[0]}-${totalsOfKey(b.key).at(-1)}` : totalsOfKey(b.key).join(", ")} · {formatINR(b.amount)} · x{floor2(b.odds).toFixed(2)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <style>{`@keyframes md-fly{0%{transform:translate(-50%,40%) scale(.3) rotate(0deg);opacity:0}25%{opacity:1}70%{transform:translate(calc(-50% + var(--tx)),var(--ty)) scale(1.1) rotate(540deg)}100%{transform:translate(calc(-50% + var(--tx)),calc(var(--ty) * .6)) scale(1) rotate(720deg);opacity:1}}`}</style>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Every round five dice come out of the chest; their total runs from 5 to 30. While the countdown runs, tap one or more totals (or a range like 15 - 20), set the
          amount and press BET. You win if the total is one of yours; the multiplier is fixed by the chance of your totals, shown before you bet. You can bet several
          times in a round.
        </p>
      </aside>
    </div>
  );
}
