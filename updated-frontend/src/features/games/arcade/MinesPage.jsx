import { useEffect, useMemo, useState } from "react";
import { HandCoins, Shuffle, Zap } from "lucide-react";
import { useParams } from "react-router-dom";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { ActionButton, BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { cn, formatINR } from "@/lib/utils";

const choose = (n, k) => {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= Math.min(k, n - k); i += 1) r = (r * (n - i + 1)) / i;
  return r;
};
const payAfter = (mines, k, rtp, size) => (k === 0 ? 0 : (rtp * choose(size, k)) / choose(size - mines, k));

// ---- Tile art (vector, no downloads) ----
function GemArt({ tone = "sapphire" }) {
  const tones = {
    sapphire: ["#e0f2fe", "#38bdf8", "#1d4ed8", "#0c1f5c"],
    emerald: ["#dcfce7", "#4ade80", "#15803d", "#052e16"],
    ruby: ["#ffe4e6", "#fb7185", "#be123c", "#4c0519"],
    gold: ["#fef9c3", "#facc15", "#ca8a04", "#422006"],
  }[tone];
  return (
    <svg viewBox="0 0 64 64" className="ga-pop-in h-[78%] w-[78%]" style={{ filter: `drop-shadow(0 0 10px ${tones[1]})` }} aria-hidden="true">
      <path d="M12 24 L22 10 L42 10 L52 24 L32 56 Z" fill={tones[2]} />
      <path d="M12 24 L52 24 L32 56 Z" fill={tones[3]} opacity=".55" />
      <path d="M22 10 L27 24 L32 10 Z M32 10 L37 24 L42 10 Z" fill={tones[1]} />
      <path d="M12 24 L22 10 L27 24 Z M42 10 L52 24 L37 24 Z" fill={tones[0]} opacity=".8" />
      <path d="M27 24 L32 56 L37 24 Z" fill={tones[1]} opacity=".9" />
      <path d="M12 24 L52 24" stroke={tones[0]} strokeWidth="1.2" />
      <path d="M24 14 L28 14" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
function BombArt({ boom }) {
  return (
    <span className={cn("relative flex h-full w-full items-center justify-center", boom && "ga-shake")}>
      {boom && <span className="absolute inset-[-20%] rounded-full bg-[radial-gradient(circle,#fff7ae_0%,#fb923c_35%,rgba(239,68,68,.6)_55%,transparent_70%)] ga-pop-in" />}
      <svg viewBox="0 0 64 64" className="relative h-[76%] w-[76%]" aria-hidden="true">
        <defs>
          <radialGradient id="mn-bomb" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#6b7280" />
            <stop offset="0.5" stopColor="#1f2937" />
            <stop offset="1" stopColor="#030712" />
          </radialGradient>
        </defs>
        <circle cx="28" cy="38" r="20" fill="url(#mn-bomb)" />
        <rect x="34" y="14" width="12" height="9" rx="2" transform="rotate(35 40 18)" fill="#374151" />
        <path d="M44 14 Q50 4 57 8" fill="none" stroke="#a16207" strokeWidth="3" strokeLinecap="round" />
        <circle cx="57" cy="8" r="4.5" fill="#fde047" className="ga-glow" />
        <ellipse cx="20" cy="30" rx="6" ry="4" fill="#fff" opacity=".35" transform="rotate(-30 20 30)" />
      </svg>
    </span>
  );
}
function BatsmanArt() {
  return (
    <svg viewBox="0 0 64 64" className="ga-pop-in h-[80%] w-[80%] drop-shadow-[0_0_8px_rgba(255,255,255,.5)]" aria-hidden="true">
      <rect x="29" y="8" width="7" height="34" rx="3" transform="rotate(28 32 25)" fill="#f5deb3" stroke="#92400e" strokeWidth="1.5" />
      <rect x="38" y="4" width="4" height="12" rx="2" transform="rotate(28 40 10)" fill="#1e3a8a" />
      <circle cx="22" cy="44" r="10" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
      <path d="M14 40 Q22 44 30 40 M14 48 Q22 44 30 48" fill="none" stroke="#fef3c7" strokeWidth="1.4" strokeDasharray="2 2" />
      <circle cx="19" cy="40" r="2.5" fill="#fff" opacity=".5" />
    </svg>
  );
}
function WicketArt({ boom }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-[80%] w-[80%]", boom && "ga-shake")} aria-hidden="true">
      {[22, 32, 42].map((x, i) => (
        <rect key={x} x={x - 2.5} y="16" width="5" height="40" rx="2" fill="#fef3c7" stroke="#78350f" strokeWidth="1.2" transform={boom ? `rotate(${(i - 1) * 14} ${x} 56)` : undefined} />
      ))}
      <rect x="18" y="12" width="14" height="4" rx="1.5" fill="#b45309" style={boom ? { transform: "translate(-10px,-8px) rotate(-40deg)", transition: "transform .4s" } : undefined} />
      <rect x="32" y="12" width="14" height="4" rx="1.5" fill="#b45309" style={boom ? { transform: "translate(10px,-10px) rotate(50deg)", transition: "transform .4s" } : undefined} />
    </svg>
  );
}

function CactusArt() {
  return (
    <svg viewBox="0 0 64 64" className="ga-pop-in h-[82%] w-[82%] drop-shadow-[0_4px_4px_rgba(0,0,0,.35)]" aria-hidden="true">
      <defs>
        <linearGradient id="hm-cactus" x1="0" x2="1">
          <stop offset="0" stopColor="#166534" />
          <stop offset="0.5" stopColor="#4ade80" />
          <stop offset="1" stopColor="#15803d" />
        </linearGradient>
      </defs>
      <path d="M26 58 V14 a6 6 0 0 1 12 0 V58 Z" fill="url(#hm-cactus)" stroke="#14532d" strokeWidth="1.5" />
      <path d="M26 36 H18 a5 5 0 0 1 -5 -5 V22 a4 4 0 0 1 8 0 V28 H26" fill="url(#hm-cactus)" stroke="#14532d" strokeWidth="1.5" />
      <path d="M38 30 H45 V18 a4 4 0 0 1 8 0 V27 a7 7 0 0 1 -7 7 H38" fill="url(#hm-cactus)" stroke="#14532d" strokeWidth="1.5" />
      {[[30, 20], [34, 28], [30, 38], [34, 46], [17, 26], [49, 22]].map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} ${y} l-2 -2 M${x} ${y} l2 -2`} stroke="#fef9c3" strokeWidth="1" />
      ))}
      <ellipse cx="32" cy="12" rx="5" ry="3" fill="#f472b6" />
      <circle cx="32" cy="11" r="1.6" fill="#fde047" />
      <rect x="20" y="56" width="24" height="5" rx="2" fill="#b45309" />
    </svg>
  );
}

// A red cork cricket ball: leather shine, a raised seam and two rows of stitches.
function CorkBall() {
  return (
    <svg viewBox="0 0 64 64" className="pointer-events-none absolute inset-[6%] h-[88%] w-[88%]" aria-hidden="true">
      <defs>
        <radialGradient id="so-leather" cx=".34" cy=".3" r=".78">
          <stop offset="0" stopColor="#ff8a7a" />
          <stop offset=".35" stopColor="#d81e1e" />
          <stop offset=".8" stopColor="#8b0d0d" />
          <stop offset="1" stopColor="#4a0606" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#so-leather)" />
      <circle cx="32" cy="32" r="30" fill="none" stroke="#3b0404" strokeWidth="1.5" />
      {/* Seam across the ball, slightly curved like a real one */}
      <path d="M12 9 Q24 32 12 55" stroke="#f5e1b5" strokeWidth="3.4" fill="none" opacity=".95" />
      <path d="M19 6 Q31 32 19 58" stroke="#f5e1b5" strokeWidth="3.4" fill="none" opacity=".95" />
      {Array.from({ length: 11 }, (_, i) => {
        const t = (i + 0.5) / 11;
        const y = 8 + t * 48;
        const bulge = Math.sin(Math.PI * t) * 12;
        return (
          <g key={i} stroke="#7a1010" strokeWidth="1.2" strokeLinecap="round">
            <path d={`M${9 + bulge} ${y - 1.6} l2.4 3.2`} />
            <path d={`M${21.5 + bulge} ${y - 1.6} l-2.4 3.2`} />
          </g>
        );
      })}
      <ellipse cx="40" cy="20" rx="10" ry="6" fill="#fff" opacity=".28" transform="rotate(-25 40 20)" />
      <ellipse cx="44" cy="17" rx="3.5" ry="2" fill="#fff" opacity=".55" transform="rotate(-25 44 17)" />
    </svg>
  );
}

// A big six: the number in a starburst, over a ball flying for the stands.
function SixArt() {
  return (
    <svg viewBox="0 0 64 64" className="ga-pop-in h-[86%] w-[86%] drop-shadow-[0_0_10px_rgba(250,204,21,.8)]" aria-hidden="true">
      <path d="M32 4 L37 20 L54 14 L44 28 L60 34 L44 40 L52 56 L36 46 L32 62 L28 46 L12 56 L20 40 L4 34 L20 28 L10 14 L27 20 Z" fill="#facc15" />
      <path d="M32 10 L36 22 L49 18 L41 29 L53 34 L41 39 L47 51 L35 43 L32 55 L29 43 L17 51 L23 39 L11 34 L23 29 L15 18 L28 22 Z" fill="#f97316" />
      <text x="32" y="43" textAnchor="middle" fontFamily="Lilita One, sans-serif" fontSize="30" fill="#fff" stroke="#7c2d12" strokeWidth="1.5">6</text>
    </svg>
  );
}

const THEMES = {
  mines: {
    cabinet: "midnight",
    logo: ["Mines"],
    font: "cinzel",
    board: "bg-[radial-gradient(100%_100%_at_50%_0%,#1d4ed8_0%,#0b1d5c_60%,#06102e_100%)]",
    tile: "bg-gradient-to-b from-[#3d63c7] to-[#1d357e] shadow-[inset_0_2px_0_rgba(255,255,255,.35),inset_0_-4px_0_rgba(0,0,0,.35),0_4px_8px_rgba(0,0,0,.45)] hover:from-[#5279de]",
    open: "bg-[#091536] shadow-[inset_0_3px_10px_rgba(0,0,0,.7)]",
    picked: "ring-2 ring-amber-300",
    Safe: () => <GemArt tone="sapphire" />,
    Mine: BombArt,
    mineName: "mines",
    safeName: "gems",
    mineOne: "mine",
    safeOne: "gem",
  },
  turbomines: {
    cabinet: "steel",
    logo: ["Turbo", "Mines"],
    font: "orbitron",
    board: "bg-[radial-gradient(100%_100%_at_50%_0%,#3a2a1a_0%,#16110c_60%,#0a0806_100%)]",
    tile: "bg-[linear-gradient(145deg,#2c2f36,#14161a)] border border-orange-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,.12),0_4px_8px_rgba(0,0,0,.55)] hover:border-orange-300/70",
    open: "bg-[#0d0e11] shadow-[inset_0_3px_10px_rgba(0,0,0,.8)]",
    picked: "ring-2 ring-orange-300",
    // Three kinds of gem by how much the tile pays.
    Safe: ({ multiplier }) => <GemArt tone={multiplier >= 30 ? "ruby" : multiplier >= 2 ? "sapphire" : "emerald"} />,
    Mine: BombArt,
    mineName: "mines",
    safeName: "gems",
    mineOne: "mine",
    safeOne: "gem",
  },
  hotmines: {
    cabinet: "desert",
    logo: ["Hot", "Mines"],
    font: "lilita",
    board: "bg-[linear-gradient(180deg,#7c3f12,#5c2c0a)] shadow-[inset_0_0_0_6px_#a85d22,inset_0_0_30px_rgba(0,0,0,.6)]",
    tile: "bg-gradient-to-b from-[#8a4a17] to-[#5c2c0a] border-2 border-[#c27a3a]/60 shadow-[inset_0_2px_0_rgba(255,220,170,.35),0_4px_8px_rgba(0,0,0,.45)] hover:brightness-110",
    open: "bg-[#f5d9a6] shadow-[inset_0_3px_10px_rgba(120,60,10,.45)]",
    picked: "ring-2 ring-amber-200",
    Safe: () => <CactusArt />,
    Mine: BombArt,
    mineName: "bombs",
    safeName: "cactuses",
    mineOne: "bomb",
    safeOne: "cactus",
    hitsBar: true,
  },
  sixorout: {
    cabinet: "felt",
    logo: ["Six", "or Out"],
    font: "lilita",
    board: "bg-[radial-gradient(90%_90%_at_50%_0%,#1f5130_0%,#0f2d1b_55%,#071a0f_100%)] shadow-[inset_0_0_0_4px_rgba(255,255,255,.08)]",
    tile: "rounded-full bg-[radial-gradient(circle,#0f2d1b_55%,#071a0f_100%)] shadow-[0_6px_10px_rgba(0,0,0,.55)] transition hover:-translate-y-0.5 hover:brightness-110",
    Cover: CorkBall,
    open: "rounded-full bg-[#0b2414] shadow-[inset_0_3px_10px_rgba(0,0,0,.7)]",
    picked: "ring-2 ring-amber-300",
    Safe: () => <SixArt />,
    Mine: WicketArt,
    mineName: "wickets",
    safeName: "sixes",
    mineOne: "wicket",
    safeOne: "six",
  },
  cricketmines: {
    cabinet: "felt",
    logo: ["Cricket", "Mines"],
    font: "lilita",
    board: "bg-[radial-gradient(100%_100%_at_50%_0%,#4d7c0f_0%,#245214_60%,#0f2a08_100%)]",
    tile: "bg-[repeating-linear-gradient(90deg,#4f8a1a_0_10px,#5c9a22_10px_20px)] shadow-[inset_0_2px_0_rgba(255,255,255,.25),inset_0_-4px_0_rgba(0,0,0,.3),0_4px_8px_rgba(0,0,0,.45)] hover:brightness-110",
    open: "bg-[#c8a96b] shadow-[inset_0_3px_10px_rgba(0,0,0,.45)]",
    picked: "ring-2 ring-lime-200",
    Safe: () => <BatsmanArt />,
    Mine: WicketArt,
    mineName: "wickets",
    safeName: "batsmen",
    mineOne: "wicket",
    safeOne: "batsman",
  },
};

export default function MinesPage({ gameKey: fixedKey }) {
  const params = useParams();
  const key = fixedKey ?? params.game;
  const theme = THEMES[key];
  const game = useArcade(key);
  const step = useStepGame(game, (play) => play?.opened?.length ?? 0);
  const [amount, setAmount] = useState(10);
  const [side, setSide] = useState(5);
  const [mines, setMines] = useState(3);
  const [selected, setSelected] = useState([]);
  const [turbo, setTurbo] = useState(false);
  const [result, showResult] = useFlash(2400);
  const { play } = step;
  const info = game.config?.info;
  const grids = info?.grids ?? { 5: { min: 1, max: 24, default: 3, size: 25 } };
  const rtp = game.config?.rtp ?? 0.93;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => setSelected([]), [play?.status, play?.opened?.length]);
  // Start from the field's default number of mines.
  useEffect(() => {
    const g = info?.grids?.[info?.default_side ?? 5];
    if (g?.default) setMines(g.default);
  }, [info]);

  const live = step.active;
  const sideNow = play?.side ?? side;
  const size = sideNow * sideNow;
  const minesNow = live ? play.mines : mines;
  const grid = grids[sideNow] ?? grids[5];
  const ladder = useMemo(() => Array.from({ length: Math.min(size - minesNow, 30) }, (_, k) => payAfter(minesNow, k + 1, rtp, size)), [minesNow, rtp, size]);
  const opened = new Set(play?.opened ?? []);
  const layout = new Set(play?.layout ?? []);
  const finished = play && play.status !== "active";
  const reached = play?.opened?.length ?? 0;
  const { Safe, Mine } = theme;

  const ended = (data) => {
    if (!data || data.status === "active") return;
    if (data.status === "lost") showResult({ win: 0, label: key === "cricketmines" ? "Bowled out!" : key === "sixorout" ? "Out!" : "Boom!" });
    else showResult({ win: data.payout, multiplier: data.payout / data.amount });
  };
  const tap = async (tile) => {
    if (!live || step.busy || opened.has(tile)) return;
    if (turbo) {
      sfx.chip();
      setSelected((s) => (s.includes(tile) ? s.filter((t) => t !== tile) : [...s, tile]));
      return;
    }
    sfx.click();
    const data = await step.act({ tiles: [tile] }, `tile-${tile}`);
    if (data) {
      if (data.status === "lost") sfx.crash();
      else sfx.coin();
      ended(data);
    }
  };
  const openSelected = async () => {
    const data = await step.act({ tiles: selected }, "turbo");
    if (data) {
      if (data.status === "lost") sfx.crash();
      else sfx.win();
      ended(data);
    }
  };
  const collect = async () => ended(await step.collect());
  const pickRandom = () => {
    const free = Array.from({ length: size }, (_, t) => t).filter((t) => !opened.has(t) && !selected.includes(t));
    if (!free.length) return;
    const t = free[Math.floor(Math.random() * free.length)];
    if (turbo) setSelected((s) => [...s, t]);
    else tap(t);
  };
  const changeSide = (s) => {
    sfx.click();
    setSide(s);
    setMines(grids[s]?.default ?? 3);
  };

  const board = (
    <div className={cn("relative mx-auto aspect-square w-full rounded-2xl p-2 sm:p-3", theme.board)} style={{ maxWidth: `min(100%, calc(100dvh - ${theme.hitsBar ? 345 : 285}px))`, minWidth: 0 }}>
      <div className="ga-noise pointer-events-none absolute inset-0 rounded-2xl" />
      <div className="relative grid h-full w-full" style={{ gridTemplateColumns: `repeat(${sideNow}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${sideNow}, minmax(0, 1fr))`, gap: sideNow >= 9 ? 4 : sideNow >= 7 ? 5 : 8 }}>
        {Array.from({ length: size }, (_, tile) => {
          const isOpen = opened.has(tile);
          const isHit = play?.hit === tile;
          const isMine = finished && layout.has(tile);
          const picked = selected.includes(tile);
          const k = play?.opened ? play.opened.indexOf(tile) + 1 : 0;
          return (
            <button
              key={tile}
              type="button"
              onClick={() => tap(tile)}
              disabled={!live || Boolean(step.busy) || isOpen}
              className={cn(
                "relative flex items-center justify-center rounded-[18%] transition-[transform,filter] duration-150 enabled:active:scale-95",
                isOpen || isHit || isMine ? theme.open : theme.tile,
                picked && theme.picked,
                finished && !isOpen && !isMine && "opacity-50",
              )}
              aria-label={`Tile ${tile + 1}`}
            >
              {!isOpen && !isHit && !isMine && theme.Cover && <theme.Cover />}
              {isOpen && <Safe multiplier={k ? payAfter(play.mines, k, rtp, size) : 1} />}
              {(isHit || (isMine && !isOpen)) && <Mine boom={isHit} />}
              {picked && <span className="absolute right-[12%] top-[12%] size-[14%] rounded-full bg-white" />}
            </button>
          );
        })}
      </div>
      <ResultPlate result={result} />
    </div>
  );

  const panel = (
    <div className="space-y-3">
      {Object.keys(grids).length > 1 && (
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">Field</p>
          <div className="grid grid-cols-4 gap-1">
            {Object.keys(grids).map((s) => (
              <button
                key={s}
                type="button"
                disabled={live}
                onClick={() => changeSide(Number(s))}
                className={cn("h-9 rounded-lg text-xs font-black", Number(s) === sideNow ? "bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950" : "bg-white/10 text-white/80")}
              >
                {s}x{s}
              </button>
            ))}
          </div>
        </div>
      )}
      <div>
        <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">
          <span>{theme.mineName}</span>
          <span className="font-display text-base text-white">{minesNow}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" disabled={live} onClick={() => setMines((m) => Math.max(grid.min, m - 1))} className="ga-btn-3d size-9 rounded-lg bg-gradient-to-b from-slate-500 to-slate-700 text-lg font-black text-white">
            −
          </button>
          <input
            type="range"
            min={grid.min}
            max={grid.max}
            value={minesNow}
            disabled={live}
            onChange={(e) => setMines(Number(e.target.value))}
            className="min-w-0 flex-1 accent-amber-400"
            aria-label={theme.mineName}
          />
          <button type="button" disabled={live} onClick={() => setMines((m) => Math.min(grid.max, m + 1))} className="ga-btn-3d size-9 rounded-lg bg-gradient-to-b from-slate-500 to-slate-700 text-lg font-black text-white">
            +
          </button>
        </div>
      </div>
      <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={live || Boolean(step.busy)} label="Bet" compact />
      {live ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={pickRandom} disabled={Boolean(step.busy)} className="ga-btn-3d flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-400 to-indigo-700 text-xs font-black uppercase text-white">
              <Shuffle className="size-4" /> Random
            </button>
            {key === "turbomines" ? (
              <button
                type="button"
                onClick={() => {
                  setTurbo((t) => !t);
                  setSelected([]);
                }}
                className={cn("ga-btn-3d flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-black uppercase", turbo ? "bg-gradient-to-b from-orange-300 to-orange-600 text-orange-950" : "bg-gradient-to-b from-slate-500 to-slate-700 text-white")}
              >
                <Zap className="size-4" /> Turbo {turbo ? "on" : "off"}
              </button>
            ) : (
              <div className="ga-plate flex h-10 items-center justify-center rounded-xl text-xs font-black text-amber-100">Next {play.next ? fx(play.next) : "—"}</div>
            )}
          </div>
          {turbo && (
            <ActionButton tone="gold" className="w-full" onClick={openSelected} disabled={!selected.length || Boolean(step.busy)} loading={step.busy === "turbo"}>
              <Zap className="size-5" /> Open {selected.length || ""}
            </ActionButton>
          )}
          <ActionButton tone="green" className="w-full" onClick={collect} disabled={!play.can_collect || Boolean(step.busy)} loading={step.busy === "collect"}>
            <HandCoins className="size-5" /> Cash out {play.opened.length ? formatINR(play.win) : ""}
          </ActionButton>
        </>
      ) : (
        <ActionButton tone="green" className="w-full" onClick={() => step.start({ amount, mines, side })} disabled={Boolean(step.busy) || !game.config?.enabled} loading={step.busy === "start"}>
          Bet {formatINR(amount)}
        </ActionButton>
      )}
    </div>
  );

  const cabinet = (
    <Cabinet theme={theme.cabinet}>
      <TopStrip />
      <div className="px-3 pb-4 pt-1 sm:px-5 sm:pb-5">
        <Logo font={theme.font} className={cn("text-[clamp(24px,min(5.5vw,5vh),46px)]", theme.cabinet === "desert" && "!bg-none !text-amber-300 [-webkit-text-stroke:2px_#7c2d12] [filter:drop-shadow(0_3px_0_#7c2d12)]")}>
          {theme.logo.join(" ")}
        </Logo>
        {theme.hitsBar && (
          <div className="mx-auto mt-2 flex max-w-[640px] gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {ladder.map((m, i) => (
              <span
                key={i}
                className={cn(
                  "flex shrink-0 flex-col items-center rounded-lg border px-3 py-1 text-[10px] font-black leading-tight",
                  live && i < reached ? "border-amber-200 bg-amber-300 text-amber-950" : live && i === reached ? "animate-pulse border-white/60 bg-[#8a4a17] text-white" : "border-[#c27a3a]/60 bg-[#5c2c0a]/85 text-amber-100",
                )}
              >
                <span>
                  {i + 1} hit{i ? "s" : ""}
                </span>
                <span className="text-xs">{fx(m)}</span>
              </span>
            ))}
          </div>
        )}
        <div className="mt-3 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {board}
            <div className={cn("mt-2 flex gap-1 overflow-x-auto pb-1 scrollbar-thin", theme.hitsBar && "hidden")}>
              {ladder.map((m, i) => (
                <span
                  key={i}
                  className={cn(
                    "shrink-0 rounded-md px-2 py-1 text-[10px] font-black tabular-nums",
                    live && i < reached ? "bg-amber-400 text-amber-950" : live && i === reached ? "animate-pulse bg-white/20 text-white" : "bg-white/5 text-white/50",
                  )}
                >
                  {fx(m)}
                </span>
              ))}
            </div>
          </div>
          {panel}
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      wide
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          {Object.keys(grids).length > 1 ? "Choose the field size and " : "Choose "}how many {theme.mineName} to hide, set your bet and press Bet. Every {theme.safeOne} you uncover raises the win; more{" "}
          {theme.mineName} pay more per tile. Cash out any time; hit a {theme.mineOne} and the bet is lost. {key === "turbomines" && "Turbo: select several tiles and open them at once. Emerald, sapphire and ruby gems mark low, mid and high multipliers."}
        </p>
      }
      describe={(row) => `${row.result?.side ?? 5}x${row.result?.side ?? 5} · ${row.params?.mines} ${theme.mineName} · ${row.result?.opened?.length ?? row.steps} opened`}
    />
  );
}
