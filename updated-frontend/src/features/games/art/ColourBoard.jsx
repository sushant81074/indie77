import { cn, formatINR } from "@/lib/utils";

// Colours of the numbers 0-9: 0 red and violet, 5 green and violet, odd green, even red.
export const numberColours = (n) => (n === 0 ? ["#ef4444", "#a855f7"] : n === 5 ? ["#22c55e", "#a855f7"] : n % 2 ? ["#22c55e", "#22c55e"] : ["#ef4444", "#ef4444"]);

/** A glossy numbered lottery ball in its colours. */
export function NumberBall({ n, size = 48, glow, className }) {
  const [a, b] = numberColours(n);
  return (
    <span
      className={cn("relative flex shrink-0 items-center justify-center rounded-full font-display font-black text-white", glow && "ring-4 ring-amber-300", className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,.75) 0 10%, transparent 30%), linear-gradient(135deg, ${a} 50%, ${b} 50%)`,
        boxShadow: "inset 0 -6px 12px rgba(0,0,0,0.35), 0 6px 12px rgba(0,0,0,.4)",
        textShadow: "0 2px 0 rgba(0,0,0,.35)",
      }}
    >
      {n}
    </span>
  );
}

const COLOUR_BTNS = [
  ["green", "Green", "from-emerald-400 to-emerald-700"],
  ["violet", "Violet", "from-fuchsia-400 to-violet-700"],
  ["red", "Red", "from-rose-400 to-red-700"],
];

/**
 * The colour/number/size board shared by Color Prediction and Instant
 * Lottery. `stakeOf(key)` shows the chips on each bet; `odds` maps keys to
 * multipliers; `hit` marks winning keys after a draw.
 */
export function ColourBoard({ onBet, stakeOf, odds = {}, disabled, hit = new Set(), numberSize = 52, sizes = true, oddsLabel }) {
  const badge = (key) =>
    stakeOf(key) > 0 && (
      <span className="ga-pop-in absolute -right-1 -top-1 z-10 rounded-full border-2 border-white bg-amber-400 px-1.5 text-[10px] font-black text-amber-950 shadow">
        {formatINR(stakeOf(key)).replace("₹", "")}
      </span>
    );
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {COLOUR_BTNS.map(([key, label, tone]) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onBet(key)}
            className={cn("ga-btn-3d relative flex h-12 flex-col items-center justify-center rounded-xl bg-gradient-to-b text-white sm:h-14", tone, hit.has(key) && "ring-4 ring-amber-300")}
          >
            {badge(key)}
            <span className="font-display text-sm font-black uppercase tracking-wider sm:text-base">{label}</span>
            {odds[key] && <span className="text-[10px] font-bold opacity-85">{oddsLabel?.(key, odds[key]) ?? `x${Math.floor(odds[key] * 100) / 100}`}</span>}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-5 justify-items-center gap-2 rounded-2xl bg-black/30 p-2.5 sm:gap-3 sm:p-3">
        {Array.from({ length: 10 }, (_, n) => (
          <button key={n} type="button" disabled={disabled} onClick={() => onBet(`n${n}`)} className="relative transition-transform enabled:hover:-translate-y-1 enabled:active:scale-95 disabled:opacity-60" aria-label={`Number ${n}`}>
            {badge(`n${n}`)}
            <NumberBall n={n} size={numberSize} glow={hit.has(`n${n}`)} />
          </button>
        ))}
      </div>
      {sizes && (
      <div className="grid grid-cols-2 overflow-hidden rounded-full">
        {[
          ["big", "Big", "from-amber-300 to-orange-600 text-amber-950"],
          ["small", "Small", "from-sky-400 to-blue-700 text-white"],
        ].map(([key, label, tone]) => (
          <button key={key} type="button" disabled={disabled} onClick={() => onBet(key)} className={cn("relative flex h-11 items-center justify-center gap-2 bg-gradient-to-b font-display text-sm font-black uppercase", tone, hit.has(key) && "brightness-125")}>
            {badge(key)}
            {label}
            {odds[key] && <span className="text-[10px] opacity-80">x{Math.floor(odds[key] * 100) / 100}</span>}
          </button>
        ))}
      </div>
      )}
    </div>
  );
}
