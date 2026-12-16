import betsClosedImage from "@assets/games/table/bets-closed.png";
import playerAvatar from "@assets/games/table/player-avatar.png";
import { cn } from "@/lib/utils";

// Big outlined gold number used for the round countdown on the tables.
export function CountdownNumber({ value, className }) {
  if (value == null) return null;
  return (
    <p
      className={cn("animate-pulse font-display font-black leading-none tabular-nums", className)}
      style={{
        WebkitTextStroke: "0.3cqw #9a543b",
        WebkitTextFillColor: "transparent",
        background: "linear-gradient(180deg, #f6ffd3 15.69%, #fbff53 55.2%, #fff713 75.45%, #fffb81 79.94%)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
      }}
    >
      {value}
    </p>
  );
}

// Sliding "stop betting" banner shown while bets are closed.
export function BetsClosedBanner({ image = betsClosedImage, className }) {
  return (
    <div className={cn("pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2 overflow-hidden", className)}>
      <img src={image} alt="Bets closed" className="mx-auto w-[18%] animate-slide-in" />
    </div>
  );
}

// Decorative seats around a table.
export function PlayerSeat({ className }) {
  return (
    <span className={cn("absolute flex size-[5cqw] items-center justify-center rounded-full border-2 border-yellow-500 bg-black", className)}>
      <img src={playerAvatar} alt="" className="size-3/4" />
    </span>
  );
}

// Result markers shown on a felt strip (e.g. D / T / Ti).
export function ResultStrip({ items, className }) {
  return (
    <div className={cn("flex items-center justify-center gap-[0.6cqw] rounded-full bg-[#195959] p-[0.6cqw] shadow-[inset_0_4px_4px_0_#00000040]", className)}>
      {items.map((label, index) => (
        <span
          key={index}
          className="flex size-[2cqw] min-h-4 min-w-4 items-center justify-center rounded-full bg-[#a86c4d] text-[1cqw] font-semibold text-white shadow-[inset_0_2px_0_0_#804b30,inset_0_-3px_0_0_#d28e6c]"
        >
          {label}
        </span>
      ))}
    </div>
  );
}
