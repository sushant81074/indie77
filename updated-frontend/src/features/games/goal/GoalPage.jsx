import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HandCoins, Play, Shield } from "lucide-react";

import { goalApi } from "@/api/games";
import {applyWallet, refreshProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { AmountInput } from "@/features/games/crash/AmountInput";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";
import { requireOk } from "@/lib/query-ok";

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const fx = (value) => `${floor2(value).toFixed(2)}x`;
const LEVELS = [
  ["easy", "Easy", "1 defender a column"],
  ["medium", "Medium", "2 defenders a column"],
  ["hard", "Hard", "3 defenders a column"],
];

function Ball({ className }) {
  return (
    <svg viewBox="0 0 40 40" className={className}>
      <defs>
        <radialGradient id="goal-ball" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#e2e8f0" />
          <stop offset="1" stopColor="#64748b" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill="url(#goal-ball)" stroke="#0f172a" strokeWidth="1.2" />
      <path d="M20 12 L27 17 L24.5 25 L15.5 25 L13 17 Z" fill="#0f172a" />
      <path d="M20 12 V3 M27 17 L35 14 M24.5 25 L29 33 M15.5 25 L11 33 M13 17 L5 14" stroke="#0f172a" strokeWidth="1.6" />
      <ellipse cx="13" cy="10" rx="4" ry="2.2" fill="#fff" opacity="0.8" transform="rotate(-30 13 10)" />
    </svg>
  );
}

function Defender({ className, hit }) {
  return (
    <svg viewBox="0 0 40 48" className={className}>
      <ellipse cx="20" cy="45" rx="11" ry="2.5" fill="rgba(0,0,0,0.35)" />
      <path d="M10 44 L12 30 L28 30 L30 44 Z" fill="#1e293b" />
      <path d="M8 20 Q8 14 14 13 L26 13 Q32 14 32 20 L31 31 L9 31 Z" fill={hit ? "#ef4444" : "#dc2626"} stroke="#7f1d1d" strokeWidth="1" />
      <path d="M8 20 L3 28 L7 30 L11 24 M32 20 L37 28 L33 30 L29 24" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
      <text x="20" y="27" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" fontFamily="Arial Black, Arial">
        5
      </text>
      <circle cx="20" cy="8" r="6" fill="#f2c094" stroke="#7c4a24" strokeWidth="0.8" />
      <path d="M14 7 Q20 0 26 7 Q20 4 14 7 Z" fill="#3f2a1a" />
    </svg>
  );
}

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 9) * 0.06,
        colour: ["#fde047", "#22c55e", "#f43f5e", "#38bdf8", "#ffffff"][i % 5],
        rotate: (i * 47) % 360,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute -top-4 h-3 w-1.5 animate-[goal-confetti_1.6s_ease-in_forwards] rounded-sm"
          style={{ left: `${p.left}%`, background: p.colour, animationDelay: `${p.delay}s`, transform: `rotate(${p.rotate}deg)` }}
        />
      ))}
    </div>
  );
}

