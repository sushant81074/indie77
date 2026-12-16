import { useEffect, useMemo, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const LEVELS = {
  easy: { lanes: 30, hit: 0.08 },
  medium: { lanes: 25, hit: 0.15 },
  hard: { lanes: 22, hit: 0.25 },
  hardcore: { lanes: 18, hit: 0.4 },
};
const PRESETS = [20, 250, 500, 1000];
const LANE = 112;
const START = 130;
const CAR_COLOURS = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#f8fafc", "#0ea5e9"];

function Chicken({ dead }) {
  return (
    <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 8px 6px rgba(0,0,0,.4))" }}>
      <defs>
        <radialGradient id="cr-body" cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#f1f5f9" />
          <stop offset="1" stopColor="#cbd5e1" />
        </radialGradient>
      </defs>
      {dead ? (
        <g>
          <ellipse cx="40" cy="52" rx="30" ry="12" fill="#a16207" />
          <ellipse cx="40" cy="48" rx="26" ry="10" fill="#d97706" />
          <path d="M22 46 Q40 38 58 46" stroke="#fde68a" strokeWidth="2" fill="none" />
          {[18, 30, 50, 62].map((x, i) => (
            <path key={x} d={`M${x} ${30 - (i % 2) * 6} q4 -6 8 0`} stroke="#fff" strokeWidth="3" fill="none" opacity=".8" />
          ))}
        </g>
      ) : (
        <g>
          <path d="M30 64 L28 76 M26 76 L32 76 M50 64 L52 76 M48 76 L54 76" stroke="#f97316" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="40" cy="46" rx="24" ry="22" fill="url(#cr-body)" stroke="#94a3b8" strokeWidth="1.5" />
          <path d="M18 46 Q8 40 14 30 Q20 38 24 40" fill="#fff" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="44" cy="26" r="15" fill="url(#cr-body)" stroke="#94a3b8" strokeWidth="1.5" />
          <path d="M36 12 Q38 4 42 10 Q45 3 48 11 Q53 6 52 15 Z" fill="#ef4444" stroke="#b91c1c" />
          <circle cx="40" cy="24" r="5.5" fill="#fff" stroke="#334155" />
          <circle cx="51" cy="24" r="5.5" fill="#fff" stroke="#334155" />
          <circle cx="41.5" cy="25" r="2.6" fill="#0f172a" />
          <circle cx="52.5" cy="25" r="2.6" fill="#0f172a" />
          <path d="M44 30 L54 32 L44 35 Z" fill="#f59e0b" stroke="#b45309" />
          <path d="M46 36 Q47 42 44 41" fill="#ef4444" />
          <path d="M28 44 Q40 56 52 46" stroke="#e2e8f0" strokeWidth="2" fill="none" />
        </g>
      )}
    </svg>
  );
}

function Car({ colour, police }) {
  return (
    <svg viewBox="0 0 60 110" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 10px 8px rgba(0,0,0,.45))" }}>
      <rect x="6" y="4" width="48" height="102" rx="14" fill={police ? "#111827" : colour} stroke="#0f172a" strokeWidth="2" />
      {police && <rect x="6" y="38" width="48" height="34" fill="#f8fafc" />}
      <rect x="12" y="20" width="36" height="18" rx="5" fill="#1e293b" opacity=".85" />
      <rect x="12" y="72" width="36" height="14" rx="5" fill="#1e293b" opacity=".75" />
      <rect x="10" y="40" width="40" height="30" rx="6" fill={police ? "#e2e8f0" : colour} stroke="#0f172a" strokeOpacity=".3" />
      {police && (
        <g>
          <rect x="14" y="50" width="16" height="7" rx="2" fill="#ef4444" className="ga-glow" />
          <rect x="30" y="50" width="16" height="7" rx="2" fill="#3b82f6" className="ga-glow" style={{ animationDelay: ".4s" }} />
        </g>
      )}
      <circle cx="16" cy="104" r="4" fill="#fef3c7" />
      <circle cx="44" cy="104" r="4" fill="#fef3c7" />
      <rect x="9" y="4" width="10" height="4" rx="2" fill="#dc2626" />
      <rect x="41" y="4" width="10" height="4" rx="2" fill="#dc2626" />
      <path d="M14 10 Q30 6 46 10" stroke="#fff" strokeOpacity=".35" strokeWidth="2" fill="none" />
    </svg>
  );
}

