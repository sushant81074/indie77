import { useEffect, useRef } from "react";
import { History, Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { BetTools, ChipRail, RoundTimer, useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";
import { brandWord } from "@/config/brand";

const CHIPS = [10, 50, 200, 500, 2000];
const KEYS = ["r1", "r2", "r3", "r4", "r6", "w"];
const LABEL = { r1: "1", r2: "2", r3: "3", r4: "4", r6: "6", w: "W" };
const CALL = { r1: "Single", r2: "Two runs", r3: "Three runs", r4: "Four!", r6: "Six!", w: "Out!" };
// The reveal (ms after the round settles): run-up, release, bounce, the shot.
const RELEASE = 1000;
const BOUNCE = 1400;
const AT_BAT = 1650;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => 1 - (1 - k) ** 2;

// Where things stand on the 400 x 260 stage.
const CREASE = { x: 112, y: 236 };
const STUMPS = { x: 74, y: 236 };
const FAR = { x: 312, y: 132 };

/** The floodlit stadium: sky, light towers, tiered stands, boards, outfield and the pitch in perspective. */
function Stadium() {
  return (
    <g>
      <defs>
        <linearGradient id="bc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1530" />
          <stop offset=".6" stopColor="#3b3f6b" />
          <stop offset="1" stopColor="#c08a5a" />
        </linearGradient>
        <pattern id="bc-crowd" width="7" height="6" patternUnits="userSpaceOnUse">
          <rect width="7" height="6" fill="#1f2937" />
          <circle cx="1.8" cy="2.2" r="1.3" fill="#fca5a5" />
          <circle cx="5.2" cy="3.6" r="1.3" fill="#e5e7eb" />
          <circle cx="3.4" cy="5.3" r="1" fill="#93c5fd" />
          <circle cx="6.4" cy="1" r=".9" fill="#fde68a" />
        </pattern>
        <linearGradient id="bc-grass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f8a3a" />
          <stop offset="1" stopColor="#1e6b2a" />
        </linearGradient>
        <linearGradient id="bc-pitch" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#d9b77c" />
          <stop offset="1" stopColor="#b8925a" />
        </linearGradient>
        <radialGradient id="bc-lamp" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fffbeb" stopOpacity=".95" />
          <stop offset="1" stopColor="#fffbeb" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="70" fill="url(#bc-sky)" />
      {/* Floodlight towers */}
      {[34, 366].map((x) => (
        <g key={x}>
          <path d={`M${x - 3} 70 L${x - 1} 14 L${x + 1} 14 L${x + 3} 70 Z`} fill="#475569" />
          <rect x={x - 12} y="6" width="24" height="12" rx="1.5" fill="#cbd5e1" stroke="#334155" strokeWidth=".8" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} cx={x - 9 + (i % 4) * 6} cy={9.5 + Math.floor(i / 4) * 5} r="1.8" fill="#fffbeb" />
          ))}
          <circle cx={x} cy="12" r="38" fill="url(#bc-lamp)" />
        </g>
      ))}
      {/* Stands: three tiers with a roof */}
      <path d="M0 30 L400 26 L400 34 L0 38 Z" fill="#94a3b8" />
      <path d="M0 38 L400 34 L400 58 L0 62 Z" fill="url(#bc-crowd)" />
      <path d="M0 62 L400 58 L400 62 L0 66 Z" fill="#334155" />
      <path d="M0 66 L400 62 L400 88 L0 92 Z" fill="url(#bc-crowd)" />
      <path d="M0 92 L400 88 L400 92 L0 96 Z" fill="#334155" />
      <path d="M0 96 L400 92 L400 104 L0 108 Z" fill="url(#bc-crowd)" opacity=".9" />
      {/* Sight screen and the boundary boards */}
      <rect x="296" y="78" width="40" height="28" fill="#f8fafc" opacity=".9" />
      <path d="M0 108 L400 104 L400 114 L0 118 Z" fill="#1d4ed8" />
      {[brandWord(), "BATTLE CRICKET", brandWord(), "★ SIX ★", brandWord()].map((t, i) => (
        <text key={i} x={40 + i * 80} y={114.5 - i * 0.8} textAnchor="middle" fontSize="6" fontWeight="900" fill="#fde047" letterSpacing="1">
          {t}
        </text>
      ))}
      {/* Outfield with mowing stripes in perspective */}
      <path d="M0 118 L400 114 L400 260 L0 260 Z" fill="url(#bc-grass)" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${-60 + i * 70} 260 L${170 + i * 30} 116 L${185 + i * 30} 116 L${-25 + i * 70} 260 Z`} fill="#000" opacity=".06" />
      ))}
      <path d="M0 124 Q200 112 400 120" stroke="#fff" strokeWidth="1.4" fill="none" opacity=".75" />
      {/* The pitch, narrowing towards the bowler's end */}
      <path d={`M10 250 L190 222 L${FAR.x + 22} ${FAR.y + 4} L${FAR.x - 8} ${FAR.y + 2} Z`} fill="url(#bc-pitch)" />
      <path d="M38 238 L176 218 M78 252 L196 232" stroke="#fff" strokeWidth="1.6" opacity=".85" />
      <path d={`M${FAR.x - 18} ${FAR.y + 8} L${FAR.x + 20} ${FAR.y + 4}`} stroke="#fff" strokeWidth="1" opacity=".8" />
      {/* Far stumps */}
      {[0, 3, 6].map((d) => (
        <rect key={d} x={FAR.x - 3 + d} y={FAR.y - 12} width="1.6" height="13" fill="#f5deb3" />
      ))}
    </g>
  );
}

/** The batsman, side-on at his crease: helmet with grille, pads, gloves and bat. */
function Batsman({ swing, run, look }) {
  // swing 0 (backlift) .. 1 (follow-through); run 0..1 along the pitch.
  // Backlift up and behind (away from the bowler), then down and through towards him.
  const bat = lerp(135, -110, swing);
  const x = CREASE.x + run * 70;
  const y = CREASE.y - run * 30;
  const sc = 1 - run * 0.28;
  return (
    <g transform={`translate(${x} ${y}) scale(${sc})`}>
      <ellipse cx="0" cy="1" rx="26" ry="4" fill="#000" opacity=".35" />
      {/* Back leg, front leg with pads */}
      <path d="M-8 -58 L-12 -30 L-14 -4" stroke="#f1f5f9" strokeWidth="11" strokeLinecap="round" fill="none" />
      <path d="M6 -58 L12 -30 L14 -4" stroke="#ffffff" strokeWidth="12" strokeLinecap="round" fill="none" />
      {[-26, -18, -10].map((yy) => (
        <path key={yy} d={`M${8} ${yy} l9 1`} stroke="#cbd5e1" strokeWidth="1.2" />
      ))}
      <path d="M-22 -1 h12 M8 -1 h16" stroke="#111827" strokeWidth="6" strokeLinecap="round" />
      {/* Body: blue jersey with a number */}
      <path d="M-16 -98 Q0 -104 16 -98 L18 -56 L-16 -56 Z" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.5" />
      <path d="M-16 -80 h34" stroke="#facc15" strokeWidth="3" />
      <text x="1" y="-62" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fde047">
        18
      </text>
      {/* Arms and the bat */}
      <g transform={`rotate(${bat} 6 -86)`}>
        <path d="M-6 -90 L12 -80" stroke="#1d4ed8" strokeWidth="8" strokeLinecap="round" />
        <rect x="9" y="-86" width="9" height="10" rx="3" fill="#f8fafc" stroke="#94a3b8" />
        <rect x="11.5" y="-80" width="4" height="12" fill="#1f2937" />
        <path d="M9 -68 h10 l1 42 q-6 4 -12 0 Z" fill="#f5deb3" stroke="#a16207" strokeWidth="1.2" />
        <path d="M14 -64 v34" stroke="#d4a373" strokeWidth="1" />
      </g>
      {/* Helmet with peak and grille, looking at the bowler */}
      <g transform={`rotate(${look} 2 -112)`}>
        <circle cx="2" cy="-112" r="12" fill="#c68a5c" />
        <path d="M-11 -112 Q-10 -128 4 -127 Q16 -126 16 -114 L20 -112 L-11 -112 Z" fill="#1e3a8a" />
        <path d="M14 -114 L22 -112" stroke="#1e3a8a" strokeWidth="3" />
        <path d="M10 -110 L18 -101 M12 -112 L20 -104 M9 -106 L19 -106" stroke="#cbd5e1" strokeWidth="1.4" />
      </g>
    </g>
  );
}

/** The bowler, small at the far end: run-up and a windmill arm. */
function Bowler({ x, y, arm, sc }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${sc})`}>
      <ellipse cx="0" cy="1" rx="12" ry="2.5" fill="#000" opacity=".3" />
      <path d="M-3 -18 L-7 0 M3 -18 L7 0" stroke="#e2e8f0" strokeWidth="5" strokeLinecap="round" />
      <path d="M-7 -40 Q0 -44 7 -40 L6 -17 L-6 -17 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
      <g transform={`rotate(${arm} 0 -36)`}>
        <path d="M0 -36 L0 -54" stroke="#dc2626" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="0" cy="-56" r="2.6" fill="#c68a5c" />
      </g>
      <circle cx="0" cy="-46" r="6" fill="#c68a5c" />
      <path d="M-6 -48 Q0 -55 6 -48" fill="#111827" />
    </g>
  );
}

