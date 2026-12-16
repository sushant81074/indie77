import ballGreen from "@assets/games/k3/ball-green.png";
import ballRed from "@assets/games/k3/ball-red.png";
import { DOUBLE_PAIRS, FACES, TRIPLES } from "@/features/games/k3/constants";
import { cn } from "@/lib/utils";

const BIG_SMALL_COLOURS = { big: "from-orange-400 to-orange-600", small: "from-sky-400 to-blue-600", odd: "from-rose-500 to-rose-700", even: "from-emerald-500 to-emerald-700" };

function Chip({ active, tone = "violet", onClick, children, className }) {
  const tones = {
    violet: active ? "border-violet-400 bg-violet-500 text-white" : "bg-violet-500/10 text-violet-200 hover:bg-violet-500/25",
    red: active ? "border-rose-400 bg-rose-500 text-white" : "bg-rose-500/10 text-rose-200 hover:bg-rose-500/25",
    green: active ? "border-emerald-400 bg-emerald-500 text-white" : "bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/25",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("h-10 rounded-lg border border-transparent text-sm font-semibold transition-colors", tones[tone], className)}
    >
      {children}
    </button>
  );
}

// What each bet type pays on, keyed by option id.
const HINTS = {
  21: "2 matching numbers: pick a pair; wins when exactly two dice show it (e.g. 11 wins on 112).",
  22: "Pair + a different number: pick a pair and a single; wins on exactly those three dice (e.g. 11 + 2 wins on 112).",
  23: "3 same numbers: wins when all three dice show the number you picked.",
  24: "Any 3 same: wins on any triple.",
  25: "3 different numbers: pick at least 3; each set of 3 is a bet that wins when the dice show exactly those.",
  26: "3 consecutive numbers: wins on 123, 234, 345 or 456 in any order.",
  27: "2 different numbers: pick at least 2; each pair is a bet that wins when both appear.",
};

function OddsLabel({ option, children }) {
  return (
    <p className="text-sm text-muted-foreground">
      {children ?? HINTS[option?.id] ?? option?.option_value} <span className="font-semibold text-foreground">{option?.times}×</span>
    </p>
  );
}

export function TotalBoard({ numeric, others, selected, onToggle }) {
  const isSelected = (option) => selected.some((item) => item.id === option.id);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-8 gap-2">
        {numeric.map((option, index) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onToggle(option)}
            className={cn(
              "flex min-w-0 flex-col items-center gap-1 rounded-xl border p-1.5 transition-all hover:-translate-y-0.5",
              isSelected(option) ? "border-primary bg-primary/10 shadow-glow" : "border-transparent"
            )}
          >
            <span className="relative aspect-square w-full max-w-12">
              <img src={index % 2 === 0 ? ballRed : ballGreen} alt="" className="size-full object-contain" />
              <span
                className={cn(
                  "absolute inset-0 flex items-center justify-center pb-1 font-display text-lg font-bold",
                  index % 2 === 0 ? "text-rose-600" : "text-emerald-600"
                )}
              >
                {option.option_value}
              </span>
            </span>
            <span className="text-[11px] text-muted-foreground">{option.times}X</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-3">
        {others.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onToggle(option)}
            className={cn(
              "flex flex-col items-center rounded-xl bg-gradient-to-b py-2.5 text-white shadow transition-all hover:brightness-110",
              BIG_SMALL_COLOURS[option.option_value],
              isSelected(option) && "ring-2 ring-white/80"
            )}
          >
            <span className="text-sm font-semibold capitalize">{option.option_value}</span>
            <span className="text-[10px] opacity-90">{option.times}X</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TwoSameBoard({ options, any, main, nest, onToggleAny, onToggleMain, onToggleNest }) {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <OddsLabel option={options[0]} />
        <div className="grid grid-cols-6 gap-2">
          {DOUBLE_PAIRS.map((pair) => (
            <Chip key={pair} active={any.includes(pair)} onClick={() => onToggleAny(pair)}>
              {pair}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <OddsLabel option={options[1]} />
        <div className="grid grid-cols-6 gap-2">
          {DOUBLE_PAIRS.map((pair) => (
            <Chip key={pair} tone="red" active={main.includes(pair)} onClick={() => onToggleMain(pair)}>
              {pair}
            </Chip>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-2">
          {FACES.map((face) => (
            <Chip key={face} tone="green" active={nest.includes(face)} onClick={() => onToggleNest(face)}>
              {face}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ThreeSameBoard({ options, selected, onToggle }) {
  const [specific, any] = options;
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <OddsLabel option={specific} />
        <div className="grid grid-cols-6 gap-2">
          {TRIPLES.map((triple) => (
            <Chip key={triple} active={selected[specific?.id]?.includes(triple)} onClick={() => onToggle(specific?.id, triple)}>
              {triple}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <OddsLabel option={any} />
        <Chip
          tone="red"
          className="w-full"
          active={selected[any?.id]?.includes(any?.option_value)}
          onClick={() => onToggle(any?.id, any?.option_value)}
        >
          Any 3 of the same number (111 – 666)
        </Chip>
      </div>
    </div>
  );
}

export function DifferentBoard({ options, selected, onToggle }) {
  const [threeDifferent, continuous, twoDifferent] = options;
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <OddsLabel option={threeDifferent} />
        <div className="grid grid-cols-6 gap-2">
          {FACES.map((face) => (
            <Chip key={face} active={selected[threeDifferent?.id]?.includes(face)} onClick={() => onToggle(threeDifferent?.id, face)}>
              {face}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <OddsLabel option={continuous} />
        <Chip
          tone="red"
          className="w-full"
          active={selected[continuous?.id]?.includes(continuous?.option_value)}
          onClick={() => onToggle(continuous?.id, continuous?.option_value)}
        >
          Any 3 consecutive numbers (123, 234, 345, 456)
        </Chip>
      </div>
      <div className="space-y-3">
        <OddsLabel option={twoDifferent} />
        <div className="grid grid-cols-6 gap-2">
          {FACES.map((face) => (
            <Chip key={face} active={selected[twoDifferent?.id]?.includes(face)} onClick={() => onToggle(twoDifferent?.id, face)}>
              {face}
            </Chip>
          ))}
        </div>
      </div>
    </div>
  );
}
