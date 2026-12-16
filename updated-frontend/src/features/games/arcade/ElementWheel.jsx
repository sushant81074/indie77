import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, Power } from "lucide-react";

import { useStepGame } from "@/features/games/arcade/use-step-game";
import { CoinBurst, sleep } from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

// Vortex and Twist: one wheel of three circles (inner, middle, outer) and
// a centre reel. The server calls the circles water, earth and fire and the
// two empty symbols wind and skull; each theme draws and names them its own way.
const RINGS = {
  water: { values: ["1.6X", "5.0X", "10.5X", "+7.5X"], r: [96, 126] },
  earth: { values: ["2.5X", "8.0X", "16.5X", "28.5X", "45.0X", "+21.0X"], r: [131, 161] },
  fire: { values: ["4.0X", "13.0X", "28.5X", "53.0X", "88.0X", "137.5X", "205.0X", "BONUS"], r: [166, 196] },
};
const KEY = { water: "w", earth: "e", fire: "f" };
const SYMBOLS = ["water", "earth", "fire", "wind", "skull"];
const ROW = 64;

const polar = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
};
const arc = (r, a0, a1) => {
  const [x0, y0] = polar(r, a0);
  const [x1, y1] = polar(r, a1);
  return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

/** Where a sector sits, as a share of the wheel from its centre (for the flying orb). */
const sectorOffset = (ring, index) => {
  const { values, r } = RINGS[ring];
  const step = 360 / values.length;
  const [x, y] = polar((r[0] + r[1]) / 2, index * step + step / 2);
  return [(x - 200) / 400, (y - 200) / 400];
};

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

// ---- One circle: sectors that sweep in and drain out ----
function Ring({ name, filled, theme, fresh, full }) {
  const { values, r } = RINGS[name];
  const n = values.length;
  const step = 360 / n;
  const mid = (r[0] + r[1]) / 2;
  const colour = theme.ring[name];
  const before = useRef(filled);
  const drainFrom = before.current;
  useEffect(() => {
    before.current = filled;
  }, [filled]);
  return (
    <g>
      <circle cx="200" cy="200" r={r[1] + 2} fill="none" stroke={theme.edge} strokeWidth="3.5" />
      <circle cx="200" cy="200" r={mid} fill="none" stroke={`url(#${theme.id}-band)`} strokeWidth={r[1] - r[0]} />
      <g filter={`url(#${theme.id}-glow)`}>
        {Array.from({ length: n }, (_, i) => {
          const on = i < filled;
          return (
            <path
              key={i}
              d={arc(mid, i * step + 1.4, (i + 1) * step - 1.4)}
              pathLength="1"
              fill="none"
              stroke={colour}
              strokeWidth={r[1] - r[0] - 5}
              strokeDasharray="1 1"
              strokeDashoffset={on ? 0 : 1}
              className={cn(fresh === i && "ew-flash", full && on && "ew-breathe")}
              style={{
                transition: "stroke-dashoffset .62s cubic-bezier(.3,.85,.3,1)",
                transitionDelay: on ? "0ms" : `${Math.max(0, drainFrom - 1 - i) * 70}ms`,
              }}
            />
          );
        })}
      </g>
      {/* A soft highlight along the top edge of each lit sector. */}
      {Array.from({ length: n }, (_, i) =>
        i < filled ? (
          <path key={`hl-${i}`} d={arc(r[1] - 5, i * step + 2.5, (i + 1) * step - 2.5)} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1.4" strokeLinecap="round" />
        ) : null,
      )}
      {Array.from({ length: n }, (_, i) => {
        if (i === 0) return null;
        const [x0, y0] = polar(r[0] + 4, i * step);
        const [x1, y1] = polar(r[1] - 4, i * step);
        return <line key={`t-${i}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke={theme.tick} strokeWidth="2" strokeLinecap="round" />;
      })}
      {values.map((v, i) => {
        const deg = i * step + step / 2;
        const [x, y] = polar(mid, deg);
        const rot = deg > 90 && deg < 270 ? deg - 180 : deg;
        return (
          <text
            key={v}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${rot} ${x} ${y})`}
            fill={i < filled ? theme.labelOn : theme.label}
            style={{ font: `800 ${v === "BONUS" ? 11.5 : 12.5}px Outfit, sans-serif`, letterSpacing: 0.5, transition: "fill .4s" }}
          >
            {v}
          </text>
        );
      })}
    </g>
  );
}

