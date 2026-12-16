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
const FRUITS = ["banana", "strawberry", "apple", "watermelon", "grapes"];

function Barrel({ open }) {
  return (
    <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="ft-wood" x1="0" x2="1">
          <stop offset="0" stopColor="#5b2f0e" />
          <stop offset=".3" stopColor="#b8742f" />
          <stop offset=".6" stopColor="#d08a3e" />
          <stop offset="1" stopColor="#5b2f0e" />
        </linearGradient>
      </defs>
      <path d="M12 8 Q8 30 12 52 L48 52 Q52 30 48 8 Z" fill="url(#ft-wood)" stroke="#3f1d06" strokeWidth="1.6" />
      {[14, 46].map((y) => (
        <path key={y} d={`M10 ${y} Q30 ${y + 3} 50 ${y}`} stroke="#57534e" strokeWidth="4" fill="none" />
      ))}
      {[22, 30, 38].map((x) => (
        <path key={x} d={`M${x} 9 Q${x - 1} 30 ${x} 51`} stroke="#3f1d06" strokeOpacity=".4" strokeWidth="1" fill="none" />
      ))}
      <ellipse cx="30" cy="8" rx="18" ry={open ? 2 : 4.5} fill={open ? "#1c0f05" : "#a1622a"} stroke="#3f1d06" strokeWidth="1.4" />
    </svg>
  );
}

function Fruit({ kind }) {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 3px 3px rgba(0,0,0,.4))" }}>
      {kind === "banana" && (
        <g>
          <path d="M8 12 Q10 32 32 32 Q20 26 18 10 Z" fill="#facc15" stroke="#a16207" strokeWidth="1.2" />
          <path d="M16 10 L18 6" stroke="#65a30d" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {kind === "strawberry" && (
        <g>
          <path d="M20 36 Q6 24 9 15 Q20 10 31 15 Q34 24 20 36 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1.2" />
          {[14, 20, 26, 17, 23].map((x, i) => (
            <circle key={i} cx={x} cy={i < 3 ? 20 : 27} r="1" fill="#fde68a" />
          ))}
          <path d="M12 14 L20 9 L28 14 L20 16 Z" fill="#22c55e" />
        </g>
      )}
      {kind === "apple" && (
        <g>
          <path d="M20 12 Q30 6 33 18 Q34 32 20 34 Q6 32 7 18 Q10 6 20 12 Z" fill="#84cc16" stroke="#3f6212" strokeWidth="1.2" />
          <path d="M20 12 L21 5" stroke="#78350f" strokeWidth="2" />
          <path d="M21 7 Q27 4 28 9 Q23 10 21 7 Z" fill="#16a34a" />
          <ellipse cx="14" cy="18" rx="3" ry="5" fill="#fff" opacity=".35" />
        </g>
      )}
      {kind === "watermelon" && (
        <g>
          <path d="M4 14 L36 14 Q36 34 20 34 Q4 34 4 14 Z" fill="#16a34a" />
          <path d="M7 14 L33 14 Q33 31 20 31 Q7 31 7 14 Z" fill="#f43f5e" />
          {[12, 18, 24, 28, 15, 22].map((x, i) => (
            <ellipse key={i} cx={x} cy={i < 4 ? 19 : 25} rx="1" ry="1.6" fill="#111827" />
          ))}
        </g>
      )}
      {kind === "grapes" && (
        <g>
          {[
            [14, 14],
            [22, 14],
            [18, 20],
            [26, 20],
            [10, 20],
            [14, 26],
            [22, 26],
            [18, 32],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4.6" fill="#7c3aed" stroke="#4c1d95" />
          ))}
          <path d="M18 10 L20 4" stroke="#78350f" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

function SkullCoin() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 0 6px rgba(239,68,68,.9))" }}>
      <circle cx="20" cy="20" r="17" fill="#3f3f46" stroke="#a1a1aa" strokeWidth="2" />
      <path d="M20 9 Q30 9 30 19 Q30 24 26 26 L26 30 L14 30 L14 26 Q10 24 10 19 Q10 9 20 9 Z" fill="#f4f4f5" />
      <circle cx="16" cy="19" r="3.2" fill="#18181b" />
      <circle cx="24" cy="19" r="3.2" fill="#18181b" />
      <path d="M18 30 L18 27 M22 30 L22 27" stroke="#18181b" strokeWidth="1.5" />
    </svg>
  );
}

