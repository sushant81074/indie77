import { useId } from "react";

import { SUIT_INK, SUIT_PATHS, isRedSuit } from "@/features/games/art/suits";
import { cn } from "@/lib/utils";
import { brandWord } from "@/config/brand";

// A full-detail playing card drawn in SVG (250 x 350, the real 2.5 : 3.5
// shape): corner indices, the true pip layout for 2-10, drawn court figures
// for J / Q / K, an ornate ace, and an engraved back. It flips in 3D.
const W = 250;
const H = 350;
const RANK_LABEL = { 1: "A", 11: "J", 12: "Q", 13: "K" };

// Pip centres for 2-10 (x, y); pips below the middle are drawn upside down.
const L = 72;
const C = 125;
const R = 178;
const PIPS = {
  2: [[C, 78], [C, 272]],
  3: [[C, 78], [C, 175], [C, 272]],
  4: [[L, 78], [R, 78], [L, 272], [R, 272]],
  5: [[L, 78], [R, 78], [C, 175], [L, 272], [R, 272]],
  6: [[L, 78], [R, 78], [L, 175], [R, 175], [L, 272], [R, 272]],
  7: [[L, 78], [R, 78], [C, 126], [L, 175], [R, 175], [L, 272], [R, 272]],
  8: [[L, 78], [R, 78], [C, 126], [L, 175], [R, 175], [C, 224], [L, 272], [R, 272]],
  9: [[L, 78], [R, 78], [L, 143], [R, 143], [C, 175], [L, 207], [R, 207], [L, 272], [R, 272]],
  10: [[L, 78], [R, 78], [C, 110], [L, 143], [R, 143], [L, 207], [R, 207], [C, 240], [L, 272], [R, 272]],
};

function Pip({ suit, x, y, size, flip }) {
  return (
    <g transform={`translate(${x} ${y}) ${flip ? "rotate(180)" : ""} translate(${-size / 2} ${-size / 2}) scale(${size / 100})`}>
      <path d={SUIT_PATHS[suit]} fill={SUIT_INK[suit]} />
    </g>
  );
}

function Corner({ label, suit }) {
  const ink = SUIT_INK[suit];
  return (
    <g>
      <text x="26" y="46" textAnchor="middle" fill={ink} style={{ font: "800 40px Georgia, 'Times New Roman', serif" }}>
        {label}
      </text>
      <Pip suit={suit} x={26} y={68} size={26} />
    </g>
  );
}

