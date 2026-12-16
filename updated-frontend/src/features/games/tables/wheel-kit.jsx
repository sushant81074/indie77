import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

import { ResultPlate } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { BetTools, ChipRail, RoundTimer } from "@/features/games/tables/round-kit";
import { cn, formatINR } from "@/lib/utils";

const mod = (a, n) => ((a % n) + n) % n;
const ease = (p) => 1 - (1 - p) ** 4;

/**
 * A shared round's wheel position, in segments (segment floor(pos + .5) % count
 * is under the pointer). When a round settles it spins `turns` times and
 * eases onto `indexOf(result)`, ticking past each segment, then calls
 * `onLand(result)` once (only when seen live). Opened mid-spin, it carries on
 * from where the spin would be; opened after, it simply rests there.
 */
export function useWheelSpin(view, { count, indexOf, spinMs = 5200, turns = 5, delayMs = 250, onLand }) {
  const { round, sinceSettle } = view;
  const res = round?.status === "settled" ? round.result : null;
  const rest = useRef(0);
  const plan = useRef(null);
  if (res && plan.current?.no !== round.round_no) {
    const index = indexOf(res);
    const jitter = (((round.round_no * 7919) % 100) / 100) * 0.6 - 0.3;
    const from = rest.current;
    const to = from + turns * count + mod(index + jitter - from, count);
    plan.current = { no: round.round_no, from, to, index, landed: false };
  }
  const spin = res ? plan.current : null;
  const p = spin && sinceSettle != null ? Math.min(1, Math.max(0, (sinceSettle - delayMs) / spinMs)) : 1;
  const pos = spin ? spin.from + (spin.to - spin.from) * ease(p) : rest.current;
  const speed = spin && p < 1 ? ((spin.to - spin.from) * 4 * (1 - p) ** 3) / spinMs : 0;

  const lastSeg = useRef(Math.floor(pos));
  const lastTick = useRef(0);
  useEffect(() => {
    const whole = Math.floor(pos + 0.5);
    if (whole === lastSeg.current) return;
    lastSeg.current = whole;
    const now = performance.now();
    if (spin && p < 1 && now - lastTick.current > 45) {
      lastTick.current = now;
      sfx.wheelTick();
    }
  }, [pos, spin, p]);

  const landRef = useRef(onLand);
  landRef.current = onLand;
  useEffect(() => {
    if (!spin || p < 1 || spin.landed) return;
    spin.landed = true;
    rest.current = mod(spin.to, count);
    if (sinceSettle != null && sinceSettle < delayMs + spinMs + 2500) {
      sfx.reelStop();
      landRef.current?.(res);
    }
  }, [spin, p, sinceSettle, spinMs, delayMs, count, res]);

  const landed = Boolean(spin && p >= 1);
  return { pos, speed, spinning: Boolean(spin && p < 1), landed, index: landed ? spin.index : null, started: Boolean(spin && p > 0) };
}

const polar = (cx, cy, r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
/** An annular sector from angle a0 to a1 (degrees, 0 at the top, clockwise). */
export const sector = (cx, cy, r0, r1, a0, a1) => {
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${x0} ${y0} A${r1} ${r1} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 ${large} 0 ${x3} ${y3} Z`;
};

/**
 * A full wheel of `segments` ({ fill: [light, dark], content }) turned so that
 * `pos` is under the pointer at the top. `content` is drawn upright along
 * the segment's radius, centred at (0, -r) in segment space. The rotating
 * face is an HTML layer (not an SVG transform), so it turns about its
 * centre on every browser.
 */
export function SegmentWheel({ id, segments, pos, speed = 0, highlight, rim = "#fbbf24", hub, pointer = "#f8fafc", className, labelRadius = 0.72 }) {
  const n = segments.length;
  const step = 360 / n;
  const blur = Math.min(2.2, speed * 220);
  const R = 200;
  const C = 210;
  return (
    <div className={cn("relative aspect-square w-full", className)}>
      {/* Rim with bulbs */}
      <svg viewBox="0 0 420 420" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-rim`} cx=".5" cy=".5" r=".5">
            <stop offset=".9" stopColor="#0b1222" />
            <stop offset=".95" stopColor={rim} />
            <stop offset="1" stopColor="#3b2405" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r="209" fill={`url(#${id}-rim)`} />
        {Array.from({ length: 24 }, (_, i) => {
          const [x, y] = polar(C, C, 204, i * 15);
          return <circle key={i} cx={x} cy={y} r="3.6" fill={i % 2 ? "#fff7d6" : rim} className={i % 2 ? "ga-glow" : undefined} />;
        })}
      </svg>
      <div className="absolute inset-[3.6%] rounded-full" style={{ transform: `rotate(${-pos * step}deg)`, filter: blur > 0.3 ? `blur(${blur * 0.35}px)` : undefined }}>
        <svg viewBox="0 0 420 420" className="h-full w-full" aria-hidden="true">
          <defs>
            {segments.map((s, i) => (
              <radialGradient key={i} id={`${id}-g${i}`} cx={C} cy={C} r={R} gradientUnits="userSpaceOnUse">
                <stop offset=".25" stopColor={s.fill[1]} />
                <stop offset=".9" stopColor={s.fill[0]} />
                <stop offset="1" stopColor={s.fill[1]} />
              </radialGradient>
            ))}
          </defs>
          {segments.map((s, i) => {
            const a0 = i * step - step / 2;
            return (
              <g key={i}>
                <path d={sector(C, C, 0, R, a0, a0 + step)} fill={`url(#${id}-g${i})`} stroke="#0b1222" strokeWidth="2" />
                {highlight === i && <path d={sector(C, C, 0, R, a0, a0 + step)} fill="#fff" opacity=".35" className="ew-breathe" />}
                <g transform={`rotate(${i * step} ${C} ${C}) translate(${C} ${C - R * labelRadius})`}>{s.content}</g>
              </g>
            );
          })}
        </svg>
      </div>
      {/* Hub and pointer stay still */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="flex size-[22%] items-center justify-center rounded-full border-4 border-amber-200/80 bg-[radial-gradient(circle_at_35%_30%,#fff7d6,#f59e0b_45%,#78350f)] shadow-[0_6px_18px_rgba(0,0,0,.6)]">{hub}</div>
      </div>
      <svg viewBox="0 0 40 46" className="absolute left-1/2 top-[-2%] h-[11%] -translate-x-1/2" aria-hidden="true" style={{ filter: "drop-shadow(0 4px 4px rgba(0,0,0,.55))" }}>
        <path d="M4 4 Q20 -2 36 4 L22 42 Q20 46 18 42 Z" fill={pointer} stroke="#0b1222" strokeWidth="2.5" />
        <circle cx="20" cy="11" r="4.5" fill="#dc2626" />
      </svg>
    </div>
  );
}

