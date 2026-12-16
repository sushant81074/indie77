import { useEffect, useRef, useState } from "react";
import { HandCoins } from "lucide-react";
import { useParams } from "react-router-dom";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { ActionButton, BetConsole, GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

function Fireball({ big }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("ga-pop-in h-[150%] w-auto", big && "h-[190%]")} aria-hidden="true" style={{ filter: "drop-shadow(0 0 8px rgba(255,90,20,.95))" }}>
      <defs>
        <radialGradient id="fs-fire" cx="0.5" cy="0.7" r="0.6">
          <stop offset="0" stopColor="#fff7c2" />
          <stop offset="0.35" stopColor="#fbbf24" />
          <stop offset="0.7" stopColor="#f97316" />
          <stop offset="1" stopColor="#b91c1c" />
        </radialGradient>
      </defs>
      <path d="M20 2 C26 10 33 14 33 25 C33 33 27 38 20 38 C13 38 7 33 7 25 C7 18 12 15 14 9 C16 14 18 15 20 15 C18 10 18 6 20 2 Z" fill="url(#fs-fire)" />
      <path d="M20 18 C23 22 26 24 26 29 C26 33 23 35 20 35 C17 35 14 33 14 29 C14 25 17 23 20 18 Z" fill="#fff7c2" opacity=".8" />
    </svg>
  );
}

function Basketball({ size = 40, className, style }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id="bb-ball" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fdba74" />
          <stop offset="0.55" stopColor="#ea580c" />
          <stop offset="1" stopColor="#7c2d12" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill="url(#bb-ball)" stroke="#431407" strokeWidth="1.2" />
      <path d="M2 20 H38 M20 2 V38 M7 7 C14 14 14 26 7 33 M33 7 C26 14 26 26 33 33" fill="none" stroke="#431407" strokeWidth="1.4" />
    </svg>
  );
}

function Bomb() {
  return (
    <span className="ga-shake relative flex h-full w-full items-center justify-center">
      <span className="ga-pop-in absolute inset-[-30%] rounded-full bg-[radial-gradient(circle,#fff7ae_0%,#fb923c_35%,rgba(239,68,68,.55)_55%,transparent_70%)]" />
      <svg viewBox="0 0 40 40" className="relative h-[70%] w-[70%]" aria-hidden="true">
        <circle cx="18" cy="24" r="13" fill="#111827" stroke="#ef4444" strokeWidth="1.5" />
        <path d="M26 13 Q31 6 36 8" fill="none" stroke="#a16207" strokeWidth="2.5" />
        <circle cx="36" cy="8" r="3" fill="#fde047" />
      </svg>
    </span>
  );
}

const THEMES = {
  furystairs: {
    title: "Fury Stairs",
    levelLabel: "Number of fireballs per row",
    levelText: (l) => l,
    shell: "bg-[radial-gradient(120%_80%_at_50%_0%,#3a1d1d_0%,#1b1214_45%,#0c090b_100%)] border-2 border-rose-500/40",
    accent: "#f43f5e",
  },
  boombasket: {
    title: "Boom Basket",
    levelLabel: "Difficulty (bombs per row)",
    levelText: (l) => ({ easy: "Easy 1", medium: "Medium 2", hard: "Hard 3" })[l],
    shell: "bg-[radial-gradient(120%_80%_at_50%_0%,#1e3a8a_0%,#0f172a_55%,#060a14_100%)] border-2 border-sky-400/40",
    accent: "#f59e0b",
  },
};