// Fruit Tower: 10 levels of 5 barrels; open a fruit to climb, a skull coin
// ends the game. Cash out after any fruit.
export default function FruitTowerPage() {
  const game = useArcade("fruittower");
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
      voice.call("Skull!");
      showResult({ win: 0, label: "Skull coin" });
    } else {
      sfx.gem();
      if (data.status !== "active") {
        voice.call("All the fruit!");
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
    if (picked) return FRUITS[(r + tile) % FRUITS.length];
    if (finished && layout) return layout.includes(tile) ? "skull-dim" : "fruit-dim";
    return null;
  };

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] p-[3px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]" style={{ background: "linear-gradient(135deg,#3b2410,#c08a3e 25%,#5a3a1a 50%,#d9a45a 75%,#2a180a)" }}>
      <div className="relative overflow-hidden rounded-[23px] bg-[radial-gradient(90%_60%_at_50%_10%,#3f9b4f_0%,#1c5a2c_45%,#0a2414_100%)]">
        {/* Hanging vines and leaves */}
        <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-28 w-full" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i}>
              <path d={`M${i * 48 + 10} 0 Q${i * 48 + 18} ${40 + (i % 3) * 20} ${i * 48 + 6} ${70 + (i % 2) * 30}`} stroke="#14532d" strokeWidth="3" fill="none" />
              <ellipse cx={i * 48 + 8} cy={60 + (i % 2) * 30} rx="9" ry="5" fill="#22c55e" transform={`rotate(${30 + i * 20} ${i * 48 + 8} ${60 + (i % 2) * 30})`} />
            </g>
          ))}
        </svg>
        <div className="relative">
          <TopStrip />
          <h1 className="mt-1 select-none text-center font-['Lilita_One'] text-[clamp(26px,5.5vw,42px)] leading-none text-[#fde047] [filter:drop-shadow(0_3px_0_#7c2d12)]">
            FRUIT <span className="text-[#fb923c]">TOWER</span>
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
                      current ? "bg-amber-300/25 ring-2 ring-amber-300" : passed ? "bg-lime-400/15" : "bg-black/20",
                    )}
                  >
                    <span className={cn("text-center font-display text-[11px] font-black tabular-nums", current ? "text-amber-200" : passed ? "text-lime-300" : "text-emerald-100/50")}>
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
                            aria-label={`Level ${r + 1} barrel ${tile + 1}`}
                          >
                            <div className={cn("mx-auto h-full w-[min(100%,46px)]", c && c.endsWith("dim") && "opacity-45")}>
                              <Barrel open={Boolean(c)} />
                            </div>
                            {c && (
                              <div className={cn("absolute inset-x-0 -top-1 mx-auto h-[78%] w-[min(80%,36px)]", !c.endsWith("dim") && "ga-pop-in")}>
                                {c.startsWith("skull") ? <SkullCoin /> : <Fruit kind={c === "fruit-dim" ? FRUITS[(r * 3 + tile) % FRUITS.length] : c} />}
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
          <p className="mt-2 text-center text-xs font-bold text-emerald-100/80">
            {step.active
              ? `Level ${picks.length + 1}: ${5 - TRAPS[picks.length]} fruit${5 - TRAPS[picks.length] > 1 ? "s" : ""} and ${TRAPS[picks.length]} skull${TRAPS[picks.length] > 1 ? "s" : ""}`
              : "Open barrels looking for fruit"}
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
      describe={(row) => `level ${(row.result?.picks?.length ?? 0) - (row.result?.hit != null ? 1 : 0)}${row.result?.hit != null ? " · skull" : ""}`}
      rules={
        <p>
          Start a game and open one barrel per level, from the bottom up. Levels 1-4 hide 4 fruits and 1 skull coin, levels 5-7 3 fruits and 2 skulls, levels 8-9 2
          fruits and 3 skulls and level 10 1 fruit and 4 skulls. Each fruit climbs a level and raises the win; cash out after any fruit. A skull coin ends the game and the
          bet is lost; finding the last fruit cashes out on its own.
        </p>
      }
    />
  );
}
