import { useEffect, useRef, useState } from "react";
import { HandCoins } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { ActionButton, BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { cn, formatINR } from "@/lib/utils";
import { brandWord } from "@/config/brand";

// One face of the coin: a minted gold disc with an emblem.
function Face({ side, back }) {
  return (
    <div
      className="absolute inset-0 rounded-full [backface-visibility:hidden]"
      style={{
        transform: back ? "rotateY(180deg)" : undefined,
        background: side === "heads" ? "radial-gradient(circle at 35% 30%, #fff6c8 0%, #f6c94a 35%, #c88a1c 70%, #7a4f08 100%)" : "radial-gradient(circle at 35% 30%, #f3f4f6 0%, #cbd5e1 35%, #94a3b8 70%, #475569 100%)",
        boxShadow: "inset 0 0 0 6px rgba(0,0,0,.18), inset 0 0 0 10px rgba(255,255,255,.25), inset 0 -10px 20px rgba(0,0,0,.35)",
      }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-[14%]" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="none" stroke={side === "heads" ? "#8a5a0c" : "#475569"} strokeWidth="2" strokeDasharray="3 3" />
        {side === "heads" ? (
          <g fill="#8a5a0c">
            <path d="M50 14 L60 38 L86 38 L65 54 L73 80 L50 64 L27 80 L35 54 L14 38 L40 38 Z" opacity=".9" />
            <text x="50" y="58" textAnchor="middle" fill="#fff3c4" style={{ font: "900 14px Cinzel, serif" }}>
              {brandWord()}
            </text>
          </g>
        ) : (
          <g fill="#334155">
            <path d="M50 18 C64 30 74 40 74 56 C74 70 62 80 50 80 C38 80 26 70 26 56 C26 40 36 30 50 18 Z" opacity=".85" />
            <text x="50" y="62" textAnchor="middle" fill="#f1f5f9" style={{ font: "900 13px Cinzel, serif" }}>
              TAIL
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

function Coin({ turns, spinning }) {
  // Tossed up while it flips end over end, then lands: the toss is on the
  // outer layer and the flip on the inner one, so neither overrides the other.
  return (
    <div className="relative mx-auto size-[clamp(104px,min(30vw,21vh),210px)] [perspective:900px]">
      <div className={cn("absolute -bottom-6 left-1/2 h-6 w-3/4 -translate-x-1/2 rounded-[50%] bg-black/40 blur-md transition-transform", spinning && "animate-[ga-toss-shadow_1.6s_ease-in-out]")} />
      <div className={cn("relative h-full w-full", spinning && "animate-[ga-toss_1.6s_cubic-bezier(.3,.6,.4,1)]")}>
        <div
          className="relative h-full w-full [transform-style:preserve-3d]"
          style={{ transform: `rotateX(${turns * 180}deg)`, transition: spinning ? "transform 1.6s cubic-bezier(.25,.65,.3,1)" : "none" }}
        >
          {/* The rim: stacked discs give the coin thickness while it turns. */}
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="absolute inset-0 rounded-full bg-[#9a6510]" style={{ transform: `translateZ(${i - 4}px)` }} />
          ))}
          <div className="absolute inset-0" style={{ transform: "translateZ(4px)", transformStyle: "preserve-3d" }}>
            <Face side="heads" />
          </div>
          <div className="absolute inset-0" style={{ transform: "translateZ(-4px) rotateX(180deg)", transformStyle: "preserve-3d" }}>
            <Face side="tails" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Coin Flip: Multiply mode climbs up to 20 flips, each right call doubling
// the win, collect any time; Instant mode is one flip paid at once.
export default function CoinFlipPage() {
  const game = useArcade("coinflip");
  const step = useStepGame(game, (play) => play?.steps?.length ?? 0);
  const [amount, setAmount] = useState(10);
  const [mode, setMode] = useState("multiply");
  const [turns, setTurns] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, showResult] = useFlash(2200);
  const turnsRef = useRef(0);
  const { play } = step;
  const ladder = game.config?.info?.ladder ?? [];
  const won = play?.won ?? 0;
  const max = play?.max ?? (mode === "instant" ? 1 : 20);

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    if (play?.mode) setMode(play.mode);
  }, [play?.mode]);

  // Spin to land on `side` (heads face up at an even number of half turns).
  const spinTo = async (side) => {
    const base = turnsRef.current + 8;
    const landing = side === "heads" ? (base % 2 === 0 ? base : base + 1) : base % 2 === 1 ? base : base + 1;
    turnsRef.current = landing;
    setSpinning(true);
    setTurns(landing);
    sfx.flip();
    await sleep(1650);
    setSpinning(false);
  };

  const flip = async (call) => {
    if (spinning || step.busy) return;
    let data;
    if (!step.active) {
      // The first call places the bet, then flips at once (step 0 of the new game).
      const begun = await step.start({ amount, mode });
      if (!begun) return;
      try {
        const res = await game.api.act({ call, step: 0 });
        if (!res?.status) return;
        data = res.data;
        step.setPlay(data);
        if (data.status !== "active") game.settled(res);
      } catch {
        return;
      }
    } else data = await step.act({ call }, call);
    if (!data) return;
    const last = data.steps.at(-1);
    await spinTo(last.outcome);
    if (data.status === "lost") showResult({ win: 0, label: `${last.outcome === "heads" ? "Heads" : "Tails"} · lost` });
    else if (data.status !== "active") showResult({ win: data.payout, multiplier: data.payout / data.amount });
    else sfx.coin();
  };
  const collect = async () => {
    const data = await step.collect();
    if (data) showResult({ win: data.payout, multiplier: data.payout / data.amount });
  };

  const live = step.active;
  const cabinet = (
    <Cabinet theme="midnight">
      <TopStrip />
      <div className="px-3 pb-4 pt-2 sm:px-6 sm:pb-6">
        <Logo className="text-[clamp(24px,min(6.5vw,5.5vh),54px)]">Coin Flip</Logo>
        <div className="mx-auto mt-3 flex w-fit rounded-full border border-amber-300/40 bg-black/40 p-1">
          {[
            ["multiply", "Multiply"],
            ["instant", "Instant"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              disabled={live || spinning}
              onClick={() => setMode(key)}
              className={cn("rounded-full px-5 py-1.5 text-xs font-black uppercase tracking-wider", mode === key ? "bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950" : "text-amber-100/70")}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative mx-auto mt-2 max-w-[640px] py-2">
          <div className="pointer-events-none absolute left-1/2 top-1/2 size-[clamp(220px,50vw,360px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,200,90,.25),transparent_65%)]" />
          <Coin turns={turns} spinning={spinning} />
          <div className="mt-6 flex justify-center gap-3">
            <div className="ga-plate rounded-xl px-4 py-1.5 text-center">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200/70">Round</p>
              <p className="font-display text-lg font-black tabular-nums text-amber-50">
                {won} / {max}
              </p>
            </div>
            <div className="ga-plate rounded-xl px-4 py-1.5 text-center">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200/70">Win now</p>
              <p className="font-display text-lg font-black tabular-nums text-amber-50">{live && won ? formatINR(play.win) : "—"}</p>
            </div>
            <div className="ga-plate rounded-xl px-4 py-1.5 text-center">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200/70">Next</p>
              <p className="font-display text-lg font-black tabular-nums text-amber-50">{ladder[live ? won : 0] ? fx(ladder[live ? won : 0]) : "—"}</p>
            </div>
          </div>
          <ResultPlate result={result} />
        </div>

        {mode === "multiply" && (
          <div className="mx-auto flex max-w-[640px] gap-1 overflow-x-auto pb-1 scrollbar-thin">
            {ladder.slice(0, 20).map((m, i) => (
              <span
                key={i}
                className={cn(
                  "shrink-0 rounded-md px-2 py-1 text-[10px] font-black tabular-nums",
                  live && i < won ? "bg-amber-400 text-amber-950" : live && i === won ? "animate-pulse bg-white/20 text-white" : "bg-white/5 text-white/50",
                )}
              >
                {fx(m)}
              </span>
            ))}
          </div>
        )}

        <div className="mx-auto mt-3 max-w-[640px] space-y-2.5">
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={live || spinning || Boolean(step.busy)} />
          <div className={cn("grid grid-cols-2 gap-3", mode === "multiply" && "md:grid-cols-3")}>
            {[
              ["heads", "Heads", "from-amber-200 via-amber-400 to-amber-700 text-amber-950"],
              ["tails", "Tails", "from-slate-200 via-slate-400 to-slate-600 text-slate-900"],
            ].map(([side, label, tone]) => (
              <button
                key={side}
                type="button"
                onClick={() => flip(side)}
                disabled={spinning || Boolean(step.busy) || !game.config?.enabled}
                className={cn("ga-btn-3d flex h-14 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b font-['Cinzel'] text-lg font-black uppercase", tone)}
              >
                <span className="size-6 rounded-full border-2 border-black/30 bg-white/40" /> {label}
              </button>
            ))}
            {mode === "multiply" && (
            <ActionButton tone="green" className="col-span-2 w-full md:col-span-1" onClick={collect} disabled={!live || !play?.can_collect || spinning || Boolean(step.busy)} loading={step.busy === "collect"}>
              <HandCoins className="size-5" /> Collect {live && won ? formatINR(play.win) : ""}
            </ActionButton>
          )}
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
          Choose a mode, set your bet and call Heads or Tails; the first call places the bet. Multiply: every right call doubles your win, up to 20 flips; collect
          whenever you like, a wrong call loses it. Instant: one flip, paid at once ({ladder[0] ? fx(ladder[0]) : "x1.86"}).
        </p>
      }
      describe={(row) => `${row.result?.mode ?? "multiply"} · ${row.result?.won ?? 0} right`}
    />
  );
}