// Fury Stairs and Boom Basket: climb a tower of rows, one pick per row; each
// row hides the chosen number of traps. Cash out after any row.
export default function TowerPage() {
  const { game: key } = useParams();
  const theme = THEMES[key];
  const game = useArcade(key);
  const step = useStepGame(game, (p) => p?.picks?.length ?? 0);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [level, setLevel] = useState(null);
  const [autoTo, setAutoTo] = useState(0);
  const [flying, setFlying] = useState(null); // { row, tile } while the ball is in the air
  const [result, showResult] = useFlash(2400);
  const autoStop = useRef(false);
  const { play } = step;
  const info = game.config?.info;
  const rows = info?.rows ?? [];
  const levels = info ? Object.keys(info.levels) : [];
  const lv = play?.level ?? level ?? info?.default_level;
  const ladder = info?.ladders?.[lv] ?? [];
  const live = step.active;
  const finished = play && play.status !== "active";
  const reached = play?.picks?.length ?? 0;
  const basket = key === "boombasket";

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    if (info && level == null) setLevel(info.default_level);
  }, [info, level]);

  const ended = (data) => {
    if (!data || data.status === "active") return;
    if (data.status === "lost") showResult({ win: 0, label: basket ? "Boom!" : "Burned!" });
    else showResult({ win: data.payout, multiplier: data.payout / data.amount });
  };

  const pick = async (tile) => {
    if (!live || step.busy) return null;
    const row = play.picks.length;
    if (basket) {
      setFlying({ row, tile });
      sfx.kick();
      await sleep(420);
    } else sfx.click();
    const data = await step.act({ tile }, `pick-${row}`);
    setFlying(null);
    if (data) {
      if (data.status === "lost") sfx.crash();
      else sfx.coin();
      ended(data);
    }
    return data;
  };
  const randomPick = () => (live ? pick(Math.floor(Math.random() * rows[play.picks.length])) : null);
  const collect = async () => ended(await step.collect());
  const start = () => step.start({ amount, level: lv });

  // GO!: climb at random up to the slider's row, then cash out.
  const go = async () => {
    if (!live) return;
    autoStop.current = false;
    let current = play;
    const target = Math.max(autoTo, current.picks.length + 1);
    while (current?.status === "active" && current.picks.length < target && !autoStop.current) {
      current = await pick(Math.floor(Math.random() * rows[current.picks.length]));
      await sleep(250);
    }
    if (current?.status === "active" && autoTo > 0 && current.picks.length >= autoTo) ended(await step.collect());
  };

  // Rows top first on screen.
  const order = rows.map((_, i) => i).reverse();
  const tileOf = (r, t) => {
    const picked = play?.picks?.[r] === t;
    const trap = finished && play.layout?.[r]?.includes(t);
    const hit = play?.hit === r && picked;
    return { picked, trap, hit };
  };

  const board = (
    <div className={cn("relative overflow-hidden rounded-2xl p-2 sm:p-3", basket ? "bg-[repeating-linear-gradient(90deg,#8a5a2b_0_22px,#7a4e24_22px_44px)] shadow-[inset_0_0_60px_rgba(0,0,0,.65)]" : "bg-black/40")}>
      {basket && (
        <div className="relative mx-auto mb-1 flex h-[clamp(40px,7vh,64px)] w-28 items-end justify-center">
          <div className="absolute top-0 h-[60%] w-full rounded-b-md border-2 border-white/70 bg-sky-900/70" />
          <div className="relative h-4 w-14 rounded-full border-[3px] border-orange-500 bg-transparent shadow-[0_2px_0_#7c2d12]" />
        </div>
      )}
      <div className="space-y-[clamp(3px,0.7vh,7px)]">
        {order.map((r) => {
          const current = live && r === reached;
          const done = r < reached;
          return (
            <div key={r} className="flex items-center gap-2">
              {basket && <span className="w-12 shrink-0 rounded-md bg-[#1e3a8a]/90 py-0.5 text-center text-[10px] font-black text-amber-200">{fx(ladder[r] ?? 0)}</span>}
              <div className={cn("flex flex-1 justify-center", basket ? "gap-1.5" : "gap-[3px]")}>
                {Array.from({ length: rows[r] }, (_, t) => {
                  const { picked, trap, hit } = tileOf(r, t);
                  const ballHere = flying && flying.row === r && flying.tile === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => current && pick(t)}
                      disabled={!current || Boolean(step.busy)}
                      aria-label={`Row ${r + 1} tile ${t + 1}`}
                      className={cn(
                        "relative flex items-center justify-center transition-all duration-200",
                        basket
                          ? "h-[clamp(30px,6.2vh,58px)] min-w-0 flex-1 rounded-lg border-2 border-white/25 bg-black/10"
                          : "h-[clamp(10px,2.2vh,18px)] min-w-0 flex-1 rounded-full bg-gradient-to-b from-[#3a3f4a] to-[#22262e] shadow-[inset_0_1px_0_rgba(255,255,255,.12)]",
                        current && (basket ? "border-amber-300 bg-amber-300/15 hover:bg-amber-300/30" : "from-[#5b6270] to-[#383d48] shadow-[0_0_8px_rgba(244,63,94,.6)] hover:from-rose-400 hover:to-rose-600"),
                        picked && !hit && (basket ? "border-emerald-300 bg-emerald-400/30" : "from-amber-200 to-amber-500 shadow-[0_0_10px_rgba(251,191,36,.8)]"),
                        done && !picked && "opacity-60",
                      )}
                    >
                      {basket && picked && !hit && <span className="ga-pop-in text-lg font-black text-emerald-200">✓</span>}
                      {(hit || (trap && !picked)) && (basket ? <Bomb /> : <Fireball big={hit} />)}
                      {ballHere && <Basketball size={30} className="absolute animate-[ga-drop-in_.4s_ease-out]" />}
                    </button>
                  );
                })}
              </div>
              <span
                className={cn(
                  "w-12 shrink-0 rounded-md border py-0.5 text-center text-[10px] font-black",
                  basket ? "border-transparent bg-[#1e3a8a]/90 text-amber-200" : "border-rose-500/70 text-rose-100",
                  current && "animate-pulse",
                  done && "bg-amber-400 text-amber-950",
                )}
              >
                {fx(ladder[r] ?? 0)}
              </span>
            </div>
          );
        })}
      </div>
      {basket && (
        <div className="mt-2 flex justify-center">
          <Basketball size={36} className={cn(live ? "animate-[ga-float_1.2s_ease-in-out_infinite]" : "opacity-80")} />
        </div>
      )}
      <ResultPlate result={result} />
    </div>
  );

  const cabinet = (
    <section className={cn("relative overflow-hidden rounded-[26px] p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] sm:p-4", theme.shell)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h1 className="font-['Lilita_One'] text-[clamp(22px,4.5vw,34px)] uppercase tracking-wide" style={{ color: theme.accent, textShadow: `0 0 14px ${theme.accent}99, 0 2px 0 rgba(0,0,0,.6)` }}>
          {basket ? "🏀 " : "🔥 "}
          {theme.title}
        </h1>
        <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-bold text-white/85">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </div>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        {board}
        <div className="space-y-3">
          {!basket && (
            <div className="flex items-center gap-2 rounded-2xl bg-black/40 p-2">
              <span className="text-[10px] font-bold uppercase text-white/60">Auto to row</span>
              <input
                type="range"
                min={0}
                max={rows.length}
                value={autoTo}
                onChange={(e) => setAutoTo(Number(e.target.value))}
                className="min-w-0 flex-1 accent-rose-500"
                aria-label="Climb automatically to row"
              />
              <span className="w-6 text-center text-xs font-black text-white">{autoTo || "–"}</span>
              <button type="button" onClick={go} disabled={!live || Boolean(step.busy)} className="ga-btn-3d size-12 rounded-full border-2 border-rose-400 bg-gradient-to-b from-[#3a1d1d] to-[#1b1214] font-['Lilita_One'] text-base text-white">
                GO!
              </button>
            </div>
          )}
          {live ? (
            <>
              <ActionButton tone="green" className="w-full" onClick={collect} disabled={!play.can_collect || Boolean(step.busy)} loading={step.busy === "collect"}>
                <HandCoins className="size-5" /> Cash out {reached ? formatINR(play.win) : ""}
              </ActionButton>
              <button type="button" onClick={randomPick} disabled={Boolean(step.busy)} className="w-full rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-white/80 hover:bg-white/10">
                Random pick · next {play.next ? fx(play.next) : "—"}
              </button>
            </>
          ) : (
            <ActionButton tone={basket ? "gold" : "red"} className="w-full" onClick={start} disabled={Boolean(step.busy) || !game.config?.enabled} loading={step.busy === "start"}>
              {basket ? "Bet" : "Start game"} · {formatINR(amount)}
            </ActionButton>
          )}
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={live || Boolean(step.busy)} label="Bet amount" compact />
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.15em] text-white/60">{theme.levelLabel}</p>
            <div className={cn("grid gap-1.5", levels.length > 3 ? "grid-cols-5" : "grid-cols-3")}>
              {levels.map((l) => (
                <button
                  key={l}
                  type="button"
                  disabled={live}
                  onClick={() => {
                    sfx.click();
                    setLevel(l);
                  }}
                  className={cn(
                    "h-10 rounded-xl border text-xs font-black disabled:opacity-60",
                    lv === l ? (basket ? "border-amber-200 bg-gradient-to-b from-amber-300 to-orange-600 text-amber-950" : "border-rose-300 bg-gradient-to-b from-rose-400 to-rose-600 text-white") : "border-white/15 bg-black/30 text-white/85",
                  )}
                >
                  {theme.levelText(l)}
                </button>
              ))}
            </div>
          </div>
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
        basket ? (
          <p>
            Choose the difficulty (1, 2 or 3 bombs in each row of 4), set your bet and press Bet. Shoot the ball at a spot in the bottom row: a safe spot moves you
            up and raises the win, a bomb ends the game. Cash out any time; reach the basket for the top prize.
          </p>
        ) : (
          <p>
            Choose 1 to 5 fireballs per row, set your bet and start. Step on a block in the next row: a safe block lifts you and raises the win, a fireball burns
            the bet. Cash out after any row; reach the top and you are paid at once. GO! climbs at random (up to the row on the slider, then cashes out).
          </p>
        )
      }
      describe={(row) => `${theme.levelText(row.params?.level ?? "")} · ${row.result?.picks?.length ?? 0} rows`}
    />
  );
}
