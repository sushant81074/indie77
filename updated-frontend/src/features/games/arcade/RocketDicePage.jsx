import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, RefreshCw } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { rectIn } from "@/features/games/shared/fit-window";
import { sfx } from "@/features/games/art/sfx";
import { Cube } from "@/features/games/art/DieCube";
import { PIPS, SHOW } from "@/features/games/art/die-faces";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";


export function Die({ n, size = 64, className, style }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id="rd-die" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d1d5db" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="20" fill="url(#rd-die)" stroke="#9ca3af" strokeWidth="2" />
      {(PIPS[n] ?? []).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="9" fill={n === 1 ? "#dc2626" : "#111827"} />
      ))}
    </svg>
  );
}

function Cup() {
  return (
    <svg viewBox="0 0 160 200" className="h-full w-auto overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="rd-leather" x1="0" x2="1">
          <stop offset="0" stopColor="#5c2310" />
          <stop offset="0.45" stopColor="#b5541f" />
          <stop offset="1" stopColor="#4a1c0c" />
        </linearGradient>
        <linearGradient id="rd-rim" x1="0" x2="1">
          <stop offset="0" stopColor="#6b7280" />
          <stop offset="0.5" stopColor="#f3f4f6" />
          <stop offset="1" stopColor="#4b5563" />
        </linearGradient>
        <radialGradient id="rd-inside" cx=".5" cy=".3" r=".7">
          <stop offset="0" stopColor="#9ca3af" />
          <stop offset="1" stopColor="#374151" />
        </radialGradient>
        <pattern id="rd-grain" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.1" fill="#000" opacity=".18" />
        </pattern>
      </defs>
      <path d="M22 30 L138 30 L120 190 L40 190 Z" fill="url(#rd-leather)" />
      <path d="M22 30 L138 30 L120 190 L40 190 Z" fill="url(#rd-grain)" />
      <path d="M44 40 Q50 110 46 180" stroke="#fff" strokeOpacity=".14" strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="80" cy="30" rx="60" ry="16" fill="url(#rd-rim)" />
      <ellipse cx="80" cy="31" rx="51" ry="11.5" fill="url(#rd-inside)" />
      <rect x="34" y="174" width="92" height="16" rx="4" fill="url(#rd-rim)" />
    </svg>
  );
}

