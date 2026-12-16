import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info, Volume2, VolumeX } from "lucide-react";

import "@/features/games/art/game-art.css";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";
import { useSoundStore } from "@/stores/sound-store";

export const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
export const fx = (value) => `${floor2(value).toFixed(2)}x`;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- Themes: the cabinet each game sits in ----
export const THEMES = {
  // Smoky velvet and gold (Four Aces).
  velvet: {
    bg: "radial-gradient(120% 90% at 50% 0%, #4b1d5c 0%, #241030 45%, #0d0612 100%)",
    frame: "linear-gradient(135deg,#7a5410,#f6dc8c 25%,#a87520 50%,#fbe7a1 75%,#6b4a10)",
    glow: "rgba(246,210,107,.25)",
  },
  // Royal crimson (Red Queen).
  royal: {
    bg: "radial-gradient(120% 90% at 50% 10%, #7a1022 0%, #3c0712 50%, #12030a 100%)",
    frame: "linear-gradient(135deg,#7a5410,#f6dc8c 25%,#a87520 50%,#fbe7a1 75%,#6b4a10)",
    glow: "rgba(255,120,140,.22)",
  },
  // Green baize (Twenty-One).
  felt: {
    bg: "radial-gradient(110% 80% at 50% 30%, #1b7a4a 0%, #0f4d2e 55%, #062616 100%)",
    frame: "linear-gradient(135deg,#3b2410,#8a5a2a 25%,#5a3a1a 50%,#a06a32 75%,#2a180a)",
    glow: "rgba(120,255,180,.15)",
  },
  // Riveted steel (More or Less).
  steel: {
    bg: "radial-gradient(120% 90% at 50% 0%, #3d4654 0%, #1f252f 50%, #0b0e13 100%)",
    frame: "linear-gradient(135deg,#5b6472,#d9dee6 25%,#6d7685 50%,#e9edf3 75%,#3d444f)",
    glow: "rgba(255,160,60,.18)",
  },
  // Neon arcade (Keno).
  neon: {
    bg: "radial-gradient(120% 90% at 50% 0%, #1d2b6b 0%, #0e1440 50%, #050718 100%)",
    frame: "linear-gradient(135deg,#2dd4bf,#818cf8 35%,#e879f9 65%,#22d3ee)",
    glow: "rgba(129,140,248,.3)",
  },
  // Desert sun (Hot Mines).
  desert: {
    bg: "linear-gradient(180deg, #38bdf8 0%, #7dd3fc 28%, #fde68a 62%, #f59e0b 100%)",
    frame: "linear-gradient(135deg,#7c3f12,#d6914a 25%,#8a4a17 50%,#e7a35c 75%,#5c2c0a)",
    glow: "rgba(255,240,180,.35)",
  },
  // Midnight casino blue (Bingo, Coin Flip).
  midnight: {
    bg: "radial-gradient(120% 90% at 50% 0%, #6b1d4f 0%, #2a0b2b 50%, #0d0410 100%)",
    frame: "linear-gradient(135deg,#7a5410,#f6dc8c 25%,#a87520 50%,#fbe7a1 75%,#6b4a10)",
    glow: "rgba(255,180,90,.22)",
  },
};

/** The game's cabinet: a framed, textured stage that fits the screen. */
export function Cabinet({ theme = "velvet", className, children, style }) {
  const t = THEMES[theme] ?? THEMES.velvet;
  return (
    <section className={cn("relative rounded-[26px] p-[3px] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]", className)} style={{ background: t.frame, ...style }}>
      <div className="relative overflow-hidden rounded-[23px]" style={{ background: t.bg }}>
        <div className="ga-noise pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_30px_rgba(0,0,0,.7)]" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[70%] -translate-x-1/2 rounded-full blur-3xl" style={{ background: t.glow }} />
        <div className="relative">{children}</div>
      </div>
    </section>
  );
}

/** A game's title, engraved in gold (or another finish). */
export function Logo({ children, finish = "gold", font = "cinzel", className }) {
  const fonts = { cinzel: "'Cinzel', Georgia, serif", orbitron: "'Orbitron', sans-serif", lilita: "'Lilita One', sans-serif" };
  return (
    <h1 className={cn("select-none text-center font-black uppercase leading-none tracking-[0.06em]", finish === "gold" ? "ga-gold-text" : "ga-silver-text", className)} style={{ fontFamily: fonts[font] ?? font }}>
      {children}
    </h1>
  );
}

