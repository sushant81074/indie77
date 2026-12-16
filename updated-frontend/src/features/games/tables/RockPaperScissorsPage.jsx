import { useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { RoundTimer } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const MOVES = ["rock", "paper", "scissors"];
const NAME = { rock: "Rock", paper: "Paper", scissors: "Scissors" };
const TONE = { rock: "bg-amber-400 text-amber-950", paper: "bg-violet-500 text-white", scissors: "bg-cyan-500 text-cyan-950" };
const PRESETS = [10, 500, 1000, 20000];

// A hand drawn in SVG: a fist, an open palm or a V of two fingers. It points
// up from the wrist at the bottom of a 100x120 box.
function Hand({ move, className, flip }) {
  const finger = (x, y, h, r = 0, w = 13) => <rect x={x} y={y} width={w} height={h} rx={w / 2} transform={`rotate(${r} ${x + w / 2} ${y + h})`} fill="url(#rps-skin)" stroke="#9a5b34" strokeWidth="1.6" />;
  return (
    <svg viewBox="0 0 100 120" className={className} style={flip ? { transform: "scaleY(-1)" } : undefined} aria-hidden="true">
      <defs>
        <linearGradient id="rps-skin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd9b8" />
          <stop offset=".55" stopColor="#f0a979" />
          <stop offset="1" stopColor="#c47a4c" />
        </linearGradient>
        <linearGradient id="rps-cuff" x1="0" x2="1">
          <stop offset="0" stopColor="#1e3a8a" />
          <stop offset=".5" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      {move === "paper" && (
        <g>
          {finger(22, 14, 50, -14)}
          {finger(35, 4, 58, -5)}
          {finger(49, 4, 58, 4)}
          {finger(62, 12, 50, 13)}
        </g>
      )}
      {move === "scissors" && (
        <g>
          {finger(30, 6, 56, -16)}
          {finger(50, 6, 56, 16)}
        </g>
      )}
      {/* Palm / fist */}
      <path d="M24 56 Q22 46 32 46 L72 46 Q82 46 80 58 L78 92 Q76 104 62 104 L38 104 Q24 104 24 92 Z" fill="url(#rps-skin)" stroke="#9a5b34" strokeWidth="1.8" />
      {move !== "paper" && (
        <g stroke="#9a5b34" strokeWidth="1.5" fill="none">
          {/* Curled fingers */}
          {(move === "rock" ? [30, 42, 54, 66] : [54, 66]).map((x) => (
            <path key={x} d={`M${x - 4} 50 Q${x + 2} 40 ${x + 8} 50 L${x + 8} 66 Q${x + 2} 72 ${x - 4} 66 Z`} fill="url(#rps-skin)" />
          ))}
        </g>
      )}
      {/* Thumb */}
      <path d={move === "paper" ? "M80 74 Q96 60 94 52 Q90 48 84 54 L76 66" : "M28 70 Q42 62 56 70 Q50 78 30 80"} fill="url(#rps-skin)" stroke="#9a5b34" strokeWidth="1.6" />
      <rect x="28" y="102" width="44" height="18" rx="4" fill="url(#rps-cuff)" stroke="#0f172a" strokeWidth="1.5" />
      <path d="M32 56 Q50 52 70 56" stroke="#fff" strokeOpacity=".3" strokeWidth="3" fill="none" />
    </svg>
  );
}

// Rock Paper Scissors: every 10 seconds the house throws; pick your move
// and bet. A win pays about x2.29, a tie returns half the bet.
export default function RockPaperScissorsPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2400);
  const v = useRoundView("rps", {
    onSettled: ({ paid, stake }) => {
      if (stake > 0) showResult({ win: paid, multiplier: paid / stake, label: "The house wins" });
    },
  });
  const { t, open, left, sinceSettle } = v;
  const [move, setMove] = useState("rock");
  const [amount, setAmount] = useState(20);
  const balance = profile?.user?.wallet_balance ?? 0;
  const min = t.config?.min_bet ?? 10;
  const max = t.config?.max_bet ?? 20000;
  const res = v.round?.status === "settled" ? v.round.result : null;
  const reveal = res && sinceSettle >= 1100;
  const called = useRef(null);

  useEffect(() => {
    if (reveal && called.current !== v.round?.round_no && sinceSettle < 3500) {
      called.current = v.round?.round_no;
      sfx.thud();
      voice.call(NAME[res.house]);
    }
  }, [reveal, res, sinceSettle, v.round?.round_no]);

  const outcome = (m) => (!reveal ? null : m === res.house ? "tie" : { rock: "scissors", paper: "rock", scissors: "paper" }[m] === res.house ? "win" : "lose");
  const clamp = (a) => Math.min(max, Math.max(min, Math.round(a * 100) / 100));
  const pays = floor2(v.odds.rock ?? 2.29);

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] border border-white/10 bg-[#0b1220] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        {/* History of house throws */}
        <div className="flex items-center gap-1.5 overflow-hidden px-3 py-2">
          {t.history.slice(0, 16).map((h) => (
            <span key={h.round_no} className={cn("flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-black", TONE[h.winner])}>
              {h.winner?.[0]?.toUpperCase()}
            </span>
          ))}
        </div>
        {/* The arena */}
        <div className="relative mx-3 h-[clamp(240px,42dvh,360px)] overflow-hidden rounded-2xl bg-[radial-gradient(70%_60%_at_50%_15%,#1d4ed8_0%,#172554_45%,#020617_100%)]">
          {Array.from({ length: 30 }, (_, i) => (
            <span key={i} className="ga-glow absolute size-1 rounded-full bg-sky-200" style={{ left: `${(i * 31) % 100}%`, top: `${(i * 17) % 45}%`, animationDelay: `${(i % 6) * 0.25}s` }} />
          ))}
          <div className="absolute left-3 top-2 w-[28%] font-['Lilita_One'] text-[clamp(12px,3vw,18px)] leading-tight text-white [text-shadow:0_2px_0_#000]">Rock Paper Scissors</div>
          <div className="absolute left-3 top-[22%] font-['Orbitron'] text-[clamp(16px,4vw,24px)] font-black tabular-nums text-white">{open ? `00:${String(Math.ceil(left)).padStart(2, "0")}` : "--:--"}</div>
          <span className="absolute right-3 top-2 flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-bold text-white">
            <Users className="size-3.5" /> {v.players}
          </span>
          {/* Ring ropes and floor */}
          <div className="absolute inset-x-0 bottom-0 h-[38%] bg-[linear-gradient(180deg,#cbd5e1,#64748b)] [clip-path:polygon(8%_0,92%_0,100%_100%,0_100%)]" />
          {/* Three ring ropes stretched above the floor between the corner posts */}
          {[8, 92].map((x) => (
            <div key={x} className="absolute bottom-[37%] h-[17%] w-2 -translate-x-1/2 rounded-t bg-gradient-to-b from-slate-200 to-slate-500 shadow" style={{ left: `${x}%` }}>
              <span className={cn("absolute -top-1 left-1/2 size-3 -translate-x-1/2 rounded-full", x < 50 ? "bg-red-500" : "bg-blue-500")} />
            </div>
          ))}
          {[0, 1, 2].map((i) => (
            <div key={i} className="absolute inset-x-[8%] h-1 rounded bg-gradient-to-r from-red-500 via-white to-blue-500 opacity-85 shadow-[0_2px_3px_rgba(0,0,0,.4)]" style={{ bottom: `${40 + i * 5.5}%` }} />
          ))}
          {/* The house hand comes down from the top */}
          <div className={cn("absolute left-1/2 top-0 w-[clamp(90px,22vw,130px)] -translate-x-1/2", !reveal && "rps-bob")}>
            <Hand move={reveal ? res.house : "rock"} flip className="w-full drop-shadow-[0_12px_12px_rgba(0,0,0,.6)]" />
          </div>
          <p className={cn("absolute inset-x-0 top-[33%] text-center font-['Lilita_One'] text-[clamp(18px,4vw,26px)] text-white [text-shadow:0_2px_8px_#000]", reveal && "ga-pop-in")}>
            {open ? "Place Your Bet" : reveal ? `House: ${NAME[res.house]}` : "Rock… Paper… Scissors…"}
          </p>
          {/* Your choices */}
          <div className="absolute inset-x-0 bottom-3 flex items-end justify-center gap-[4%]">
            {MOVES.map((m) => {
              const o = outcome(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => (sfx.click(), setMove(m))}
                  className={cn(
                    "relative flex size-[clamp(76px,20vw,110px)] items-center justify-center rounded-full border-4 bg-white/10 backdrop-blur transition",
                    move === m ? "border-amber-400 bg-amber-400/20 shadow-[0_0_24px_rgba(251,191,36,.6)]" : "border-white/25",
                    o === "win" && "border-lime-400 shadow-[0_0_24px_rgba(163,230,53,.8)]",
                    o === "lose" && "opacity-50",
                  )}
                  aria-pressed={move === m}
                >
                  <Hand move={m} className="h-[78%]" />
                  <span className="absolute -bottom-2 rounded-full bg-slate-700 px-2 text-[10px] font-bold text-white">{NAME[m]}</span>
                  {v.myOn(m) > 0 && <span className="absolute -top-2 rounded-full bg-amber-500 px-1.5 text-[10px] font-black text-white">{formatINR(v.myOn(m))}</span>}
                </button>
              );
            })}
          </div>
          <ResultPlate result={result} />
        </div>
        <div className="space-y-2 p-3">
          <RoundTimer open={open} next={v.next} left={left} total={t.config?.betting_seconds ?? 10} status={open ? `Win x${pays.toFixed(2)} · tie returns half` : reveal ? "Next round soon" : "Bets closed"} />
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white">Amount</span>
            <span className="text-slate-400">
              Bet limits {min} - {max.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="grid grid-cols-[1fr_auto_auto_1fr] gap-1.5">
            <input
              value={amount}
              inputMode="decimal"
              onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
              onBlur={() => setAmount((a) => clamp(a))}
              className="h-11 min-w-0 rounded-lg border border-white/15 bg-[#1e293b] text-center font-display text-lg font-black text-white outline-none"
              aria-label="Bet amount"
            />
            <button type="button" onClick={() => (sfx.click(), setAmount((a) => clamp(a / 2)))} className="h-11 rounded-lg bg-[#1e293b] px-3 text-sm font-bold text-white">
              /2
            </button>
            <button type="button" onClick={() => (sfx.click(), setAmount((a) => clamp(a * 2)))} className="h-11 rounded-lg bg-[#1e293b] px-3 text-sm font-bold text-white">
              x2
            </button>
            <button type="button" onClick={() => (sfx.click(), setAmount(clamp(Math.floor(balance))))} className="ga-btn-3d h-11 rounded-lg bg-gradient-to-b from-green-400 to-green-600 text-sm font-black text-white">
              All In
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => (sfx.chip(), setAmount(clamp(p)))} className="h-9 rounded-lg bg-[#1e293b] text-sm font-bold text-white">
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => open && t.placeBet(move, amount)}
            disabled={!open || !t.config?.enabled}
            className="ga-btn-3d h-12 w-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 font-display text-lg font-black text-amber-950 disabled:opacity-50"
          >
            Place Bet on {NAME[move]}
          </button>
        </div>
        <style>{`@keyframes rps-bob{0%,100%{transform:translate(-50%,-18%)}50%{transform:translate(-50%,0)}} .rps-bob{animation:rps-bob .5s ease-in-out infinite}`}</style>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          A new round starts every few seconds and bets are open for {t.config?.betting_seconds ?? 10} seconds. Set your amount, choose Rock, Paper or Scissors and press
          Place Bet. Then the house throws: beat it and win x{pays.toFixed(2)}, tie and get half your bet back, lose and the bet is gone. Rock beats scissors, scissors beat
          paper, paper beats rock.
        </p>
      </aside>
    </div>
  );
}