// A court figure: a crowned bust mirrored top and bottom, as on real courts,
// in the suit's colours. King: bearded with a cross crown; Queen: veiled with
// a flower; Jack: plumed cap.
function Court({ rank, suit, id }) {
  const red = isRedSuit(suit);
  const robe = red ? "#b3122e" : "#1d3f8f";
  const robe2 = red ? "#1d3f8f" : "#b3122e";
  const gold = `url(#${id}-gold)`;
  const half = (
    <g>
      {/* Shoulders and robe */}
      <path d="M40 175 C44 140 70 124 125 122 C180 124 206 140 210 175 Z" fill={robe} stroke="#111" strokeWidth="2.5" />
      <path d="M78 175 C82 150 100 138 125 137 C150 138 168 150 172 175 Z" fill={robe2} stroke="#111" strokeWidth="2" />
      <path d="M104 175 L112 140 L125 136 L138 140 L146 175 Z" fill={gold} stroke="#111" strokeWidth="2" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={58 + i * 34} cy={160 - Math.abs(2 - i) * 6} r="3.5" fill="#f4e4b0" stroke="#111" strokeWidth="1" />
      ))}
      {/* Collar */}
      <path d="M88 132 Q125 150 162 132 L156 124 Q125 138 94 124 Z" fill="#f7f1df" stroke="#111" strokeWidth="2" />
      {/* Face */}
      <ellipse cx="125" cy="98" rx="23" ry="28" fill="#f3d2ad" stroke="#111" strokeWidth="2.2" />
      <path d="M112 94 q4 -3 8 0 M130 94 q4 -3 8 0" stroke="#111" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M125 98 l-3 9 h5" stroke="#8a5a3c" strokeWidth="1.8" fill="none" />
      <path d="M117 113 q8 5 16 0" stroke="#9b1c1c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {rank === 13 && (
        <>
          <path d="M101 104 C102 128 114 138 125 140 C136 138 148 128 149 104 C142 118 134 120 125 120 C116 120 108 118 101 104 Z" fill="#e8e1d0" stroke="#111" strokeWidth="2" />
          <path d="M98 74 L102 46 L114 62 L125 40 L136 62 L148 46 L152 74 Z" fill={gold} stroke="#111" strokeWidth="2.2" />
          <path d="M125 30 v12 M119 35 h12" stroke="#111" strokeWidth="3" />
          <rect x="98" y="70" width="54" height="8" fill={robe2} stroke="#111" strokeWidth="1.6" />
        </>
      )}
      {rank === 12 && (
        <>
          <path d="M99 92 C96 60 110 52 125 52 C140 52 154 60 151 92 C160 120 158 140 150 150 C150 120 146 104 144 96 C140 82 110 82 106 96 C104 104 100 120 100 150 C92 140 90 120 99 92 Z" fill="#6b3b1f" stroke="#111" strokeWidth="2" />
          <path d="M102 66 L108 50 L117 60 L125 46 L133 60 L142 50 L148 66 Z" fill={gold} stroke="#111" strokeWidth="2" />
          <circle cx="125" cy="58" r="4" fill={robe} stroke="#111" strokeWidth="1.2" />
          <g transform="translate(168 120)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-8" rx="5" ry="9" fill="#f9c5d1" stroke="#111" strokeWidth="1.2" transform={`rotate(${a})`} />
            ))}
            <circle r="4" fill={gold} stroke="#111" strokeWidth="1" />
          </g>
        </>
      )}
      {rank === 11 && (
        <>
          <path d="M100 98 C98 76 106 70 125 70 C144 70 152 76 150 98 C152 112 150 122 146 128 C146 112 144 104 140 98 Z" fill="#c98a3a" stroke="#111" strokeWidth="2" />
          <path d="M96 76 C98 58 112 52 128 52 C146 52 156 60 156 76 Z" fill={robe2} stroke="#111" strokeWidth="2.2" />
          <rect x="96" y="72" width="60" height="8" rx="2" fill={gold} stroke="#111" strokeWidth="1.6" />
          <path d="M150 60 C170 40 186 40 192 30 C186 52 172 60 154 66 Z" fill="#f2efe6" stroke="#111" strokeWidth="1.6" />
        </>
      )}
    </g>
  );
  return (
    <g>
      <rect x="34" y="34" width="182" height="282" rx="6" fill="#fdf8ea" stroke={gold} strokeWidth="4" />
      <clipPath id={`${id}-court`}>
        <rect x="36" y="36" width="178" height="278" rx="5" />
      </clipPath>
      <g clipPath={`url(#${id}-court)`}>
        {half}
        <g transform={`rotate(180 125 175)`}>{half}</g>
        <line x1="36" y1="175" x2="214" y2="175" stroke="#111" strokeWidth="2" />
      </g>
      <Pip suit={suit} x={60} y={62} size={30} />
      <Pip suit={suit} x={190} y={288} size={30} flip />
    </g>
  );
}

function Ace({ suit, id }) {
  return (
    <g>
      <circle cx={C} cy={175} r="76" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="3" />
      <circle cx={C} cy={175} r="68" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="1.2" strokeDasharray="2 5" />
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} d="M125 92 q6 6 0 12 q-6 -6 0 -12z" fill={`url(#${id}-gold)`} transform={`rotate(${i * 22.5} 125 175)`} />
      ))}
      <Pip suit={suit} x={C} y={175} size={suit === "spades" ? 112 : 100} />
      {suit === "spades" && <text x={C} y={198} textAnchor="middle" fill="#f4e4b0" style={{ font: "700 14px Georgia, serif", letterSpacing: 2 }}>{brandWord()}</text>}
    </g>
  );
}

function Face({ card, id }) {
  const label = RANK_LABEL[card.rank] ?? String(card.rank);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full [backface-visibility:hidden]" aria-label={`${label} of ${card.suit}`}>
      <defs>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#f8f5ee" />
          <stop offset="1" stopColor="#ece6d6" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a6414" />
          <stop offset="0.3" stopColor="#f6dc8c" />
          <stop offset="0.55" stopColor="#c8952c" />
          <stop offset="0.8" stopColor="#fbe7a1" />
          <stop offset="1" stopColor="#7a5410" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="18" fill={`url(#${id}-paper)`} stroke="#cfc6b0" strokeWidth="3" />
      <Corner label={label} suit={card.suit} />
      <g transform={`rotate(180 ${W / 2} ${H / 2})`}>
        <Corner label={label} suit={card.suit} />
      </g>
      {card.rank === 1 && <Ace suit={card.suit} id={id} />}
      {card.rank >= 11 && <Court rank={card.rank} suit={card.suit} id={id} />}
      {card.rank >= 2 && card.rank <= 10 && PIPS[card.rank].map(([x, y], i) => <Pip key={i} suit={card.suit} x={x} y={y} size={card.rank >= 9 ? 50 : 56} flip={y > 175} />)}
    </svg>
  );
}

const BACKS = {
  crimson: ["#5c0a14", "#8f1424", "#3a0610"],
  teal: ["#06343a", "#0d5d66", "#031f24"],
  royal: ["#14195c", "#2a35a8", "#0a0d33"],
  emerald: ["#063d23", "#0f7a45", "#02200f"],
};

