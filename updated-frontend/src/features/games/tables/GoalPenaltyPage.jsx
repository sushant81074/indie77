import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import {
  BetTools,
  ChipRail,
  RoundTimer,
  useChipBets,
} from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";
import { brandWord } from "@/config/brand";

const CHIPS = [10, 50, 100, 500, 1000];
const SPOTS = [
  ["save", "SAVE", "from-sky-400 to-blue-700"],
  ["goal", "GOAL", "from-emerald-400 to-emerald-700"],
  ["out", "OUT", "from-rose-400 to-rose-700"],
];
// The goal mouth on the stage (percent): left, right, top (crossbar), bottom (goal line).
const G = { l: 14, r: 86, t: 20, b: 50 };
// Where each aim ends inside the goal (percent of the goal mouth).
const AIM = {
  "left-low": [16, 80],
  "left-high": [16, 22],
  "centre-low": [50, 82],
  "centre-high": [50, 20],
  "right-low": [84, 80],
  "right-high": [84, 22],
};
const KICK = 650;
const FLIGHT = 850;
const BALL0 = [50, 84];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, k) => a + (b - a) * k;
const inGoal = ([x, y]) => [
  G.l + ((G.r - G.l) * x) / 100,
  G.t + ((G.b - G.t) * y) / 100,
];

function Keeper() {
  return (
    <svg
      viewBox="0 0 120 130"
      className="h-full w-full overflow-visible"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 8px 6px rgba(0,0,0,.5))" }}
    >
      <defs>
        <linearGradient id="gp-kit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0369a1" />
        </linearGradient>
      </defs>
      <path
        d="M48 84 L42 124 M72 84 L78 124"
        stroke="#0f172a"
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M38 124 h10 M74 124 h10"
        stroke="#facc15"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M38 40 Q60 32 82 40 L84 86 L36 86 Z"
        fill="url(#gp-kit)"
        stroke="#075985"
        strokeWidth="2"
      />
      <path d="M38 62 h46" stroke="#e0f2fe" strokeWidth="3" opacity=".6" />
      <path
        d="M40 44 L14 22 M80 44 L106 22"
        stroke="url(#gp-kit)"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <circle
        cx="12"
        cy="20"
        r="8"
        fill="#22c55e"
        stroke="#14532d"
        strokeWidth="2"
      />
      <circle
        cx="108"
        cy="20"
        r="8"
        fill="#22c55e"
        stroke="#14532d"
        strokeWidth="2"
      />
      <circle
        cx="60"
        cy="24"
        r="13"
        fill="#d6a179"
        stroke="#7c4a2a"
        strokeWidth="1.5"
      />
      <path d="M47 20 Q60 4 73 20 Q66 14 60 15 Q53 14 47 20 Z" fill="#1c1917" />
      <circle cx="55" cy="25" r="1.6" fill="#111" />
      <circle cx="65" cy="25" r="1.6" fill="#111" />
    </svg>
  );
}

function Ball({ style }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={style}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="gp-ball" cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".75" stopColor="#e5e7eb" />
          <stop offset="1" stopColor="#9ca3af" />
        </radialGradient>
      </defs>
      <circle
        cx="20"
        cy="20"
        r="18.5"
        fill="url(#gp-ball)"
        stroke="#1f2937"
        strokeWidth="1"
      />
      <path d="M20 12 L27 17 L24.5 25 L15.5 25 L13 17 Z" fill="#111827" />
      <path
        d="M20 12 L20 3 M27 17 L36 14 M24.5 25 L30 33 M15.5 25 L10 33 M13 17 L4 14"
        stroke="#111827"
        strokeWidth="1.4"
      />
      <path
        d="M4 22 L9 28 M36 22 L31 28 M14 37 L20 33 L26 37"
        stroke="#111827"
        strokeWidth="1.2"
        fill="none"
      />
    </svg>
  );
}

