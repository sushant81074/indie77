// The chess pieces, drawn for this site: simple turned-wood silhouettes on a
// 45 x 45 grid. White pieces are ivory with a dark outline, black pieces are
// ebony with a light edge so they read on dark squares.

const BASE = "M11 38.5h23a1.5 1.5 0 0 1 1.5 1.5v1.5h-26V40a1.5 1.5 0 0 1 1.5-1.5z";
const COLLAR = (y, w = 14) => `M${22.5 - w / 2} ${y}h${w}v2.6h-${w}z`;

const SHAPES = {
  p: (
    <>
      <circle cx="22.5" cy="13" r="5.2" />
      <path d={COLLAR(18.6, 10)} />
      <path d="M17 38.5c0-6.5 2.3-11.6 5.5-17.3 3.2 5.7 5.5 10.8 5.5 17.3z" />
      <path d={BASE} />
    </>
  ),
  r: (
    <>
      <path d="M12 8.5h4.4v3.6h3.4V8.5h5.4v3.6h3.4V8.5H33v8.2H12z" />
      <path d="M14.6 16.7h15.8l-1.2 17H15.8z" />
      <path d="M12.5 33.7h20l1.3 4.8H11.2z" />
      <path d={BASE} />
    </>
  ),
  n: (
    <>
      <path d="M14 38.5c-.4-5.4 1.3-9.6 4.6-13.1-2.6-.3-5.4.7-7.4 2.3-1.6-1-1.9-3.3-.6-5.2 2.4-3.6 5.7-6.4 8.4-9.9l.9-4.6 2.9 3.4c6.7.9 11.4 6.6 11.8 15.7.2 4.5-.3 8.8-1.1 11.4z" />
      <circle cx="19.6" cy="16.2" r="1.3" className="chess-eye" />
      <path d={BASE} />
    </>
  ),
  b: (
    <>
      <circle cx="22.5" cy="6.6" r="2.4" />
      <path d="M22.5 9.2c5.4 4.3 8 9.3 6.6 14.8-.6 2.4-2.3 4.4-4.2 5.4h-4.8c-1.9-1-3.6-3-4.2-5.4-1.4-5.5 1.2-10.5 6.6-14.8z" />
      <path d="M24.8 13.6l-4.6 6.3" className="chess-line" />
      <path d={COLLAR(29.4)} />
      <path d="M17.2 32h10.6l2.4 6.5H14.8z" />
      <path d={BASE} />
    </>
  ),
  q: (
    <>
      <circle cx="9.5" cy="12" r="2.2" />
      <circle cx="16" cy="9.6" r="2.2" />
      <circle cx="22.5" cy="8.4" r="2.2" />
      <circle cx="29" cy="9.6" r="2.2" />
      <circle cx="35.5" cy="12" r="2.2" />
      <path d="M10.4 14.4l3.4 14h17.4l3.4-14-6 8.6-2-10.8-4.1 10.6-4.1-10.6-2 10.8z" />
      <path d={COLLAR(28.4, 18)} />
      <path d="M14.6 31h15.8l2.6 7.5H12z" />
      <path d={BASE} />
    </>
  ),
  k: (
    <>
      <path d="M21.1 3.5h2.8v3.6h3.4v2.8h-3.4v4.3h-2.8V9.9h-3.4V7.1h3.4z" />
      <path d="M22.5 14.4c2.4 0 4.6 1.1 5.4 3.2 3.8-2.4 8.6-.4 8.7 4 .1 3.7-3.1 6.2-5.6 6.8H14c-2.5-.6-5.7-3.1-5.6-6.8.1-4.4 4.9-6.4 8.7-4 .8-2.1 3-3.2 5.4-3.2z" />
      <path d={COLLAR(28.4, 17)} />
      <path d="M15 31h15l2.6 7.5H12.4z" />
      <path d={BASE} />
    </>
  ),
};

/** One piece: `piece` is a board letter (white upper case, black lower case). */
export function ChessPiece({ piece, className }) {
  const white = piece === piece.toUpperCase();
  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <g className={white ? "chess-white" : "chess-black"}>{SHAPES[piece.toLowerCase()]}</g>
    </svg>
  );
}

export const PIECE_NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
