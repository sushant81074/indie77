// The four suits as clean vector shapes in a 100 x 100 box, so every card,
// button and badge draws them crisp at any size.
export const SUIT_PATHS = {
  hearts: "M50 90C47 86 6 60 6 32C6 15 18 5 31 5C40 5 46 10 50 18C54 10 60 5 69 5C82 5 94 15 94 32C94 60 53 86 50 90Z",
  diamonds: "M50 3C61 22 74 36 92 50C74 64 61 78 50 97C39 78 26 64 8 50C26 36 39 22 50 3Z",
  spades:
    "M50 4C60 20 92 36 92 60C92 75 81 84 69 84C62 84 57 81 54 77C55 85 59 91 67 96H33C41 91 45 85 46 77C43 81 38 84 31 84C19 84 8 75 8 60C8 36 40 20 50 4Z",
  clubs:
    "M50 6C61 6 70 15 70 26C70 31 68 36 65 39C68 37 71 36 75 36C86 36 95 45 95 57C95 68 86 77 75 77C66 77 59 72 55 66C56 79 60 89 67 96H33C40 89 44 79 45 66C41 72 34 77 25 77C14 77 5 68 5 57C5 45 14 36 25 36C29 36 32 37 35 39C32 36 30 31 30 26C30 15 39 6 50 6Z",
};

export const SUIT_LIST = ["spades", "hearts", "clubs", "diamonds"];
export const isRedSuit = (suit) => suit === "hearts" || suit === "diamonds";
export const SUIT_INK = { hearts: "#c8102e", diamonds: "#c8102e", spades: "#14161c", clubs: "#14161c" };

/** A suit symbol as an inline SVG (`fill` defaults to the suit's ink). */
export function SuitIcon({ suit, className, fill, stroke, strokeWidth = 0, style }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <path d={SUIT_PATHS[suit]} fill={fill ?? SUIT_INK[suit]} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </svg>
  );
}