/**
 * The frame every new shared round uses: title, balance and players, the
 * last results, the stage, the countdown, the bet area, chips and tools,
 * and the rules beside it.
 */
export function RoundShell({ v, bets, title, theme, history, stage, result, status, chips, children, rules, maxWidth = 860 }) {
  const { data: profile } = useBalancePolling();
  const { t, open, left } = v;
  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      {/* overflow-clip (not hidden) so the chip bar below can stick to the screen. */}
      <section className={cn("relative mx-auto w-full overflow-clip rounded-[24px] border border-white/10 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]", theme)} style={{ maxWidth }}>
        <header className="flex items-center justify-between gap-2 px-3 pt-2.5">
          <span className="whitespace-nowrap rounded-full bg-black/40 px-2.5 py-1 font-display text-xs font-black tabular-nums text-white sm:px-3 sm:text-sm">{formatINR(profile?.user?.wallet_balance)}</span>
          <h1 className="select-none text-center">{title}</h1>
          <span className="flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-bold text-white/85">
            <Users className="size-3.5" /> {v.players}
          </span>
        </header>
        <div className="mx-3 mt-2 flex h-8 items-center gap-1 overflow-hidden rounded-xl bg-black/30 px-2">{history}</div>
        <div className="relative">
          {stage}
          <ResultPlate result={result} />
        </div>
        <div className="space-y-2 bg-black/25 p-3 sm:p-4">
          <RoundTimer open={open} left={left} next={v.next} total={t.config?.betting_seconds ?? 15} status={status} />
          {children}
          {/* Chips, tools and the total stay on screen while the bets are: pinned to the bottom as it scrolls. */}
          <div className="sticky bottom-0 z-20 -mx-3 -mb-3 border-t border-white/10 bg-black/80 px-3 pb-2 backdrop-blur sm:-mx-4 sm:-mb-4 sm:px-4">
            <ChipRail chips={chips} chip={bets.chip} setChip={bets.setChip} size={40} />
            <div className="flex items-center justify-center gap-3">
              <BetTools bets={bets} open={open} />
              <p className="text-xs font-bold text-white/60">
                Total bet <span className="text-amber-300">{formatINR(v.staked)}</span>
                {t.config && !t.config.enabled && <span className="ml-2 text-rose-300">Closed right now</span>}
              </p>
            </div>
          </div>
        </div>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        {rules}
      </aside>
    </div>
  );
}

/** A bet button on a shared round: label, odds, everyone's stake and players, and your chips. */
export function BetSpot({ label, odds, tone, mine, stake, onClick, disabled, won, dim, children, className, small, oddsClass = "text-amber-200" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "ga-btn-3d relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b px-1 text-white transition disabled:cursor-default",
        small ? "min-h-[54px] py-1" : "min-h-[70px] py-1.5",
        tone,
        won && "ring-4 ring-white shadow-[0_0_24px_rgba(255,255,255,.45)]",
        dim && "opacity-55",
        className,
      )}
    >
      {children}
      <span className={cn("font-display font-black leading-none [text-shadow:0_2px_0_rgba(0,0,0,.3)]", small ? "text-xs" : "text-sm")}>{label}</span>
      {odds != null && <span className={cn("font-black tabular-nums", oddsClass, small ? "text-[10px]" : "text-xs")}>x{(Math.floor(odds * 100 + 1e-9) / 100).toFixed(2)}</span>}
      {stake?.players > 0 && (
        <span className="flex items-center gap-0.5 text-[9px] font-bold text-white/75">
          <Users className="size-2.5" /> {stake.players}
        </span>
      )}
      {mine > 0 && <span className="ga-pop-in absolute -right-1.5 -top-2 z-10 rounded-full border-2 border-white bg-amber-500 px-1.5 text-[10px] font-black leading-4 text-white shadow-lg">{formatINR(mine).replace(".00", "")}</span>}
    </button>
  );
}
