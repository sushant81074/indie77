import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, GamePage, ResultPlate, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

/** One face of the coin: heads has a crowned X, tails a laurel Y. */
function Face({ side }) {
  const heads = side === "heads";
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id={`ht-${side}`} cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor={heads ? "#fff3b0" : "#f1f5f9"} />
          <stop offset=".55" stopColor={heads ? "#f5b82e" : "#a8b3c2"} />
          <stop offset="1" stopColor={heads ? "#9a5b05" : "#4b5563"} />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="98" fill={`url(#ht-${side})`} />
      <circle cx="100" cy="100" r="86" fill="none" stroke={heads ? "#8a4f00" : "#374151"} strokeWidth="3" strokeDasharray="2 5" />
      <circle cx="100" cy="100" r="76" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
      {heads ? (
        <g>
          <path d="M66 62 L78 44 L90 60 L100 40 L110 60 L122 44 L134 62 Z" fill="#b45309" stroke="#7c2d12" strokeWidth="2" />
          <text x="100" y="138" textAnchor="middle" fontSize="78" fontWeight="900" fill="#7c2d12" fontFamily="Georgia, serif">
            X
          </text>
          <text x="100" y="166" textAnchor="middle" fontSize="15" fontWeight="900" fill="#7c2d12" letterSpacing="3">
            HEADS
          </text>
        </g>
      ) : (
        <g>
          {[-1, 1].map((s) => (
            <path key={s} d={`M${100 + s * 20} 150 Q${100 + s * 62} 120 ${100 + s * 50} 52`} stroke="#1f2937" strokeWidth="4" fill="none" />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i}>
              <ellipse cx={100 - 46 + i * 2} cy={140 - i * 16} rx="9" ry="4.5" fill="#374151" transform={`rotate(-50 ${100 - 46 + i * 2} ${140 - i * 16})`} />
              <ellipse cx={100 + 46 - i * 2} cy={140 - i * 16} rx="9" ry="4.5" fill="#374151" transform={`rotate(50 ${100 + 46 - i * 2} ${140 - i * 16})`} />
            </g>
          ))}
          <text x="100" y="128" textAnchor="middle" fontSize="74" fontWeight="900" fill="#1f2937" fontFamily="Georgia, serif">
            Y
          </text>
          <text x="100" y="166" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1f2937" letterSpacing="3">
            TAILS
          </text>
        </g>
      )}
    </svg>
  );
}

