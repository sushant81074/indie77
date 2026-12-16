// Painted-ink fruit-machine symbols shared by the sevens and fruit machines of 7 Dec 2026: sevens,
// bars, bells and fruit, each in a finish (flame, frost, chrome, storm) so no two machines match.
import { Bolt, H, I, INK, S, Spark, Word, circ, ell, smooth } from "./kit";

/** Fire licking up behind or over a symbol. */
export const Flames = ({ y = 92, k = 1, o = 0.95 }) => (
  <g opacity={o} transform={`translate(50 ${y}) scale(${k}) translate(-50 -92)`}>
    <path d="M18 92c-6-16 4-22 2-36 8 8 10 16 12 22 0-12 6-22 14-30-2 12 4 18 6 28 4-8 10-12 12-22 6 12 6 24 4 32 4-4 8-8 10-16 4 12 2 18-2 22z" fill="url(#gk-orange)" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M30 92c-2-8 2-12 2-20 4 6 6 10 6 14 2-8 6-12 10-18 0 8 2 12 4 18 2-4 6-8 8-14 2 8 2 14 0 20z" fill="url(#gk-yellow)" />
  </g>
);

/** Frost crust and icicles on top of a symbol. */
export const Frost = ({ y = 22, w = 60 }) => (
  <g>
    <path d={`M${50 - w / 2} ${y}c6-6 14-2 20-4s14-4 20 0 14 2 20 4v4c-4 0-4 10-6 10s-2-8-6-8-2 12-5 12-3-10-6-10-2 6-5 6-4-8-7-8v-6z`} fill="url(#gk-ice)" stroke={INK} strokeWidth="1.4" />
    <H d={`M${54 - w / 2} ${y - 1}c8-4 16-2 24-3`} w={1.4} />
  </g>
);

/** Crackling arcs around a symbol. */
export const Zap = ({ seed = 1, c = "#c6f6ff" }) => (
  <g>
    <Bolt x1={8} y1={20} x2={30} y2={40} seed={seed} c={c} w={1.6} />
    <Bolt x1={92} y1={70} x2={70} y2={56} seed={seed + 3} c={c} w={1.6} />
    <Spark x={30} y={40} r={3} c={c} />
    <Spark x={70} y={56} r={3} c={c} />
  </g>
);

const SEVEN = smooth([
  [24, 22, 1],
  [78, 22, 1],
  [78, 34],
  [62, 52],
  [54, 70],
  [52, 86, 1],
  [34, 86, 1],
  [36, 70],
  [44, 52],
  [58, 36, 1],
  [24, 36, 1],
]);

/** A painted seven. `m` is the material, `rim` the outline colour, `k` the size. */
export const Seven = ({ m = "red", rim = "gold", x = 50, y = 54, k = 1, tilt = -6 }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${k}) translate(-50 -54)`}>
    <path d={SEVEN} transform="translate(2.5 3)" fill="#000" opacity=".45" />
    <path d={SEVEN} fill="none" stroke={INK} strokeWidth="9" strokeLinejoin="round" />
    <path d={SEVEN} fill="none" stroke={`url(#gk-${rim})`} strokeWidth="5.4" strokeLinejoin="round" />
    <path d={SEVEN} fill={`url(#gk-${m})`} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    <H d="M28 26h44" w={2.2} />
    <H d="M60 38c-6 8-10 16-12 26" w={1.6} o={0.5} />
  </g>
);

/** Two or three sevens fanned out. */
export const Sevens = ({ n = 3, m = "red", rim = "gold" }) =>
  n === 3 ? (
    <g>
      <Seven m={m} rim={rim} x={28} y={56} k={0.6} tilt={-14} />
      <Seven m={m} rim={rim} x={72} y={56} k={0.6} tilt={10} />
      <Seven m={m} rim={rim} x={50} y={50} k={0.72} tilt={-2} />
    </g>
  ) : (
    <g>
      <Seven m={m} rim={rim} x={36} y={54} k={0.68} tilt={-10} />
      <Seven m={m} rim={rim} x={64} y={52} k={0.68} tilt={6} />
    </g>
  );

/** A BAR brick (one, two or three bars stacked). */
export const Bar = ({ n = 1, m = "black", ink = "gold", word = "BAR" }) => {
  const h = n === 1 ? 26 : 16;
  const ys = n === 1 ? [37] : n === 2 ? [32, 52] : [24, 42, 60];
  return (
    <g>
      {ys.map((y) => (
        <g key={y}>
          <rect x="16" y={y + 2.5} width="70" height={h} rx="3" fill="#000" opacity=".4" />
          <rect x="14" y={y} width="72" height={h} rx="3" fill={`url(#gk-${m})`} stroke={INK} strokeWidth="2.6" />
          <rect x="17" y={y + 3} width="66" height={h - 6} rx="2" fill="none" stroke={`url(#gk-${ink})`} strokeWidth="1.4" />
          <Word y={y + h / 2 + h * 0.26} text={word} size={h * 0.78} font="Roboto Condensed" weight="900" fill={`url(#gk-${ink})`} w={2} ls={1} />
        </g>
      ))}
    </g>
  );
};

export const Bell = ({ m = "gold" }) => (
  <g>
    <S d={ell(52, 86, 30, 5)} o={0.4} />
    <I d="M47 16h6v8h-6z" m="iron" w={1.6} />
    <I d={smooth([[50, 22], [66, 28], [70, 46], [74, 66], [84, 78, 1], [16, 78, 1], [26, 66], [30, 46], [34, 28]])} m={m} />
    <I d="M14 76h72v7H14z" m={m} w={1.8} />
    <I d={circ(50, 86, 6)} m="iron" w={1.6} />
    <H d="M38 32c-4 10-4 26-8 40" w={2.4} />
  </g>
);

export const Cherry = () => (
  <g>
    <path d="M56 16c-10 12-22 26-24 44M56 16c4 14 12 24 20 40" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M56 16c-10 12-22 26-24 44M56 16c4 14 12 24 20 40" stroke="#5a7a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
    <I d="M56 16c10-8 24-6 30 2-10 6-22 6-30-2z" m="green" w={1.6} />
    {[
      [32, 68],
      [70, 66],
    ].map(([x, y]) => (
      <g key={x}>
        <S d={ell(x + 2, y + 18, 14, 3)} o={0.35} />
        <I d={circ(x, y, 17)} m="red" />
        <H d={`M${x - 9} ${y - 6}c2-5 6-8 11-8`} w={2.6} />
      </g>
    ))}
  </g>
);

export const Lemon = () => (
  <g>
    <S d={ell(52, 84, 30, 5)} o={0.35} />
    <I d={smooth([[14, 52], [24, 34], [50, 26], [76, 34], [88, 52], [76, 70], [50, 78], [24, 70]])} m="yellow" />
    <I d="M86 50l8-3-6 8z" m="yellow" w={1.4} />
    <H d="M28 40c8-6 20-8 30-6" w={2.6} />
    {[[40, 56], [56, 62], [64, 48]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r=".9" fill="#7a5a02" />
    ))}
  </g>
);

