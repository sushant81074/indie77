import { useEffect, useRef, useState } from "react";
import { Shuffle } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { ActionButton, BetConsole, Cabinet, GamePage, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { cn } from "@/lib/utils";

// A carved wooden tiki totem: headdress, brow, eyes that glow when lifted,
// a wide mouth of teeth. Three palettes so the totems read apart.
const WOODS = [
  ["#8b5a2b", "#c98a4b", "#4a2a10", "#22d3ee"],
  ["#7a4a24", "#b97a3f", "#3f230d", "#a3e635"],
  ["#8a5530", "#d0955a", "#47280f", "#f472b6"],
];

function Totem({ wood, glow }) {
  const [base, light, dark, eye] = WOODS[wood];
  const id = `tk-${wood}`;
  return (
    <svg viewBox="0 0 120 220" className="h-full w-full" aria-hidden="true" style={{ filter: "drop-shadow(0 18px 14px rgba(0,0,0,.6))" }}>
      <defs>
        <linearGradient id={`${id}-w`} x1="0" x2="1">
          <stop offset="0" stopColor={dark} />
          <stop offset=".35" stopColor={light} />
          <stop offset=".6" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <radialGradient id={`${id}-e`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".4" stopColor={eye} />
          <stop offset="1" stopColor={eye} stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Feather headdress */}
      {[-34, -18, 0, 18, 34].map((dx, i) => (
        <path
          key={dx}
          d={`M${60 + dx} 46 Q${60 + dx * 1.5} 10 ${60 + dx * 1.2} 4 Q${60 + dx * 0.8} 22 ${60 + dx * 0.8} 46 Z`}
          fill={["#16a34a", "#f59e0b", "#dc2626", "#f59e0b", "#16a34a"][i]}
          stroke="#1c1917"
          strokeWidth="1.5"
        />
      ))}
      <rect x="18" y="40" width="84" height="176" rx="14" fill={`url(#${id}-w)`} stroke="#1c1917" strokeWidth="2" />
      {/* Wood grain */}
      {[70, 98, 150, 186].map((y) => (
        <path key={y} d={`M22 ${y} Q60 ${y + 5} 98 ${y}`} stroke={dark} strokeOpacity=".45" strokeWidth="1.5" fill="none" />
      ))}
      {/* Brow and eyes */}
      <path d="M24 70 Q60 52 96 70 L96 80 Q60 64 24 80 Z" fill={dark} />
      {[40, 80].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="94" rx="15" ry="11" fill="#1c1917" />
          <ellipse cx={x} cy="94" rx="9" ry="7" fill={glow ? `url(#${id}-e)` : "#3f3f46"} className={glow ? "ga-glow" : undefined} />
        </g>
      ))}
      <path d="M60 100 L52 128 L68 128 Z" fill={dark} />
      {/* Mouth */}
      <rect x="28" y="138" width="64" height="34" rx="10" fill="#1c1917" />
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={i} x={32 + i * 9.6} y="140" width="7" height="12" rx="1.5" fill="#f5f5f4" />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <rect key={`b${i}`} x={32 + i * 9.6} y="158" width="7" height="12" rx="1.5" fill="#e7e5e4" />
      ))}
      <path d="M18 196 L102 196" stroke={dark} strokeWidth="5" />
      <path d="M30 42 Q40 120 32 210" stroke="#fff" strokeOpacity=".16" strokeWidth="8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Coin() {
  return (
    <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="tk-coin" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff7c2" />
          <stop offset=".45" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#92400e" />
        </radialGradient>
      </defs>
      <circle cx="30" cy="30" r="27" fill="url(#tk-coin)" stroke="#78350f" strokeWidth="2" />
      <circle cx="30" cy="30" r="20" fill="none" stroke="#92400e" strokeWidth="1.5" strokeDasharray="3 2" />
      <path d="M22 24 h5 v5 h-5z M33 24 h5 v5 h-5z M22 36 q8 6 16 0" stroke="#78350f" strokeWidth="2.5" fill="none" />
    </svg>
  );
}

// Slot x positions (percent of the stage width) for totem slots 0-2.
const SLOT_X = [18, 50, 82];

