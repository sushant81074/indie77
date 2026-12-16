import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { Cabinet, GamePage, ResultPlate, TopStrip, floor2, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { cn, formatINR } from "@/lib/utils";

const COLOURS = ["yellow", "white", "pink", "blue", "orange", "green"];
const HEX = { yellow: "#facc15", white: "#f8fafc", pink: "#f472b6", blue: "#38bdf8", orange: "#fb923c", green: "#34d399" };
const DARK = { yellow: "#a16207", white: "#94a3b8", pink: "#be185d", blue: "#0369a1", orange: "#c2410c", green: "#047857" };
const PRESETS = [20, 100, 1000, 10000];
// Each die: a cube whose six faces are the six colours. FACE[i] places the
// face of colour i; SHOW[i] turns the cube so that face is in front.
const FACE = ["translateZ(var(--h))", "rotateY(180deg) translateZ(var(--h))", "rotateY(90deg) translateZ(var(--h))", "rotateY(-90deg) translateZ(var(--h))", "rotateX(90deg) translateZ(var(--h))", "rotateX(-90deg) translateZ(var(--h))"];
const SHOW = [
  [0, 0],
  [0, 180],
  [0, -90],
  [0, 90],
  [-90, 0],
  [90, 0],
];

function ColourCube({ size, cubeRef }) {
  return (
    <div className="relative" style={{ width: size, height: size, perspective: size * 6 }}>
      <div ref={cubeRef} className="relative h-full w-full [transform-style:preserve-3d]" style={{ "--h": `${size / 2}px` }}>
        <div className="absolute inset-[3%] bg-slate-300" />
        {COLOURS.map((c, i) => (
          <div
            key={c}
            className="absolute inset-0 rounded-[14%] border-2 [backface-visibility:hidden]"
            style={{ transform: FACE[i], background: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${HEX[c]} 45%, ${DARK[c]} 100%)`, borderColor: DARK[c] }}
          />
        ))}
      </div>
    </div>
  );
}

// Color 2.0: choose one or more colours; three colour dice roll out of the
// box. A colour on one die pays about x1.94, two x2.91, all three x12.01.
export default function ColorTwoPage() {
  const game = useArcade("colortwo");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(20);
  const [picked, setPicked] = useState([]);
  const [rolling, setRolling] = useState(false);
  const [dice, setDice] = useState(null);
  const [open, setOpen] = useState(false);
  const [auto, setAuto] = useState(0);
  const [mode, setMode] = useState("manual");
  const [result, showResult] = useFlash(2400);
  const cubes = [useRef(null), useRef(null), useRef(null)];
  const movers = [useRef(null), useRef(null), useRef(null)];
  const autoLeft = useRef(0);
  const pays = game.config?.info?.pays ?? { 1: 1.937, 2: 2.905, 3: 12.01 };
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;
  const total = Math.round(amount * picked.length * 100) / 100;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const toggle = (c) => {
    if (rolling) return;
    sfx.click();
    setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  };

  const roll = async () => {
    const data = await instant.play({ amount: total, colours: picked });
    if (!data) return false;
    setRolling(true);
    setDice(null);
    setOpen(true);
    sfx.shuffle();
    await sleep(380);
    // Each die tumbles out of the box and lands on its colour.
    const T = 1500;
    data.draw.dice.forEach((c, i) => {
      const [bx, by] = SHOW[COLOURS.indexOf(c)];
      const spinX = 360 * (2 + i);
      const spinY = 360 * (3 - i);
      cubes[i].current?.animate([{ transform: `rotateX(${40 + i * 30}deg) rotateY(${20 + i * 50}deg)` }, { transform: `rotateX(${bx + spinX}deg) rotateY(${by + spinY}deg)` }], { duration: T, delay: i * 120, easing: "cubic-bezier(.15,.6,.25,1)", fill: "both" });
      movers[i].current?.animate(
        [
          { transform: "translate(0px, 30px) scale(.4)", opacity: 0 },
          { transform: `translate(${(i - 1) * 40}px, -120px) scale(1.05)`, opacity: 1, offset: 0.35, easing: "cubic-bezier(.5,0,1,.6)" },
          { transform: `translate(${(i - 1) * 85}px, 0px) scale(1)`, offset: 0.7, easing: "cubic-bezier(0,.5,.5,1)" },
          { transform: `translate(${(i - 1) * 95}px, -14px) scale(1)`, offset: 0.84, easing: "cubic-bezier(.5,0,1,.6)" },
          { transform: `translate(${(i - 1) * 100}px, 0px) scale(1)`, opacity: 1 },
        ],
        { duration: T, delay: i * 120, fill: "both" },
      );
      setTimeout(() => sfx.thud(), i * 120 + T * 0.7);
    });
    await sleep(T + 300);
    setDice(data.draw.dice);
    setRolling(false);
    setOpen(false);
    const m = data.payout / data.stake;
    const hits = data.draw.dice.filter((c) => picked.includes(c)).length;
    if (data.draw.dice.every((c) => c === data.draw.dice[0]) && picked.includes(data.draw.dice[0])) voice.call("Triple!");
    showResult({ win: m > 1 ? data.payout : 0, multiplier: m, label: data.payout > 0 ? `${formatINR(data.payout)} back` : hits ? "No luck" : "No match" });
    instant.shown();
    return true;
  };

  const play = async () => {
    if (rolling || instant.busy || !picked.length) return;
    sfx.click();
    if (mode === "manual") {
      await roll();
      return;
    }
    if (auto) {
      autoLeft.current = 0;
      return;
    }
    autoLeft.current = 10;
    setAuto(10);
    while (autoLeft.current > 0) {
      if (!(await roll())) break;
      autoLeft.current -= 1;
      setAuto(autoLeft.current);
      await sleep(500);
    }
    autoLeft.current = 0;
    setAuto(0);
  };

  const clamp = (v) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const busy = rolling || instant.busy;

  const cabinet = (
    <Cabinet theme="steel" style={{ background: "linear-gradient(135deg,#7a5410,#f6dc8c 25%,#a87520 50%,#fbe7a1 75%,#6b4a10)" }}>
      <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_30%,#3a3f4a_0%,#22262e_55%,#121418_100%)]" />
      <div className="relative">
        <TopStrip />
        <div className="relative mx-auto mt-1 h-[clamp(230px,40dvh,340px)] w-full max-w-[560px]">
          {/* Payouts card */}
          <div className="absolute left-2 top-2 z-10 rounded-xl border border-white/10 bg-black/55 px-2.5 py-1.5 text-[11px] text-slate-200 backdrop-blur">
            <p className="mb-0.5 font-black text-amber-200">Payouts</p>
            {[1, 2, 3].map((k) => (
              <p key={k} className="flex items-center gap-1.5">
                <span className="flex gap-0.5">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className={cn("size-2.5 rounded-sm", d < k ? "bg-amber-300" : "bg-white/15")} />
                  ))}
                </span>
                <b className="tabular-nums">x{floor2(pays[k]).toFixed(2)}</b>
              </p>
            ))}
          </div>
          {/* The golden box the dice roll out of */}
          <div className="absolute bottom-[6%] left-1/2 w-[46%] max-w-[250px] -translate-x-1/2">
            <svg viewBox="0 0 200 150" className="w-full overflow-visible drop-shadow-[0_18px_16px_rgba(0,0,0,.6)]" aria-hidden="true">
              <defs>
                <linearGradient id="c2-gold" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#fde68a" />
                  <stop offset=".5" stopColor="#f59e0b" />
                  <stop offset="1" stopColor="#92400e" />
                </linearGradient>
              </defs>
              <g style={{ transform: open ? "rotate(-32deg)" : "none", transformBox: "view-box", transformOrigin: "16px 64px", transition: "transform .4s cubic-bezier(.3,1.35,.5,1)" }}>
                <rect x="14" y="30" width="172" height="34" rx="8" fill="url(#c2-gold)" stroke="#78350f" strokeWidth="2" />
                <text x="100" y="54" textAnchor="middle" fontFamily="'Lilita One',sans-serif" fontSize="20" fill="#fff" stroke="#78350f" strokeWidth="1">
                  COLOR 2.0
                </text>
              </g>
              <rect x="20" y="62" width="160" height="80" rx="8" fill="url(#c2-gold)" stroke="#78350f" strokeWidth="2" />
              {COLOURS.map((c, i) => (
                <rect key={c} x={34 + i * 23} y="92" width="18" height="18" rx="4" fill={HEX[c]} stroke={DARK[c]} strokeWidth="1.5" />
              ))}
              {Array.from({ length: 8 }, (_, i) => (
                <circle key={i} cx={28 + i * 20.5} cy="132" r="2.6" fill="#fffbeb" className={i % 2 ? "ga-glow" : undefined} />
              ))}
            </svg>
          </div>
          {/* Three dice */}
          {[0, 1, 2].map((i) => (
            <div key={i} className="pointer-events-none absolute bottom-[34%] left-1/2 -ml-[30px]">
              <div ref={movers[i]} style={{ opacity: dice || rolling ? 1 : 0 }}>
                <div className="[transform:rotateX(-18deg)_rotateY(16deg)] [transform-style:preserve-3d]">
                  <ColourCube size={60} cubeRef={cubes[i]} />
                </div>
              </div>
            </div>
          ))}
          {!dice && !rolling && (
            <p className="absolute inset-x-0 top-[42%] text-center text-sm font-bold text-white/80">{picked.length ? "Press Bet to roll" : "Please select your colour"}</p>
          )}
          <ResultPlate result={result} />
        </div>
        <div className="space-y-2.5 p-3 sm:p-4">
          <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
            {COLOURS.map((c) => {
              const hits = dice && !rolling ? dice.filter((d) => d === c).length : 0;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggle(c)}
                  className={cn("relative h-14 rounded-xl border-[3px] shadow-[0_5px_0_rgba(0,0,0,.35)] transition active:translate-y-0.5", picked.includes(c) ? "border-white ring-2 ring-white/40" : "border-transparent")}
                  style={{ background: `linear-gradient(180deg, ${HEX[c]}, ${DARK[c]})` }}
                  aria-pressed={picked.includes(c)}
                  aria-label={c}
                >
                  {picked.includes(c) && <span className="absolute left-1.5 top-1 text-[10px] font-black text-black/60">✓ {formatINR(amount).replace(".00", "")}</span>}
                  {hits > 0 && <span className="ga-pop-in absolute -right-2 -top-2 rounded-full bg-black px-1.5 text-xs font-black text-amber-300">×{hits}</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={play}
            disabled={(!auto && busy) || !picked.length || !game.config?.enabled}
            className={cn("ga-btn-3d h-12 w-full rounded-xl font-display text-lg font-black disabled:opacity-50", auto ? "bg-gradient-to-b from-rose-400 to-rose-600 text-white" : "bg-gradient-to-b from-emerald-400 to-emerald-600 text-emerald-950")}
          >
            {auto ? `Stop auto (${auto})` : mode === "auto" ? `Auto bet 10 rounds · ${formatINR(total)}` : `Bet ${formatINR(total)}`}
          </button>
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white">Amount per colour</span>
            <span className="text-slate-400">
              {picked.length} colour{picked.length === 1 ? "" : "s"} · total {formatINR(total)}
            </span>
          </div>
          <div className="flex gap-1.5">
            <input
              value={amount}
              inputMode="decimal"
              disabled={busy}
              onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
              onBlur={() => setAmount((a) => clamp(a))}
              className="h-11 min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 font-display text-lg font-black text-white outline-none"
              aria-label="Amount per colour"
            />
            <button type="button" disabled={busy} onClick={() => (sfx.click(), setAmount((a) => clamp(a / 2)))} className="h-11 rounded-lg bg-white/10 px-3 text-sm font-bold text-white">
              1/2
            </button>
            <button type="button" disabled={busy} onClick={() => (sfx.click(), setAmount((a) => clamp(a * 2)))} className="h-11 rounded-lg bg-white/10 px-3 text-sm font-bold text-white">
              2x
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {PRESETS.map((v) => (
              <button key={v} type="button" disabled={busy} onClick={() => (sfx.chip(), setAmount(clamp(v)))} className="h-9 rounded-lg bg-white/10 text-sm font-bold text-white">
                {v >= 1000 ? `${v / 1000}.0K` : v}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
            {["manual", "auto"].map((m) => (
              <button key={m} type="button" disabled={auto > 0} onClick={() => setMode(m)} className={cn("rounded-lg py-1.5 text-sm font-bold capitalize", mode === m ? "bg-white/15 text-emerald-300" : "text-slate-400")}>
                {m}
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
      describe={(row) => `${(row.params?.colours ?? []).join(", ")} → ${(row.result?.draw?.dice ?? []).join(", ")}`}
      rules={
        <p>
          Pick one or more of the six colours and set the amount per colour; the total bet is that amount times the colours picked. Three colour dice roll out of the box.
          Each of your colours pays on how many dice show it: one die x{floor2(pays[1]).toFixed(2)}, two dice x{floor2(pays[2]).toFixed(2)}, all three x
          {floor2(pays[3]).toFixed(2)}; a colour on no die loses its share. Auto plays ten rounds in a row.
        </p>
      }
    />
  );
}