function Manhole({ label, state }) {
  return (
    <div
      className={cn(
        "flex size-[84px] items-center justify-center rounded-full border-[5px] text-center shadow-[inset_0_4px_10px_rgba(0,0,0,.6),0_3px_0_rgba(255,255,255,.08)] transition-colors duration-300",
        state === "done" ? "border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600" : state === "next" ? "border-slate-300 bg-[#3f4652]" : "border-[#2c323b] bg-[#40464f]",
      )}
    >
      <span className={cn("font-display text-[15px] font-black", state === "done" ? "text-amber-950" : "text-white")}>{label}</span>
    </div>
  );
}

// Chicken Road: choose a difficulty and cross lane by lane; each lane
// raises the win, a car ends it. Cash out any time.
export default function ChickenRoadPage() {
  const game = useArcade("chickenroad");
  const { data: profile } = useBalancePolling();
  const step = useStepGame(game, (p) => (p?.lane ?? 0) + (p?.hit ? 1 : 0));
  const play = step.play;
  const [amount, setAmount] = useState(20);
  const [level, setLevel] = useState("easy");
  const [hop, setHop] = useState(false);
  const [crash, setCrash] = useState(null);
  // The chicken is flattened only once the car actually reaches it.
  const [splat, setSplat] = useState(false);
  const [result, showResult] = useFlash(2400);
  const view = useRef(null);
  const [width, setWidth] = useState(400);
  const active = step.active;
  const lv = play?.level && (active || play?.status !== "active") ? play.level : level;
  const info = game.config?.info?.levels?.[lv];
  const lanes = info?.lanes ?? LEVELS[lv].lanes;
  const ladder = info?.ladder ?? Array.from({ length: lanes }, (_, i) => (game.config?.rtp ?? 0.93) / (1 - LEVELS[lv].hit) ** (i + 1));
  const lane = play ? (play.status === "lost" ? play.hit : play.lane) : 0;
  const shownLane = play?.status === "active" || crash || play?.status === "lost" ? lane : active ? lane : 0;
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    const el = view.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A car per lane with its own colour, speed and start.
  const cars = useMemo(
    () => Array.from({ length: 31 }, (_, i) => ({ colour: CAR_COLOURS[(i * 3) % CAR_COLOURS.length], police: i % 5 === 2, dur: 1.5 + ((i * 37) % 17) / 10, delay: -((i * 53) % 29) / 10 })),
    [],
  );

  const chickenX = shownLane === 0 ? START / 2 : START + (shownLane - 0.5) * LANE;
  const worldW = START + lanes * LANE + 160;
  const camX = Math.min(0, Math.max(width - worldW, width * 0.38 - chickenX));

  const startGame = async () => {
    sfx.click();
    setCrash(null);
    setSplat(false);
    const data = await step.start({ amount, level });
    if (data) voice.goodLuck();
  };

  const go = async () => {
    if (!active || step.busy) return;
    setHop(true);
    sfx.swoosh();
    const data = await step.act({});
    await sleep(260);
    setHop(false);
    if (!data) return;
    if (data.status === "lost") {
      setSplat(false);
      setCrash(data.hit);
      sfx.skid();
      // The car comes down the lane (700 ms, linear, from 125 px above the
      // road to past its foot); it hits when its bumper reaches the chicken.
      const h = view.current?.clientHeight ?? 340;
      const chickenTop = h / 2 - 0.62 * 86;
      await sleep(Math.max(80, ((chickenTop + 29) / 624) * 700));
      setSplat(true);
      sfx.boom();
      voice.call("Splat!");
      showResult({ win: 0, label: "Hit by a car" });
    } else {
      sfx.coin();
      if (data.status !== "active") {
        voice.call("Made it across!");
        showResult({ win: data.payout, multiplier: data.multiplier });
      }
    }
  };

  const cashOut = async () => {
    sfx.register();
    const data = await step.collect();
    if (data && data.status !== "active") {
      voice.cashOut();
      showResult({ win: data.payout, multiplier: data.multiplier });
    }
  };

  return (
    <GamePage
      game={game}
      describe={(row) => `${row.params?.level ?? ""} · lane ${row.result?.lane ?? row.result?.hit ?? 0}`}
      rules={
        <p>
          Choose a difficulty: Easy has 30 lanes, Medium 25, Hard 22 and Hardcore 18; the harder the level, the more often a car hits and the faster the win grows. Press
          Play, then Go to step into the next lane. Every lane crossed raises the multiplier shown on its manhole; cash out whenever you like. A car ends the game and the
          bet is lost; reaching the far side cashes out on its own.
        </p>
      }
      cabinet={
        <section className="overflow-hidden rounded-[22px] border border-white/10 bg-[#2b2f36] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
          <header className="flex items-center justify-between gap-2 bg-[#2b2f36] px-3 py-2">
            <h1 className="select-none font-['Lilita_One'] text-[clamp(20px,4.5vw,30px)] leading-none text-white [text-shadow:0_2px_0_#000]">
              CHICKEN <span className="text-[#ef4444]">ROAD</span>
            </h1>
            <span className="rounded-lg bg-black/40 px-3 py-1 font-display text-sm font-black tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </header>
          <div ref={view} className="relative h-[clamp(260px,46dvh,420px)] overflow-hidden bg-[#3a3f47]">
            <div className="absolute inset-y-0 left-0 transition-transform duration-500 ease-out" style={{ width: worldW, transform: `translateX(${camX}px)` }}>
              {/* Start pavement with a lamp and a tree */}
              <div className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(0deg,#9ca3af_0_38px,#8b929b_38px_40px)]" style={{ width: START }}>
                <div className="absolute right-0 inset-y-0 w-2 bg-[#6b7280]" />
                <div className="absolute -left-10 top-4 size-28 rounded-full bg-[radial-gradient(circle_at_40%_35%,#4ade80,#15803d_65%,#14532d)]" />
                <div className="absolute bottom-6 left-3 h-20 w-12 rounded-xl bg-[radial-gradient(circle_at_40%_35%,#4ade80,#166534)]" />
              </div>
              {/* Lanes */}
              {Array.from({ length: lanes }, (_, i) => {
                const n = i + 1;
                const crossed = n < shownLane || (n === shownLane && play?.status !== "lost");
                const here = n === shownLane;
                const showCar = !crossed && !here && !(crash && n === crash);
                return (
                  <div key={n} className="absolute inset-y-0 border-r-[3px] border-dashed border-white/50" style={{ left: START + i * LANE, width: LANE }}>
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                      <Manhole label={fx(ladder[i])} state={n < shownLane || (n === shownLane && play?.status !== "lost") ? "done" : n === shownLane + 1 && active ? "next" : ""} />
                    </div>
                    {crossed && (
                      <div className="absolute inset-x-2 top-[18%] h-3 rounded bg-[repeating-linear-gradient(90deg,#f8fafc_0_10px,#ef4444_10px_20px)] shadow" />
                    )}
                    {showCar && (
                      <div className="absolute left-1/2 top-0 h-[96px] w-[52px] -translate-x-1/2" style={{ animation: `cr-drive ${cars[i].dur}s linear ${cars[i].delay}s infinite` }}>
                        <Car colour={cars[i].colour} police={cars[i].police} />
                      </div>
                    )}
                    {crash === n && (
                      <div className="absolute left-1/2 top-0 z-20 h-[96px] w-[52px] -translate-x-1/2" style={{ animation: "cr-hit .7s linear both" }}>
                        <Car colour="#ef4444" police />
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Finish pavement with the golden egg */}
              <div className="absolute inset-y-0 bg-[repeating-linear-gradient(0deg,#9ca3af_0_38px,#8b929b_38px_40px)]" style={{ left: START + lanes * LANE, width: 160 }}>
                <div className="absolute left-1/2 top-1/2 h-16 w-12 -translate-x-1/2 -translate-y-1/2 rounded-[50%_50%_45%_45%/60%_60%_40%_40%] bg-[radial-gradient(circle_at_35%_30%,#fff7c2,#fbbf24_50%,#b45309)] shadow-[0_0_30px_#fbbf24]" />
              </div>
              {/* The chicken */}
              <div
                className={cn("absolute top-1/2 z-10 size-[86px] -translate-x-1/2 -translate-y-[62%] transition-[left] duration-300 ease-out", hop && "cr-hop")}
                style={{ left: chickenX }}
              >
                <Chicken dead={splat} />
              </div>
            </div>
            <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-md bg-black/45 px-2 py-0.5 text-[11px] font-bold text-white">
              <span className="size-2 rounded-full bg-lime-400" /> {active ? `Lane ${lane}/${lanes}` : "Ready"}
            </span>
            <ResultPlate result={result} />
          </div>
          {/* Console */}
          <div className="space-y-2 bg-[#33373e] p-3">
            {!active ? (
              <>
                <div className="flex items-center gap-2 rounded-xl bg-[#40454d] p-1.5">
                  <button type="button" onClick={() => (sfx.click(), setAmount(min))} className="rounded-lg bg-[#555b64] px-3 py-1.5 text-sm font-black text-slate-300">
                    MIN
                  </button>
                  <input
                    value={amount}
                    inputMode="decimal"
                    onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
                    onBlur={() => setAmount((a) => Math.min(max, Math.max(min, a)))}
                    className="min-w-0 flex-1 bg-transparent text-center font-display text-lg font-black text-white outline-none"
                    aria-label="Bet amount"
                  />
                  <button type="button" onClick={() => (sfx.click(), setAmount(max))} className="rounded-lg bg-[#555b64] px-3 py-1.5 text-sm font-black text-white">
                    MAX
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {PRESETS.map((v) => (
                    <button key={v} type="button" onClick={() => (sfx.chip(), setAmount(Math.min(max, Math.max(min, v))))} className="rounded-xl bg-[#40454d] py-2 text-sm font-bold text-white hover:bg-[#4b515a]">
                      {v.toFixed(2)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {Object.keys(LEVELS).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => (sfx.click(), setLevel(l), setCrash(null), setSplat(false))}
                      className={cn("rounded-xl py-2 text-xs font-black capitalize sm:text-sm", level === l ? "bg-gradient-to-b from-amber-300 to-orange-500 text-amber-950" : "bg-[#40454d] text-slate-300")}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={startGame}
                  disabled={Boolean(step.busy) || !game.config?.enabled}
                  className="ga-btn-3d h-14 w-full rounded-2xl bg-gradient-to-b from-[#4ade80] to-[#16a34a] font-display text-2xl font-black text-white disabled:opacity-60"
                >
                  Play
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={cashOut}
                  disabled={!play?.can_collect || Boolean(step.busy)}
                  className="ga-btn-3d flex h-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 disabled:opacity-50"
                >
                  <span className="font-display text-lg font-black leading-none">Cash out</span>
                  <span className="text-sm font-black tabular-nums">{formatINR(play?.win ?? 0)}</span>
                </button>
                <button
                  type="button"
                  onClick={go}
                  disabled={Boolean(step.busy) || hop}
                  className="ga-btn-3d flex h-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-[#4ade80] to-[#16a34a] text-white disabled:opacity-60"
                >
                  <span className="font-display text-2xl font-black leading-none">Go</span>
                  {play?.next && <span className="text-xs font-bold opacity-90">next {fx(play.next)}</span>}
                </button>
              </div>
            )}
          </div>
          <style>{`
            @keyframes cr-drive { from { transform: translate(-50%, -130%); } to { transform: translate(-50%, 520%); } }
            @keyframes cr-hit { from { transform: translate(-50%, -130%); } to { transform: translate(-50%, 520%); } }
            @keyframes cr-hopkf { 0% { margin-top: 0 } 45% { margin-top: -26px } 100% { margin-top: 0 } }
            .cr-hop { animation: cr-hopkf .3s ease-out; }
          `}</style>
        </section>
      }
    />
  );
}