// Tiki Quest: choose 1 Tiki (one coin under three totems) or 2 Tiki (two
// coins). The totems show the coins, drop over them and shuffle; tap a
// totem (or Random Pick) to bet on it.
export default function TikiQuestPage() {
  const game = useArcade("tikiquest");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(20);
  const [coins, setCoins] = useState(1);
  const [phase, setPhase] = useState("idle"); // idle | showing | shuffling | ready | revealing
  const [slots, setSlots] = useState([0, 1, 2]); // slot of each totem
  const [lifted, setLifted] = useState([true, true, true]);
  const [coinSlots, setCoinSlots] = useState([1]);
  const [picked, setPicked] = useState(null);
  const [result, showResult] = useFlash(2300);
  const alive = useRef(true);
  const runId = useRef(0);
  // Set on every mount: React mounts twice in development, and a page left
  // marked as gone would never shuffle again.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const pays = (n) => game.config?.info?.pays?.[n] ?? ((game.config?.rtp ?? 0.93) * 3) / n;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  // Show the coins, drop the totems over them and shuffle. A newer shuffle
  // (or leaving the page) stops an older one.
  const shuffle = async (n) => {
    const run = ++runId.current;
    const live = () => alive.current && runId.current === run;
    setPhase("showing");
    setPicked(null);
    setSlots([0, 1, 2]);
    setCoinSlots(n === 1 ? [1] : [0, 2]);
    setLifted([true, true, true]);
    await sleep(800);
    if (!live()) return;
    setLifted([false, false, false]);
    sfx.thud();
    // Covered: nothing of the coins may show while the totems move.
    await sleep(220);
    if (!live()) return;
    setCoinSlots([]);
    await sleep(200);
    if (!live()) return;
    setPhase("shuffling");
    let order = [0, 1, 2];
    for (let i = 0; i < 9; i += 1) {
      const a = Math.floor(Math.random() * 3);
      const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      const next = [...order];
      [next[a], next[b]] = [next[b], next[a]];
      order = next;
      setSlots([0, 1, 2].map((t) => order.indexOf(t)));
      sfx.swoosh();
      await sleep(220);
      if (!live()) return;
    }
    setPhase("ready");
  };

  useEffect(() => {
    shuffle(1);
     
  }, []);

  const mode = (n) => {
    if (phase === "revealing" || instant.busy) return;
    sfx.click();
    setCoins(n);
    shuffle(n);
  };

  const pick = async (totem) => {
    if (phase !== "ready" || instant.busy) return;
    const slot = slots[totem];
    sfx.click();
    setPicked(totem);
    const data = await instant.play({ amount, coins, pick: slot });
    if (!data) {
      setPicked(null);
      return;
    }
    setPhase("revealing");
    setCoinSlots(data.coins);
    setLifted([0, 1, 2].map((t) => t === totem));
    sfx.gem();
    await sleep(750);
    if (data.payout > 0) voice.call("Treasure!");
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: "Empty totem" });
    await sleep(500);
    setLifted([true, true, true]);
    instant.shown();
    await sleep(1700);
    await shuffle(coins);
  };

  const random = () => pick(Math.floor(Math.random() * 3));

  const cabinet = (
    <Cabinet theme="felt" style={{ background: "linear-gradient(135deg,#3b2410,#c08a3e 25%,#5a3a1a 50%,#d9a45a 75%,#2a180a)" }}>
      <div className="absolute inset-0 bg-[radial-gradient(90%_60%_at_50%_20%,#2f6b3a_0%,#123321_55%,#06150d_100%)]" />
      {/* Jungle leaves framing the stage */}
      <svg viewBox="0 0 400 200" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-40 w-full opacity-80" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${i * 64 - 20} 0 Q${i * 64 + 10} ${70 + (i % 3) * 20} ${i * 64 + 40} ${30 + (i % 2) * 40} Q${i * 64 + 20} 20 ${i * 64 + 30} 0 Z`} fill={i % 2 ? "#14532d" : "#166534"} />
        ))}
      </svg>
      <div className="relative">
        <TopStrip />
        <div className="flex items-center justify-center pt-1">
          <h1 className="select-none font-['Lilita_One'] text-[clamp(28px,6vw,48px)] leading-none tracking-wide text-[#fde68a] [filter:drop-shadow(0_3px_0_#7c2d12)_drop-shadow(0_0_18px_rgba(251,146,60,.6))]">
            TIKI <span className="text-[#fb923c]">QUEST</span>
          </h1>
        </div>
        {/* Torches */}
        {[4, 96].map((x) => (
          <div key={x} className="pointer-events-none absolute top-24 hidden sm:block" style={{ left: `${x}%`, transform: "translateX(-50%)" }}>
            <div className="ga-glow mx-auto h-8 w-5 rounded-[50%_50%_40%_40%] bg-[radial-gradient(circle_at_50%_70%,#fff7ae,#fb923c_45%,#dc2626_80%,transparent)] blur-[1px]" />
            <div className="mx-auto h-20 w-2 rounded bg-gradient-to-b from-amber-700 to-amber-950" />
          </div>
        ))}
        <div className="relative mx-auto mt-2 h-[clamp(220px,40dvh,340px)] w-full max-w-[640px]">
          {/* Stone pedestals and coins */}
          {SLOT_X.map((x, s) => (
            <div key={s} className="absolute bottom-3 h-[14%] w-[22%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(ellipse_at_50%_30%,#a8a29e,#57534e_60%,#292524)] shadow-[0_8px_16px_rgba(0,0,0,.6)]" style={{ left: `${x}%` }}>
              <div className={cn("absolute bottom-[45%] left-1/2 aspect-square w-[46%] -translate-x-1/2", coinSlots.includes(s) ? "ga-pop-in opacity-100" : "hidden")}>
                <Coin />
              </div>
            </div>
          ))}
          {[0, 1, 2].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => pick(t)}
              disabled={phase !== "ready" || instant.busy || !game.config?.enabled}
              className={cn(
                "absolute bottom-6 h-[82%] w-[24%] -translate-x-1/2 transition-[left,transform] ease-[cubic-bezier(.45,.05,.35,1)] disabled:cursor-default",
                phase === "shuffling" ? "duration-200" : "duration-500",
                phase === "ready" && "hover:brightness-110",
              )}
              style={{ left: `${SLOT_X[slots[t]]}%`, transform: `translateX(-50%) translateY(${lifted[t] ? "-34%" : picked === t ? "-6%" : "0"})` }}
              aria-label={`Totem ${t + 1}`}
            >
              <Totem wood={t} glow={lifted[t] && phase === "revealing" && coinSlots.includes(slots[t])} />
            </button>
          ))}
          <ResultPlate result={result} />
        </div>
        <p className="h-6 text-center text-sm font-bold text-amber-100/90">
          {phase === "ready" ? "Pick a totem" : phase === "shuffling" ? "Shuffling…" : phase === "showing" ? `Watch the coin${coins > 1 ? "s" : ""}` : ""}
        </p>
        <div className="space-y-3 p-3 sm:p-5">
          <div className="mx-auto grid max-w-md grid-cols-2 gap-2">
            {[1, 2].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => mode(n)}
                className={cn(
                  "ga-btn-3d h-11 rounded-xl border-2 font-display text-sm font-black uppercase tracking-wide",
                  coins === n ? "border-amber-200 bg-gradient-to-b from-amber-300 to-orange-600 text-amber-950" : "border-white/10 bg-black/40 text-amber-100/80",
                )}
              >
                {n} Tiki {fx(pays(n))}
              </button>
            ))}
          </div>
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={phase === "revealing"} />
          <div className="mx-auto max-w-md">
            <ActionButton tone="blue" className="w-full" onClick={random} disabled={phase !== "ready" || instant.busy || !game.config?.enabled} loading={instant.busy}>
              <Shuffle className="size-5" /> Random pick
            </ActionButton>
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `${row.params?.coins ?? 1} Tiki · totem ${(row.params?.pick ?? 0) + 1}`}
      rules={
        <p>
          Choose 1 Tiki (one coin under three totems, pays {fx(pays(1))}) or 2 Tiki (two coins, pays {fx(pays(2))}). Watch the coins, the totems drop over them and
          shuffle. Tap the totem hiding a coin, or press Random pick. An empty totem loses the bet.
        </p>
      }
    />
  );
}
