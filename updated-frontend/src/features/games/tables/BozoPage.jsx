import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { BetTools, ChipRail, Die, RoundTimer, Stake, useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000, 5000];
const TOTALS = [
  ["small", "Small", "3-10"],
  ["odd", "Odd", "3-5-7"],
  ["even", "Even", "4-6-8"],
  ["big", "Big", "11-18"],
];

// Bozó Brasileiro: the dealer shakes a cup of three dice (two white, one
// red) and rolls them. Bet on the white or red rows (a white bet pays more
// the more dice match) or on Small, Big, Odd or Even.
export default function BozoPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("bozo", {
    onSettled: ({ paid, stake }) => {
      if (stake > 0) showResult({ win: paid, multiplier: paid / stake, label: "No match" });
    },
  });
  const { t, open, left, sinceSettle } = v;
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const phase = res ? (sinceSettle < 1700 ? "shake" : sinceSettle < 2300 ? "lift" : "show") : "cover";
  const dice = res?.dice;
  const called = useRef(null);
  useEffect(() => {
    if (phase === "shake" && called.current !== `s${v.round?.round_no}`) {
      called.current = `s${v.round?.round_no}`;
      sfx.shuffle();
    }
    if (phase === "show" && called.current !== `d${v.round?.round_no}` && dice && sinceSettle < 4000) {
      called.current = `d${v.round?.round_no}`;
      sfx.thud();
      voice.call(`${dice[0]}, ${dice[1]}, red ${dice[2]}. Total ${res.total}`);
    }
  }, [phase, dice, res, sinceSettle, v.round?.round_no]);

  const odds = (k) => floor2(v.odds[k] ?? 0);
  const wins = (key) => {
    if (phase !== "show" || !dice) return false;
    if (key.startsWith("w")) return dice.includes(Number(key.slice(1)));
    if (key.startsWith("r")) return dice[2] === Number(key.slice(1));
    if (key === "small") return res.total <= 10;
    if (key === "big") return res.total >= 11;
    return key === "odd" ? res.total % 2 === 1 : res.total % 2 === 0;
  };
  const last = t.history[0]?.winner?.split("-").map(Number);
  const status = open ? "Place your bets" : phase === "shake" ? "Shaking the cup…" : phase === "lift" ? "Rolling…" : res ? `Total ${res.total}` : "Next round soon";

  const spot = (key, body, className) => (
    <button
      key={key}
      type="button"
      disabled={!open || !t.config?.enabled}
      onClick={() => bets.place(key)}
      className={cn(
        "relative flex items-center justify-center rounded-md border-2 transition enabled:hover:brightness-125 disabled:cursor-default",
        wins(key) ? "border-amber-300 bg-amber-300/30 shadow-[0_0_18px_rgba(252,211,77,.7)]" : "border-[#d8c3a5]/50 bg-black/25",
        className,
      )}
    >
      {body}
      <Stake amount={v.myOn(key)} />
    </button>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] border-[3px] border-[#5c3a1e] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        {/* Planked wooden table */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,#8a5a34_0_70px,#7c4f2c_70px_72px,#93603a_72px_142px,#6d4425_142px_144px)]" />
        <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_30%,rgba(255,220,170,.18),rgba(0,0,0,.55))]" />
        <div className="relative">
          <header className="flex items-center justify-between px-3 pt-2.5">
            <div className="select-none font-['Lilita_One'] leading-[.85] [filter:drop-shadow(0_2px_0_#14532d)]">
              <p className="text-[clamp(22px,4.5vw,30px)] text-[#facc15]">BOZÓ</p>
              <p className="text-[clamp(11px,2.2vw,14px)] tracking-wide text-[#4ade80]">BRASILEIRO</p>
            </div>
            {/* Last roll on a plank */}
            <div className="flex flex-col items-center rounded-lg bg-[#5c3a1e]/90 px-3 py-1 shadow-[0_4px_10px_rgba(0,0,0,.5)]">
              <span className="text-[9px] font-bold uppercase tracking-wider text-amber-100/80">Game result</span>
              <div className="flex gap-1">
                {(last ?? [0, 0, 0]).map((d, i) => (d ? <Die key={i} value={d} red={i === 2} className="size-6" /> : <span key={i} className="size-6 rounded bg-black/30" />))}
              </div>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-bold text-amber-50">
              <Users className="size-3.5" /> {v.players}
            </span>
          </header>
          {/* The cup and the dice */}
          <div className="relative mx-auto h-[clamp(130px,24dvh,200px)] w-full max-w-[520px]">
            <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-3">
              {dice &&
                (phase === "lift" || phase === "show") &&
                dice.map((d, i) => (
                  <Die
                    key={i}
                    value={d}
                    red={i === 2}
                    className={cn("size-[clamp(40px,9vw,58px)] drop-shadow-[0_8px_8px_rgba(0,0,0,.5)]", phase === "show" && "ga-drop-in")}
                    style={{ transform: `rotate(${(i - 1) * 12}deg)`, animationDelay: `${i * 90}ms` }}
                  />
                ))}
            </div>
            <div
              className={cn("absolute left-1/2 top-1/2 h-[86%] w-[clamp(110px,26vw,150px)] transition-all duration-500 ease-out", phase === "shake" && "bz-shake", (phase === "lift" || phase === "show") && "opacity-0")}
              style={{ transform: `translate(-50%, ${phase === "lift" || phase === "show" ? "-120%" : "-50%"})` }}
            >
              <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-[0_14px_14px_rgba(0,0,0,.55)]" aria-hidden="true">
                <defs>
                  <linearGradient id="bz-cup" x1="0" x2="1">
                    <stop offset="0" stopColor="#64748b" />
                    <stop offset=".3" stopColor="#f1f5f9" />
                    <stop offset=".55" stopColor="#cbd5e1" />
                    <stop offset="1" stopColor="#475569" />
                  </linearGradient>
                </defs>
                <path d="M14 112 L26 14 Q60 4 94 14 L106 112 Z" fill="url(#bz-cup)" stroke="#334155" strokeWidth="2" />
                <ellipse cx="60" cy="112" rx="46" ry="7" fill="#475569" />
                <path d="M20 70 L100 70" stroke="#94a3b8" strokeWidth="3" />
                <path d="M34 20 Q38 60 30 106" stroke="#fff" strokeOpacity=".4" strokeWidth="6" strokeLinecap="round" fill="none" />
              </svg>
            </div>
            <ResultPlate result={result} />
          </div>
          <div className="space-y-2 px-2.5 pb-3 sm:px-4">
            <RoundTimer open={open} next={v.next} left={left} total={t.config?.betting_seconds ?? 15} status={status} />
            {/* Main markets: white row and red row */}
            <div className="rounded-xl border-2 border-[#d8c3a5]/60 bg-[#3d2512]/70 p-1.5 shadow-[inset_0_0_16px_rgba(0,0,0,.5)]">
              <div className="grid grid-cols-6 gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((n) => spot(`w${n}`, <span className="font-['Lilita_One'] text-[clamp(22px,5vw,32px)] leading-none text-slate-100 [text-shadow:0_2px_0_#000]">{n}</span>, "h-12 sm:h-14"))}
                {[1, 2, 3, 4, 5, 6].map((n) => spot(`r${n}`, <span className="font-['Lilita_One'] text-[clamp(22px,5vw,32px)] leading-none text-red-500 [text-shadow:0_2px_0_#000]">{n}</span>, "h-12 sm:h-14"))}
              </div>
              <div className="mt-1 flex justify-between px-1 text-[9px] font-bold text-amber-100/70 sm:text-[10px]">
                <span>White: 1 die x{odds("w1").toFixed(2)} · 2 dice x{floor2((v.odds.w1 ?? 0) * 1.5).toFixed(2)} · 3 dice x{floor2((v.odds.w1 ?? 0) * 2).toFixed(2)}</span>
                <span>Red x{odds("r1").toFixed(2)}</span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {TOTALS.map(([key, label, sub]) =>
                spot(
                  key,
                  <span className="flex flex-col items-center leading-tight">
                    <span className="text-xs font-black text-amber-300">x{odds(key).toFixed(2)}</span>
                    <span className="text-[11px] font-black uppercase text-white">{label}</span>
                    <span className="text-[9px] text-amber-100/70">{sub}</span>
                  </span>,
                  "h-14",
                ),
              )}
            </div>
            <ChipRail chips={CHIPS} chip={bets.chip} setChip={bets.setChip} />
            <BetTools bets={bets} open={open} />
            <div className="flex items-center justify-between rounded-xl bg-black/45 px-3 py-1.5 text-xs">
              <span className="text-amber-100/70">
                Balance <b className="ml-1 tabular-nums text-amber-300">{formatINR(profile?.user?.wallet_balance)}</b>
              </span>
              <span className="text-amber-100/70">
                Total bet <b className="ml-1 tabular-nums text-amber-300">{formatINR(v.staked)}</b>
              </span>
            </div>
          </div>
        </div>
        <style>{`@keyframes bz-shake{0%,100%{rotate:0deg}20%{rotate:-14deg}40%{rotate:12deg}60%{rotate:-10deg}80%{rotate:9deg}} .bz-shake{animation:bz-shake .32s ease-in-out infinite}`}</style>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Three dice are rolled from the cup each round: two white and one red. Place chips before the countdown ends. A White number wins when any die shows it (the red
          die counts too) and pays more for more matches: x{odds("w1").toFixed(2)} for one, x{floor2((v.odds.w1 ?? 0) * 1.5).toFixed(2)} for two and x
          {floor2((v.odds.w1 ?? 0) * 2).toFixed(2)} for three. A Red number wins only on the red die (x{odds("r1").toFixed(2)}). Small (3-10), Big (11-18), Odd and Even
          are on the total of all three dice (x{odds("small").toFixed(2)}).
        </p>
      </aside>
    </div>
  );
}
