import { useEffect, useState } from "react";
import { HandCoins, Shuffle } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { ActionButton, BetConsole, GamePage, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { cn, formatINR } from "@/lib/utils";

const ROWS = 10;
const TRAPS = [1, 1, 1, 1, 2, 2, 2, 3, 3, 4];

function Pumpkin({ open }) {
  return (
    <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="pp-skin" cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#fdba74" />
          <stop offset=".45" stopColor="#ea580c" />
          <stop offset="1" stopColor="#7c2d12" />
        </radialGradient>
        <radialGradient id="pp-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset=".6" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#b45309" />
        </radialGradient>
      </defs>
      <path d="M29 12 Q28 6 32 3" stroke="#3f6212" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M33 8 Q42 4 46 10 Q38 12 33 8 Z" fill="#4d7c0f" stroke="#1a2e05" strokeWidth="1" />
      <path d="M30 14 C10 12 4 24 6 36 C8 50 20 56 30 54 C40 56 52 50 54 36 C56 24 50 12 30 14 Z" fill="url(#pp-skin)" stroke="#431407" strokeWidth="1.8" />
      {[18, 30, 42].map((x) => (
        <path key={x} d={`M${x} 15 Q${x + (x - 30) * 0.45} 34 ${x} 54`} stroke="#7c2d12" strokeOpacity=".7" strokeWidth="1.4" fill="none" />
      ))}
      {open ? (
        <g>
          <path d="M16 28 l7 -5 l3 8 z M44 28 l-7 -5 l-3 8 z" fill="url(#pp-glow)" stroke="#431407" strokeWidth="1" />
          <path d="M15 40 Q30 50 45 40 l-4 3 l-3 -3 l-3 4 l-5 -4 l-5 4 l-3 -4 l-3 3 z" fill="url(#pp-glow)" stroke="#431407" strokeWidth="1" />
        </g>
      ) : (
        <ellipse cx="22" cy="26" rx="5" ry="8" fill="#fff" opacity=".22" />
      )}
    </svg>
  );
}

const TREATS = ["corn", "lolly", "apple", "wrap", "choc"];

function Treat({ kind }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.5))" }}>
      {kind === "corn" && (
        <g>
          <path d="M20 4 L33 34 Q20 38 7 34 Z" fill="#fde047" stroke="#713f12" strokeWidth="1.4" />
          <path d="M11.5 24 Q20 27 28.5 24 L33 34 Q20 38 7 34 Z" fill="#f97316" />
          <path d="M16 13.5 Q20 15 24 13.5 L20 4 Z" fill="#fffbeb" />
        </g>
      )}
      {kind === "lolly" && (
        <g>
          <path d="M20 22 L20 38" stroke="#e7e5e4" strokeWidth="3" strokeLinecap="round" />
          <circle cx="20" cy="15" r="12" fill="#a855f7" stroke="#3b0764" strokeWidth="1.4" />
          <path d="M20 15 m-9 0 a9 9 0 0 1 9 -9 a6 6 0 0 1 6 6 a4 4 0 0 1 -4 4 a2 2 0 0 1 -2 -2" stroke="#f5d0fe" strokeWidth="2.2" fill="none" />
        </g>
      )}
      {kind === "apple" && (
        <g>
          <path d="M20 2 L20 12" stroke="#a16207" strokeWidth="2.4" />
          <path d="M20 12 Q32 8 34 22 Q34 36 20 36 Q6 36 6 22 Q8 8 20 12 Z" fill="#b91c1c" stroke="#450a0a" strokeWidth="1.4" />
          <path d="M6.5 24 Q8 30 12 28 Q14 33 18 30 Q21 35 25 30 Q29 33 30 28 Q34 30 33.5 24 Q34 36 20 36 Q6 36 6.5 24 Z" fill="#b45309" />
          <ellipse cx="13" cy="18" rx="2.6" ry="4.5" fill="#fff" opacity=".4" />
        </g>
      )}
      {kind === "wrap" && (
        <g>
          <path d="M4 12 L12 17 L12 23 L4 28 Z M36 12 L28 17 L28 23 L36 28 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.2" />
          <ellipse cx="20" cy="20" rx="10" ry="8" fill="#16a34a" stroke="#14532d" strokeWidth="1.4" />
          <path d="M13 17 Q20 13 27 17" stroke="#bbf7d0" strokeWidth="2" fill="none" />
        </g>
      )}
      {kind === "choc" && (
        <g>
          <rect x="7" y="8" width="26" height="26" rx="3" fill="#78350f" stroke="#2a1205" strokeWidth="1.4" />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M7 ${16.5 + i * 8.5 - 8.5} H33`} stroke="#2a1205" strokeWidth="1" />
          ))}
          <path d="M20 8 V34" stroke="#2a1205" strokeWidth="1" />
          <path d="M7 22 L33 22 L33 34 L7 34 Z" fill="#f97316" opacity=".9" />
          <text x="20" y="31" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff7ed">BOO</text>
        </g>
      )}
    </svg>
  );
}

function RottenJack() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 0 6px rgba(132,204,22,.9))" }}>
      <path d="M20 9 C6 8 2 17 3 25 C4 35 13 38 20 37 C27 38 36 35 37 25 C38 17 34 8 20 9 Z" fill="#3f3f22" stroke="#1a1a0a" strokeWidth="1.6" />
      <path d="M10 18 Q20 14 30 19" stroke="#65a30d" strokeWidth="1" opacity=".6" fill="none" />
      <path d="M9 20 l6 -3 l1 6 z M31 20 l-6 -3 l-1 6 z" fill="#a3e635" />
      <path d="M9 28 Q20 35 31 28 l-3 2 l-2 -3 l-3 3 l-3 -3 l-3 3 l-2 -3 l-3 3 z" fill="#a3e635" />
      <path d="M19 9 Q18 4 22 2" stroke="#3f3f22" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M30 30 q3 3 1 7 q-1 -3 -3 -4z" fill="#a50f0c" />
      <path d="M26 33 q4 -2 6 1" stroke="#fda4af" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

// Pumpkin Patch: 10 rows of 5 pumpkins; carve a treat to climb, a rotten
// jack ends the game. Cash out after any treat.
export default function PumpkinPatchPage() {
  const game = useArcade("pumpkinpatch");
  const step = useStepGame(game, (p) => p?.picks?.length ?? 0);
  const play = step.play;
  const [amount, setAmount] = useState(20);
  const [opening, setOpening] = useState(null);
  const [result, showResult] = useFlash(2400);
  const ladder = game.config?.info?.ladders?.classic ?? [];
  const picks = play?.picks ?? [];
  const row = picks.length - (play?.hit != null ? 1 : 0);
  const finished = play && play.status !== "active";

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const start = async () => {
    sfx.click();
    const data = await step.start({ amount, level: "classic" });
    if (data) voice.goodLuck();
  };

  const open = async (r, tile) => {
    if (!step.active || step.busy || r !== picks.length) return;
    setOpening(`${r}-${tile}`);
    sfx.click();
    await sleep(160);
    const data = await step.act({ tile });
    setOpening(null);
    if (!data) return;
    if (data.status === "lost") {
      sfx.boom();
      voice.call("Rotten!");
      showResult({ win: 0, label: "Rotten jack" });
    } else {
      sfx.gem();
      if (data.status !== "active") {
        voice.call("Every treat!");
        showResult({ win: data.payout, multiplier: data.multiplier });
      }
    }
  };

  const collect = async () => {
    sfx.register();
    const data = await step.collect();
    if (data && data.status !== "active") {
      voice.cashOut();
      showResult({ win: data.payout, multiplier: data.multiplier });
    }
  };

  const content = (r, tile) => {
    const picked = picks[r] === tile;
    const layout = play?.layout?.[r];
    if (picked && play?.hit === r) return "skull";
    if (picked) return TREATS[(r + tile) % TREATS.length];
    if (finished && layout) return layout.includes(tile) ? "skull-dim" : "fruit-dim";
    return null;
  };

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] p-[3px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]" style={{ background: "linear-gradient(135deg,#1c1206,#ea580c 25%,#2a1206 50%,#f59e0b 75%,#120a04)" }}>
      <div className="relative overflow-hidden rounded-[23px] bg-[radial-gradient(90%_60%_at_50%_10%,#3b2a5e_0%,#1a1033_45%,#07040f_100%)]">
        {/* Moon, bats and a dead tree over the patch */}
        <svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMin slice" className="pointer-events-none absolute inset-x-0 top-0 h-28 w-full" aria-hidden="true">
          <circle cx="330" cy="38" r="26" fill="#fef3c7" opacity=".9" />
          <circle cx="342" cy="32" r="22" fill="#1a1033" opacity=".35" />
          {[[60, 30], [110, 18], [250, 44], [290, 20]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y} q6 -6 12 0 q4 -4 6 2 q2 -6 6 -2 q6 -6 12 0 q-8 0 -12 6 q-4 -3 -6 0 q-4 -6 -18 -6z`} fill="#0b0716" />
          ))}
          <path d="M0 120 L10 70 Q14 50 6 30 M10 70 Q24 54 36 56 M8 46 Q-2 36 -6 32" stroke="#0b0716" strokeWidth="5" fill="none" strokeLinecap="round" />
        </svg>
        <div className="relative">
          <TopStrip />
          <h1 className="mt-1 select-none text-center font-['Lilita_One'] text-[clamp(26px,5.5vw,42px)] leading-none text-[#fde047] [filter:drop-shadow(0_3px_0_#431407)]">
            PUMPKIN <span className="text-[#fb923c]">PATCH</span>
          </h1>
          <div className="relative mx-auto mt-2 w-full max-w-[460px] px-3">
            <div className="flex flex-col-reverse gap-1">
              {Array.from({ length: ROWS }, (_, r) => {
                const current = step.active && r === picks.length;
                const passed = r < row || (r === row && play?.hit == null && picks.length > r);
                return (
                  <div
                    key={r}
                    className={cn(
                      "grid grid-cols-[52px_1fr] items-center gap-2 rounded-xl px-1.5 py-0.5 transition",
                      current ? "bg-orange-400/25 ring-2 ring-orange-400" : passed ? "bg-violet-400/15" : "bg-black/25",
                    )}
                  >
                    <span className={cn("text-center font-display text-[11px] font-black tabular-nums", current ? "text-orange-200" : passed ? "text-violet-300" : "text-violet-100/50")}>
                      {ladder[r] ? fx(ladder[r]) : `L${r + 1}`}
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {Array.from({ length: 5 }, (_, tile) => {
                        const c = content(r, tile);
                        return (
                          <button
                            key={tile}
                            type="button"
                            onClick={() => open(r, tile)}
                            disabled={!current || Boolean(step.busy)}
                            className={cn("relative h-[clamp(26px,4.2dvh,40px)] transition", current && "hover:-translate-y-0.5", opening === `${r}-${tile}` && "ga-shake")}
                            aria-label={`Row ${r + 1} pumpkin ${tile + 1}`}
                          >
                            <div className={cn("mx-auto h-full w-[min(100%,46px)]", c && c.endsWith("dim") && "opacity-45")}>
                              <Pumpkin open={Boolean(c)} />
                            </div>
                            {c && (
                              <div className={cn("absolute inset-x-0 -top-1 mx-auto h-[78%] w-[min(80%,36px)]", !c.endsWith("dim") && "ga-pop-in")}>
                                {c.startsWith("skull") ? <RottenJack /> : <Treat kind={c === "fruit-dim" ? TREATS[(r * 3 + tile) % TREATS.length] : c} />}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <ResultPlate result={result} />
          </div>
          <p className="mt-2 text-center text-xs font-bold text-violet-100/80">
            {step.active
              ? `Row ${picks.length + 1}: ${5 - TRAPS[picks.length]} treat${5 - TRAPS[picks.length] > 1 ? "s" : ""} and ${TRAPS[picks.length]} rotten jack${TRAPS[picks.length] > 1 ? "s" : ""}`
              : "Carve pumpkins looking for treats"}
          </p>
          <div className="space-y-3 p-3 sm:p-5">
            {!step.active ? (
              <>
                <BetConsole amount={amount} setAmount={setAmount} config={game.config} />
                <div className="mx-auto max-w-md">
                  <ActionButton className="w-full" onClick={start} disabled={Boolean(step.busy) || !game.config?.enabled} loading={step.busy === "start"}>
                    Start game
                  </ActionButton>
                </div>
              </>
            ) : (
              <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
                <ActionButton tone="blue" onClick={() => open(picks.length, Math.floor(Math.random() * 5))} disabled={Boolean(step.busy)}>
                  <Shuffle className="size-5" /> Random
                </ActionButton>
                <ActionButton tone="gold" onClick={collect} disabled={!play?.can_collect || Boolean(step.busy)} loading={step.busy === "collect"}>
                  <HandCoins className="size-5" /> {formatINR(play?.win ?? 0)}
                </ActionButton>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `row ${(row.result?.picks?.length ?? 0) - (row.result?.hit != null ? 1 : 0)}${row.result?.hit != null ? " · rotten jack" : ""}`}
      rules={
        <p>
          Start a game and carve one pumpkin per row, from the bottom up. Rows 1-4 hide 4 treats and 1 rotten jack, rows 5-7 3 treats and 2 jacks, rows 8-9 2
          treats and 3 jacks and row 10 1 treat and 4 jacks. Each treat climbs a row and raises the win; cash out after any treat. A rotten jack ends the game and
          the bet is lost; finding the last treat cashes out on its own.
        </p>
      }
    />
  );
}
