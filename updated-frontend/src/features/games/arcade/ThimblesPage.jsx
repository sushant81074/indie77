import { useEffect, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { cn } from "@/lib/utils";

// A polished brass thimble (vector art).
function Thimble({ glow }) {
  return (
    <svg viewBox="0 0 120 140" className="h-full w-full" aria-hidden="true" style={{ filter: `drop-shadow(0 14px 12px rgba(0,0,0,.55))${glow ? " drop-shadow(0 0 14px rgba(252,211,77,.9))" : ""}` }}>
      <defs>
        <linearGradient id="th-brass" x1="0" x2="1">
          <stop offset="0" stopColor="#5b3a0e" />
          <stop offset="0.25" stopColor="#d9a441" />
          <stop offset="0.45" stopColor="#fff1c1" />
          <stop offset="0.65" stopColor="#c48a26" />
          <stop offset="1" stopColor="#4a2f0a" />
        </linearGradient>
        <linearGradient id="th-band" x1="0" x2="1">
          <stop offset="0" stopColor="#3b0d0d" />
          <stop offset="0.45" stopColor="#b91c1c" />
          <stop offset="1" stopColor="#3b0d0d" />
        </linearGradient>
        <pattern id="th-dimple" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="4.5" cy="4.5" r="1.6" fill="#000" opacity=".22" />
        </pattern>
      </defs>
      <path d="M20 128 L30 30 Q60 4 90 30 L100 128 Z" fill="url(#th-brass)" />
      <path d="M30 30 Q60 4 90 30 L94 70 L26 70 Z" fill="url(#th-dimple)" />
      <path d="M24 92 L96 92 L98 108 L22 108 Z" fill="url(#th-band)" />
      <path d="M24 92 L96 92" stroke="#fde68a" strokeWidth="2" />
      <path d="M22 108 L98 108" stroke="#fde68a" strokeWidth="2" />
      <ellipse cx="60" cy="128" rx="40" ry="8" fill="#3b2408" />
      <path d="M42 34 Q44 70 40 120" stroke="#fff" strokeWidth="6" opacity=".25" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Ball() {
  return (
    <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="th-ball" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor="#f87171" />
          <stop offset="1" stopColor="#7f1d1d" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="17" fill="url(#th-ball)" />
    </svg>
  );
}

const SLOT_X = [-1, 0, 1];

// Thimbles: choose one or two balls; they are shown under the thimbles,
// covered and shuffled. Then click a thimble: the bet is placed as it lifts.
export default function ThimblesPage() {
  const game = useArcade("thimbles");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(10);
  const [balls, setBalls] = useState(1);
  const [phase, setPhase] = useState("idle"); // idle | showing | shuffling | ready | revealing
  const [slots, setSlots] = useState([0, 1, 2]); // where each thimble sits
  const [lifted, setLifted] = useState([false, false, false]);
  const [ballsAt, setBallsAt] = useState([]); // slots holding a ball (shown)
  const [picked, setPicked] = useState(null);
  const [result, showResult] = useFlash(2300);
  const odds = (n) => game.config?.choices?.find((c) => c.key === `b${n}-c0`)?.odds ?? ((game.config?.rtp ?? 0.93) * 3) / n;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  // Show the ball(s), cover them and shuffle the thimbles.
  const shuffle = async (n) => {
    setPhase("showing");
    setPicked(null);
    setSlots([0, 1, 2]);
    setBallsAt(n === 1 ? [1] : [0, 2]);
    setLifted([true, true, true]);
    await sleep(900);
    setLifted([false, false, false]);
    await sleep(450);
    setPhase("shuffling");
    let order = [0, 1, 2];
    for (let i = 0; i < 7; i += 1) {
      const a = Math.floor(Math.random() * 3);
      const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      const next = [...order];
      [next[a], next[b]] = [next[b], next[a]];
      order = next;
      setSlots(order.map((_, cup) => order.indexOf(cup)));
      sfx.deal();
      await sleep(230);
    }
    setBallsAt([]);
    setPhase("ready");
  };

  const chooseMode = (n) => {
    if (phase === "shuffling" || phase === "showing" || phase === "revealing") return;
    sfx.click();
    setBalls(n);
    shuffle(n);
  };

  const pick = async (cup) => {
    if (phase !== "ready" || instant.busy) return;
    const slot = slots[cup];
    sfx.click();
    setPicked(cup);
    const data = await instant.play({ bets: [{ choice: `b${balls}-c${slot}`, amount }] });
    if (!data) {
      setPicked(null);
      return;
    }
    setPhase("revealing");
    const withBall = balls === 1 ? data.draw.one : data.draw.two;
    setBallsAt(withBall);
    setLifted([0, 1, 2].map((c) => c === cup));
    sfx.flip();
    await sleep(700);
    const won = data.payout > 0;
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: "Empty thimble" });
    await sleep(500);
    setLifted([true, true, true]);
    instant.shown();
    await sleep(1800);
    await shuffle(balls);
    return won;
  };

  const cabinet = (
    <Cabinet theme="royal">
      <TopStrip />
      <div className="px-3 pb-4 pt-1 sm:px-6 sm:pb-6">
        <Logo className="text-[clamp(26px,min(6vw,5.5vh),52px)]">Thimbles</Logo>
        <div className="relative mx-auto mt-3 max-w-[720px] rounded-[22px] p-[3px] [background:linear-gradient(135deg,#7a5410,#f6dc8c_25%,#a87520_50%,#fbe7a1_75%,#6b4a10)]">
          <div className="relative overflow-hidden rounded-[19px] bg-[radial-gradient(90%_100%_at_50%_20%,#1f7a4c_0%,#0f4d2e_60%,#072a18_100%)] px-3 pb-6 pt-10 sm:pt-14">
            <div className="ga-noise pointer-events-none absolute inset-0" />
            <div className="relative mx-auto h-[clamp(120px,min(26vw,22vh),200px)] max-w-[560px]">
              {[0, 1, 2].map((cup) => {
                const slot = slots[cup];
                const hasBall = ballsAt.includes(slot);
                return (
                  <div key={cup} className="absolute bottom-0 h-full w-[28%] -translate-x-1/2 transition-[left] duration-200 ease-in-out" style={{ left: `${50 + SLOT_X[slot] * 33}%` }}>
                    {/* The ball sits under the thimble's spot. */}
                    <div className={cn("absolute bottom-[2%] left-1/2 size-[34%] -translate-x-1/2 transition-opacity", hasBall && lifted[cup] ? "opacity-100" : "opacity-0")}>
                      <Ball />
                    </div>
                    <button
                      type="button"
                      onClick={() => pick(cup)}
                      disabled={phase !== "ready" || instant.busy}
                      className={cn("absolute inset-0 transition-transform duration-500 ease-out", phase === "ready" && "hover:-translate-y-2 cursor-pointer")}
                      style={{ transform: lifted[cup] ? "translateY(-48%) rotate(-6deg)" : undefined }}
                      aria-label={`Thimble ${slot + 1}`}
                    >
                      <Thimble glow={picked === cup} />
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="relative mt-4 text-center text-xs font-semibold text-emerald-50/90 sm:text-sm">
              {phase === "idle" ? "Choose one ball or two to start" : phase === "ready" ? "Pick a thimble to play" : phase === "revealing" ? " " : "Watch the ball…"}
            </p>
          </div>
          <ResultPlate result={result} />
        </div>

        <div className="mx-auto mt-4 grid max-w-[720px] grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto]">
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={phase === "revealing" || instant.busy} />
          <div className="grid grid-cols-2 gap-2">
            {[1, 2].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => chooseMode(n)}
                className={cn("ga-btn-3d flex h-14 flex-col items-center justify-center rounded-xl px-4", balls === n && phase !== "idle" ? "bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950" : "bg-gradient-to-b from-rose-800 to-rose-950 text-rose-50")}
              >
                <span className="flex gap-1">
                  {Array.from({ length: n }, (_, i) => (
                    <span key={i} className="size-3.5">
                      <Ball />
                    </span>
                  ))}
                </span>
                <span className="text-xs font-black">
                  {n} ball{n > 1 ? "s" : ""} · {fx(odds(n))}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Choose to play with one ball ({fx(odds(1))}) or two ({fx(odds(2))}). The ball is shown under the thimbles, covered and shuffled. Then click the thimble
          you think hides it: the bet is placed as it lifts. Find a ball and you win.
        </p>
      }
      describe={(row) => `${row.params?.bets?.[0]?.choice?.startsWith("b2") ? "2 balls" : "1 ball"}`}
    />
  );
}
