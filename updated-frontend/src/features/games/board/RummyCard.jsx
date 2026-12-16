import { Star } from "lucide-react";

import { SuitIcon } from "@/features/games/art/suits";
import { JOKER, SUIT_NAME, cardName, isJoker, rankLabel } from "@/features/games/board/rummy-utils";
import { cn } from "@/lib/utils";

// A compact playing card for a rummy hand: a large index in the corner so it
// reads when cards overlap, the suit large below, a printed joker in purple
// and gold, and a gold star on the cards that are wild this deal.

/** A card face up (or its back, without `card`); `w` is its width in px. */
export function RummyCard({ card, wild, w = 52, selected, fresh, dim, onClick, className, style, label }) {
  const h = Math.round(w * 1.4);
  const Tag = onClick ? "button" : "div";
  const common = {
    type: onClick ? "button" : undefined,
    onClick,
    "aria-label": label ?? (card ? cardName(card) : "Card"),
    "aria-pressed": onClick ? Boolean(selected) : undefined,
    style: { width: w, height: h, ...style },
  };
  if (!card) {
    return (
      <Tag {...common} className={cn("ru-back relative block shrink-0 rounded-[10%/7%] border-2 border-white/85 shadow-[0_4px_10px_rgba(0,0,0,.45)]", className)}>
        <span className="absolute inset-[12%] rounded-[8%/6%] border border-amber-200/50" />
      </Tag>
    );
  }
  const joker = card === JOKER;
  const wildCard = !joker && isJoker(card, wild);
  const suit = SUIT_NAME[card[1]];
  const red = card[1] === "H" || card[1] === "D";
  return (
    <Tag
      {...common}
      className={cn(
        "relative block shrink-0 select-none overflow-hidden rounded-[10%/7%] border text-left shadow-[0_4px_10px_rgba(0,0,0,.4)] transition-transform duration-150",
        joker ? "border-amber-300 bg-gradient-to-br from-violet-500 via-purple-700 to-indigo-900" : "border-black/15 bg-gradient-to-br from-white to-slate-100",
        wildCard && "ring-2 ring-inset ring-amber-400",
        selected && "-translate-y-3 ring-2 ring-sky-400",
        fresh && !selected && "ru-fresh",
        dim && "opacity-50",
        onClick && "cursor-pointer",
        className
      )}
    >
      {joker ? (
        <span className="flex size-full flex-col items-center justify-between py-[10%] text-amber-200">
          <Star className="fill-amber-300 text-amber-300" style={{ width: w * 0.36, height: w * 0.36 }} />
          <span className="font-['Lilita_One'] leading-none tracking-wider" style={{ fontSize: w * 0.2 }}>
            JOKER
          </span>
          <Star className="fill-amber-300/70 text-amber-300/70" style={{ width: w * 0.22, height: w * 0.22 }} />
        </span>
      ) : (
        <>
          <span className={cn("absolute left-[7%] top-[4%] flex flex-col items-center leading-none", red ? "text-rose-600" : "text-slate-900")}>
            <span className="font-display font-black tracking-tighter" style={{ fontSize: w * (card[0] === "T" ? 0.34 : 0.4) }}>
              {rankLabel(card)}
            </span>
            <SuitIcon suit={suit} style={{ width: w * 0.28, height: w * 0.28, marginTop: w * 0.02 }} />
          </span>
          <SuitIcon suit={suit} className="absolute bottom-[6%] right-[6%] opacity-90" style={{ width: w * 0.5, height: w * 0.5 }} />
          {wildCard && (
            <span className="absolute right-[5%] top-[4%] flex items-center justify-center rounded-full bg-amber-400 shadow" style={{ width: w * 0.26, height: w * 0.26 }} title="Wild joker this deal">
              <Star className="fill-white text-white" style={{ width: w * 0.16, height: w * 0.16 }} />
            </span>
          )}
        </>
      )}
    </Tag>
  );
}

/** A row of cards overlapping, each showing `peek` of its width. */
export function CardRow({ cards, wild, w = 30, peek = 0.5, className }) {
  return (
    <div className={cn("flex", className)}>
      {cards.map((c, i) => (
        <RummyCard key={`${c}-${i}`} card={c} wild={wild} w={w} style={i ? { marginLeft: -w * (1 - peek) } : undefined} />
      ))}
    </div>
  );
}