function Back({ id, theme = "crimson" }) {
  const [dark, mid, deep] = BACKS[theme] ?? BACKS.crimson;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full [backface-visibility:hidden] [transform:rotateY(180deg)]" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-bk`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0" stopColor={mid} />
          <stop offset="0.7" stopColor={dark} />
          <stop offset="1" stopColor={deep} />
        </radialGradient>
        <linearGradient id={`${id}-bgold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a5410" />
          <stop offset="0.35" stopColor="#f6dc8c" />
          <stop offset="0.6" stopColor="#b8862a" />
          <stop offset="1" stopColor="#fbe7a1" />
        </linearGradient>
        <pattern id={`${id}-guil`} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="11" cy="11" r="10" fill="none" stroke="#f6dc8c" strokeOpacity="0.22" strokeWidth="1" />
          <circle cx="0" cy="0" r="10" fill="none" stroke="#f6dc8c" strokeOpacity="0.16" strokeWidth="1" />
          <circle cx="22" cy="22" r="10" fill="none" stroke="#f6dc8c" strokeOpacity="0.16" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="18" fill="#f8f3e6" stroke="#cfc6b0" strokeWidth="3" />
      <rect x="12" y="12" width={W - 24} height={H - 24} rx="12" fill={`url(#${id}-bk)`} />
      <rect x="12" y="12" width={W - 24} height={H - 24} rx="12" fill={`url(#${id}-guil)`} />
      <rect x="22" y="22" width={W - 44} height={H - 44} rx="8" fill="none" stroke={`url(#${id}-bgold)`} strokeWidth="3" />
      <rect x="29" y="29" width={W - 58} height={H - 58} rx="6" fill="none" stroke={`url(#${id}-bgold)`} strokeWidth="1" strokeDasharray="1 4" />
      {[
        [40, 40],
        [210, 40],
        [40, 310],
        [210, 310],
      ].map(([x, y]) => (
        <path key={`${x}${y}`} d="M0 -10 L10 0 L0 10 L-10 0 Z" transform={`translate(${x} ${y})`} fill={`url(#${id}-bgold)`} />
      ))}
      <g transform="translate(125 175)">
        <circle r="58" fill={deep} stroke={`url(#${id}-bgold)`} strokeWidth="4" />
        <circle r="50" fill="none" stroke={`url(#${id}-bgold)`} strokeWidth="1.2" />
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} d="M0 -62 L4 -56 L0 -50 L-4 -56 Z" fill={`url(#${id}-bgold)`} transform={`rotate(${i * 15})`} />
        ))}
        <text y="9" textAnchor="middle" fill={`url(#${id}-bgold)`} style={{ font: "800 22px Georgia, serif", letterSpacing: 2 }}>
          {brandWord()}
        </text>
      </g>
    </svg>
  );
}

/**
 * A card that shows its back until `card` is given, then flips face up.
 * `width` sets the size (px or any CSS width; height follows the 5 : 7 shape); `state`
 * "win" glows gold, "lose" dims; `lifted` raises it (hover, selected).
 */
export function Card({ card, width = 120, back = "crimson", state, lifted, className, style, onClick, disabled, label }) {
  const id = useId().replace(/:/g, "");
  const faceUp = Boolean(card);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      aria-label={label}
      className={cn("group relative block shrink-0 select-none", onClick && !disabled && "cursor-pointer", className)}
      style={{ width, aspectRatio: "5 / 7", ...style }}
    >
      {/* Lift and shadow outside the 3D flip (a filter would flatten it). */}
      <div
        className={cn(
          "relative h-full w-full transition-[transform,filter,opacity] duration-300 ease-out [perspective:900px]",
          lifted ? "-translate-y-3" : onClick && !disabled ? "group-hover:-translate-y-2" : "",
          state === "lose" && "opacity-60 saturate-[.6]",
        )}
        style={{ filter: `drop-shadow(0 ${lifted ? 18 : 10}px ${lifted ? 20 : 12}px rgba(0,0,0,.55))` }}
      >
        <div
          className="relative h-full w-full rounded-[7%/5%] transition-transform duration-700 [transform-style:preserve-3d] [transition-timing-function:cubic-bezier(.2,.8,.2,1.15)]"
          style={{ transform: `rotateY(${faceUp ? 0 : 180}deg)` }}
        >
          {card && <Face card={card} id={id} />}
          <Back id={id} theme={back} />
          {/* A light sweep across the card as it lands. */}
          {faceUp && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[7%/5%] [backface-visibility:hidden]">
              <div className="absolute -inset-y-4 -left-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-[card-sheen_1.1s_ease-out_0.45s_both]" />
            </div>
          )}
        </div>
        {state === "win" && <div className="pointer-events-none absolute -inset-[5%] rounded-[10%] shadow-[0_0_28px_8px_rgba(251,211,94,.75)] ring-4 ring-amber-300/90 animate-pulse" />}
      </div>
    </Tag>
  );
}
