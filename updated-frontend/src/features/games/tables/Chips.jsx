import { cn } from "@/lib/utils";

export const CHIP_VALUES = [10, 50, 100, 500, 1000, 5000];
const COLOURS = {
  10: ["#0ea5e9", "#0369a1"],
  50: ["#22c55e", "#15803d"],
  100: ["#f59e0b", "#b45309"],
  500: ["#a855f7", "#6b21a8"],
  1000: ["#ef4444", "#991b1b"],
  5000: ["#111827", "#020617"],
};

const short = (value) => (value >= 1000 ? `${value / 1000}K` : value);

export function Chip({ value, size = 44, selected, onClick, disabled }) {
  const [light, dark] = COLOURS[value] ?? COLOURS[100];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full transition-transform enabled:hover:-translate-y-1 disabled:opacity-50",
        selected && "-translate-y-1.5 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]",
      )}
      aria-label={`Chip ${value}`}
      aria-pressed={selected}
    >
      <svg width={size} height={size} viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="21" fill={dark} />
        <circle cx="22" cy="22" r="18" fill={light} />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x="20" y="1.5" width="4" height="7" rx="1" fill="#fff" opacity="0.9" transform={`rotate(${i * 45} 22 22)`} />
        ))}
        <circle cx="22" cy="22" r="12" fill="none" stroke="#fff" strokeOpacity="0.7" strokeDasharray="2 2" />
        <text
          x="22"
          y="26.5"
          textAnchor="middle"
          fontSize={String(short(value)).length > 2 ? 10 : 12}
          fontWeight="900"
          fill="#fff"
          fontFamily="Arial Black, Arial"
        >
          {short(value)}
        </text>
      </svg>
    </button>
  );
}

/** A small chip stack marker showing a stake on a bet spot. */
export function StakeMarker({ amount }) {
  if (!amount) return null;
  return (
    <span className="absolute -right-2 -top-2 rounded-full border-2 border-white bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white shadow-lg">
      ₹{amount}
    </span>
  );
}