// Rocket Dice: pick a number 1-6 and Over or Under, then roll the cup.
export default function RocketDicePage() {
  const game = useArcade("rocketdice");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [number, setNumber] = useState(3);
  const [side, setSide] = useState("over");
  const [rolling, setRolling] = useState(false);
  const [auto, setAuto] = useState(false);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(1800);
  const pays = game.config?.info?.pays?.[side]?.[number];

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const stage = useRef(null);
  const cupRef = useRef(null);
  const moveRef = useRef(null);
  const spinRef = useRef(null);
  const shadowRef = useRef(null);
  const cubeRef = useRef(null);
  const [shown, setShown] = useState(false);
  const DIE = 58;

  // As on the original: the cup leans in the bottom-right corner, mouth to
  // the felt. Roll: the old die is swept away, the cup rattles, then flicks
  // and throws the die out of its mouth; it arcs onto the felt, bounces
  // twice while tumbling, slides a touch and comes to rest showing `n`.
  const throwDie = async (n) => {
    if (!stage.current || !cupRef.current) return;
    const { width: W, height: H } = rectIn(stage.current, stage.current);
    const cupBox = rectIn(cupRef.current, stage.current);
    // The cup's mouth, in stage coordinates (its rim is the top-left quarter of the tilted cup).
    const mx = cupBox.left + cupBox.width * 0.3;
    const my = cupBox.top + cupBox.height * 0.2;
    // Sweep the previous die off the felt.
    if (shown) {
      await moveRef.current?.animate([{ opacity: 1 }, { opacity: 0, transform: `${moveRef.current.style.transform} scale(.6)` }], { duration: 220, fill: "forwards" }).finished.catch(() => {});
      setShown(false);
    }
    moveRef.current?.getAnimations().forEach((x) => x.cancel());
    shadowRef.current?.getAnimations().forEach((x) => x.cancel());
    // Rattle.
    const cup = cupRef.current;
    const rest = "rotate(-34deg)";
    const rattle = setInterval(() => sfx.tick(), 110);
    await cup
      ?.animate(
        [
          { transform: `translate(0,0) ${rest}` },
          { transform: "translate(-6px,-10px) rotate(-40deg)" },
          { transform: "translate(5px,2px) rotate(-28deg)" },
          { transform: "translate(-6px,-12px) rotate(-41deg)" },
          { transform: "translate(5px,2px) rotate(-28deg)" },
          { transform: "translate(-4px,-8px) rotate(-38deg)" },
          { transform: `translate(0,0) ${rest}` },
        ],
        { duration: 780, easing: "ease-in-out" },
      )
      .finished.catch(() => {});
    clearInterval(rattle);
    // The flick: the cup jerks up and towards the felt, then settles back.
    cup?.animate(
      [
        { transform: `translate(0,0) ${rest}` },
        { transform: `translate(${-W * 0.05}px,${-H * 0.07}px) rotate(-58deg)`, offset: 0.35 },
        { transform: `translate(0,0) ${rest}` },
      ],
      { duration: 620, easing: "cubic-bezier(.3,.7,.4,1)" },
    );
    sfx.whoosh();
    await sleep(140);
    setShown(true);
    // Landing spots: first bounce, second bounce, rest.
    const p1 = [W * 0.44, H * 0.5];
    const p2 = [W * 0.31, H * 0.56];
    const end = [W * 0.25, H * 0.58];
    const apex = [(mx + p1[0]) / 2, Math.min(my, p1[1]) - H * 0.28];
    const at = ([x, y], k = 1) => ({ transform: `translate(${x - DIE / 2}px, ${y - DIE / 2}px) scale(${k})` });
    const T = 1250;
    const move = moveRef.current?.animate(
      [
        { ...at([mx, my], 0.55), offset: 0, easing: "cubic-bezier(.2,.6,.5,1)" },
        { ...at(apex, 1.08), offset: 0.26, easing: "cubic-bezier(.5,0,.9,.5)" },
        { ...at(p1), offset: 0.46, easing: "cubic-bezier(.1,.6,.5,1)" },
        { ...at([(p1[0] + p2[0]) / 2, p1[1] - H * 0.13], 1.03), offset: 0.6, easing: "cubic-bezier(.5,0,.9,.5)" },
        { ...at(p2), offset: 0.74, easing: "cubic-bezier(.1,.6,.5,1)" },
        { ...at([(p2[0] + end[0]) / 2, p2[1] - H * 0.035]), offset: 0.84, easing: "ease-in" },
        { ...at(end), offset: 1 },
      ],
      { duration: T, fill: "forwards" },
    );
    const sh = ([x, y], k, o) => ({ transform: `translate(${x - DIE / 2}px, ${y + DIE * 0.38}px) scale(${k})`, opacity: o });
    shadowRef.current?.animate(
      [
        { ...sh([mx, my + H * 0.08], 0.3, 0), offset: 0 },
        { ...sh([apex[0], p1[1]], 0.45, 0.25), offset: 0.26 },
        { ...sh(p1, 1, 0.55), offset: 0.46 },
        { ...sh([(p1[0] + p2[0]) / 2, p2[1]], 0.75, 0.35), offset: 0.6 },
        { ...sh(p2, 1, 0.55), offset: 0.74 },
        { ...sh(end, 1, 0.55), offset: 1 },
      ],
      { duration: T, fill: "forwards" },
    );
    // Tumbling slows with each bounce and ends square on face n, turned a little.
    const [bx, by] = SHOW[n];
    const turns = 3 + Math.floor(Math.random() * 2);
    cubeRef.current?.animate(
      [
        { transform: `rotateX(${40 + Math.random() * 50}deg) rotateY(${-30 + Math.random() * 60}deg)`, offset: 0 },
        { transform: `rotateX(${bx + 360 * turns - 100}deg) rotateY(${by + 360 * turns - 80}deg)`, offset: 0.62 },
        { transform: `rotateX(${bx + 360 * turns}deg) rotateY(${by + 360 * turns}deg)`, offset: 1 },
      ],
      { duration: T * 0.9, easing: "cubic-bezier(.2,.5,.3,1)", fill: "forwards" },
    );
    spinRef.current?.animate([{ transform: "rotate(-80deg)" }, { transform: `rotate(${-14 + Math.random() * 28}deg)` }], { duration: T, easing: "cubic-bezier(.2,.6,.3,1)", fill: "forwards" });
    setTimeout(() => sfx.thud(), T * 0.46);
    setTimeout(() => sfx.ball(), T * 0.74);
    await (move?.finished.catch(() => {}) ?? sleep(T));
  };

  const roll = async () => {
    if (rolling || instant.busy || !pays) return false;
    const data = await instant.play({ amount, number, side });
    if (!data) return false;
    setRolling(true);
    await throwDie(data.draw.die);
    await sleep(250);
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: `Rolled ${data.draw.die}` });
    setHistory((h) => [{ n: data.draw.die, won: data.won }, ...h].slice(0, 14));
    instant.shown();
    setRolling(false);
    return true;
  };
  useEffect(() => {
    if (!auto || rolling) return undefined;
    const t = setTimeout(async () => {
      if (!(await roll())) setAuto(false);
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, rolling]);

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border-4 border-[#0f3d2a] bg-[radial-gradient(110%_90%_at_50%_30%,#1f6b47_0%,#124a31_55%,#082518_100%)] p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] sm:p-5">
      <div className="ga-noise pointer-events-none absolute inset-0" />
      <div className="relative flex items-center justify-between">
        <h1 className="flex items-center gap-2 font-['Lilita_One'] text-[clamp(26px,5vw,40px)] text-white [text-shadow:0_3px_0_rgba(0,0,0,.4)]">
          Rocket <span className="text-[0.9em]">🎲</span> Dice
        </h1>
        <span className="rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-emerald-50">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </div>

      <div className="relative mt-3 flex justify-center">
        {/* Choice */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-3">
            <div className="flex flex-col gap-2">
              {["over", "under"].map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={rolling}
                  onClick={() => {
                    sfx.click();
                    setSide(s);
                  }}
                  className={cn("ga-btn-3d h-11 w-28 rounded-xl font-display text-sm font-black uppercase tracking-widest", side === s ? "bg-gradient-to-b from-white to-slate-300 text-slate-900" : "bg-gradient-to-b from-slate-500 to-slate-700 text-white/80")}
                >
                  {s}
                </button>
              ))}
            </div>
            <Die n={number} size={92} className="drop-shadow-[0_8px_10px_rgba(0,0,0,.45)]" />
            <div className="flex flex-col gap-2">
              <button type="button" disabled={rolling || number >= 6} onClick={() => setNumber((n) => Math.min(6, n + 1))} className="ga-btn-3d flex h-11 w-14 items-center justify-center rounded-xl bg-gradient-to-b from-white to-slate-300 text-slate-900" aria-label="Higher number">
                <ChevronUp className="size-6" />
              </button>
              <button type="button" disabled={rolling || number <= 1} onClick={() => setNumber((n) => Math.max(1, n - 1))} className="ga-btn-3d flex h-11 w-14 items-center justify-center rounded-xl bg-gradient-to-b from-white to-slate-300 text-slate-900" aria-label="Lower number">
                <ChevronDown className="size-6" />
              </button>
            </div>
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-100/70">Multiplier</p>
          <p className="font-display text-3xl font-black text-white">{pays ? fx(pays) : "—"}</p>
          <p className="text-[11px] text-emerald-100/70">
            {side === "over" ? `Wins on ${number < 6 ? `${number + 1}–6` : "nothing"}` : `Wins on ${number > 1 ? `1–${number - 1}` : "nothing"}`}
          </p>
        </div>

      </div>

      {/* The felt: the cup leans in the corner and the die lands in the open */}
      <div ref={stage} className="relative mx-auto mt-2 h-[clamp(200px,30dvh,290px)] w-full max-w-[540px] overflow-hidden rounded-2xl">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_70%_at_40%_55%,rgba(255,255,255,.07),transparent_70%)]" />
        <div ref={shadowRef} className="pointer-events-none absolute left-0 top-0 h-3.5 rounded-[50%] bg-black/70 blur-[3px]" style={{ width: DIE, opacity: 0 }} />
        <div ref={moveRef} className={cn("pointer-events-none absolute left-0 top-0 z-10", !shown && "invisible")}>
          <div ref={spinRef}>
            <Cube size={DIE} cubeRef={cubeRef} />
          </div>
        </div>
        <div ref={cupRef} className="absolute bottom-[4%] right-[6%] h-[min(66%,200px)] origin-[60%_90%]" style={{ transform: "rotate(-34deg)" }}>
          <Cup />
        </div>
        <ResultPlate result={result} />
      </div>
      <div className="relative mt-3 flex gap-1 overflow-hidden">
        {history.map((h, i) => (
          <span key={i} className={cn("flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-black", h.won ? "bg-amber-300 text-amber-950" : "bg-black/30 text-white/80")}>
            {h.n}
          </span>
        ))}
      </div>
      <div className="relative mt-3 grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_auto]">
        <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={rolling || auto} label="Bet" />
        <button
          type="button"
          onClick={() => setAuto((a) => !a)}
          className={cn("ga-btn-3d mx-auto flex size-16 flex-col items-center justify-center rounded-full border-2 text-[10px] font-black uppercase", auto ? "border-amber-200 bg-amber-400 text-amber-950" : "border-emerald-200/50 bg-emerald-900/60 text-white")}
        >
          <span className="text-xl">Ⓐ</span>
          {auto ? "Stop" : "Auto"}
        </button>
        <button type="button" onClick={roll} disabled={rolling || !pays || !game.config?.enabled} className="ga-btn-3d mx-auto flex size-20 flex-col items-center justify-center rounded-full border-4 border-emerald-200/70 bg-gradient-to-b from-emerald-400 to-emerald-800 font-display text-sm font-black uppercase text-white">
          <RefreshCw className={cn("size-7", rolling && "animate-spin")} />
          Roll
        </button>
      </div>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Pick a number from 1 to 6 and choose Over or Under, then Roll: the cup shakes and drops one die. Over wins if the die is higher than your number, Under if
          it is lower (your number itself loses). The less likely your call, the more it pays. Auto rolls again and again until you stop it.
        </p>
      }
      describe={(row) => `${row.params?.side} ${row.params?.number} · rolled ${row.result?.draw?.die ?? "?"}`}
    />
  );
}
