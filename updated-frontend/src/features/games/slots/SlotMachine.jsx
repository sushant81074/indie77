import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";

import { useArcade } from "@/features/games/arcade/shared";
import { Cabinet, GamePage, Logo, fx, sleep } from "@/features/games/art/kit";
import { BigWin } from "@/features/games/slots/BigWin";
import { Particles } from "@/features/games/slots/particles";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { FeatureBanner } from "@/features/games/slots/FeatureBanner";
import { HoldAndWin } from "@/features/games/slots/HoldAndWin";
import { Paytable } from "@/features/games/slots/Paytable";
import { SlotHud } from "@/features/games/slots/SlotHud";
import { SlotIntro } from "@/features/games/slots/SlotIntro";
import { SlotSettings } from "@/features/games/slots/SlotSettings";
import { WheelOverlay } from "@/features/games/slots/PrizeWheel";
import { SYMBOLS, SlotDefs } from "@/features/games/slots/symbols";
import { SLOT_THEMES, shortINR } from "@/features/games/slots/themes";
import { slotPack, symbolStyle } from "@/features/games/slots/slot-assets";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

import "@/features/games/slots/slots.css";

const BIG_WIN = 10;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const windowOf = (strip, stop, rows) => Array.from({ length: rows }, (_, row) => strip[(stop + row) % strip.length]);

/** Counts up to `target` over `ms` whenever it changes. */
function useCountUp(target, ms = 700) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const begin = target < from.current ? 0 : from.current;
    let frame;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / ms);
      setValue(begin + (target - begin) * (1 - (1 - k) ** 3));
      if (k < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return value;
}

/** The machine's V2 texture pack, for the cells below. */
const PackContext = createContext(null);

/** One symbol in its cell: the pack's texture, or the SVG art (always for coins showing a value). */
function Cell({ art, id, label, tag, className, style }) {
  const pack = useContext(PackContext);
  const texture = label == null && tag == null ? symbolStyle(pack, id) : null;
  if (texture) {
    return <div className={cn("relative bg-no-repeat", className)} style={{ width: "var(--cell)", height: "var(--cell)", ...texture, ...style }} />;
  }
  const Art = art[id];
  return (
    <div className={cn("relative flex items-center justify-center p-[7%]", className)} style={{ width: "var(--cell)", height: "var(--cell)", ...style }}>
      {Art ? <Art label={label} tag={tag} /> : null}
    </div>
  );
}

/**
 * The pack's backdrop (`bg_main`, and `bg_bonus` while free spins or Hold & Win run), each in
 * landscape and, if the pack has one, portrait (`<key>_portrait`). The two crossfade.
 */
function Backdrop({ textures, bonus }) {
  const layer = (key, on) => {
    const port = textures[`${key}_portrait`];
    const land = textures[key] ?? port;
    if (!land) return null;
    const both = port && port !== land;
    return (
      <div key={key} className="pointer-events-none absolute inset-0 transition-opacity duration-700" style={{ opacity: on ? 1 : 0 }}>
        <div className={cn("absolute inset-0 bg-cover bg-center", both && "portrait:hidden")} style={{ backgroundImage: `url(${land})` }} />
        {both && <div className="absolute inset-0 hidden bg-cover bg-center portrait:block" style={{ backgroundImage: `url(${port})` }} />}
      </div>
    );
  };
  const hasBonus = Boolean(textures.bg_bonus || textures.bg_bonus_portrait);
  return (
    <>
      {layer("bg_main", !(bonus && hasBonus))}
      {layer("bg_bonus", bonus && hasBonus)}
    </>
  );
}

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * A reel, moved by GSAP: on "spin" it pulls back, speeds up with a vertical
 * motion blur and loops (faster while `hot`, the anticipation reel); on "stop"
 * it lands on its column with a heavy overshoot and spring-back; "idle" rests.
 */