// Battle Cricket: one ball is bowled every round. Bet on what the batsman
// scores: 1, 2, 3, 4 or 6 runs, or a wicket.
export default function BattleCricketPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("battlecricket", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const { t, open, left, sinceSettle } = v;
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const s = res && sinceSettle != null ? sinceSettle : null;
  const out = res?.outcome;

  // The bowler runs in from beyond the far stumps and lets go at the crease.
  const runK = s == null ? 0 : clamp01(s / RELEASE);
  const bowler = { x: lerp(368, FAR.x + 6, runK), y: lerp(128, FAR.y + 2, runK), sc: 0.72 };
  const arm = s == null ? -20 : s < RELEASE ? -20 + runK * 190 : 170 + clamp01((s - RELEASE) / 260) * 100;
  // The ball: hand -> bounce -> bat (growing as it comes at us), then the shot.
  let ball = null;
  if (s != null && s >= RELEASE) {
    if (s < BOUNCE) {
      const k = (s - RELEASE) / (BOUNCE - RELEASE);
      ball = { x: lerp(FAR.x + 4, 205, k), y: lerp(FAR.y - 44, 214, k * k), r: lerp(1.8, 3.4, k) };
    } else if (s < AT_BAT || out === "w") {
      const k = clamp01((s - BOUNCE) / (AT_BAT - BOUNCE));
      ball = out === "w" && s > AT_BAT ? { x: lerp(130, STUMPS.x + 4, clamp01((s - AT_BAT) / 160)), y: lerp(196, 212, clamp01((s - AT_BAT) / 160)), r: 4 } : { x: lerp(205, 130, k), y: lerp(214, 196 - Math.sin(Math.PI * k) * 10, k), r: lerp(3.4, 4, k) };
      if (out === "w" && s > AT_BAT + 160) ball = null;
    } else {
      const k = clamp01((s - AT_BAT) / (out === "r6" ? 1600 : out === "r4" ? 1100 : 1300));
      if (out === "r6") ball = { x: lerp(132, 330, k), y: 190 - Math.sin(Math.PI * Math.min(1, k * 0.85)) * 230, r: 4 + Math.sin(Math.PI * k) * 5 };
      else if (out === "r4") ball = { x: lerp(132, 420, ease(k)), y: lerp(196, 175, ease(k)), r: 4 - k };
      else ball = { x: lerp(132, out === "r1" ? 220 : out === "r2" ? 260 : 300, ease(k)), y: lerp(196, out === "r1" ? 175 : 160, ease(k)), r: 4 - k * 1.5 };
    }
  }
  const swing = s == null ? 0 : out === "w" ? clamp01((s - (AT_BAT - 120)) / 300) * 0.55 : clamp01((s - (AT_BAT - 170)) / 240);
  const runs = out && ["r1", "r2", "r3"].includes(out) && s > AT_BAT + 350 ? Math.min(Number(LABEL[out]), Math.floor((s - AT_BAT - 350) / 650) + 1) : 0;
  const leg = runs ? clamp01(((s - AT_BAT - 350) % 650) / 650) : 0;
  const runPos = runs ? (runs % 2 ? leg : 1 - leg) : 0;
  const stumpsHit = out === "w" && s > AT_BAT + 160;
  const shown = res && s > AT_BAT + 800;
  const look = ball && s != null && s > AT_BAT && out !== "w" ? -18 : 0;

  const called = useRef(null);
  useEffect(() => {
    const no = v.round?.round_no;
    if (!res || s == null || s > 4600) return;
    if (s >= AT_BAT && called.current !== `b${no}` && called.current !== `r${no}`) {
      called.current = `b${no}`;
      if (out === "w") sfx.thud();
      else sfx.bat?.();
    }
    if (shown && called.current !== `r${no}`) {
      called.current = `r${no}`;
      if (out === "r6" || out === "r4") sfx.crowd?.(0.2);
      voice.call(CALL[out], { interrupt: false });
    }
  }, [res, s, shown, out, v.round?.round_no]);

  const status = open ? "Place your bets" : !res ? "Getting the bets in…" : shown ? (out === "w" ? "WICKET!" : `${LABEL[out]} run${out === "r1" ? "" : "s"}`) : "Bowling…";

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[760px] overflow-hidden rounded-[24px] border border-white/10 bg-[#0b1224] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] md:max-w-[1100px]">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(300px,340px)]">
          <div>
            <div className="relative grid grid-cols-[minmax(0,1fr)_40px]">
              {/* The ground */}
              <div className="relative aspect-[400/260] max-h-[44dvh] w-full overflow-hidden md:max-h-[calc(100dvh-230px)]">
                <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className={cn("absolute inset-0 h-full w-full", out === "r6" && shown && "bc-shake")} aria-hidden="true">
                  <Stadium />
                  <Bowler x={bowler.x} y={bowler.y} arm={arm} sc={bowler.sc} />
                  {/* Near stumps and bails (scattered on a wicket) */}
                  <g>
                    {[0, 6, 12].map((d, i) => (
                      <rect
                        key={d}
                        x={STUMPS.x - 6 + d}
                        y={STUMPS.y - 44}
                        width="3.2"
                        height="44"
                        rx="1"
                        fill="#f5deb3"
                        stroke="#92400e"
                        strokeWidth=".6"
                        style={stumpsHit ? { transform: `rotate(${(i - 1) * 32 - 10}deg)`, transformOrigin: `${STUMPS.x - 4.4 + d}px ${STUMPS.y}px`, transition: "transform .25s ease-out" } : undefined}
                      />
                    ))}
                    {[0, 1].map((b) => (
                      <rect
                        key={b}
                        x={STUMPS.x - 6 + b * 7}
                        y={STUMPS.y - 46}
                        width="8"
                        height="2.2"
                        rx="1"
                        fill="#92400e"
                        style={stumpsHit ? { transform: `translate(${b ? 22 : -18}px, -38px) rotate(${b ? 200 : -160}deg)`, transformBox: "fill-box", transformOrigin: "center", transition: "transform .45s ease-out" } : undefined}
                      />
                    ))}
                  </g>
                  <Batsman swing={swing} run={runPos} look={look} />
                  {ball && (
                    <g transform={`translate(${ball.x} ${ball.y})`}>
                      <ellipse cx="0" cy={Math.max(0, 230 - ball.y) * 0.04 + ball.r + 1} rx={ball.r} ry={ball.r * 0.35} fill="#000" opacity=".25" />
                      <circle r={ball.r} fill="#dc2626" stroke="#7f1d1d" strokeWidth=".8" />
                      <path d={`M${-ball.r * 0.5} ${-ball.r * 0.8} Q${-ball.r} 0 ${-ball.r * 0.5} ${ball.r * 0.8}`} stroke="#fde68a" strokeWidth=".7" fill="none" />
                    </g>
                  )}
                </svg>
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-300/50 bg-black/70 px-4 py-1 text-[11px] font-black tracking-wider text-amber-200">
                  {open ? `PLACE YOUR BETS · ${Math.ceil(left)}s` : status.toUpperCase()}
                </span>
                {shown && (
                  <div className="absolute inset-x-0 top-[14%] flex justify-center">
                    <span className={cn("ga-pop-in font-['Lilita_One'] text-[clamp(32px,8vw,64px)] [text-shadow:0_4px_0_rgba(0,0,0,.5),0_0_24px_rgba(0,0,0,.4)]", out === "w" ? "text-rose-400" : out === "r6" || out === "r4" ? "text-amber-300" : "text-white")}>
                      {out === "w" ? "OUT!" : out === "r6" ? "SIX!" : out === "r4" ? "FOUR!" : `${LABEL[out]} RUN${out === "r1" ? "" : "S"}`}
                    </span>
                  </div>
                )}
                {runs > 0 && !shown && <span className="absolute left-[38%] top-[28%] rounded-full bg-black/60 px-3 py-0.5 font-['Lilita_One'] text-2xl text-white">{runs}</span>}
                <ResultPlate result={result} />
              </div>
              {/* The run ladder, as on the original */}
              <div className="flex flex-col justify-between bg-[#0b1224] py-2">
                {["r6", "r4", "r3", "r2", "r1"].map((k) => (
                  <div key={k} className={cn("relative flex flex-1 items-center justify-center border-r-4 font-['Lilita_One'] text-2xl transition", shown && out === k ? "border-amber-300 bg-amber-300/25 text-amber-200" : "border-white/70 text-amber-300/80")}>
                    {LABEL[k]}
                  </div>
                ))}
              </div>
            </div>
            {/* Results and history */}
            <div className="flex items-center gap-2 border-y border-white/10 bg-[#111a33] px-2 py-1.5">
              <div className="flex min-w-0 flex-1 gap-1 overflow-hidden">
                {t.history.slice(0, 12).map((h, i) => (
                  <span key={h.round_no} className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-['Lilita_One'] text-sm", h.winner === "w" ? "border-rose-400 bg-rose-500/20 text-rose-300" : "border-white/20 bg-black/40 text-white", i === 0 && "ring-1 ring-amber-300")}>
                    {LABEL[h.winner] ?? "?"}
                  </span>
                ))}
              </div>
              <span className="flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white">
                <History className="size-3.5" /> HISTORY
              </span>
            </div>
          </div>
          <div className="space-y-2.5 bg-[#18223f] p-3 sm:p-4 md:content-center">
            <div className="flex items-center justify-between">
              <span className="whitespace-nowrap rounded-full border border-amber-300/40 bg-black/40 px-3 py-0.5 font-display text-sm font-black tabular-nums text-amber-200">{formatINR(profile?.user?.wallet_balance)}</span>
              <span className="flex items-center gap-1 text-xs font-bold text-white/80">
                <Users className="size-3.5" /> {v.players}
              </span>
            </div>
            <RoundTimer open={open} next={v.next} left={left} total={t.config?.betting_seconds ?? 12} status={status} />
            <div className="grid grid-cols-3 gap-2">
              {KEYS.map((k) => {
                const win = shown && out === k;
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={!open || !t.config?.enabled}
                    onClick={() => bets.place(k)}
                    className={cn(
                      "relative flex min-h-[80px] flex-col items-center justify-center rounded-2xl border-2 border-[#2c3a66] bg-[linear-gradient(180deg,#22305a,#141d3a)] text-white transition enabled:hover:border-amber-300/60",
                      win && "border-amber-300 shadow-[0_0_24px_rgba(252,211,77,.5)]",
                      shown && !win && "opacity-60",
                    )}
                  >
                    <span className={cn("font-['Lilita_One'] text-4xl leading-none", k === "w" ? "text-rose-300" : "bg-gradient-to-b from-amber-100 to-amber-400 bg-clip-text text-transparent")}>{LABEL[k]}</span>
                    <span className="text-xs font-bold text-white/80">{floor2(v.odds[k] ?? 0).toFixed(2)}X</span>
                    <span className="mt-0.5 rounded-full bg-white/10 px-2 text-[9px] font-black tracking-wider text-white/70">TAP TO BET · {t.stakes[k]?.players ?? 0}</span>
                    {v.myOn(k) > 0 && <span className="ga-pop-in absolute -right-1 -top-1.5 rounded-full border-2 border-white bg-amber-500 px-1.5 text-[10px] font-black leading-4 text-white">{formatINR(v.myOn(k)).replace(".00", "")}</span>}
                  </button>
                );
              })}
            </div>
            <ChipRail chips={CHIPS} chip={bets.chip} setChip={bets.setChip} />
            <BetTools bets={bets} open={open} />
            <p className="text-center text-xs font-bold text-white/60">
              Total bet <span className="text-amber-300">{formatINR(v.staked)}</span>
            </p>
          </div>
        </div>
        <style>{`@keyframes bc-shake-kf{0%,100%{transform:none}25%{transform:translate(2px,-1px)}75%{transform:translate(-2px,1px)}} .bc-shake{animation:bc-shake-kf .12s linear 4}`}</style>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          One ball is bowled every round. Before the timer runs out, pick a chip and tap 1, 2, 3, 4, 6 or W (wicket) to bet on what the batsman scores. Bigger shots
          are rarer and pay more, from {floor2(v.odds.r1 ?? 0).toFixed(2)}x for a single to {floor2(v.odds.w ?? 0).toFixed(2)}x for a wicket. You can back several
          results in one round.
        </p>
      </aside>
    </div>
  );
}