// Goal a Penalty: one penalty every round. Bet within the countdown on
// Save, Goal or Out; each pays the same.
export default function GoalPenaltyPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("goalpenalty", {
    onSettled: ({ paid, stake }) =>
      stake > 0 &&
      showResult({
        win: paid > stake ? paid : 0,
        multiplier: paid / stake,
        label: paid > 0 ? `${formatINR(paid)} back` : "Not this time",
      }),
  });
  const { t, open, left, sinceSettle } = v;
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const s = res && sinceSettle != null ? sinceSettle : null;

  // The kick: the ball flies from the spot to its end; the keeper dives.
  const end = res
    ? res.outcome === "out"
      ? res.aim.startsWith("left")
        ? [-6, 30]
        : res.aim.startsWith("right")
          ? [106, 30]
          : [50, 4]
      : inGoal(AIM[res.aim] ?? [50, 50])
    : BALL0;
  const fk = s == null ? 0 : clamp01((s - KICK) / FLIGHT);
  const ek = 1 - (1 - fk) ** 2;
  let bx = lerp(BALL0[0], end[0], ek);
  let by = lerp(BALL0[1], end[1], ek) - Math.sin(Math.PI * fk) * 6;
  let size = lerp(17, res?.outcome === "out" ? 4 : 5.5, ek);
  // After a save the ball bounces back off the keeper and drops.
  if (res?.outcome === "save" && s > KICK + FLIGHT) {
    const bk = clamp01((s - KICK - FLIGHT) / 700);
    bx = lerp(end[0], end[0] + (end[0] < 50 ? 10 : -10), bk);
    by = lerp(end[1], G.b + 8, bk) - Math.sin(Math.PI * bk) * 8;
    size = lerp(5.5, 7, bk);
  }
  // A goal drops into the bulging net.
  if (res?.outcome === "goal" && s > KICK + FLIGHT)
    by = Math.min(
      G.b - 2,
      end[1] + clamp01((s - KICK - FLIGHT) / 500) * (G.b - 2 - end[1]),
    );
  const dk = s == null ? 0 : clamp01((s - KICK - 80) / 520);
  const dive = res?.dive ?? "centre";
  const high = res?.aim?.endsWith("high");
  const keeperStyle = {
    transform: `translate(${dive === "left" ? -150 * dk : dive === "right" ? 150 * dk : 0}%, ${dive === "centre" ? (high ? -40 : 0) * Math.sin(Math.PI * dk) : (high ? -40 : -8) * dk}%) rotate(${dive === "left" ? -75 * dk : dive === "right" ? 75 * dk : 0}deg)`,
  };
  const shown = s != null && s > KICK + FLIGHT + 150;
  const netShake =
    res?.outcome === "goal" && s > KICK + FLIGHT && s < KICK + FLIGHT + 700;

  const called = useRef(null);
  useEffect(() => {
    const no = v.round?.round_no;
    if (!res || s == null || s > 4500) return;
    if (
      s >= KICK &&
      called.current !== `k${no}` &&
      called.current !== `r${no}`
    ) {
      called.current = `k${no}`;
      sfx.kick?.();
    }
    if (shown && called.current !== `r${no}`) {
      called.current = `r${no}`;
      if (res.outcome === "goal") {
        sfx.boom();
        sfx.crowd?.(0.2);
        voice.call("Goal!", { interrupt: false });
      } else {
        sfx.thud();
        voice.call(res.outcome === "save" ? "Saved!" : "Missed!", {
          interrupt: false,
        });
      }
    }
  }, [res, s, shown, v.round?.round_no]);

  const totalStaked = SPOTS.reduce(
    (sum, [k]) => sum + (t.stakes[k]?.amount ?? 0),
    0,
  );
  const status = open
    ? "Place your bets"
    : !res
      ? "Bets are closed"
      : shown
        ? res.outcome === "goal"
          ? "GOAL!"
          : res.outcome === "save"
            ? "SAVED!"
            : "OUT!"
        : "Penalty…";

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[760px] overflow-hidden rounded-[24px] border border-white/10 bg-[#04120a] md:max-w-[1100px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        <header className="flex items-center justify-between px-3 pt-2.5">
          <span className="whitespace-nowrap rounded-full bg-black/50 px-3 py-1 font-display text-xs font-black tabular-nums text-white sm:text-sm">
            {formatINR(profile?.user?.wallet_balance)}
          </span>
          <h1 className="select-none font-['Lilita_One'] text-[clamp(20px,4.6vw,30px)] italic leading-none text-amber-300 [text-shadow:0_3px_0_#713f12,0_0_14px_rgba(250,204,21,.45)]">
            GOAL A PENALTY
          </h1>
          <span className="flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-bold text-white/85">
            <Users className="size-3.5" /> {v.players}
          </span>
        </header>
        <div className="mx-3 mt-2 flex h-7 items-center gap-1 overflow-hidden">
          {t.history.slice(0, 16).map((h, i) => (
            <span
              key={h.round_no}
              className={cn(
                "flex h-6 shrink-0 items-center rounded-full px-2 text-[10px] font-black text-white",
                h.winner === "goal"
                  ? "bg-emerald-600"
                  : h.winner === "save"
                    ? "bg-sky-600"
                    : "bg-rose-600",
                i === 0 && "ring-2 ring-white",
              )}
            >
              {h.winner?.toUpperCase()}
            </span>
          ))}
        </div>
        {/* The stadium at night, seen from behind the ball */}
        {/* Scene and bets: stacked on phones, side by side on wider screens, sized to the screen height */}
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(290px,340px)] md:items-center">
          <div className="relative mt-1 aspect-[4/3.1] max-h-[46dvh] w-full overflow-hidden md:max-h-[calc(100dvh-180px)]">
            <div className="absolute inset-x-0 top-0 h-[34%] bg-[linear-gradient(180deg,#020617,#0b1d3a)]" />
            <div className="absolute left-[4%] top-[2%] size-28 rounded-full bg-[radial-gradient(circle,rgba(219,234,254,.9),rgba(219,234,254,0)_60%)]" />
            <div className="absolute right-[4%] top-[2%] size-28 rounded-full bg-[radial-gradient(circle,rgba(219,234,254,.9),rgba(219,234,254,0)_60%)]" />
            {/* Stands full of fans */}
            <div className="absolute inset-x-0 top-[8%] h-[16%] bg-[#0f172a] [background-image:radial-gradient(circle,#94a3b8_1.2px,transparent_1.6px),radial-gradient(circle,#f87171_1.2px,transparent_1.6px),radial-gradient(circle,#fde68a_1px,transparent_1.4px)] [background-position:0_0,6px_5px,11px_2px] [background-size:9px_8px,13px_11px,17px_9px] opacity-80" />
            {/* Advertising boards */}
            <div className="absolute inset-x-0 top-[24%] h-[4%] bg-[repeating-linear-gradient(90deg,#1d4ed8_0_80px,#facc15_80px_160px,#dc2626_160px_240px)]">
              <div className="flex h-full items-center justify-around text-[clamp(7px,1.6vw,11px)] font-black tracking-widest text-white/90">
                <span>{brandWord()}</span>
                <span>★ GOAL ★</span>
                <span>{brandWord()}</span>
                <span>★ PENALTY ★</span>
              </div>
            </div>
            {/* Pitch with mowing stripes and the box */}
            <div className="absolute inset-x-0 bottom-0 top-[28%] bg-[repeating-linear-gradient(180deg,#15803d_0_8%,#166534_8%_16%)]" />
            <div className="absolute inset-x-0 bottom-0 top-[28%] bg-[radial-gradient(60%_80%_at_50%_100%,rgba(255,255,255,.12),transparent)]" />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <path
                d={`M2 ${G.b} H98`}
                stroke="#fff"
                strokeOpacity=".75"
                strokeWidth=".5"
              />
              <path
                d={`M4 ${G.b} L-8 82 M96 ${G.b} L108 82 M-8 82 H108`}
                stroke="#fff"
                strokeOpacity=".5"
                strokeWidth=".45"
                fill="none"
              />
              <ellipse
                cx="50"
                cy="86"
                rx="1.6"
                ry=".9"
                fill="#fff"
                opacity=".9"
              />
            </svg>
            {/* The goal: net, posts and crossbar */}
            <div
              className={cn(
                "absolute border-x-[5px] border-t-[5px] border-white shadow-[0_0_14px_rgba(255,255,255,.4)]",
                netShake && "gp-net",
              )}
              style={{
                left: `${G.l}%`,
                right: `${100 - G.r}%`,
                top: `${G.t}%`,
                bottom: `${100 - G.b}%`,
              }}
            >
              <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.25)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.25)_1px,transparent_1px)] [background-size:10px_10px] opacity-80" />
              <div className="absolute inset-0 bg-black/25" />
            </div>
            {/* The keeper on his line */}
            <div
              className="absolute z-10 h-[27%] w-[16%] -translate-x-1/2 transition-none"
              style={{ left: "50%", top: `${G.b - 26}%` }}
            >
              <div
                className="h-full w-full origin-[50%_90%]"
                style={keeperStyle}
              >
                <Keeper />
              </div>
            </div>
            {/* The ball */}
            <div className="absolute inset-0 z-20">
              <div
                className="absolute h-[2.4%] -translate-x-1/2 rounded-[50%] bg-black/50 blur-[2px]"
                style={{
                  left: `${bx}%`,
                  top: `${Math.max(by + size * 0.42, s != null && fk > 0 && fk < 1 ? lerp(BALL0[1] + 7, G.b + 2, ek) : by + size * 0.42)}%`,
                  width: `${size * 0.9}%`,
                }}
              />
              <Ball
                style={{
                  left: `${bx}%`,
                  top: `${by}%`,
                  width: `${size}%`,
                  transform: `translate(-50%,-50%) rotate(${fk * 720}deg)`,
                }}
              />
            </div>
            {shown && (
              <div className="absolute inset-x-0 top-[6%] z-30 flex justify-center">
                <span
                  className={cn(
                    "ga-pop-in rounded-2xl px-6 py-1 font-['Lilita_One'] text-[clamp(28px,7vw,52px)] text-white [text-shadow:0_4px_0_rgba(0,0,0,.4)]",
                    res.outcome === "goal"
                      ? "bg-emerald-600/90"
                      : res.outcome === "save"
                        ? "bg-sky-600/90"
                        : "bg-rose-600/90",
                  )}
                >
                  {res.outcome === "goal"
                    ? "GOAL!"
                    : res.outcome === "save"
                      ? "SAVED!"
                      : "OUT!"}
                </span>
              </div>
            )}
            <ResultPlate result={result} />
          </div>
          {/* Betting */}
          <div className="space-y-2.5 bg-[linear-gradient(180deg,#06210f,#020a05)] p-3 sm:p-4 md:h-full md:content-center">
            <RoundTimer
              open={open}
              next={v.next}
              left={left}
              total={t.config?.betting_seconds ?? 10}
              status={status}
            />
            <div className="grid grid-cols-3 gap-3">
              {SPOTS.map(([key, label, tone]) => {
                const win = shown && res.outcome === key;
                const share = totalStaked
                  ? Math.round(
                      ((t.stakes[key]?.amount ?? 0) / totalStaked) * 100,
                    )
                  : 0;
                return (
                  <div key={key} className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!open || !t.config?.enabled}
                      onClick={() => bets.place(key)}
                      className={cn(
                        "ga-btn-3d relative flex aspect-square w-full max-w-[120px] flex-col items-center justify-center rounded-full border-[5px] border-dashed border-amber-200/80 bg-gradient-to-b text-white shadow-[0_0_0_4px_rgba(0,0,0,.35)] transition",
                        tone,
                        !open && !win && "opacity-70 saturate-50",
                        win &&
                          "ring-4 ring-amber-300 shadow-[0_0_30px_rgba(252,211,77,.7)]",
                      )}
                    >
                      {!open && !shown && (
                        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-2xl">
                          🔒
                        </span>
                      )}
                      <span className="font-['Lilita_One'] text-[clamp(16px,4.4vw,24px)] leading-none">
                        {label}
                      </span>
                      <span className="text-xs font-black text-amber-200">
                        x{floor2(v.odds[key] ?? 0).toFixed(2)}
                      </span>
                      {v.myOn(key) > 0 && (
                        <span className="ga-pop-in absolute -right-1 -top-1 rounded-full border-2 border-white bg-amber-500 px-1.5 text-[10px] font-black leading-4 text-white">
                          {formatINR(v.myOn(key)).replace(".00", "")}
                        </span>
                      )}
                    </button>
                    <span className="flex items-center gap-1 rounded-full border border-white/20 bg-black/40 px-2.5 py-0.5 text-xs font-bold text-white/85">
                      <Users className="size-3" /> {t.stakes[key]?.players ?? 0}{" "}
                      · {share}%
                    </span>
                  </div>
                );
              })}
            </div>
            <ChipRail chips={CHIPS} chip={bets.chip} setChip={bets.setChip} />
            <BetTools bets={bets} open={open} />
            <p className="text-center text-xs font-bold text-white/60">
              Total bet{" "}
              <span className="text-amber-300">{formatINR(v.staked)}</span>
            </p>
          </div>
        </div>
        <style>{`@keyframes gp-net-kf{0%,100%{transform:none}30%{transform:scale(1.03,1.05)}60%{transform:scale(.99,.98)}} .gp-net{animation:gp-net-kf .6s ease-out}`}</style>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          A penalty is taken every round. Within the 10-second countdown,
          predict the result: will the keeper SAVE it, will it be a GOAL, or
          will the ball go OUT? Place chips on one or more outcomes; each
          happens 1 time in 3 and pays x{floor2(v.odds.goal ?? 0).toFixed(2)}{" "}
          the chips on it.
        </p>
      </aside>
    </div>
  );
}
