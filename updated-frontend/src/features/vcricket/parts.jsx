import { cn } from "@/lib/utils";

// A delivery as a round chip, the way scorecards show the over: dots grey,
// boundaries coloured, wickets red, extras amber.
const TONE = {
  dot: "bg-slate-300 text-slate-800",
  run: "bg-slate-500 text-white",
  four: "bg-sky-500 text-white",
  six: "bg-fuchsia-500 text-white",
  wicket: "bg-rose-600 text-white",
  extra: "bg-amber-400 text-slate-900",
};
const SIZE = {
  xs: "h-4 min-w-4 px-0.5 text-[9px]",
  sm: "h-5 min-w-5 px-1 text-[10px]",
  lg: "h-14 min-w-14 px-3 text-2xl",
};

export function BallChip({ chip, size = "sm", className }) {
  return (
    <span className={cn("inline-flex items-center justify-center rounded-full font-bold leading-none tabular-nums", TONE[chip.kind] ?? TONE.run, SIZE[size], className)} title={chip.label}>
      {chip.label}
    </span>
  );
}