// ---- The centre reel ----
const randomRun = (count) => Array.from({ length: count }, () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);

function Reel({ symbol, spinning, Symbol, scale, onLanded }) {
  const stripRef = useRef(null);
  const blurRef = useRef(null);
  const [mode, setMode] = useState("rest");
  const [rest, setRest] = useState(["fire", "wind", "water"]);
  const [stop, setStop] = useState(null);
  const [landed, setLanded] = useState(true);
  const loop = useRef(randomRun(8));
  const landedRef = useRef(onLanded);
  landedRef.current = onLanded;

  useEffect(() => {
    if (spinning && !symbol) {
      loop.current = randomRun(8);
      setLanded(false);
      setMode("loop");
    }
  }, [spinning, symbol]);

  useEffect(() => {
    if (!symbol) return;
    const after = SYMBOLS[(SYMBOLS.indexOf(symbol) + 2) % SYMBOLS.length];
    setStop([...randomRun(10), symbol, after]);
    setMode("stop");
  }, [symbol]);

  useLayoutEffect(() => {
    if (mode !== "stop" || !stop || !stripRef.current) return undefined;
    const end = -(stop.length - 3) * ROW;
    const move = stripRef.current.animate([{ transform: "translateY(0)" }, { transform: `translateY(${end}px)` }], {
      duration: 1150,
      easing: "cubic-bezier(.18,.72,.28,1.08)",
      fill: "forwards",
    });
    blurRef.current?.animate([{ filter: "blur(3px)" }, { filter: "blur(1.5px)", offset: 0.55 }, { filter: "blur(0px)" }], { duration: 1150, easing: "ease-out", fill: "forwards" });
    move.onfinish = () => {
      setLanded(true);
      setRest(stop.slice(-3));
      landedRef.current?.();
    };
    return () => {
      move.onfinish = null;
    };
  }, [mode, stop]);

  const items = mode === "loop" ? [...loop.current, ...loop.current] : mode === "stop" && stop ? stop : rest;
  const centre = mode === "stop" && stop ? stop.length - 2 : 1;
  return (
    <div style={{ transform: `scale(${scale})` }}>
      <div className="relative w-[150px] overflow-hidden" style={{ height: ROW * 3, maskImage: "linear-gradient(180deg,transparent,black 26%,black 74%,transparent)" }}>
        <div ref={blurRef}>
          <div ref={stripRef} key={mode === "stop" ? `stop-${stop?.join()}` : mode} className={cn(mode === "loop" && "ew-loop")}>
            {items.map((kind, i) => {
              const big = landed && mode !== "loop" && i === centre;
              return (
                <div key={i} className="flex items-center justify-center" style={{ height: ROW }}>
                  <div
                    style={{
                      transform: `scale(${big ? 1.55 : 0.82})`,
                      transition: "transform .42s cubic-bezier(.34,1.56,.64,1), filter .42s",
                      filter: big ? "drop-shadow(0 0 14px rgba(255,255,255,.35))" : "saturate(.7) brightness(.8)",
                    }}
                  >
                    <Symbol kind={kind} size={56} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- The fire / purple bonus ----
const BONUS = [100, 200, 300, 400, 500];
function BonusWheel({ value, theme, onDone }) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const idx = BONUS.indexOf(value);
    const turns = 6;
    const t = setTimeout(() => setTurn(360 * turns + (360 - idx * 72)), 80);
    // A tick each time a segment passes the pointer, slowing with the wheel.
    const ticks = [];
    const crossings = turns * 5 + idx;
    for (let k = 1; k <= crossings; k += 1) {
      const p = k / crossings;
      ticks.push(setTimeout(sfx.wheelTick, 80 + (1 - Math.cbrt(1 - p)) * 3400));
    }
    const d = setTimeout(onDone, 4100);
    return () => [t, d, ...ticks].forEach(clearTimeout);
  }, [value, onDone]);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center rounded-[22px] bg-black/75 backdrop-blur-sm">
      <div className="ga-pop-in flex flex-col items-center">
        <p className="mb-3 font-display text-2xl font-black uppercase tracking-widest" style={{ color: theme.bonus.title, textShadow: `0 0 16px ${theme.bonus.glow}` }}>
          {theme.bonus.name}
        </p>
        <div className="relative size-60">
          <div className="absolute -top-3 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[11px] border-t-[20px] border-x-transparent drop-shadow-[0_2px_2px_rgba(0,0,0,.6)]" style={{ borderTopColor: theme.bonus.pointer }} />
          <div className="absolute inset-0 rounded-full" style={{ boxShadow: `0 0 40px ${theme.bonus.glow}` }} />
          <svg viewBox="0 0 200 200" className="h-full w-full" style={{ transform: `rotate(${turn}deg)`, transition: "transform 3.5s cubic-bezier(.12,.8,.2,1)" }}>
            {BONUS.map((v, i) => {
              const a0 = i * 72 - 36;
              const a1 = a0 + 72;
              const p = (r, a) => [100 + r * Math.cos(((a - 90) * Math.PI) / 180), 100 + r * Math.sin(((a - 90) * Math.PI) / 180)];
              const [x0, y0] = p(96, a0);
              const [x1, y1] = p(96, a1);
              const [tx, ty] = p(62, i * 72);
              return (
                <g key={v}>
                  <path d={`M100 100 L${x0} ${y0} A96 96 0 0 1 ${x1} ${y1} Z`} fill={theme.bonus.slices[i]} stroke={theme.bonus.pointer} strokeWidth="1.5" />
                  <text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" transform={`rotate(${i * 72} ${tx} ${ty})`} fill="#fff" style={{ font: "900 19px Outfit" }}>
                    x{v}
                  </text>
                </g>
              );
            })}
            <circle cx="100" cy="100" r="96" fill="none" stroke={theme.bonus.pointer} strokeWidth="3" />
            <circle cx="100" cy="100" r="22" fill="#111827" stroke={theme.bonus.pointer} strokeWidth="3" />
          </svg>
        </div>
      </div>
    </div>
  );
}

function RoundKnob({ onClick, disabled, active, theme, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "flex size-16 items-center justify-center rounded-full text-[11px] font-black uppercase leading-tight transition-transform active:scale-95 disabled:opacity-40",
        active ? theme.knobOn : theme.knob,
      )}
    >
      {children}
    </button>
  );
}