export const Orange = () => (
  <g>
    <S d={ell(52, 88, 30, 5)} o={0.35} />
    <I d={circ(50, 56, 31)} m="orange" />
    <I d="M50 26c2-6 6-10 10-10" m="green" w={2} />
    <I d="M52 24c8-10 20-10 26-4-8 6-18 8-26 4z" m="green" w={1.6} />
    <H d="M30 44c4-8 12-14 20-14" w={2.8} />
    {Array.from({ length: 8 }, (_, i) => (
      <circle key={i} cx={36 + (i % 4) * 9} cy={52 + Math.floor(i / 4) * 12} r=".9" fill="#6e2502" opacity=".7" />
    ))}
  </g>
);

export const Plum = () => (
  <g>
    <S d={ell(52, 88, 28, 5)} o={0.35} />
    <I d={smooth([[50, 26], [74, 32], [82, 56], [70, 82], [50, 86], [30, 82], [18, 56], [26, 32]])} m="purple" />
    <path d="M50 28c-4 18-4 36 0 56" stroke={INK} strokeWidth="1.4" opacity=".5" fill="none" />
    <I d="M50 26c0-6 2-10 6-14" m="darkwood" w={2} />
    <I d="M54 18c8-6 18-4 22 2-8 4-16 4-22-2z" m="green" w={1.4} />
    <H d="M32 44c2-8 8-12 14-14" w={2.6} />
  </g>
);

export const Grapes = () => (
  <g>
    <I d="M50 10v10" m="darkwood" w={2} />
    <I d="M52 16c10-8 24-6 28 2-10 4-20 4-28-2z" m="green" w={1.6} />
    {[
      [38, 30],
      [52, 28],
      [64, 32],
      [32, 44],
      [46, 44],
      [60, 46],
      [72, 46],
      [40, 58],
      [54, 60],
      [66, 60],
      [46, 72],
      [60, 74],
      [53, 86],
    ].map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <I d={circ(x, y, 8.4)} m="violet" w={1.8} />
        <circle cx={x - 3} cy={y - 3} r="2" fill="#fff" opacity=".5" />
      </g>
    ))}
  </g>
);

export const Watermelon = () => (
  <g>
    <S d={ell(52, 84, 36, 5)} o={0.35} />
    <I d="M10 40h80c0 26-18 42-40 42S10 66 10 40z" m="green" />
    <path d="M15 42h70c-1 21-16 35-35 35S16 63 15 42z" fill="#f2f2d0" />
    <path d="M19 42h62c-1 18-14 30-31 30S20 60 19 42z" fill="url(#gk-red)" stroke={INK} strokeWidth="1" />
    {[[32, 50], [44, 56], [56, 52], [68, 48], [40, 64], [58, 64]].map(([x, y]) => (
      <ellipse key={x + y} cx={x} cy={y} rx="1.6" ry="2.6" fill={INK} />
    ))}
    <path d="M10 40h80" stroke={INK} strokeWidth="2.4" />
  </g>
);

export const Strawberry = () => (
  <g>
    <S d={ell(52, 88, 24, 5)} o={0.35} />
    <I d={smooth([[50, 88, 1], [26, 62], [24, 40], [38, 28], [62, 28], [76, 40], [74, 62]])} m="red" />
    <I d="M34 30l8-8 8 6 8-6 8 8-8 4-8-2-8 2z" m="green" w={1.6} />
    {Array.from({ length: 12 }, (_, i) => (
      <ellipse key={i} cx={36 + (i % 4) * 9 + (Math.floor(i / 4) % 2) * 4} cy={44 + Math.floor(i / 4) * 12} rx="1" ry="1.6" fill="#ffe28a" />
    ))}
  </g>
);

/** A coin emblem for fruit machines: a seven on a disc. */
export const SevenBadge = ({ m = "red" }) => <Seven m={m} rim="gold" k={0.9} tilt={0} />;

/** A wild star burst holding a seven (wild art for machines without a character). */
export const WildBurst = ({ m = "red", ray = "yellow" }) => (
  <g>
    <path d={Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 26 : 44;
      return `${i ? "L" : "M"}${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}`;
    }).join("") + "z"} fill={`url(#gk-${ray})`} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
    <Seven m={m} rim="white" k={0.62} tilt={0} y={52} />
    <Spark x={22} y={22} r={5} />
    <Spark x={80} y={76} r={4} />
  </g>
);