function Reel({ strip, column, state, art, cellProps, hot, turbo }) {
  const rows = column.length;
  const loop = useMemo(() => {
    const at = Math.floor(Math.random() * strip.length);
    return Array.from({ length: 10 }, (_, i) => strip[(at + i) % strip.length]);
  }, [strip]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const around = useMemo(() => Array.from({ length: 1 + Math.max(4, rows) }, () => pick(strip)), [strip, column]);
  const blurId = `slot-vblur-${useId().replace(/:/g, "")}`;
  const stripRef = useRef(null);
  const blurRef = useRef(null);
  const loopRef = useRef(null);
  const blur = useRef({ v: 0 });
  const setBlur = () => blurRef.current?.setAttribute("stdDeviation", `0 ${blur.current.v.toFixed(2)}`);
  const length = rows + around.length; // cells in the landing strip
  const cellPct = 100 / length;

  useLayoutEffect(() => {
    const el = stripRef.current;
    if (!el) return undefined;
    const still = reduceMotion();
    if (state === "spin") {
      const speed = turbo ? 0.2 : 0.28; // seconds per 10 cells
      const tl = gsap.timeline();
      gsap.set(el, { yPercent: -50 });
      if (!still) {
        tl.to(el, { yPercent: -50 - 1.4, duration: turbo ? 0.08 : 0.15, ease: "power1.out" }) // pull-back
          .to(el, { yPercent: 0, duration: turbo ? 0.16 : 0.3, ease: "power2.in" })
          .to(blur.current, { v: 7, duration: turbo ? 0.16 : 0.3, ease: "power1.in", onUpdate: setBlur }, "<");
      }
      tl.add(() => {
        loopRef.current = gsap.fromTo(el, { yPercent: -50 }, { yPercent: 0, duration: speed, ease: "none", repeat: -1 });
      });
      return () => {
        tl.kill();
        loopRef.current?.kill();
        loopRef.current = null;
      };
    }
    if (state === "stop") {
      const rest = -cellPct;
      const tl = gsap.timeline();
      if (still) gsap.set(el, { yPercent: rest });
      else {
        tl.fromTo(el, { yPercent: -5 * cellPct }, { yPercent: rest + 0.2 * cellPct, duration: turbo ? 0.12 : 0.2, ease: "power1.in" }) // arrive at speed, overshoot
          .to(blur.current, { v: 0, duration: turbo ? 0.12 : 0.2, ease: "power2.out", onUpdate: setBlur }, "<")
          .to(el, { yPercent: rest, duration: turbo ? 0.18 : 0.28, ease: "back.out(3)" }); // spring back
      }
      return () => tl.kill();
    }
    blur.current.v = 0;
    setBlur();
    gsap.set(el, { yPercent: -cellPct });
    return undefined;
  }, [state, turbo, cellPct]);

  // Anticipation: the reel spins faster while it may still land the feature.
  useEffect(() => {
    if (state !== "spin") return;
    if (loopRef.current) loopRef.current.timeScale(hot ? 1.7 : 1);
    gsap.to(blur.current, { v: hot ? 10 : 7, duration: 0.25, onUpdate: setBlur });
  }, [hot, state]);

  return (
    <div className={cn("relative overflow-hidden", hot && "slot-hot")} style={{ width: "var(--cell)", height: `calc(var(--cell) * ${rows})` }}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id={blurId} x="0" y="-10%" width="100%" height="120%">
          <feGaussianBlur ref={blurRef} stdDeviation="0 0" />
        </filter>
      </svg>
      {state === "spin" ? (
        <div ref={stripRef} key="spin" className="will-change-transform" style={{ filter: `url(#${blurId})` }}>
          {[...loop, ...loop].map((id, i) => (
            <Cell key={i} art={art} id={id} />
          ))}
        </div>
      ) : (
        <div ref={stripRef} key="land" style={state === "stop" ? { filter: `url(#${blurId})` } : undefined}>
          <Cell art={art} id={around[0]} />
          {column.map((id, row) => (
            <Cell key={row} art={art} id={id} {...cellProps(row, id)} />
          ))}
          {around.slice(1).map((id, i) => (
            <Cell key={`f${i}`} art={art} id={id} />
          ))}
        </div>
      )}
      {hot && <div className="slot-hot-glow pointer-events-none absolute inset-0" />}
    </div>
  );
}

/** Neon Sevens' fourth reel: the spin's multiplier. */
function MultiplierReel({ values, state, value, lit }) {
  const loop = useMemo(() => Array.from({ length: 8 }, (_, i) => values[i % values.length]), [values]);
  const chip = (m, key, active) => (
    <div key={key} className="flex items-center justify-center" style={{ width: "calc(var(--cell) * 0.62)", height: "var(--cell)" }}>
      <span
        className={cn(
          "flex aspect-square w-[82%] items-center justify-center rounded-full border-2 font-['Lilita_One'] leading-none transition-all",
          active ? "border-white bg-gradient-to-b from-amber-200 to-orange-500 text-amber-950 shadow-[0_0_22px_rgba(251,191,36,.9)]" : "border-fuchsia-300/40 bg-black/40 text-fuchsia-100/70",
        )}
        style={{ fontSize: "calc(var(--cell) * 0.24)" }}
      >
        x{m}
      </span>
    </div>
  );
  const others = values.filter((m) => m !== value);
  return (
    <div className="relative overflow-hidden" style={{ width: "calc(var(--cell) * 0.62)", height: "calc(var(--cell) * 3)" }}>
      {state === "spin" ? (
        <div className="slot-roll">{[...loop, ...loop].map((m, i) => chip(m, i, false))}</div>
      ) : (
        <div className={state === "stop" ? "slot-land" : "slot-rest"}>
          {[others[0] ?? value, others.at(-1) ?? value, value, others[0] ?? value, others.at(-1) ?? value, value, others[0] ?? value, value].map((m, i) => chip(m, i, i === 2 && lit))}
        </div>
      )}
    </div>
  );
}

/** The three boosters above a Hold & Win machine; one (or a mix) lights for the feature. */
function Boosters({ list, lit }) {
  return (
    <div className="mx-auto mt-2 flex max-w-md items-stretch justify-center gap-2 px-3">
      {list.map((mode) => {
        const look = mode;
        const on = lit.has(mode.key);
        return (
          <div
            key={mode.key}
            className={cn("flex min-w-0 flex-1 flex-col items-center rounded-xl border px-2 py-1 text-center transition-all duration-300", on ? "slot-lamp scale-105 bg-black/55" : "bg-black/30 opacity-75")}
            style={{ borderColor: look.color, boxShadow: on ? `0 0 22px ${look.color}` : "none" }}
          >
            <span className="w-full truncate text-[10px] font-black uppercase tracking-wide sm:text-[11px] sm:tracking-wider" style={{ color: look.color }}>
              {mode.name.split(" ")[0]}
              <span className="hidden sm:inline"> {mode.name.split(" ").slice(1).join(" ")}</span>
            </span>
            <span className="w-full truncate text-[10px] font-semibold text-white/80">{look.note}</span>
          </div>
        );
      })}
    </div>
  );
}

const JACKPOT_LOOK = { mini: "#c084fc", minor: "#4ade80", major: "#fb7185", grand: "#fbbf24" };

/** The fixed jackpots above a machine (`list`: [{ tag, value }], biggest first), in ₹ for the bet in play. */
function Jackpots({ list, amount }) {
  return (
    <div className="mx-auto mt-2 grid max-w-md gap-1.5 px-3" style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
      {list.map((jackpot) => (
        <div key={jackpot.tag} className="min-w-0 rounded-xl border bg-black/45 px-1 py-1 text-center" style={{ borderColor: JACKPOT_LOOK[jackpot.tag], boxShadow: `inset 0 0 12px ${JACKPOT_LOOK[jackpot.tag]}33` }}>
          <p className="truncate text-[9px] font-black uppercase tracking-wider sm:text-[10px]" style={{ color: JACKPOT_LOOK[jackpot.tag] }}>
            {jackpot.tag}
          </p>
          <p className="truncate font-display text-[11px] font-black tabular-nums text-white sm:text-sm">₹{shortINR(jackpot.value * amount)}</p>
        </div>
      ))}
    </div>
  );
}

const describeRow = (row) => {
  const r = row.result ?? {};
  if (r.free) return `${r.bought ? "Bought " : ""}free spins · ${r.free.spins.length} spins`;
  if (r.feature && r.bought) return `Bought Hold & Win · ${r.feature.coins} coins`;
  if (r.feature) return `Hold & Win · ${r.feature.coins} coins${r.feature.collectors ? ` · ${r.feature.collectors} collector${r.feature.collectors > 1 ? "s" : ""}` : ""}${r.feature.full ? " · full screen" : ""}`;
  if (r.wheel) return r.wheel.tag ? `${r.wheel.tag[0].toUpperCase()}${r.wheel.tag.slice(1)} jackpot` : "Prize wheel";
  if (r.respin && r.wins?.length) return `Respin · ${r.wins.length} line${r.wins.length > 1 ? "s" : ""}`;
  if (r.wins?.length) return `${r.wins.length} line${r.wins.length > 1 ? "s" : ""}${r.reel_multiplier > 1 ? ` · x${r.reel_multiplier}` : ""}`;
  return "No win";
};

export function SlotMachine({ gameKey }) {
  const theme = SLOT_THEMES[gameKey];
  const art = SYMBOLS[gameKey];
  const pack = useMemo(() => slotPack(gameKey), [gameKey]);
  const game = useArcade(gameKey);
  const instant = useInstant(game);
  const info = game.config?.info;
  const N = info?.reels.length ?? 0;
  const rows = info?.rows ?? 3;

  const [amount, setAmount] = useState(10);
  const [grid, setGrid] = useState(null);
  const [reels, setReels] = useState([]); // "idle" | "spin" | "stop" per reel
  const [extra, setExtra] = useState({ state: "idle", value: 1 }); // the multiplier reel
  const [hot, setHot] = useState(false);
  const [data, setData] = useState(null); // the spin being shown
  const [coins, setCoins] = useState({}); // cell -> { value (x bet), tag } on the screen
  const [shown, setShown] = useState(0); // how much of the win is on show (x bet)
  const [lineAt, setLineAt] = useState(-1); // which winning line is lit (-1: all)
  const [feature, setFeature] = useState(null); // "wheel" | "storm" | "respin" | "hold" | "free" | "freeTotal"
  const [hold, setHold] = useState(null); // Hold & Win in play: respins left, collected so far
  const [view, setView] = useState(null); // what is lit: { wins, factor, cells }
  const [free, setFree] = useState(null); // free spins in play: { at, of, won, multiplier }
  const [strips, setStrips] = useState(null); // the free spins' own strips while they run
  const [flipped, setFlipped] = useState(null); // cells a mystery symbol just turned over
  const [buying, setBuying] = useState(false); // the buy dialog
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(0);
  const [turbo, setTurbo] = useState(false);
  const [help, setHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  // The loader and splash, once per visit to the machine (Settings can replay them).
  const [intro, setIntro] = useState(() => {
    try {
      return !sessionStorage.getItem(`slot-intro:${gameKey}`);
    } catch {
      return true;
    }
  });
  const closeIntro = () => {
    setIntro(false);
    try {
      sessionStorage.setItem(`slot-intro:${gameKey}`, "1");
    } catch {
      // Shown again next time.
    }
  };
  const [bigWin, setBigWin] = useState(null); // { amount, multiplier } while the big-win show runs
  const bigDone = useRef(null);

  // The latest values for the spin loop (it outlives a render).
  const live = useRef({});
  live.current = { amount, turbo, info, enabled: game.config?.enabled };
  const alive = useRef(true);
  const running = useRef(false);
  const autoLeft = useRef(0);
  const pending = useRef(false);
  const featureDone = useRef(null);
  const shownRef = useRef(instant.shown);
  shownRef.current = instant.shown;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      autoLeft.current = 0;
      // Left mid-spin: the wallet still owes the win its reveal.
      if (pending.current) shownRef.current();
    };
  }, []);

  // A first screen, and a bet within the machine's limits.
  useEffect(() => {
    if (!info || grid) return;
    setGrid(info.reels.map((strip) => windowOf(strip, Math.floor(Math.random() * strip.length), info.rows)));
    setReels(info.reels.map(() => "idle"));
  }, [info, grid]);
  const limits = useMemo(() => {
    if (!game.config || !info) return game.config;
    return { ...game.config, max_bet: Math.max(game.config.min_bet, Math.min(game.config.max_bet, Math.floor(game.config.max_win / info.max_multiplier))) };
  }, [game.config, info]);
  useEffect(() => {
    if (limits) setAmount((a) => Math.min(limits.max_bet, Math.max(a, limits.min_bet)));
  }, [limits]);

  // With several winning lines, each is lit in turn once the spin has been shown.
  const wins = view?.wins ?? [];
  useEffect(() => {
    if (busy || wins.length < 2) return undefined;
    const timer = setInterval(() => setLineAt((at) => (at + 1 >= wins.length ? -1 : at + 1)), 1300);
    return () => clearInterval(timer);
  }, [busy, wins.length]);

  const trigger = info?.scatter ?? info?.coin ?? null;

  const spin = async ({ buy = false } = {}) => {
    const { info: machine, enabled } = live.current;
    if (running.current || !machine || !enabled) return false;
    running.current = true;
    setBusy(true);
    setData(null);
    setView(null);
    setShown(0);
    setLineAt(-1);
    setCoins({});
    setHot(false);
    setFlipped(null);
    const fast = () => live.current.turbo;
    const stake = live.current.amount;
    const count = machine.reels.length;
    const reelStyle = machine.multiplier_reel ? machine.multiplier_style : null;
    const sound = { whir: null };
    const done = (ok) => {
      sound.whir?.stop?.(0.2);
      running.current = false;
      if (alive.current) {
        setBusy(false);
        setFree(null);
        setStrips(null);
      }
      return ok;
    };
    const startRoll = () => {
      setFlipped(null);
      setReels(Array(count).fill("spin"));
      sound.whir = loops.whir();
    };
    // Stops the reels left to right on `target`; with the feature one symbol away, the rest take longer.
    const stopOn = async (target, watch) => {
      let seen = 0;
      let missed = false;
      let waiting = false;
      const everyReel = Boolean(machine.coin?.every_reel) && !machine.scatter;
      const near = trigger ? (trigger.need <= 3 ? trigger.need - 1 : trigger.need - 2) : Infinity;
      for (let r = 0; r < count; r += 1) {
        await sleep(waiting ? (fast() ? 380 : 1050) : fast() ? 70 : 250);
        if (!alive.current) return false;
        setGrid((g) => g.map((column, i) => (i === r ? target[r] : column)));
        setReels((state) => state.map((v, i) => (i === r ? "stop" : v)));
        sfx.reelStop();
        if (watch && trigger) {
          const landed = target[r].filter((id) => id === trigger.id).length;
          if (landed) sfx.gem();
          seen += landed;
          missed = missed || landed === 0;
          // A coin on every reel so far, one reel to go; or one symbol short of the count.
          waiting = everyReel ? !missed && r === count - 2 : seen >= near && seen < trigger.need && r < count - 1;
          setHot(waiting);
        }
      }
      setHot(false);
      sound.whir?.stop?.(0.2);
      return true;
    };
    const rest = async () => {
      await sleep(fast() ? 240 : 460);
      if (alive.current) setReels(Array(count).fill("idle"));
    };
    // Mystery symbols turn over together.
    const turnOver = async (screen) => {
      if (!screen.shown || !alive.current) return;
      await sleep(fast() ? 180 : 500);
      const cells = new Set();
      screen.grid.forEach((column, r) => column.forEach((id, row) => id === machine.mystery.id && cells.add(`${r}:${row}`)));
      sfx.gem();
      setGrid(screen.shown);
      setFlipped(cells);
      await sleep(fast() ? 260 : 650);
    };
    // A feature's own screen; resolves when it has played out.
    const play = async (kind) => {
      await sleep(fast() ? 250 : 600);
      if (!alive.current) return false;
      await new Promise((resolve) => {
        featureDone.current = resolve;
        setFeature(kind);
      });
      if (alive.current) setFeature(null);
      return alive.current;
    };

    startRoll();
    if (reelStyle === "reel") setExtra((e) => ({ ...e, state: "spin" }));
    sfx.lever();
    const started = performance.now();
    const spun = await instant.play(buy ? { amount: stake, buy: true } : { amount: stake });
    if (!alive.current) return done(false);
    if (!spun) {
      setReels(Array(count).fill("idle"));
      setExtra((e) => ({ ...e, state: "idle" }));
      return done(false);
    }
    pending.current = true;
    setCoins(Object.fromEntries((spun.coins ?? []).map((c) => [c.cell, c])));
    await sleep(Math.max(0, (fast() ? 260 : 720) - (performance.now() - started)));
    if (!(await stopOn(spun.respin ? spun.respin.before : spun.grid, true))) return done(false);
    if (reelStyle === "reel") {
      await sleep(fast() ? 90 : 320);
      setExtra({ state: "stop", value: spun.reel_multiplier });
      sfx.reelStop();
    }
    await rest();
    if (!alive.current) return done(false);
    setExtra((e) => ({ ...e, state: "idle" }));
    // Two reels full of one symbol and no win: the third spins once more.
    if (spun.respin) {
      const k = spun.respin.reel;
      sfx.gem();
      if (!(await play("respin"))) return done(false);
      // The full reels stay lit while the third one spins.
      setView({ wins: [], factor: 1, cells: Array.from({ length: count * machine.rows }, (_, cell) => cell).filter((cell) => Math.floor(cell / machine.rows) !== k) });
      setReels((state) => state.map((v, i) => (i === k ? "spin" : v)));
      setHot(true);
      sound.whir = loops.whir();
      await sleep(fast() ? 650 : 1500);
      if (!alive.current) return done(false);
      setGrid((g) => g.map((column, i) => (i === k ? spun.grid[k] : column)));
      setReels((state) => state.map((v, i) => (i === k ? "stop" : v)));
      setHot(false);
      sound.whir?.stop?.(0.2);
      sfx.reelStop();
      await rest();
      if (!alive.current) return done(false);
      setView(null);
    }
    await turnOver(spun);
    if (!alive.current) return done(false);

    // Line wins (the storm wheel, when it strikes, multiplies them first).
    setData(spun);
    let total = 0;
    if (spun.line_win > 0) {
      const struck = reelStyle === "wheel" && spun.reel_multiplier > 1;
      if (struck) {
        setView({ wins: spun.wins, factor: 1 });
        setShown(spun.line_win / spun.reel_multiplier);
        sfx.coin();
        if (!(await play("storm"))) return done(false);
      }
      total = spun.line_win;
      setView({ wins: spun.wins, factor: spun.reel_multiplier ?? 1 });
      setShown(total);
      if (!spun.wheel && !spun.free && !spun.feature && spun.multiplier < BIG_WIN) sfx.win();
      else sfx.coin();
      await sleep(fast() ? 420 : 1000);
    }
    // Scatters: a prize (paid at once, or from the wheel), then free spins.
    if (spun.wheel) {
      setView({ wins: [], factor: 1, cells: spun.wheel.cells });
      if (machine.scatter?.style === "pay") {
        sfx.gem();
        await sleep(fast() ? 350 : 900);
      } else if (!(await play("wheel"))) return done(false);
      total += spun.wheel.prize;
      setShown(total);
      if (machine.scatter?.style === "pay") {
        sfx.win();
        await sleep(fast() ? 400 : 1000);
      }
    }
    if (spun.free) {
      setView({ wins: [], factor: 1, cells: spun.scatter_cells });
      sfx.gem();
      if (!(await play("free"))) return done(false);
      setStrips(machine.free_reels ?? machine.reels);
      setCoins({});
      let won = 0;
      const spins = spun.free.spins;
      for (let i = 0; i < spins.length; i += 1) {
        setFree({ at: i + 1, of: spins.length, won, multiplier: spun.free.multiplier });
        setView(null);
        setLineAt(-1);
        startRoll();
        await sleep(fast() ? 200 : 480);
        if (!(await stopOn(spins[i].grid, false))) return done(false);
        await rest();
        await turnOver(spins[i]);
        if (!alive.current) return done(false);
        if (spins[i].line_win > 0) {
          won += spins[i].line_win;
          setView({ wins: spins[i].wins, factor: spun.free.multiplier });
          setFree({ at: i + 1, of: spins.length, won, multiplier: spun.free.multiplier });
          setShown(total + won);
          sfx.win();
          await sleep(fast() ? 450 : 1050);
        } else await sleep(fast() ? 120 : 320);
      }
      total += won;
      setView(null);
      if (!(await play("freeTotal"))) return done(false);
      setFree(null);
      setShown(total);
    }
    if (spun.feature) {
      if (!(await play("hold"))) return done(false);
      total += spun.feature.total;
      setShown(total);
    }
    if (!alive.current) return done(false);
    // A bought feature is counted against the bet, like any spin.
    const bets = spun.bought ? spun.bets : spun.multiplier;
    pending.current = false;
    instant.shown();
    // Big, mega and epic wins get their own show, and the next spin waits for it.
    if (bets >= BIG_WIN && alive.current) {
      await new Promise((resolve) => {
        bigDone.current = resolve;
        setBigWin({ amount: spun.payout, multiplier: bets });
      });
    } else await sleep(bets > 0 ? (fast() ? 250 : 500) : fast() ? 60 : 160);
    return done(true);
  };

  const startAuto = async (spins) => {
    if (running.current) return;
    autoLeft.current = spins;
    setAuto(spins);
    while (autoLeft.current > 0 && alive.current) {
      const ok = await spin();
      if (!ok) break;
      autoLeft.current -= 1;
      if (alive.current) setAuto(autoLeft.current);
    }
    autoLeft.current = 0;
    if (alive.current) setAuto(0);
  };
  const stopAuto = () => {
    autoLeft.current = 0;
    setAuto(0);
  };

  // Space spins (not while typing the bet).
  const spinRef = useRef(spin);
  const introOpen = useRef(intro);
  introOpen.current = intro;
  spinRef.current = spin;
  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== "Space" || event.repeat || introOpen.current || /^(INPUT|TEXTAREA|BUTTON)$/.test(event.target?.tagName ?? "")) return;
      event.preventDefault();
      if (!autoLeft.current) spinRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lit = lineAt < 0 ? wins : wins[lineAt] ? [wins[lineAt]] : wins;
  const winCells = useMemo(() => {
    const cells = new Set();
    if (!info) return cells;
    for (const win of lit) for (let r = 0; r < win.count; r += 1) cells.add(`${r}:${info.lines[win.line][r]}`);
    for (const cell of view?.cells ?? []) cells.add(`${Math.floor(cell / rows)}:${cell % rows}`);
    return cells;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, view, lineAt, rows]);
  const showingWin = winCells.size > 0 && !feature;
  // Sparks off each winning symbol as a win (or the next line of it) lights up.
  const sparkRef = useRef(null);
  const sparks = useRef(null);
  useEffect(() => {
    const canvas = sparkRef.current;
    if (!showingWin || !canvas) return;
    sparks.current ??= new Particles(canvas, { spark: pack?.textures?.fx_spark });
    const system = sparks.current;
    system.fit();
    const cell = system.h / rows;
    for (const key of winCells) {
      const [r, row] = key.split(":").map(Number);
      system.sparks((r + 0.5) * cell, (row + 0.5) * cell, { count: 10, speed: cell * 2.2 });
    }
  }, [winCells, showingWin, rows, pack]);
  useEffect(() => () => sparks.current?.destroy(), []);
  const winAmount = useCountUp(shown * amount, 650);
  const nameOf = (id) => info?.symbols.find((s) => s.id === id)?.name ?? info?.groups.find((group) => group.key === id)?.name ?? id;
  const lineNote = lineAt >= 0 && wins[lineAt] ? `Line ${wins[lineAt].line + 1} · ${wins[lineAt].count} × ${nameOf(wins[lineAt].key)} · ${formatINR(wins[lineAt].pay * (view?.factor ?? 1) * amount)}` : null;
  const buyPrice = info?.buy ? Math.round(amount * info.buy.price * 100) / 100 : 0;
  const buyName = info?.buy?.feature === "free" ? "free spins" : "Hold & Win";
  // The boosters above the reels: the theme's three (any mix may light), or one per mode.
  const boosterList = !info?.coin?.boosters ? null : theme.boosters ?? info.coin.modes.map((mode) => ({ key: mode.key, name: mode.name, ...theme.modes[mode.key] }));
  // Jackpots: the coins' (and the Grand for a full screen), or the named prizes on the full-screen wheel.
  const jackpotList = info?.coin?.jackpots.length
    ? [{ tag: "grand", value: info.coin.grand }, ...[...info.coin.jackpots].reverse()]
    : info?.full_wheel
      ? info.full_wheel.prizes.map((value, i) => ({ tag: info.full_wheel.tags[i], value })).filter((item) => item.tag).sort((a, b) => b.value - a.value)
      : [];
  // The prize wheel's segments: the scatters' wheel, or the full-screen wheel (jackpots by name).
  const wheelLabels = (boost) => (info?.scatter?.prizes ?? info?.full_wheel?.prizes ?? []).map((m, i) => (info?.full_wheel?.tags[i] ? info.full_wheel.tags[i].toUpperCase() : shortINR(m * boost * amount)));
  // The storm wheel's eight segments, and where this spin's multiplier sits on it.
  const stormWheel = info?.multiplier_style === "wheel" ? [2, 3, 2, 5, 2, 3, 2, Math.max(...info.multiplier_reel)] : null;

  // The pack's art for the machine itself; anything it lacks keeps the theme's own look.
  const tex = pack?.textures ?? {};
  const hasBackdrop = Boolean(tex.bg_main || tex.bg_main_portrait);
  const cabinet = (
    <PackContext.Provider value={pack}>
    <Cabinet theme="neon" style={{ background: theme.frame }}>
      <SlotDefs />
      {hasBackdrop ? (
        <Backdrop textures={tex} bonus={feature === "hold" || free != null} />
      ) : (
        <>
          <div className="absolute inset-0" style={{ background: theme.bg }} />
          {theme.scene && <div className="pointer-events-none absolute inset-0 opacity-80">{theme.scene}</div>}
        </>
      )}
      {/* The reels size themselves to this box (cqw) and the screen's height. */}
      <div className="relative pb-4 sm:pb-5" style={{ containerType: "inline-size" }}>
        <div className="h-2 sm:h-3" />
        {tex.logo ? (
          <img src={tex.logo} alt={theme.title} className="relative mx-auto mt-1 h-[clamp(40px,min(12vw,9vh),96px)] w-auto object-contain" />
        ) : (
          <Logo font={theme.font} finish={theme.finish} className="mt-1 text-[clamp(22px,min(6.4vw,5.4vh),50px)]">
            <span style={{ filter: theme.titleGlow || undefined }}>{theme.title}</span>
          </Logo>
        )}
        {boosterList && <Boosters list={boosterList} lit={new Set(feature === "hold" && data?.feature ? data.feature.mode.split("+") : [])} />}
        {jackpotList.length > 0 && <Jackpots list={jackpotList} amount={amount} />}

        {/* The reels: `--cell` is one symbol's size. */}
        <div
          className={cn("relative mx-auto mt-3 w-fit", tex.reel_frame ? "" : "rounded-2xl p-[3px]")}
          style={{
            "--cell": `min(${theme.cell}px, calc((100cqw - 30px) / ${(N || 3) + (info?.multiplier_reel ? 0.64 : 0)}), calc((100dvh - ${theme.chrome ?? (info?.coin ? 470 : 420)}px) / ${rows}))`,
            ...(tex.reel_frame
              ? {
                  // A 9-slice frame (600 x 600, 80 px corners) that stretches to any grid.
                  borderStyle: "solid",
                  borderColor: "transparent",
                  borderWidth: "calc(var(--cell) * 0.2)",
                  borderImage: `url(${tex.reel_frame}) 80 fill / calc(var(--cell) * 0.2) stretch`,
                }
              : { background: theme.frame, boxShadow: `0 0 34px -6px ${theme.edge}, 0 18px 40px -12px rgba(0,0,0,.8)` }),
          }}
        >
          <div
            className={cn("relative flex overflow-hidden", !tex.reel_frame && "rounded-[13px]")}
            style={{
              background: tex.reel_bg ? `url(${tex.reel_bg}) center / var(--cell) repeat` : tex.reel_frame ? "transparent" : theme.reel,
              minHeight: `calc(var(--cell) * ${rows})`,
              minWidth: `calc(var(--cell) * ${N || 3})`,
            }}
          >
            {grid &&
              !(feature === "hold") &&
              grid.map((column, r) => (
                <div key={r} className={cn("relative", r > 0 && "border-l border-white/10")}>
                  <Reel
                    strip={(strips ?? info.reels)[r]}
                    column={column}
                    state={reels[r]}
                    art={art}
                    hot={hot && reels[r] === "spin"}
                    turbo={turbo}
                    cellProps={(row, id) => ({
                      label: id === info.coin?.id && coins[r * rows + row] ? shortINR(coins[r * rows + row].value * amount) : undefined,
                      tag: id === info.coin?.id ? coins[r * rows + row]?.tag : undefined,
                      className: showingWin ? (winCells.has(`${r}:${row}`) ? "slot-win z-10" : "slot-dim") : flipped?.has(`${r}:${row}`) ? "ga-pop-in" : id === info.coin?.id ? "slot-coin-shine" : undefined,
                    })}
                  />
                </div>
              ))}
            {grid && info.multiplier_style === "reel" && !(feature === "hold") && (
              <div className="border-l-2 bg-black/40" style={{ borderColor: theme.edge }}>
                <MultiplierReel values={info.multiplier_reel} state={extra.state} value={extra.value} lit={data != null && data.line_win > 0} />
              </div>
            )}
            {feature === "hold" && data?.feature && (
              <HoldAndWin info={info} theme={theme} art={art} data={data} amount={amount} turbo={turbo} onDone={() => featureDone.current?.()} onStatus={setHold} />
            )}

            <canvas ref={sparkRef} className="pointer-events-none absolute inset-0 z-20 size-full" />
            {/* The winning lines, drawn over the reels. */}
            {showingWin && lit.length > 0 && (
              <svg viewBox={`0 0 ${N} ${rows}`} preserveAspectRatio="none" className="pointer-events-none absolute left-0 top-0 z-[5]" style={{ width: `calc(var(--cell) * ${N})`, height: `calc(var(--cell) * ${rows})`, filter: `drop-shadow(0 0 5px ${theme.line})` }}>
                {lit.map((win) => {
                  const line = info.lines[win.line];
                  const points = [`0,${line[0] + 0.5}`, ...line.map((row, r) => `${r + 0.5},${row + 0.5}`), `${N},${line[N - 1] + 0.5}`].join(" ");
                  return <polyline key={win.line} points={points} fill="none" stroke={theme.line} strokeWidth="0.07" strokeLinejoin="round" strokeLinecap="round" className="slot-line" opacity=".9" />;
                })}
              </svg>
            )}
            {/* Soft shading at the top and bottom of the window. */}
            <div className="pointer-events-none absolute inset-0 z-[6] shadow-[inset_0_18px_22px_-10px_rgba(0,0,0,.85),inset_0_-18px_22px_-10px_rgba(0,0,0,.85)]" />
          </div>
          {feature === "wheel" && data?.wheel && (
            <WheelOverlay
              title={`${theme.wheelName ?? "Prize wheel"}${data.wheel.boost > 1 ? ` · x${data.wheel.boost}` : ""}`}
              labels={wheelLabels(data.wheel.boost)}
              index={data.wheel.index}
              plate={{ label: data.wheel.tag ? `${data.wheel.tag.toUpperCase()} jackpot` : "Wheel prize", value: formatINR(Math.floor(data.wheel.prize * amount * 100 + 1e-6) / 100) }}
              turbo={turbo}
              onDone={() => featureDone.current?.()}
            />
          )}
          {feature === "storm" && data && stormWheel && (
            <WheelOverlay
              title={theme.wheelName ?? "Multiplier wheel"}
              labels={stormWheel.map((m) => `x${m}`)}
              index={stormWheel.indexOf(data.reel_multiplier)}
              plate={{ label: `Win x${data.reel_multiplier}`, value: formatINR(Math.floor(data.line_win * amount * 100 + 1e-6) / 100) }}
              turbo={turbo}
              onDone={() => featureDone.current?.()}
            />
          )}
          {feature === "respin" && (
            <FeatureBanner title="Second chance" note="Two reels full · the third spins again" ms={turbo ? 800 : 1500} onDone={() => featureDone.current?.()} />
          )}
          {feature === "free" && data?.free && (
            <FeatureBanner title="Free spins" note={`${data.free.spins.length} spins${data.free.multiplier > 1 ? ` · every win x${data.free.multiplier}` : ""}${info.free_reels ? ` · ${theme.freeNote ?? "richer reels"}` : ""}`} ms={turbo ? 900 : 2000} onDone={() => featureDone.current?.()} />
          )}
          {feature === "freeTotal" && data?.free && (
            <FeatureBanner title="Free spins won" amount={formatINR(Math.floor(data.free.total * amount * 100 + 1e-6) / 100)} ms={turbo ? 1000 : 2200} win={data.free.total > 0} onDone={() => featureDone.current?.()} />
          )}
        </div>

        {/* What the spin won. */}
        <div className="mx-auto mt-3 flex h-12 max-w-[640px] items-center justify-center px-3">
          <div className="ga-plate flex h-full w-full items-center justify-center gap-3 rounded-2xl px-4">
            {hold ? (
              <>
                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-200/80">Hold &amp; Win</span>
                <span className="font-display text-xl font-black tabular-nums text-white sm:text-2xl">{formatINR(Math.floor(hold.collected * amount * 100 + 1e-6) / 100)}</span>
                <span key={hold.flash} className={cn("flex items-center gap-1.5", hold.flash > 0 && "ga-pop-in")}>
                  <span className="hidden text-[10px] font-black uppercase tracking-[0.2em] text-white/70 sm:inline">Respins</span>
                  {Array.from({ length: hold.of }, (_, i) => (
                    <span key={i} className="size-2.5 rounded-full transition-all" style={{ background: i < hold.left ? hold.color : "rgba(255,255,255,.15)", boxShadow: i < hold.left ? `0 0 8px ${hold.color}` : "none" }} />
                  ))}
                </span>
              </>
            ) : free ? (
              <>
                <span className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-200/80">
                  Free spin {free.at}/{free.of}
                  {free.multiplier > 1 ? ` · x${free.multiplier}` : ""}
                </span>
                <span className="font-display text-xl font-black tabular-nums text-white sm:text-2xl">{formatINR(Math.floor(free.won * amount * 100 + 1e-6) / 100)}</span>
              </>
            ) : shown > 0 ? (
              <>
                <span className="text-[11px] font-black uppercase tracking-[0.25em] text-amber-200/80">Win</span>
                <span className="font-display text-2xl font-black tabular-nums text-white">{formatINR(Math.floor(winAmount * 100 + 1e-6) / 100)}</span>
                <span className="hidden truncate text-[11px] font-semibold text-amber-100/70 sm:inline">{lineNote ?? fx(shown)}</span>
              </>
            ) : (
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-100/70">{busy ? "Good luck!" : auto ? "Auto spin" : data ? "No win · spin again" : "Press spin to play"}</span>
            )}
          </div>
        </div>

        {/* V2 controls. */}
        <SlotHud
          theme={theme}
          pack={pack}
          amount={amount}
          setAmount={setAmount}
          limits={limits}
          locked={busy || auto > 0}
          canSpin={!busy && auto === 0 && Boolean(game.config?.enabled) && Boolean(grid)}
          busy={busy}
          auto={auto}
          onSpin={() => spin()}
          onStartAuto={startAuto}
          onStopAuto={stopAuto}
          turbo={turbo}
          onTurbo={() => setTurbo((t) => !t)}
          onInfo={() => setHelp(true)}
          onSettings={() => setSettings(true)}
          buy={info?.buy ? { price: buyPrice, onBuy: () => setBuying(true), disabled: busy || auto > 0 || !game.config?.enabled } : null}
        />
      </div>
      <Dialog open={buying} onOpenChange={setBuying}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Buy the {buyName}?</DialogTitle>
            <DialogDescription>
              {formatINR(buyPrice)} is taken now ({info?.buy ? fx(info.buy.price).replace("x", "") : ""} times your bet of {formatINR(amount)}). The reels stop on a screen that starts the {buyName}, and you are paid what the feature wins; that screen&apos;s own line wins are not paid.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setBuying(false)}>
              Not now
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setBuying(false);
                spin({ buy: true });
              }}
            >
              Buy for {formatINR(buyPrice)}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Paytable open={help} onOpenChange={setHelp} info={info} theme={theme} art={art} pack={pack} amount={amount} />
      <SlotSettings open={settings} onOpenChange={setSettings} theme={theme} turbo={turbo} onTurbo={() => setTurbo((t) => !t)} onPaytable={() => setHelp(true)} onIntro={() => setIntro(true)} />
      {bigWin && (
        <BigWin
          win={bigWin}
          theme={theme}
          pack={pack}
          turbo={turbo}
          onDone={() => {
            setBigWin(null);
            bigDone.current?.();
          }}
        />
      )}
      {intro && <SlotIntro theme={theme} art={art} info={info} pack={pack} onClose={closeIntro} />}
    </Cabinet>
    </PackContext.Provider>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={describeRow}
      rules={
        <>
          {theme.rules.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <p>Press space to spin. Auto spins a set number of times and Turbo shortens the wait; the ⓘ button opens the paytable.</p>
        </>
      }
    />
  );
}