function History() {
  const { data: rows = [] } = useQuery({ queryKey: ["goal", "history"], queryFn: () => goalApi.getHistory({ limit: 12 }), select: (res) => res?.data ?? [] });
  return (
    <section className="surface-panel p-5">
      <p className="mb-2 text-sm font-semibold">My games</p>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No games yet.</p>
      ) : (
        <div className="space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row._id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-md bg-secondary/40 px-3 py-1.5">
              <span className="capitalize text-muted-foreground">
                {row.difficulty} · {row.cleared} {row.cleared === 1 ? "column" : "columns"}
              </span>
              <span className="tabular-nums">{formatINR(row.amount)}</span>
              <span className={cn("w-20 text-right font-semibold tabular-nums", row.payout > 0 ? "text-success" : "text-muted-foreground")}>
                {row.payout > 0 ? `+${formatINR(row.payout)}` : "Lost"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function GoalPage() {
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["goal", "config"], queryFn: requireOk(goalApi.getConfig, "The game's settings"), select: (res) => res?.data });
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(100);
  const [difficulty, setDifficulty] = useState("medium");
  const [game, setGame] = useState(null);
  const [busy, setBusy] = useState(null);
  const [lastKick, setLastKick] = useState(null);

  const rows = config?.rows ?? 4;
  const columns = config?.columns ?? 6;

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  // Resume a game left open.
  useEffect(() => {
    goalApi
      .getActive()
      .then((res) => {
        if (res?.data) {
          setGame(res.data);
          setDifficulty(res.data.difficulty);
        }
      })
      .catch(() => {});
  }, []);

  const finished = useCallback(
    (data) => {
      refreshProfile();
      queryClient.invalidateQueries({ queryKey: ["goal", "history"] });
      if (data.status === "collected") {
        sfx.crowd();
        voice.call(data.cleared >= columns ? "Goal!" : "Cashed out");
      } else sfx.lose();
      if (data.status === "collected") notifySuccess(data.cleared >= columns ? `GOAL! ${formatINR(data.payout)}` : `Collected ${formatINR(data.payout)}`);
    },
    [queryClient, columns],
  );

  const run = async (key, action) => {
    setBusy(key);
    try {
      return await action();
    } catch {
      return null;
    } finally {
      setBusy(null);
    }
  };

  const playing = game?.status === "active";
  const start = () =>
    run("start", async () => {
      const res = await goalApi.start({ amount, difficulty });
      if (res?.status) {
        sfx.whistle();
        setGame(res.data);
        setLastKick(null);
        applyWallet(res);
      }
    });
  const kick = (row) =>
    run(`kick-${row}`, async () => {
      if (!playing) return;
      const res = await goalApi.kick({ row, column: game.cleared });
      if (!res?.status) return;
      sfx.kick();
      if (res.data.blocked) setTimeout(sfx.thud, 250);
      setGame(res.data);
      setLastKick({ column: game.cleared, row, blocked: res.data.blocked });
      if (res.data.status !== "active") finished(res.data);
    });
  const collect = () =>
    run("collect", async () => {
      const res = await goalApi.collect();
      if (res?.status) {
        setGame(res.data);
        finished(res.data);
      }
    });

  const level = config?.difficulties?.[playing || game ? game.difficulty : difficulty];
  const ladder = game?.ladder ?? level?.ladder ?? [];
  const scored = game?.status === "collected" && game.cleared >= columns;
  // Ball position: the kick-off spot, then the cell it went into.
  const path = game?.path ?? [];
  const totalCols = columns + 2;
  const cellX = (col) => ((col + 1.5) / totalCols) * 100;
  const cellY = (row) => ((row + 0.5) / rows) * 100;
  const points = [[(0.5 / totalCols) * 100, 50], ...path.map((row, col) => [cellX(col), cellY(row)])];
  if (scored) points.push([((totalCols - 0.5) / totalCols) * 100, 50]);
  const [ballX, ballY] = points[points.length - 1];
  const nextWin = playing && game.next ? game.amount * game.next : 0;

  return (
    <div className="space-y-6">
      <style>{`@keyframes goal-confetti { 0% { transform: translateY(0) rotate(0deg); opacity: 1 } 100% { transform: translateY(520px) rotate(540deg); opacity: 0 } }`}</style>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0a1a10] p-3 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] sm:p-5">
          <div className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative mb-3 flex items-center justify-between">
            <h1 className="font-display text-3xl font-black tracking-tight text-white drop-shadow">
              GOAL<span className="text-emerald-400">!</span>
            </h1>
            {playing ? (
              <p className="text-right text-sm text-white/80">
                Win so far <span className="font-display text-lg font-black text-white">{formatINR(game.win)}</span>
                {game.cleared > 0 && <span className="ml-1 text-emerald-300">({fx(game.multiplier)})</span>}
              </p>
            ) : game ? (
              <p className={cn("text-sm font-bold", game.status === "collected" ? "text-emerald-300" : "text-rose-300")}>
                {game.status === "collected" ? `${scored ? "GOAL! " : "Collected "}${formatINR(game.payout)}` : "Blocked by a defender"}
              </p>
            ) : (
              <p className="text-sm text-white/70">Pick a level and bet to kick off</p>
            )}
          </div>

          {/* Multiplier for clearing each column. */}
          <div className="relative grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalCols}, minmax(0, 1fr))` }}>
            <span />
            {Array.from({ length: columns }, (_, c) => {
              const reached = game && c < game.cleared;
              const next = playing && c === game.cleared;
              return (
                <span
                  key={c}
                  className={cn(
                    "rounded-md border px-0.5 py-1 text-center text-[10px] font-black tabular-nums transition-all sm:text-xs",
                    reached
                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                      : next
                        ? "animate-pulse border-amber-300 bg-amber-300/20 text-amber-100"
                        : "border-white/10 bg-black/30 text-white/60",
                  )}
                >
                  {ladder[c] ? fx(ladder[c]) : "—"}
                </span>
              );
            })}
            <span className="flex items-center justify-center text-[10px] font-black uppercase text-white/50">Goal</span>
          </div>

          {/* The pitch. */}
          <div
            className="relative mt-2 aspect-[16/8] w-full overflow-hidden rounded-2xl border-2 border-white/70"
            style={{ background: "repeating-linear-gradient(90deg, #15803d 0 12.5%, #16a34a 12.5% 25%)" }}
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgba(255,255,255,0.18),transparent_60%)]" />
            {/* Field lines. */}
            <div className="pointer-events-none absolute inset-y-0 border-l-2 border-white/60" style={{ left: `${(1 / totalCols) * 100}%` }} />
            <div
              className="pointer-events-none absolute border-2 border-r-0 border-white/60"
              style={{ right: `${(1 / totalCols) * 100}%`, top: "18%", bottom: "18%", width: `${(1.4 / totalCols) * 100}%` }}
            />
            <div
              className="pointer-events-none absolute size-[22%] rounded-full border-2 border-white/40"
              style={{ left: `${(0.5 / totalCols) * 100}%`, top: "50%", transform: "translate(-50%,-50%)" }}
            />
            {/* The goal and its net. */}
            <div
              className="pointer-events-none absolute inset-y-[24%] right-0 border-y-4 border-l-4 border-white"
              style={{
                width: `${(0.85 / totalCols) * 100}%`,
                background:
                  "repeating-linear-gradient(45deg, rgba(255,255,255,0.35) 0 1px, transparent 1px 7px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.35) 0 1px, transparent 1px 7px), rgba(0,0,0,0.25)",
              }}
            />

            {/* Cells. */}
            <div
              className="absolute inset-0 grid"
              style={{ gridTemplateColumns: `repeat(${totalCols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: rows }, (_, r) =>
                Array.from({ length: totalCols }, (_, k) => {
                  const c = k - 1;
                  if (c < 0 || c >= columns) return <span key={`${r}-${k}`} />;
                  const active = playing && c === game.cleared;
                  const defenders = game?.defenders?.[c] ?? [];
                  const hasDefender = defenders.includes(r);
                  const kickedHere = path[c] === r;
                  const blockedHere = kickedHere && game?.status === "lost" && c === path.length - 1;
                  return (
                    <button
                      key={`${r}-${k}`}
                      type="button"
                      disabled={!active || Boolean(busy)}
                      onClick={() => kick(r)}
                      className="group relative flex items-center justify-center"
                      aria-label={`Column ${c + 1}, row ${r + 1}`}
                    >
                      <span
                        className={cn(
                          "flex size-[62%] max-h-14 max-w-14 items-center justify-center rounded-full border-2 transition-all duration-300",
                          active
                            ? "border-amber-200 bg-amber-200/25 shadow-[0_0_18px_rgba(253,230,138,0.7)] group-hover:scale-110 group-hover:bg-amber-200/45"
                            : kickedHere && !blockedHere
                              ? "border-white/70 bg-white/20"
                              : "border-white/25 bg-black/10",
                        )}
                      >
                        {hasDefender && (
                          <Defender
                            hit={blockedHere}
                            className={cn("h-[115%] w-[115%] animate-pop-in drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)]", blockedHere && "scale-125")}
                          />
                        )}
                      </span>
                    </button>
                  );
                }),
              )}
            </div>

            {/* The ball's path and the ball. */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polyline
                points={points.map(([x, y]) => `${x},${y}`).join(" ")}
                fill="none"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="0.6"
                strokeDasharray="1.6 1.4"
                vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: 2.5 }}
              />
            </svg>
            <div
              className="pointer-events-none absolute size-[8%] max-h-12 max-w-12 transition-[left,top] duration-500"
              style={{ left: `${ballX}%`, top: `${ballY}%`, transform: "translate(-50%, -50%)", transitionTimingFunction: "cubic-bezier(0.3, 1.4, 0.5, 1)" }}
            >
              <Ball className={cn("h-full w-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.5)]", lastKick && "animate-[spin_0.5s_ease-out]")} />
            </div>

            {scored && (
              <>
                <Confetti />
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="animate-crash-hit font-display text-[clamp(48px,10vw,120px)] font-black text-white drop-shadow-[0_0_30px_rgba(34,197,94,0.9)]">
                    GOAL!
                  </p>
                </div>
              </>
            )}
            {game?.status === "lost" && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                <span className="animate-stage-in rounded-full bg-rose-600/90 px-4 py-1 text-sm font-black uppercase tracking-widest text-white shadow-lg">
                  Blocked!
                </span>
              </div>
            )}
          </div>
          <p className="relative mt-3 text-center text-xs text-white/60">
            {playing
              ? `Kick into column ${game.cleared + 1}: pick a cell. Every column you clear raises the win.`
              : "Defenders are placed when you bet and only shown when the game ends."}
          </p>
        </section>

        <aside className="space-y-4">
          <section className="surface-panel space-y-4 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Wallet</p>
              <p className="text-gold-gradient font-display text-lg font-bold">{formatINR(profile?.user?.wallet_balance)}</p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {LEVELS.map(([key, label, note]) => (
                <button
                  key={key}
                  type="button"
                  disabled={playing || Boolean(busy)}
                  onClick={() => setDifficulty(key)}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl border-2 px-1 py-2 text-xs font-bold transition-all disabled:opacity-60",
                    (playing ? game.difficulty : difficulty) === key
                      ? "border-emerald-400 bg-emerald-500/15 text-white"
                      : "border-white/10 text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="flex gap-0.5">
                    {Array.from({ length: { easy: 1, medium: 2, hard: 3 }[key] }, (_, i) => (
                      <Shield key={i} className="size-3 text-rose-400" />
                    ))}
                  </span>
                  {label}
                  <span className="text-[10px] font-semibold opacity-70">{note.split(" ")[0]} def.</span>
                </button>
              ))}
            </div>
            <AmountInput
              value={amount}
              onChange={setAmount}
              min={config?.min_bet}
              max={config?.max_bet}
              disabled={playing || Boolean(busy)}
              presets={[50, 100, 500, 1000]}
            />
            {playing ? (
              <>
                <Button
                  size="lg"
                  className="h-14 w-full bg-none bg-gradient-to-b from-emerald-400 to-green-700 text-base font-black text-white"
                  disabled={game.cleared === 0 || Boolean(busy)}
                  loading={busy === "collect"}
                  onClick={collect}
                >
                  <HandCoins /> Collect {game.cleared > 0 ? formatINR(game.win) : ""}
                </Button>
                {nextWin > 0 && (
                  <p className="text-center text-xs text-muted-foreground">
                    Next column pays <span className="font-semibold text-foreground">{fx(game.next)}</span> ({formatINR(nextWin)})
                  </p>
                )}
              </>
            ) : (
              <Button
                size="lg"
                className="h-14 w-full bg-none bg-gradient-to-b from-amber-300 to-orange-600 text-base font-black text-amber-950"
                disabled={!config?.enabled || Boolean(busy)}
                loading={busy === "start"}
                onClick={start}
              >
                <Play /> Bet {formatINR(amount)}
              </Button>
            )}
          </section>
          <section className="surface-panel space-y-2 p-5 text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">How it works</p>
            <p>
              Kick the ball forward one column at a time, into the cell you choose. Each column hides defenders: 1 on Easy, 2 on Medium, 3 on Hard. A free cell
              clears the column and raises your win; a defender ends the game.
            </p>
            <p>
              Collect after any column, or score in the goal after all {columns}. Every kick is at its exact odds: return to player{" "}
              {Math.round((config?.rtp ?? 0.93) * 100)}%.
            </p>
          </section>
          <History />
        </aside>
      </div>
    </div>
  );
}
