// The slot machines' symbols, drawn in SVG (nothing to download). Each is a
// 100 x 100 drawing; gradients live once in <SlotDefs />.
import { WILD_SYMBOLS, WildDefs } from "./wild-symbols";
import { NOIR_SYMBOLS } from "./noir-symbols";
import { GritDefs } from "./grit/kit";
import { GRIT_SYMBOLS } from "./grit";

const GRADS = {
  gold: ["#fff6c2", "#fbbf24", "#b45309"],
  red: ["#ffb4b4", "#ef4444", "#7f1d1d"],
  blue: ["#bfdbfe", "#3b82f6", "#1e3a8a"],
  green: ["#bbf7d0", "#22c55e", "#14532d"],
  purple: ["#e9d5ff", "#a855f7", "#581c87"],
  pink: ["#fce7f3", "#ec4899", "#831843"],
  orange: ["#ffedd5", "#f97316", "#7c2d12"],
  silver: ["#ffffff", "#cbd5e1", "#64748b"],
  cyan: ["#ecfeff", "#22d3ee", "#155e75"],
  yellow: ["#fefce8", "#facc15", "#a16207"],
};

/** The gradients every symbol uses. Render once per page. */
export function SlotDefs() {
  return (
    <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true">
      <defs>
        {Object.entries(GRADS).map(([name, [a, b, c]]) => (
          <linearGradient key={name} id={`sg-${name}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset=".5" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
        <linearGradient id="sg-aurora" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset=".5" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
        <radialGradient id="sg-shine" cx="35%" cy="28%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".12" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sg-orb" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#d1fae5" />
          <stop offset=".45" stopColor="#10b981" />
          <stop offset="1" stopColor="#4c1d95" />
        </radialGradient>
        <radialGradient id="sg-peach" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff1f2" />
          <stop offset=".5" stopColor="#fb923c" />
          <stop offset="1" stopColor="#e11d48" />
        </radialGradient>
        <radialGradient id="sg-coin" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset=".5" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#92400e" />
        </radialGradient>
        <WildDefs />
        <GritDefs />
      </defs>
    </svg>
  );
}

/** symbol id -> drawing, per machine. Coins take a `label` (their value) and a jackpot `tag`; `collector` is the feature's collecting symbol. */
export const SYMBOLS = {
  ...WILD_SYMBOLS,
  ...NOIR_SYMBOLS,
  // The painted-ink redraw of the same 25 machines (grit/), each in its own material.
  ...GRIT_SYMBOLS,
};