/** Top strip inside the cabinet: balance and sound toggle. */
export function TopStrip({ children, onInfo }) {
  const { data: profile } = useBalancePolling();
  const soundOn = useSoundStore((s) => s.soundOn);
  const toggle = useSoundStore((s) => s.toggleSound ?? s.toggle);
  return (
    <div className="relative flex items-center justify-between gap-2 px-3 pt-3 sm:px-5">
      <div className="ga-plate rounded-full px-3 py-1 text-[11px] font-semibold text-amber-100/90 sm:text-xs">
        Balance <span className="ml-1 font-display font-black tabular-nums text-amber-200">{formatINR(profile?.user?.wallet_balance)}</span>
      </div>
      {children}
      <div className="flex items-center gap-1.5">
        {onInfo && (
          <button type="button" onClick={onInfo} className="ga-plate flex size-8 items-center justify-center rounded-full text-amber-100" aria-label="How to play">
            <Info className="size-4" />
          </button>
        )}
        {toggle && (
          <button type="button" onClick={() => toggle()} className="ga-plate flex size-8 items-center justify-center rounded-full text-amber-100" aria-label={soundOn ? "Sound off" : "Sound on"}>
            {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * The bet console: Min, halve, the amount, double, Max. `steps` presets
 * appear as chips under it on wide screens.
 */
export function BetConsole({ amount, setAmount, config, disabled, label = "Total bet", className, compact }) {
  const min = config?.min_bet ?? 1;
  const max = config?.max_bet ?? 100000;
  const clamp = (v) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const set = (v) => {
    sfx.click();
    setAmount(clamp(v));
  };
  const key = compact
    ? "ga-btn-3d flex h-10 items-center justify-center rounded-lg px-2 text-[11px] font-black uppercase text-amber-950"
    : "ga-btn-3d flex h-10 items-center justify-center rounded-xl px-2.5 text-xs font-black uppercase tracking-wide text-amber-950 sm:h-11 sm:px-3.5 sm:text-sm";
  return (
    <div className={cn("flex items-center justify-center", compact ? "gap-1" : "gap-1.5 sm:gap-2", className)}>
      <button type="button" disabled={disabled} onClick={() => set(min)} className={cn(key, "bg-gradient-to-b from-amber-200 to-amber-500")}>
        Min
      </button>
      <button type="button" disabled={disabled} onClick={() => set(amount / 2)} className={cn(key, "bg-gradient-to-b from-amber-200 to-amber-500")}>
        ½
      </button>
      <label className={cn("ga-plate relative flex flex-1 flex-col items-center justify-center rounded-xl px-2", compact ? "h-11 min-w-[72px]" : "h-12 min-w-[104px] sm:h-14 sm:max-w-[200px]")}>
        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200/70">{label}</span>
        <input
          value={amount}
          disabled={disabled}
          inputMode="decimal"
          onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
          onBlur={() => setAmount(clamp(amount))}
          className="w-full bg-transparent text-center font-display text-lg font-black tabular-nums text-amber-50 outline-none sm:text-xl"
          aria-label={label}
        />
      </label>
      <button type="button" disabled={disabled} onClick={() => set(amount * 2)} className={cn(key, "bg-gradient-to-b from-amber-200 to-amber-500")}>
        2×
      </button>
      <button type="button" disabled={disabled} onClick={() => set(max)} className={cn(key, "bg-gradient-to-b from-amber-200 to-amber-500")}>
        Max
      </button>
    </div>
  );
}

/** A big glossy action button. */
export function ActionButton({ tone = "green", className, children, loading, ...props }) {
  const tones = {
    green: "from-lime-300 via-green-500 to-green-700 text-white [text-shadow:0_2px_0_rgba(0,60,0,.6)]",
    gold: "from-amber-200 via-amber-400 to-orange-600 text-amber-950",
    red: "from-rose-400 via-rose-600 to-red-800 text-white [text-shadow:0_2px_0_rgba(80,0,0,.6)]",
    blue: "from-sky-300 via-blue-500 to-indigo-700 text-white [text-shadow:0_2px_0_rgba(0,0,80,.6)]",
  };
  return (
    <button
      type="button"
      {...props}
      className={cn("ga-btn-3d relative flex h-12 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-b px-6 font-display text-base font-black uppercase tracking-wider sm:h-14 sm:text-lg", tones[tone], className)}
    >
      <span className="pointer-events-none absolute inset-x-2 top-1 h-1/2 rounded-xl bg-gradient-to-b from-white/40 to-transparent" />
      {loading ? <span className="size-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> : children}
    </button>
  );
}

// ---- Celebration ----

/** A burst of spinning gold coins over the stage (canvas, ~1.6 s). */
export function CoinBurst({ fire, count = 46 }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!fire) return undefined;
    const canvas = ref.current;
    if (!canvas) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr);
    const coins = Array.from({ length: count }, () => ({
      x: width / 2 + (Math.random() - 0.5) * 40,
      y: height * 0.55,
      vx: (Math.random() - 0.5) * 9,
      vy: -6 - Math.random() * 9,
      r: 7 + Math.random() * 7,
      spin: Math.random() * Math.PI,
      vs: 0.15 + Math.random() * 0.25,
    }));
    let frame;
    const start = performance.now();
    const draw = (now) => {
      const t = now - start;
      g.clearRect(0, 0, width, height);
      for (const c of coins) {
        c.vy += 0.38;
        c.x += c.vx;
        c.y += c.vy;
        c.spin += c.vs;
        const sx = Math.abs(Math.cos(c.spin));
        g.save();
        g.translate(c.x, c.y);
        g.globalAlpha = Math.max(0, 1 - t / 1700);
        const grad = g.createLinearGradient(-c.r, -c.r, c.r, c.r);
        grad.addColorStop(0, "#fff3b0");
        grad.addColorStop(0.45, "#f2c14e");
        grad.addColorStop(1, "#9a6510");
        g.fillStyle = grad;
        g.beginPath();
        g.ellipse(0, 0, Math.max(1.5, c.r * sx), c.r, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(120,70,0,.7)";
        g.lineWidth = 1.2;
        g.stroke();
        g.restore();
      }
      if (t < 1700) frame = requestAnimationFrame(draw);
      else g.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [fire, count]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 z-30 h-full w-full" />;
}

/**
 * The result plate over the stage: a gold "YOU WIN" with the amount and a
 * coin burst, or a quiet loss line. Shows while `result` is set.
 */
export function ResultPlate({ result }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (!result) return;
    if (result.win > 0) {
      setBurst((b) => b + 1);
      if (result.multiplier >= 10) sfx.bigWin();
      else sfx.win();
      voice.result(result);
    } else sfx.lose();
  }, [result]);
  return (
    <>
      <CoinBurst fire={burst} />
      {result && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          {result.win > 0 ? (
            <div className="ga-pop-in relative flex flex-col items-center">
              <div className="ga-rays absolute size-72 rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(255,215,120,.28)_10deg,transparent_20deg,transparent_30deg,rgba(255,215,120,.28)_40deg,transparent_50deg,transparent_60deg,rgba(255,215,120,.28)_70deg,transparent_80deg)] [mask-image:radial-gradient(circle,black_30%,transparent_70%)]" />
              <div className="ga-plate relative rounded-2xl px-8 py-3 text-center">
                <p className="ga-gold-text font-['Cinzel'] text-2xl font-black sm:text-3xl">You win</p>
                <p className="font-display text-3xl font-black tabular-nums text-white drop-shadow-[0_2px_0_rgba(0,0,0,.6)] sm:text-4xl">{formatINR(result.win)}</p>
                {result.multiplier ? <p className="text-xs font-bold text-amber-200/90">{fx(result.multiplier)}</p> : null}
              </div>
            </div>
          ) : (
            <div className="ga-pop-in rounded-2xl border border-white/10 bg-black/70 px-6 py-3 text-center backdrop-blur">
              <p className="font-['Cinzel'] text-xl font-black text-rose-200">{result.label ?? "No luck"}</p>
              <p className="text-xs text-white/70">Try again</p>
            </div>
          )}
        </div>
      )}
    </>
  );
}

/** Shows `value` for `ms`, then clears it (the result plate's timer). */
export function useFlash(ms = 2200) {
  const [value, setValue] = useState(null);
  const timer = useRef(0);
  const show = (next) => {
    clearTimeout(timer.current);
    setValue(next);
    timer.current = setTimeout(() => setValue(null), ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [value, show, () => setValue(null)];
}

// ---- Page frame ----

function MyGames({ game, describe }) {
  const { data: rows = [] } = useQuery({
    queryKey: ["arcade", game.key, "history"],
    queryFn: () => game.api.getHistory({ limit: 15 }),
    select: (res) => res?.data ?? [],
  });
  return (
    <section className="surface-panel p-4">
      <p className="mb-2 text-sm font-semibold">My bets</p>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No games yet.</p>
      ) : (
        <div className="space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row._id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded-md bg-secondary/40 px-3 py-1.5">
              <span className="truncate text-muted-foreground">{describe(row)}</span>
              <span className="tabular-nums">{formatINR(row.amount)}</span>
              <span className={cn("w-20 text-right font-semibold tabular-nums", row.payout > row.amount ? "text-success" : row.payout > 0 ? "text-amber-300" : "text-muted-foreground")}>
                {row.payout > 0 ? formatINR(row.payout) : "Lost"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * A full game page: the cabinet (stage and console together, sized to the
 * screen) with "how to play" and the player's bets beside it on wide
 * screens and below it on phones.
 */
export function GamePage({ game, cabinet, rules, describe, wide }) {
  return (
    <div className={cn("grid grid-cols-1 items-start gap-5", wide ? "2xl:grid-cols-[minmax(0,1fr)_320px]" : "xl:grid-cols-[minmax(0,1fr)_320px]")}>
      <div className="mx-auto w-full min-w-0 max-w-[1100px]">
        {cabinet}
        {game.config && !game.config.enabled && (
          <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{game.config.name} is closed right now.</p>
        )}
      </div>
      <aside className={cn("grid gap-4 sm:grid-cols-2", wide ? "2xl:grid-cols-1" : "xl:grid-cols-1")}>
        <section className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
          <p className="text-sm font-semibold text-foreground">How to play</p>
          {rules}
          {game.config && (
            <p>
              Return to player {Math.round(game.config.rtp * 100)}%. Bets ₹{game.config.min_bet} to ₹{game.config.max_bet.toLocaleString("en-IN")}, up to {formatINR(game.config.max_win)} a game.
            </p>
          )}
        </section>
        <MyGames game={game} describe={describe} />
      </aside>
    </div>
  );
}