// Heads & Tails XY: call heads or tails; the coin is tossed once.
export default function HeadsTailsPage() {
  const game = useArcade("headstails");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [call, setCall] = useState("heads");
  const [flipping, setFlipping] = useState(false);
  const [landed, setLanded] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(1700);
  const coin = useRef(null);
  const lift = useRef(null);
  const turn = useRef(0);
  const pays = (game.config?.rtp ?? 0.93) * 2;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const toss = async () => {
    if (flipping || instant.busy) return;
    setLanded(null);
    const data = await instant.play({ amount, call });
    if (!data) return;
    setFlipping(true);
    sfx.swoosh();
    // Whole turns, ending with the drawn face up (tails is half a turn).
    const from = turn.current;
    const base = Math.ceil(from / 360) * 360;
    const to = base + data.draw.spins * 360 + (data.draw.side === "tails" ? 180 : 0);
    turn.current = to;
    const T = 1700;
    lift.current?.animate(
      [
        { transform: "translateY(0) scale(1)" },
        { transform: "translateY(-150px) scale(1.25)", offset: 0.45 },
        { transform: "translateY(0) scale(1)", offset: 0.85 },
        { transform: "translateY(-14px) scale(1.02)", offset: 0.93 },
        { transform: "translateY(0) scale(1)" },
      ],
      { duration: T, easing: "ease-in-out" },
    );
    const spin = coin.current?.animate([{ transform: `rotateX(${from}deg)` }, { transform: `rotateX(${to}deg)` }], { duration: T * 0.86, easing: "cubic-bezier(.3,.1,.3,1)", fill: "forwards" });
    await spin?.finished.catch(() => {});
    sfx.thud();
    await new Promise((r) => setTimeout(r, T * 0.16));
    setLanded(data.draw.side);
    if (data.won) {
      sfx.coin();
      voice.call(data.draw.side === "heads" ? "Heads!" : "Tails!");
      showResult({ win: data.payout, multiplier: data.payout / data.stake });
    } else {
      sfx.lose();
      showResult({ win: 0, label: data.draw.side === "heads" ? "Heads" : "Tails" });
    }
    setHistory((h) => [data.draw.side, ...h].slice(0, 18));
    instant.shown();
    setFlipping(false);
  };

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border border-amber-300/25 bg-[radial-gradient(110%_80%_at_50%_10%,#3b2a73_0%,#1d1340_50%,#0b0720_100%)] p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)] sm:p-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-black tracking-wide text-amber-300 sm:text-2xl">
          HEADS <span className="text-white">&amp;</span> TAILS <span className="text-violet-300">XY</span>
        </h1>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
      </div>
      <div className="mt-2 flex h-7 items-center gap-1 overflow-hidden">
        {history.map((h, i) => (
          <span key={i} className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black", h === "heads" ? "bg-amber-400 text-amber-950" : "bg-slate-300 text-slate-900", i === 0 && "ring-2 ring-white")}>
            {h === "heads" ? "X" : "Y"}
          </span>
        ))}
      </div>
      <div className="relative flex h-[clamp(240px,40dvh,340px)] items-end justify-center pb-8">
        <div className="absolute bottom-6 h-6 w-48 rounded-[50%] bg-black/50 blur-md" />
        <div ref={lift} className="relative size-[clamp(140px,34vw,190px)] [perspective:900px]">
          <div ref={coin} className="relative h-full w-full [transform-style:preserve-3d]">
            <div className="absolute inset-0 [backface-visibility:hidden]">
              <Face side="heads" />
            </div>
            {/* The edge, so the coin has thickness mid-flip */}
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="absolute inset-0 rounded-full border-[3px] border-amber-700/80" style={{ transform: `translateZ(${-1 - i}px)` }} />
            ))}
            <div className="absolute inset-0 [backface-visibility:hidden]" style={{ transform: "rotateX(180deg) translateZ(9px)" }}>
              <Face side="tails" />
            </div>
          </div>
        </div>
        {landed && <span className="ga-pop-in absolute top-4 rounded-full bg-black/55 px-4 py-1 font-display text-lg font-black uppercase text-white">{landed}</span>}
        <ResultPlate result={result} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {["heads", "tails"].map((side) => (
          <button
            key={side}
            type="button"
            disabled={flipping}
            onClick={() => (sfx.click(), setCall(side))}
            className={cn(
              "flex h-16 items-center justify-center gap-2 rounded-2xl border-2 font-display text-lg font-black uppercase transition",
              call === side ? (side === "heads" ? "border-amber-300 bg-amber-400/20 text-amber-200" : "border-slate-200 bg-slate-200/15 text-white") : "border-white/10 bg-black/25 text-white/60",
            )}
          >
            <span className="size-9">
              <Face side={side} />
            </span>
            {side} <span className="text-sm text-white/70">{fx(pays)}</span>
          </button>
        ))}
      </div>
      <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={flipping} className="mt-3" />
      <button
        type="button"
        onClick={toss}
        disabled={flipping || instant.busy || !game.config?.enabled}
        className="ga-btn-3d mt-3 h-14 w-full rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 font-display text-2xl font-black text-amber-950 disabled:opacity-60"
      >
        Toss · {call === "heads" ? "Heads" : "Tails"}
      </button>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Choose Heads (X) or Tails (Y), set your bet and press Toss. The coin is flipped once; a right call pays {fx(pays)} your bet, a wrong one loses it. Each toss is a
          fresh 50/50.
        </p>
      }
      describe={(row) => `called ${row.params?.call} · ${row.result?.draw?.side ?? "?"} · ${fx(row.multiplier ?? 0)}`}
    />
  );
}
