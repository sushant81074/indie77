import { cn } from "@/lib/utils";
import { brandWord } from "@/config/brand";

const RANKS = { 1: "A", 11: "J", 12: "Q", 13: "K" };
const SUITS = { spades: "♠", hearts: "♥", clubs: "♣", diamonds: "♦" };
const isRed = (card) => card?.suit === "hearts" || card?.suit === "diamonds";

const SIZES = {
  sm: "h-[58px] w-[42px] rounded-md text-[13px]",
  md: "h-[84px] w-[60px] rounded-lg text-base",
  lg: "h-[112px] w-[80px] rounded-xl text-xl",
  xl: "h-[150px] w-[108px] rounded-2xl text-[28px]",
};

function Face({ card }) {
  const rank = RANKS[card.rank] ?? card.rank;
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col justify-between rounded-[inherit] border border-black/10 bg-gradient-to-br from-white to-slate-100 p-[8%] [backface-visibility:hidden]",
        isRed(card) ? "text-rose-600" : "text-slate-900",
      )}
    >
      <span className="font-display font-black leading-none">
        {rank}
        <span className="block text-[0.8em] leading-none">{SUITS[card.suit]}</span>
      </span>
      <span className="self-center text-[2.1em] leading-none">{SUITS[card.suit]}</span>
      <span className="rotate-180 self-end font-display font-black leading-none">{rank}</span>
    </div>
  );
}

function Back() {
  return (
    <div className="absolute inset-0 rounded-[inherit] border-2 border-white/80 bg-[repeating-linear-gradient(45deg,#7f1d1d_0_5px,#991b1b_5px_10px)] p-[10%] [backface-visibility:hidden] [transform:rotateY(180deg)]">
      <div className="flex h-full items-center justify-center rounded-[6px] border border-amber-200/60">
        <span className="rotate-[-30deg] font-display text-[0.55em] font-black tracking-widest text-amber-200/90">{brandWord()}</span>
      </div>
    </div>
  );
}

/** A playing card that flips face up when `card` is given (an empty slot when `placeholder`). */
export function PlayingCard({ card, size = "md", highlight, dim, placeholder }) {
  if (placeholder && !card) return <div className={cn("border-2 border-dashed border-white/25", SIZES[size])} />;
  return (
    <div className={cn("relative shrink-0 [perspective:600px]", SIZES[size])}>
      <div
        className={cn(
          "relative h-full w-full rounded-[inherit] shadow-[0_6px_16px_rgba(0,0,0,0.45)] transition-transform duration-500 [transform-style:preserve-3d]",
          !card && "[transform:rotateY(180deg)]",
          highlight && "ring-4 ring-amber-300 ring-offset-2 ring-offset-transparent",
          dim && "opacity-45",
        )}
      >
        {card && <Face card={card} />}
        <Back />
      </div>
    </div>
  );
}

export { SUITS, RANKS, isRed };