/** The whole game in one theme: `theme` (see VortexPage / TwistPage) sets every colour, symbol and name. */
export function ElementWheelGame({ game, theme }) {
  const step = useStepGame(game, (p) => p?.count ?? 0, { holdWallet: true });
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [symbol, setSymbol] = useState(null);
  const [rings, setRings] = useState({ w: 0, e: 0, f: 0 });
  const [fresh, setFresh] = useState(null);
  const [full, setFull] = useState(null);
  const [pop, setPop] = useState(null);
  const [flight, setFlight] = useState(null);
  const [shock, setShock] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [lastPart, setLastPart] = useState(null);
  const [bonus, setBonus] = useState(null);
  const [burst, setBurst] = useState(0);
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = auto;
  const landed = useRef(null);
  const wheelRef = useRef(null);
  const wheelWidth = useWidth(wheelRef);
  const { play } = step;
  const live = step.active;
  const bet = play?.base && live ? play.base : amount;
  const Symbol = theme.Symbol;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    if (play && live && !spinning) setRings({ w: play.w, e: play.e, f: play.f });
    if (play && !live) setRings({ w: 0, e: 0, f: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play?._id, play?.status]);

  const say = (text, tone = "good") => setPop({ text, tone, id: Date.now() });
  const reelLanded = useCallback(() => landed.current?.(), []);

  const spin = async () => {
    if (spinning || step.busy) return false;
    setSpinning(true);
    setSymbol(null);
    setPop(null);
    setFresh(null);
    sfx.lever();
    const whir = loops.whir();
    let data;
    let firstReply = null;
    if (!live) {
      const begun = await step.start({ amount });
      if (!begun) {
        whir.stop();
        setSpinning(false);
        return false;
      }
      try {
        const res = await game.api.act({ spin: true, step: 0 });
        data = res?.status ? res.data : null;
        if (data) step.setPlay(data);
        firstReply = res;
      } catch {
        data = null;
      }
    } else data = await step.act({ spin: true }, "spin");
    if (!data) {
      whir.stop();
      setSpinning(false);
      return false;
    }
    const last = data.spins.at(-1);
    const stopped = new Promise((resolve) => {
      landed.current = resolve;
    });
    setSymbol(last.symbol);
    await Promise.race([stopped, sleep(1600)]);
    whir.stop(0.12);
    sfx.reelStop();

    const ring = { water: "water", earth: "earth", fire: "fire" }[last.symbol];
    if (ring) {
      // An orb flies from the reel to the sector it fills.
      const k = KEY[ring];
      const index = Math.min(rings[k], RINGS[ring].values.length - 1);
      const [dx, dy] = sectorOffset(ring, index);
      setFlight({ kind: last.symbol, dx, dy, id: Date.now() });
      sfx.swoosh();
      await sleep(400);
      setFlight(null);
      setFresh({ ring, index });
      if (last.now) {
        // The circle fills completely, glows, then pays.
        setRings((r) => ({ ...r, [k]: RINGS[ring].values.length }));
        setFull(ring);
        sfx.bigWin();
        setBurst((b) => b + 1);
        if (last.bonus) {
          voice.call(theme.bonus.call, { pitch: 1.1 });
          await sleep(900);
          setLastPart(last.now);
          setBonus(last.bonus);
        } else {
          voice.call("Full circle!", { pitch: 1.08 });
          setLastPart(last.now);
          say(`Full circle +${last.now}x · ${formatINR(bet * last.now)}`);
          await sleep(1100);
          setFull(null);
          setRings({ w: data.w, e: data.e, f: data.f });
        }
      } else {
        theme.gain();
        setRings({ w: data.w, e: data.e, f: data.f });
        say(`+${last.bank}x`);
      }
    } else if (last.symbol === "skull") {
      sfx.thud();
      setShock((s) => s + 1);
      setShaking(true);
      setTimeout(() => setShaking(false), 480);
      setRings({ w: data.w, e: data.e, f: data.f });
      // The bank loses what the stepped-back sectors had added.
      say(last.bank < 0 ? `${theme.skullText} · −${formatINR(-last.bank * bet)}` : theme.skullText, "bad");
    } else {
      sfx.swoosh();
      say(theme.windText, "dim");
    }
    // The wallet (with anything paid this spin) only now that it is shown.
    game.settled(firstReply ?? step.reply());
    setSpinning(false);
    return true;
  };

  const cashOut = async () => {
    if (!live || spinning) return;
    setAuto(false);
    const data = await step.collect();
    if (data) {
      if (data.bank > 0) {
        sfx.register();
        voice.cashOut();
        setBurst((b) => b + 1);
      }
      setRings({ w: 0, e: 0, f: 0 });
      setLastPart(null);
      say(`Cashed out ${formatINR(data.bank * data.base)}`);
    }
  };

  const bonusDone = useCallback(() => {
    setBonus((value) => {
      if (value) {
        sfx.bigWin();
        voice.result({ win: 1, multiplier: value });
        setBurst((b) => b + 1);
        setPop({ text: `Bonus x${value}`, tone: "good", id: Date.now() });
      }
      return null;
    });
    setFull(null);
    setRings((r) => ({ ...r, f: 0 }));
  }, []);

  useEffect(() => {
    if (!auto || spinning || bonus) return undefined;
    const t = setTimeout(async () => {
      if (!autoRef.current) return;
      if (!(await spin())) setAuto(false);
    }, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, spinning, bonus]);

  const nudge = (dir) => {
    sfx.click();
    setAmount((a) => {
      const by = dir > 0 ? (a >= 100 ? 50 : a >= 10 ? 10 : 1) : a > 100 ? 50 : a > 10 ? 10 : 1;
      return Math.min(game.config?.max_bet ?? a + by, Math.max(game.config?.min_bet ?? 1, a + dir * by));
    });
  };
  const Logo = theme.Logo;
  const reelScale = wheelWidth ? Math.min(1, (wheelWidth * 0.43) / (ROW * 3)) : 0.8;

  return (
    <section className={cn("relative overflow-hidden rounded-[22px] border shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]", theme.cabinet)}>
      {theme.backdrop}
      <header className="relative flex items-center justify-between gap-3 border-b px-3 py-2 sm:px-4" style={{ borderColor: theme.rule }}>
        <Logo />
        <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: theme.chipBg, color: theme.chipText }}>
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </span>
      </header>
      <div className="relative grid grid-cols-1 items-center gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-6 lg:p-5">
        {/* The wheel */}
        <div
          ref={wheelRef}
          className={cn("relative mx-auto aspect-square w-[min(calc(100vw-56px),calc(100dvh-250px),470px)] min-w-[240px]", shaking && "ga-shake")}
        >
          <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full drop-shadow-[0_22px_30px_rgba(0,0,0,.6)]">
            <defs>
              <linearGradient id={`${theme.id}-band`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={theme.band[0]} />
                <stop offset="1" stopColor={theme.band[1]} />
              </linearGradient>
              <radialGradient id={`${theme.id}-core`} cx="0.5" cy="0.45" r="0.55">
                <stop offset="0" stopColor={theme.core[0]} />
                <stop offset="1" stopColor={theme.core[1]} />
              </radialGradient>
              <filter id={`${theme.id}-glow`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <clipPath id={`${theme.id}-coreclip`}>
                <circle cx="200" cy="200" r="90" />
              </clipPath>
              {theme.defs}
            </defs>
            <circle cx="200" cy="200" r="199" fill={theme.plate} stroke={theme.rim} strokeWidth="2" />
            <Ring name="fire" filled={rings.f} theme={theme} fresh={fresh?.ring === "fire" ? fresh.index : null} full={full === "fire"} />
            <Ring name="earth" filled={rings.e} theme={theme} fresh={fresh?.ring === "earth" ? fresh.index : null} full={full === "earth"} />
            <Ring name="water" filled={rings.w} theme={theme} fresh={fresh?.ring === "water" ? fresh.index : null} full={full === "water"} />
            <circle cx="200" cy="200" r="91" fill={`url(#${theme.id}-core)`} stroke={theme.coreStroke} strokeWidth="3" />
            {/* The swirl in the core: slow at rest, racing while the reel spins. */}
            <g clipPath={`url(#${theme.id}-coreclip)`}>
              <g className="ew-swirl" opacity={0.5}>
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <path key={a} d="M200 200 C 215 170, 255 165, 280 190" fill="none" stroke={theme.swirl} strokeWidth="9" strokeLinecap="round" opacity=".22" transform={`rotate(${a} 200 200)`} />
                ))}
              </g>
              <g className="ew-swirl-fast" style={{ opacity: spinning ? 0.9 : 0, transition: "opacity .4s" }}>
                {[0, 90, 180, 270].map((a) => (
                  <path key={a} d="M200 200 C 220 160, 270 160, 292 200" fill="none" stroke={theme.swirl} strokeWidth="6" strokeLinecap="round" opacity=".35" transform={`rotate(${a} 200 200)`} />
                ))}
              </g>
            </g>
          </svg>
          {/* The circles' badges at the top of the wheel. */}
          {[
            ["fire", 181],
            ["earth", 146],
            ["water", 111],
          ].map(([k, r]) => (
            <div key={k} className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,.5)]" style={{ top: `${((200 - r) / 400) * 100}%` }}>
              <Symbol kind={k} size={Math.max(18, wheelWidth * 0.058)} />
            </div>
          ))}
          <div className="absolute inset-0 flex items-center justify-center">
            <Reel symbol={symbol} spinning={spinning} Symbol={Symbol} scale={reelScale} onLanded={reelLanded} />
          </div>
          {flight && (
            <div
              key={flight.id}
              className="ew-fly pointer-events-none absolute left-1/2 top-1/2 z-10"
              style={{ "--tx": `${flight.dx * wheelWidth}px`, "--ty": `${flight.dy * wheelWidth}px` }}
            >
              <Symbol kind={flight.kind} size={Math.max(40, wheelWidth * 0.16)} />
            </div>
          )}
          {shock > 0 && <div key={`shock-${shock}`} className="ew-shock pointer-events-none absolute left-1/2 top-1/2 aspect-square w-1/2 rounded-full border-[6px] border-rose-500/80 shadow-[0_0_40px_rgba(244,63,94,.6)]" />}
          {pop && (
            <p
              key={pop.id}
              className={cn(
                "ew-rise pointer-events-none absolute left-1/2 top-[17%] z-20 whitespace-nowrap rounded-full px-3 py-1 font-display text-sm font-black shadow-lg",
                pop.tone === "good" ? theme.popGood : pop.tone === "bad" ? "bg-rose-600 text-white" : "bg-black/60 text-white/85",
              )}
            >
              {pop.text}
            </p>
          )}
          <CoinBurst fire={burst} />
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-center">
            <p className="text-[11px] font-semibold" style={{ color: theme.muted }}>
              Bet amount
            </p>
            <div className="mt-1 flex items-center gap-2">
              <button type="button" disabled={live || spinning} onClick={() => nudge(-1)} className={cn("flex size-9 items-center justify-center rounded-full disabled:opacity-40", theme.knob)} aria-label="Lower bet">
                <Minus className="size-4" />
              </button>
              <span className="min-w-24 rounded-full px-3 py-1.5 text-center font-display text-lg font-black tabular-nums text-white" style={{ background: theme.chipBg }}>
                {bet.toFixed(2)}
              </span>
              <button type="button" disabled={live || spinning} onClick={() => nudge(1)} className={cn("flex size-9 items-center justify-center rounded-full disabled:opacity-40", theme.knob)} aria-label="Raise bet">
                <Plus className="size-4" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RoundKnob onClick={cashOut} disabled={!live || spinning || Boolean(step.busy)} theme={theme} label="Cash out">
              Cash
              <br />
              out
            </RoundKnob>
            <button
              type="button"
              onClick={spin}
              disabled={spinning || Boolean(step.busy) || !game.config?.enabled || Boolean(bonus)}
              className={cn("relative flex size-24 items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-60", theme.button)}
              aria-label="Spin"
            >
              <span className={cn("pointer-events-none absolute inset-1 rounded-full border-2 border-dashed border-white/25", spinning && "animate-spin")} />
              <svg viewBox="0 0 40 40" className={cn("size-14 transition-transform duration-700", spinning && "rotate-[720deg]")} aria-hidden="true">
                <path d="M20 20 m0 -3 a3 3 0 1 1 -3 3 a6 6 0 0 1 6 -6 a9 9 0 0 1 9 9 a12 12 0 0 1 -12 12 a15 15 0 0 1 -15 -15" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            </button>
            <RoundKnob onClick={() => setAuto((a) => !a)} active={auto} theme={theme} label="Autoplay">
              <Power className="size-6" />
            </RoundKnob>
          </div>
          <div className="grid w-full max-w-[260px] grid-cols-2 gap-2 text-center">
            <div className="rounded-xl px-2 py-1.5" style={{ background: theme.chipBg }}>
              <p className="text-[11px] font-semibold" style={{ color: theme.muted }}>
                Payout
              </p>
              <p className="font-display text-lg font-black tabular-nums text-white">{live ? (play.bank * play.base).toFixed(2) : "0.00"}</p>
            </div>
            <div className="rounded-xl px-2 py-1.5" style={{ background: theme.chipBg }}>
              <p className="text-[11px] font-semibold" style={{ color: theme.muted }}>
                Part payout
              </p>
              <p className="font-display text-lg font-black tabular-nums text-white">{lastPart ? (lastPart * bet).toFixed(2) : "-"}</p>
            </div>
          </div>
          <p className="text-center text-[10px]" style={{ color: theme.muted }}>
            {live ? `Spin ${play.count} · each spin ${formatINR(bet)}` : "Each spin is a bet"}
          </p>
        </div>
      </div>
      {bonus && <BonusWheel value={bonus} theme={theme} onDone={bonusDone} />}
    </section>
  );
}
