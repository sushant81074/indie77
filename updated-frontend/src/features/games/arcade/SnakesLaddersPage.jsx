import { useEffect, useRef, useState } from "react";
import { Dices } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { Cube } from "@/features/games/art/DieCube";
import { SHOW } from "@/features/games/art/die-faces";
import { GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const SIZE = 36;
const COLS = 6;
const CELL = 100;
// Fallbacks until the config arrives (the server's board is what counts).
const SNAKES = { 6: 2, 11: 5, 16: 7, 19: 13, 23: 15, 26: 21, 29: 18, 33: 25, 35: 27 };
const LADDERS = { 4: 14, 9: 20, 17: 25, 24: 32 };
const PRESETS = [20, 100, 500, 1000];
const SNAKE_TONES = [
  ["#22c55e", "#14532d"],
  ["#f97316", "#7c2d12"],
  ["#a855f7", "#4c1d95"],
  ["#ef4444", "#7f1d1d"],
  ["#eab308", "#713f12"],
];

/** Centre of square n (1-36) on a board that snakes left-right from the bottom; 0 is the start pad. */
const centre = (n) => {
  if (n <= 0) return [-CELL * 0.55, COLS * CELL - CELL / 2];
  const row = Math.floor((n - 1) / COLS);
  const i = (n - 1) % COLS;
  const col = row % 2 === 0 ? i : COLS - 1 - i;
  return [col * CELL + CELL / 2, (COLS - 1 - row) * CELL + CELL / 2];
};

function Ladder({ from, to }) {
  const [x1, y1] = centre(from);
  const [x2, y2] = centre(to);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const nx = ((y2 - y1) / len) * 14;
  const ny = (-(x2 - x1) / len) * 14;
  const rungs = Math.max(3, Math.floor(len / 34));
  return (
    <g style={{ filter: "drop-shadow(3px 5px 3px rgba(0,0,0,.45))" }}>
      {[1, -1].map((s) => (
        <line key={s} x1={x1 + nx * s} y1={y1 + ny * s} x2={x2 + nx * s} y2={y2 + ny * s} stroke="url(#sl-wood)" strokeWidth="7" strokeLinecap="round" />
      ))}
      {Array.from({ length: rungs }, (_, i) => {
        const k = (i + 0.5) / rungs;
        const x = x1 + (x2 - x1) * k;
        const y = y1 + (y2 - y1) * k;
        return <line key={i} x1={x + nx} y1={y + ny} x2={x - nx} y2={y - ny} stroke="#b45309" strokeWidth="5" strokeLinecap="round" />;
      })}
    </g>
  );
}

function Snake({ head, tone, biting }) {
  const [cx, cy] = centre(head);
  // Coiled inside its own square, head up near the middle, tail curling below.
  const d = `M${cx - 34} ${cy + 30} C${cx - 10} ${cy + 40}, ${cx + 30} ${cy + 26}, ${cx + 14} ${cy + 10} S${cx - 26} ${cy + 4}, ${cx - 6} ${cy - 10}`;
  return (
    <g style={{ filter: "drop-shadow(2px 4px 2px rgba(0,0,0,.45))" }}>
      <path d={d} stroke={tone[1]} strokeWidth="15" strokeLinecap="round" fill="none" />
      <path d={d} stroke={tone[0]} strokeWidth="10" strokeLinecap="round" fill="none" />
      <path d={d} stroke="#fff" strokeOpacity=".4" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" fill="none" />
      <g transform={`translate(${cx - 4} ${cy - 16})`} className={biting ? "sl-bite" : undefined}>
        <path d="M0 -12 L-2 -20 M-2 -20 L-6 -23 M-2 -20 L1 -24" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" fill="none" />
        <ellipse cx="0" cy="0" rx="12" ry="14" fill={tone[0]} stroke={tone[1]} strokeWidth="2.5" />
        <circle cx="-5" cy="-4" r="3.6" fill="#fff" />
        <circle cx="5" cy="-4" r="3.6" fill="#fff" />
        <circle cx="-5" cy="-3" r="1.8" fill="#111827" />
        <circle cx="5" cy="-3" r="1.8" fill="#111827" />
      </g>
    </g>
  );
}

// Snakes & Ladders: the bet buys the first roll. Each roll moves the piece;
// ladders carry it up, a snake's head ends the run; cash out at any time,
// square 36 cashes out on its own.
export default function SnakesLaddersPage() {
  const game = useArcade("snakesladders");
  const { data: profile } = useBalancePolling();
  const step = useStepGame(game, (p) => p?.rolls?.length ?? 0, { defer: true });
  // What the board shows: the play as of the end of the last animation.
  const [play, setShown] = useState(null);
  const info = game.config?.info;
  const snakes = info?.snakes ?? SNAKES;
  const ladders = info?.ladders ?? LADDERS;
  const squares = info?.squares;
  const [amount, setAmount] = useState(20);
  const [pos, setPos] = useState(0);
  const [face, setFace] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [climb, setClimb] = useState(false);
  const [bitten, setBitten] = useState(null);
  const [result, showResult] = useFlash(2600);
  const cubeRef = useRef(null);
  const pieceRef = useRef(null);
  const active = rolling || play?.status === "active";
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;
  const lost = play?.status === "lost";

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  // A game left open shows where its piece stands.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !step.play || rolling) return;
    resumed.current = true;
    if (step.play.status === "active") {
      setShown(step.play);
      setPos(step.play.square);
    }
  }, [step.play, rolling]);

  const hopTo = async (n) => {
    const [x, y] = centre(n);
    setPos(n);
    pieceRef.current?.animate([{ marginTop: "0px" }, { marginTop: "-18px" }, { marginTop: "0px" }], { duration: 240, easing: "ease-out" });
    sfx.tick();
    await sleep(250);
    return [x, y];
  };

  const throwDie = async (n) => {
    const [bx, by] = SHOW[n];
    sfx.thud();
    const anim = cubeRef.current?.animate(
      [
        { transform: `translateY(-30px) rotateX(${40 + Math.random() * 60}deg) rotateY(${Math.random() * 90}deg)` },
        { transform: `translateY(0) rotateX(${bx + 720}deg) rotateY(${by + 720}deg)` },
      ],
      { duration: 850, easing: "cubic-bezier(.15,.6,.25,1)", fill: "forwards" },
    );
    await (anim?.finished.catch(() => {}) ?? sleep(850));
    setFace(n);
    sfx.ball();
  };

  const startGame = async () => {
    sfx.click();
    setBitten(null);
    setFace(null);
    setPos(0);
    pieceRef.current?.getAnimations().forEach((a) => a.cancel());
    resumed.current = true;
    const data = await step.start({ amount });
    step.release();
    if (data) {
      setShown(data);
      voice.goodLuck();
      await roll();
    }
  };

  // One roll: the die, then the piece square by square, then a ladder or a snake.
  const roll = async () => {
    if (rolling || step.busy) return;
    setRolling(true);
    const data = await step.act({}, "act");
    if (!data) {
      setRolling(false);
      return;
    }
    setClimb(false);
    const last = data.rolls[data.rolls.length - 1];
    await throwDie(last.roll);
    const reached = Math.min(SIZE, last.from + last.roll);
    for (let s = last.from + 1; s <= reached; s += 1) await hopTo(s);
    if (data.status === "lost") {
      setBitten(reached);
      sfx.boom();
      voice.call("Snake bite!");
      pieceRef.current?.animate([{ transform: "translate(-50%,-50%) scale(1)" }, { transform: "translate(-50%,-50%) scale(1.3)" }, { transform: "translate(-50%,-50%) scale(0)", opacity: 0 }], { duration: 650, fill: "forwards" });
      await sleep(400);
      showResult({ win: 0, label: "Bitten by a snake" });
    } else {
      if (last.ladder) {
        sfx.swoosh();
        voice.call("Ladder!");
        setClimb(true);
        setPos(last.to);
        await sleep(650);
        setClimb(false);
      }
      if (data.status !== "active") {
        voice.call(data.square === SIZE ? "Finished!" : "Cashed out");
        showResult({ win: data.payout, multiplier: data.multiplier });
      } else sfx.coin();
    }
    setShown(data);
    step.release();
    setRolling(false);
  };

  const cashOut = async () => {
    sfx.register();
    const data = await step.collect();
    step.release();
    if (data) setShown(data);
    if (data && data.status !== "active") {
      voice.cashOut();
      showResult({ win: data.payout, multiplier: data.multiplier });
    }
  };

  const [px, py] = centre(pos);
  const valueOf = (n) => squares?.[n];

  const board = (
    <div className="relative mx-auto w-full max-w-[min(560px,calc(100dvh-200px))] pl-[10%]">
      <div className="relative aspect-square w-full">
        <svg viewBox={`0 0 ${COLS * CELL} ${COLS * CELL}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="sl-wood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fcd34d" />
              <stop offset="1" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <rect x="-6" y="-6" width={COLS * CELL + 12} height={COLS * CELL + 12} rx="18" fill="#3f1d0b" />
          {Array.from({ length: SIZE }, (_, i) => {
            const n = i + 1;
            const [cx, cy] = centre(n);
            const isSnake = snakes[n] !== undefined;
            const isLadder = ladders[n] !== undefined;
            const visited = active || lost ? n <= pos : false;
            const tint = (Math.floor((n - 1) / COLS) + ((n - 1) % COLS)) % 2 ? "#fef3c7" : "#fde68a";
            return (
              <g key={n}>
                <rect x={cx - CELL / 2} y={cy - CELL / 2} width={CELL} height={CELL} fill={n === SIZE ? "#fbbf24" : isSnake ? "#fecaca" : isLadder ? "#bbf7d0" : tint} stroke="#92400e" strokeOpacity=".35" />
                {visited && !isSnake && <rect x={cx - CELL / 2} y={cy - CELL / 2} width={CELL} height={CELL} fill="#22c55e" opacity=".18" />}
              </g>
            );
          })}
          <g opacity=".9">
            {Object.entries(ladders).map(([from, to]) => (
              <Ladder key={from} from={Number(from)} to={Number(to)} />
            ))}
          </g>
          {Object.keys(snakes).map((head, i) => (
            <Snake key={head} head={Number(head)} tone={SNAKE_TONES[i % SNAKE_TONES.length]} biting={bitten === Number(head)} />
          ))}
          {/* Numbers and multipliers on top of everything */}
          {Array.from({ length: SIZE }, (_, i) => {
            const n = i + 1;
            const [cx, cy] = centre(n);
            const isSnake = snakes[n] !== undefined;
            const label = isSnake ? "BITE" : valueOf(n) != null ? fx(valueOf(n)) : "";
            return (
              <g key={n} style={{ pointerEvents: "none" }}>
                <text x={cx - CELL / 2 + 7} y={cy - CELL / 2 + 21} fontSize="18" fontWeight="900" fill="#78350f" stroke="#fef3c7" strokeWidth="3" style={{ paintOrder: "stroke" }}>
                  {n}
                </text>
                {label && (
                  <g>
                    <rect x={cx + CELL / 2 - 6 - label.length * 10.4} y={cy + CELL / 2 - 27} width={label.length * 10.4 + 2} height="21" rx="6" fill={isSnake ? "#b91c1c" : "#064e3b"} opacity=".88" />
                    <text x={cx + CELL / 2 - 9} y={cy + CELL / 2 - 11} fontSize="17" fontWeight="900" textAnchor="end" fill="#fff">
                      {label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {/* Finish flag and start pad */}
          <g transform={`translate(${centre(SIZE)[0] - 6} ${centre(SIZE)[1] - 40})`}>
            <line x1="0" y1="0" x2="0" y2="46" stroke="#1f2937" strokeWidth="3" />
            <path d="M0 0 L30 8 L0 18 Z" fill="#dc2626" />
          </g>
          <circle cx={centre(0)[0]} cy={centre(0)[1]} r="30" fill="#1e293b" stroke="#fbbf24" strokeWidth="3" strokeDasharray="6 5" />
          <text x={centre(0)[0]} y={centre(0)[1] + 50} fontSize="16" fontWeight="900" textAnchor="middle" fill="#fde68a">
            START
          </text>
        </svg>
        {/* The piece */}
        <div
          ref={pieceRef}
          className="absolute z-10 size-[9%] -translate-x-1/2 -translate-y-1/2 transition-[left,top] ease-out"
          style={{ left: `${(px / (COLS * CELL)) * 100}%`, top: `${(py / (COLS * CELL)) * 100}%`, transitionDuration: rolling ? (climb ? "600ms" : "220ms") : "0ms" }}
        >
          <svg viewBox="0 0 60 70" className="h-full w-full overflow-visible" aria-hidden="true" style={{ filter: "drop-shadow(0 6px 4px rgba(0,0,0,.5))" }}>
            <defs>
              <radialGradient id="sl-piece" cx=".35" cy=".3" r=".8">
                <stop offset="0" stopColor="#93c5fd" />
                <stop offset=".6" stopColor="#2563eb" />
                <stop offset="1" stopColor="#1e3a8a" />
              </radialGradient>
            </defs>
            <ellipse cx="30" cy="62" rx="22" ry="7" fill="#1e3a8a" />
            <path d="M14 60 Q18 36 30 32 Q42 36 46 60 Z" fill="url(#sl-piece)" />
            <circle cx="30" cy="22" r="14" fill="url(#sl-piece)" />
            <circle cx="25" cy="17" r="4" fill="#fff" opacity=".6" />
          </svg>
        </div>
      </div>
    </div>
  );

  return (
    <GamePage
      game={game}
      describe={(row) => `${row.result?.bitten ? `bitten on ${row.result.bitten}` : `square ${row.result?.square ?? 0}`} · ${row.result?.rolls?.length ?? 0} roll${row.result?.rolls?.length === 1 ? "" : "s"}`}
      rules={
        <p>
          Press Play: the bet buys the first roll of the die and the piece moves that many squares. After each roll, roll again or cash out the multiplier on the
          square you stand on. A ladder&apos;s foot carries you to its top; landing on a snake&apos;s head ends the game and the bet is lost. Any roll that reaches square 36
          finishes the board and cashes out. Each square&apos;s multiplier is set so that every roll is fair: whenever you stop, the game returns{" "}
          {Math.round((game.config?.rtp ?? 0.93) * 100)}% on average.
        </p>
      }
      cabinet={
        <section className="overflow-hidden rounded-[22px] border border-amber-400/20 bg-[radial-gradient(120%_90%_at_50%_0%,#065f46_0%,#064e3b_40%,#022c22_100%)] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
          <header className="flex items-center justify-between gap-2 px-3 py-2">
            <h1 className="select-none font-['Lilita_One'] text-[clamp(18px,4.2vw,28px)] leading-none text-amber-300 [text-shadow:0_2px_0_#3f1d0b]">
              SNAKES <span className="text-white">&amp;</span> LADDERS
            </h1>
            <span className="rounded-lg bg-black/40 px-3 py-1 font-display text-sm font-black tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </header>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_260px]">
            <div className="relative">
              {board}
              <ResultPlate result={result} />
            </div>
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3 rounded-2xl bg-black/30 p-3">
                <div className="flex size-[72px] shrink-0 items-center justify-center">
                  <Cube size={52} cubeRef={cubeRef} />
                </div>
                <div className="min-w-0 flex-1 text-white">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/70">{active ? `Square ${pos}` : "Ready"}</p>
                  <p className="font-display text-2xl font-black tabular-nums">{active ? fx(play?.multiplier ?? 0) : face ? `Rolled ${face}` : "—"}</p>
                  {active && <p className="text-xs font-bold text-amber-200">Win {formatINR(play?.win ?? 0)}</p>}
                </div>
              </div>
              {!active ? (
                <>
                  <div className="flex items-center gap-2 rounded-xl bg-black/30 p-1.5">
                    <button type="button" onClick={() => (sfx.click(), setAmount(min))} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-black text-emerald-100">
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
                    <button type="button" onClick={() => (sfx.click(), setAmount(max))} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-black text-emerald-100">
                      MAX
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PRESETS.map((v) => (
                      <button key={v} type="button" onClick={() => (sfx.chip(), setAmount(Math.min(max, Math.max(min, v))))} className="rounded-xl bg-black/30 py-2 text-sm font-bold text-white hover:bg-black/40">
                        ₹{v}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={startGame}
                    disabled={Boolean(step.busy) || rolling || !game.config?.enabled}
                    className="ga-btn-3d flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 font-display text-2xl font-black text-amber-950 disabled:opacity-60"
                  >
                    <Dices className="size-6" /> Play
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={cashOut}
                    disabled={!play?.can_collect || Boolean(step.busy) || rolling || play?.status !== "active"}
                    className="ga-btn-3d flex h-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-emerald-300 to-emerald-600 text-emerald-950 disabled:opacity-50"
                  >
                    <span className="font-display text-lg font-black leading-none">Cash out</span>
                    <span className="text-sm font-black tabular-nums">{formatINR(play?.win ?? 0)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => roll()}
                    disabled={Boolean(step.busy) || rolling}
                    className="ga-btn-3d flex h-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 disabled:opacity-60"
                  >
                    <span className="flex items-center gap-1.5 font-display text-2xl font-black leading-none">
                      <Dices className="size-5" /> Roll
                    </span>
                  </button>
                </div>
              )}
              {(active || lost) && play?.rolls?.length > 0 && (
                <div className="flex flex-wrap gap-1 rounded-xl bg-black/25 p-2">
                  {play.rolls.map((r, i) => (
                    <span key={i} className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-black", r.ladder ? "bg-emerald-400 text-emerald-950" : lost && i === play.rolls.length - 1 ? "bg-red-500 text-white" : "bg-white/10 text-white")}>
                      🎲{r.roll} → {r.to}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <style>{`
            @keyframes sl-bite-kf { 0%,100% { scale: 1 } 30% { scale: 1.6 } 60% { scale: 1.2 } }
            .sl-bite { animation: sl-bite-kf .6s ease-out 2; transform-box: fill-box; transform-origin: center; }
          `}</style>
        </section>
      }
    />
  );
}
