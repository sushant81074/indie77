// More objects for the 7 Dec 2026 machines (see noir-objects.jsx).
import { P, starPath } from "./noir-busts";
import { Cast, Etch, m, smooth, sym } from "./wild-symbols";

const C = ({ d, c = "gold", edge, w }) => <Cast d={d} metal={P(c)} edge={edge} width={w} />;
const E = ({ d, c = "gold", w, o }) => <Etch d={d} metal={P(c)} width={w} opacity={o} />;
const ring = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const rect = (x, y, w, h, r = 0) =>
  r ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`;
const T = ({ x = 50, y, s, children, fill = "#3f1a05", font = "'Lilita One', sans-serif" }) => (
  <text x={x} y={y} textAnchor="middle" fontFamily={font} fontSize={s} fill={fill}>
    {children}
  </text>
);
const rays = (cx, cy, r1, r2, n, colour = "#fde68a", w = 2) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return <path key={i} d={`M${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}L${cx + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}`} stroke={colour} strokeWidth={w} strokeLinecap="round" />;
  });

// ---- Pirates and paper ----
export const Barrel = () => (
  <g>
    <C d={smooth([[30, 14], [70, 14], [78, 50], [70, 86], [30, 86], [22, 50]])} c="umber" />
    <E d="M40 14c-4 24-4 48 0 72M60 14c4 24 4 48 0 72M50 14v72" c="umber" o={0.5} />
    <C d="M26 26h48v6H26zM23 66h54v6H23z" c="silver" />
    <ellipse cx="50" cy="15" rx="20" ry="4" fill={m("umber")} stroke="#1f0c03" strokeWidth="1" />
    <rect x="38" y="42" width="24" height="16" rx="2" fill="#fef3c7" stroke="#3f1a05" />
    <T y={55} s={11}>
      RUM
    </T>
  </g>
);
export const ShipWheel = () => (
  <g>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return <C key={i} d={`M${50 + Math.cos(a) * 10 - Math.sin(a) * 2.5} ${50 + Math.sin(a) * 10 + Math.cos(a) * 2.5}L${50 + Math.cos(a) * 44 - Math.sin(a) * 3} ${50 + Math.sin(a) * 44 + Math.cos(a) * 3}L${50 + Math.cos(a) * 44 + Math.sin(a) * 3} ${50 + Math.sin(a) * 44 - Math.cos(a) * 3}L${50 + Math.cos(a) * 10 + Math.sin(a) * 2.5} ${50 + Math.sin(a) * 10 - Math.cos(a) * 2.5}z`} c="umber" />;
    })}
    <path d={`${ring(50, 50, 32)}${ring(50, 50, 26)}`} fill={m("umber")} fillRule="evenodd" stroke="#1f0c03" strokeWidth="1.2" />
    <C d={ring(50, 50, 10)} c="gold" />
  </g>
);
export const JollyFlag = () => (
  <g>
    <C d="M16 8h5v86h-5z" c="umber" />
    <path d="M21 14c20-6 40 6 66-2v46c-26 8-46-4-66 2z" fill={m("onyx")} stroke="#000" strokeWidth="1.2" />
    <path d="M21 14c20-6 40 6 66-2v46c-26 8-46-4-66 2z" fill="url(#ws-sheen)" opacity=".4" />
    <ellipse cx="50" cy="31" rx="10" ry="9.5" fill="#f8fafc" />
    <rect x="44" y="37" width="12" height="7" rx="2" fill="#f8fafc" />
    <circle cx="46" cy="32" r="2.4" fill="#000" />
    <circle cx="54" cy="32" r="2.4" fill="#000" />
    <path d="M36 46l28 8M64 46l-28 8" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" />
  </g>
);
/** A sheet of paper or parchment with a heading, lines and an optional seal or picture. */
export const Paper = ({ title, c = "ivory", seal, lines = 4, picture, blue }) => (
  <g>
    <C d={rect(20, 10, 60, 80, 3)} c={blue ? "lapis" : c} />
    {blue ? <path d="M24 24h52M24 40h52M24 56h52M24 72h52M36 14v72M64 14v72" stroke="#bfdbfe" strokeWidth=".6" opacity=".6" /> : null}
    {title ? (
      <T y={26} s={title.length > 6 ? 10 : 13} fill={blue ? "#e0f2fe" : "#3f1a05"} font="'Cinzel', Georgia, serif">
        {title}
      </T>
    ) : null}
    {picture}
    {Array.from({ length: lines }, (_, i) => (
      <path key={i} d={`M28 ${picture ? 66 + i * 6 : 38 + i * 9}h${i % 2 ? 36 : 44}`} stroke={blue ? "#e0f2fe" : "#6d5a37"} strokeWidth="1.6" opacity=".8" />
    ))}
    {seal ? (
      <g>
        <circle cx="66" cy="78" r="9" fill={m("e-crimson")} stroke="#220303" strokeWidth="1" />
        <path d={starPath(66, 78, 4.5)} fill="#fca5a5" />
      </g>
    ) : null}
  </g>
);
export const Wanted = () => (
  <Paper title="WANTED" c="ivory" lines={2} picture={<g><rect x="32" y="32" width="36" height="28" fill="#c9b48a" /><circle cx="50" cy="42" r="7" fill="#6d5a37" /><path d="M38 60c2-8 22-8 24 0z" fill="#6d5a37" /></g>} />
);
export const TreasureMap = () => (
  <g>
    <C d="M12 22l24-8 28 8 24-8v64l-24 8-28-8-24 8z" c="ivory" />
    <path d="M36 14v64M64 22v64" stroke="#c9b48a" strokeWidth="1" />
    <path d="M22 66c8-8 14-2 20-10s14-10 18-4 10 4 14-6" stroke="#b91c1c" strokeWidth="2" strokeDasharray="3 3" fill="none" />
    <path d="M70 40l8 8M78 40l-8 8" stroke="#b91c1c" strokeWidth="3" strokeLinecap="round" />
    <path d="M22 30c4-4 10-4 12 2-4 4-10 2-12-2z" fill={m("e-emerald")} />
  </g>
);
export const Letter = () => (
  <g>
    <C d={rect(12, 26, 76, 50, 3)} c="ivory" />
    <path d="M12 28l38 28 38-28" stroke="#6d5a37" strokeWidth="1.6" fill="none" />
    <path d={"M50 54c-6-6-14-2-14 4 0 8 14 14 14 14s14-6 14-14c0-6-8-10-14-4z"} fill={m("e-crimson")} stroke="#220303" strokeWidth="1" />
  </g>
);

// ---- Crime, office and customs ----
export const Phone = () => (
  <g>
    <C d={rect(30, 10, 40, 80, 6)} c="onyx" />
    <rect x="34" y="18" width="32" height="44" rx="2" fill={m("e-cyan")} />
    <path d="M38 26h20M38 32h14M38 38h22" stroke="#e0f2fe" strokeWidth="1.4" opacity=".8" />
    {[0, 1, 2].map((r) =>
      [0, 1, 2].map((k) => <rect key={`${r}${k}`} x={36 + k * 10} y={66 + r * 7} width="7" height="5" rx="1" fill={m("silver")} />),
    )}
    <C d="M60 4h4v8h-4z" c="onyx" />
  </g>
);
export const CashStack = () => (
  <g>
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <C d={rect(14 + i * 4, 58 - i * 14, 66, 22, 2)} c="emerald" />
        <circle cx={47 + i * 4} cy={69 - i * 14} r="6" fill="none" stroke="#bbf7d0" strokeWidth="1.4" />
        <T x={47 + i * 4} y={73 - i * 14} s={10} fill="#bbf7d0">
          $
        </T>
      </g>
    ))}
    <C d="M42 28h14v52H42z" c="gold" w={1} />
  </g>
);
export const Dossier = () => (
  <g>
    <C d="M14 24h26l6 6h40v58H14z" c="amber" />
    <C d="M18 34h68v52H18z" c="ivory" />
    <rect x="26" y="42" width="20" height="24" fill="#6d5a37" />
    <circle cx="36" cy="50" r="5" fill="#c9b48a" />
    <path d="M52 46h26M52 54h22M52 62h26M26 74h52" stroke="#6d5a37" strokeWidth="1.6" />
    <rect x="50" y="68" width="32" height="12" fill="none" stroke="#b91c1c" strokeWidth="2" transform="rotate(-10 66 74)" />
    <T x={66} y={78} s={8} fill="#b91c1c">
      SECRET
    </T>
  </g>
);
export const Passport = () => (
  <g>
    <C d={rect(24, 10, 52, 78, 4)} c="crimson" />
    <circle cx="50" cy="44" r="13" fill="none" stroke={m("gold")} strokeWidth="2" />
    <path d="M37 44h26M50 31c-6 8-6 18 0 26M50 31c6 8 6 18 0 26" stroke={m("gold")} strokeWidth="1.4" fill="none" />
    <T y={74} s={9} fill="#fde68a" font="'Cinzel', Georgia, serif">
      PASSPORT
    </T>
  </g>
);
export const Ticket = ({ word = "BOARDING", c = "cyan", gold }) => (
  <g>
    <C d="M10 30h80v12a6 6 0 0 0 0 12v12H10V54a6 6 0 0 0 0-12z" c={gold ? "gold" : "ivory"} />
    <path d="M64 30v40" stroke="#6d5a37" strokeWidth="1.2" strokeDasharray="3 3" />
    <rect x="14" y="34" width="46" height="8" fill={m(`e-${c}`)} />
    <T x={37} y={58} s={word.length > 6 ? 9 : 13} fill="#3f1a05">
      {word}
    </T>
    {gold ? <path d={starPath(77, 50, 7)} fill={m("e-crimson")} /> : <path d="M70 46l12 4-12 4z" fill={m(`e-${c}`)} />}
  </g>
);
export const Stamp = () => (
  <g>
    <C d={rect(40, 10, 20, 10, 3)} c="umber" />
    <C d="M44 20h12l2 26H42z" c="umber" />
    <C d={rect(22, 46, 56, 14, 3)} c="onyx" />
    <rect x="18" y="66" width="64" height="24" rx="3" fill="none" stroke="#dc2626" strokeWidth="3" />
    <T y={84} s={15} fill="#dc2626">
      CLEARED
    </T>
  </g>
);
export const Suitcase = () => (
  <g>
    <C d="M38 26V16h24v10h-6v-4H44v4z" c="onyx" />
    <C d={rect(12, 26, 76, 56, 6)} c="umber" />
    <C d="M28 26h6v56h-6zM66 26h6v56h-6z" c="gold" w={1} />
    <path d="M12 52h76" stroke="#1f0c03" strokeWidth="1.6" />
    <text x="50" y="64" textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="22" fill="#fde68a" stroke="#3f1a05" strokeWidth="2" paintOrder="stroke">
      ?
    </text>
  </g>
);
export const XrayTray = () => (
  <g>
    <C d="M8 64h84l-8 20H16z" c="slate" />
    <rect x="18" y="18" width="64" height="46" rx="4" fill="#062b33" stroke={m("cyan")} strokeWidth="2" />
    <rect x="28" y="30" width="44" height="28" rx="3" fill="none" stroke="#67e8f9" strokeWidth="1.6" />
    <path d="M34 44h10l4-6 4 12 4-6h10" stroke="#a5f3fc" strokeWidth="1.8" fill="none" />
    <path d="M18 24h64" stroke="#22d3ee" strokeWidth="2" opacity=".7" />
  </g>
);
export const Radio = () => (
  <g>
    <C d="M70 8l4 2-8 22h-4z" c="silver" />
    <C d={rect(18, 30, 64, 54, 5)} c="olive" />
    <rect x="24" y="36" width="34" height="18" rx="2" fill="#1a1f0a" />
    <path d="M28 46l4-4 4 6 4-8 4 10 4-6 4 2" stroke="#bef264" strokeWidth="1.4" fill="none" />
    <C d={ring(70, 45, 6)} c="silver" />
    <C d={ring(70, 66, 6)} c="silver" />
    {[0, 1, 2, 3].map((i) => (
      <path key={i} d={`M24 ${62 + i * 5}h34`} stroke="#141804" strokeWidth="1.8" />
    ))}
  </g>
);
export const DogTags = () => (
  <g>
    <path d="M30 8c-6 30 6 40 20 46M70 8c6 30-6 40-20 46" stroke={m("silver")} strokeWidth="2" strokeDasharray="2 1.4" fill="none" />
    <C d={rect(26, 48, 28, 40, 10)} c="silver" />
    <C d={rect(46, 44, 28, 40, 10)} c="silver" />
    {[0, 1, 2, 3].map((i) => (
      <path key={i} d={`M52 ${56 + i * 6}h${16 - (i % 2) * 5}`} stroke="#273344" strokeWidth="1.6" />
    ))}
  </g>
);
export const ValourMedal = () => (
  <g>
    <path d="M36 8h28l-4 34H40z" fill={m("e-crimson")} stroke="#220303" strokeWidth="1" />
    <path d="M46 8h8v34h-8z" fill={m("e-lapis")} />
    <C d={starPath(50, 64, 28, 12)} c="gold" />
    <C d={ring(50, 64, 9)} c="bronze" />
    <path d={starPath(50, 64, 5)} fill={m("gold")} />
  </g>
);
export const Revolver = () => (
  <g>
    <C d="M10 34h52v12H10z" c="silver" />
    <C d="M8 30h6v6H8z" c="silver" />
    <C d={rect(50, 30, 22, 22, 4)} c="silver" />
    <C d={ring(58, 41, 8)} c="onyx" />
    <C d={smooth([[66, 50], [76, 52], [82, 66], [86, 86, 1], [72, 88, 1], [68, 70], [62, 58]])} c="umber" />
    <path d="M58 52c0 8 4 12 8 12" stroke={m("silver")} strokeWidth="2.4" fill="none" />
    <C d="M70 26l8-4 2 6-8 4z" c="silver" />
  </g>
);
export const Saddlebag = () => (
  <g>
    <C d="M16 24c10-6 58-6 68 0l-4 62H20z" c="umber" />
    <C d={smooth([[16, 26], [50, 22], [84, 26], [82, 54], [50, 60], [18, 54]])} c="umber" />
    <C d="M44 52h12v14H44z" c="gold" />
    <E d="M22 34c18-4 38-4 56 0M24 76c16 2 36 2 52 0" c="umber" />
    <path d="M14 22c10-14 62-14 72 0" stroke={m("umber")} strokeWidth="4" fill="none" />
  </g>
);
export const SheriffStar = ({ c = "gold" }) => (
  <g>
    <C d={starPath(50, 50, 42, 20)} c={c} />
    {Array.from({ length: 5 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      return <circle key={i} cx={50 + Math.cos(a) * 40} cy={50 + Math.sin(a) * 40} r="4.4" fill={m(c)} stroke="#4a2a04" strokeWidth="1" />;
    })}
    <C d={ring(50, 50, 14)} c={c === "gold" ? "silver" : "gold"} />
    <T y={54} s={9} fill="#3f1a05" font="'Cinzel', Georgia, serif">
      LAW
    </T>
  </g>
);
export const Bottle = () => (
  <g>
    <C d="M44 8h12v8H44z" c="onyx" />
    <path d={smooth([[45, 16], [45, 30], [32, 40], [30, 54], [30, 86], [70, 86], [70, 54], [68, 40], [55, 30], [55, 16]])} fill={m("e-amber")} stroke="#2a1802" strokeWidth="1.4" />
    <path d={smooth([[45, 16], [45, 30], [32, 40], [30, 54], [30, 86], [70, 86], [70, 54], [68, 40], [55, 30], [55, 16]])} fill="url(#ws-sheen)" />
    <rect x="34" y="54" width="32" height="20" fill="#fef3c7" stroke="#3f1a05" />
    <T y={68} s={9}>
      XXX
    </T>
  </g>
);
export const Horseshoe = () => (
  <g>
    <C d="M22 86l-2-34c0-20 14-34 30-34s30 14 30 34l-2 34h-14l2-34c0-12-8-20-16-20s-16 8-16 20l2 34z" c="silver" />
    {[
      [26, 74],
      [24, 58],
      [30, 40],
      [74, 74],
      [76, 58],
      [70, 40],
    ].map(([x, y]) => (
      <rect key={x + y} x={x - 2} y={y - 3} width="4" height="6" rx="1" fill="#273344" />
    ))}
  </g>
);
export const Handcuffs = () => (
  <g>
    <C d={`${ring(30, 58, 20)}${ring(30, 58, 13)}`} c="silver" />
    <C d={`${ring(70, 58, 20)}${ring(70, 58, 13)}`} c="silver" />
    <path d="M44 44c4-6 8-6 12 0" stroke={m("silver")} strokeWidth="5" fill="none" strokeDasharray="4 2" />
    <C d={rect(20, 34, 14, 10, 2)} c="silver" />
    <C d={rect(66, 34, 14, 10, 2)} c="silver" />
  </g>
);
export const KeyRing = () => (
  <g>
    <path d={ring(50, 26, 14)} fill="none" stroke={m("gold")} strokeWidth="4" />
    {[-30, 0, 30].map((a, i) => (
      <g key={a} transform={`rotate(${a} 50 26)`}>
        <C d={`M46 38h8v40h6v6h-6v4h-8z`} c={i === 1 ? "gold" : "bronze"} />
        <C d={ring(50, 44, 7)} c={i === 1 ? "gold" : "bronze"} />
      </g>
    ))}
  </g>
);
export const RiotShield = () => (
  <g>
    <C d={rect(22, 8, 56, 84, 10)} c="slate" />
    <rect x="30" y="18" width="40" height="18" rx="3" fill="#9fd3ff" opacity=".7" stroke="#0b0f15" />
    <T y={60} s={14} fill="#f1f5f9">
      POLICE
    </T>
    <path d="M30 70h40M30 78h40" stroke="#f1f5f9" strokeWidth="1.6" opacity=".6" />
  </g>
);
export const Searchlight = () => (
  <g>
    <path d="M40 34L4 4h48z" fill="#fff7c2" opacity=".45" />
    <C d={ring(46, 44, 20)} c="silver" />
    <circle cx="46" cy="44" r="14" fill="#fffbe6" stroke="#8fa3ba" strokeWidth="1" />
    <C d="M40 62h12l8 24H32z" c="onyx" />
    <C d="M24 86h44v6H24z" c="onyx" />
  </g>
);

// ---- Music ----
export const Guitar = () => (
  <g>
    <C d="M58 8l12 4-22 44-8-4z" c="onyx" />
    <C d="M62 4l12 4-2 6-12-4z" c="silver" />
    <C d={smooth([[40, 46], [52, 50], [56, 60], [50, 66], [58, 78], [50, 92], [30, 92], [18, 80], [22, 66], [16, 56], [26, 46]])} c="crimson" />
    <circle cx="36" cy="70" r="5" fill="#0b0f15" />
    <path d="M44 52L26 86" stroke="#f1f5f9" strokeWidth=".8" />
    <rect x="28" y="76" width="12" height="4" fill={m("silver")} transform="rotate(30 34 78)" />
  </g>
);
export const Boombox = () => (
  <g>
    <path d="M28 26c0-14 44-14 44 0" stroke={m("silver")} strokeWidth="4" fill="none" />
    <C d={rect(8, 26, 84, 54, 6)} c="silver" />
    <C d={ring(28, 58, 13)} c="onyx" />
    <C d={ring(72, 58, 13)} c="onyx" />
    <circle cx="28" cy="58" r="5" fill={m("silver")} />
    <circle cx="72" cy="58" r="5" fill={m("silver")} />
    <rect x="40" y="32" width="20" height="12" rx="2" fill="#0b0f15" />
    <rect x="42" y="50" width="16" height="10" rx="1" fill={m("e-cyan")} />
  </g>
);
export const Jacket = () => (
  <g>
    <C d="M30 12l20 10 20-10 18 14 4 62H66l-2-30v30H36V58l-2 30H8l4-62z" c="onyx" />
    <C d="M30 12l20 22-10 20-14-30zM70 12L50 34l10 20 14-30z" c="onyx" w={1} />
    {[
      [24, 40],
      [76, 40],
      [22, 54],
      [78, 54],
    ].map(([x, y]) => (
      <circle key={x + y} cx={x} cy={y} r="2" fill={m("silver")} />
    ))}
    <path d="M60 60l8 0-4 8z" fill={m("e-crimson")} />
    <path d="M50 34v54" stroke={m("silver")} strokeWidth="1.6" strokeDasharray="2 2" />
  </g>
);
export const Speaker = () => (
  <g>
    <C d={rect(22, 8, 56, 84, 4)} c="onyx" />
    <C d={ring(50, 32, 14)} c="slate" />
    <C d={ring(50, 68, 18)} c="slate" />
    <circle cx="50" cy="32" r="5" fill="#0b0f15" />
    <circle cx="50" cy="68" r="7" fill="#0b0f15" />
    <path d="M84 40c4 6 4 14 0 20M90 34c6 10 6 22 0 32M16 40c-4 6-4 14 0 20M10 34c-6 10-6 22 0 32" stroke="#f472b6" strokeWidth="2" fill="none" strokeLinecap="round" />
  </g>
);
export const Vinyl = () => (
  <g>
    <circle cx="50" cy="50" r="42" fill="#0b0f15" stroke="#4b5366" strokeWidth="1.4" />
    {[36, 30, 24].map((r) => (
      <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#4b5366" strokeWidth=".8" />
    ))}
    <circle cx="50" cy="50" r="14" fill={m("e-rose")} />
    <circle cx="50" cy="50" r="2.4" fill="#000" />
    <path d="M24 26c8-8 20-12 30-12" stroke="#fff" strokeOpacity=".35" strokeWidth="2" fill="none" />
  </g>
);

// ---- Food ----
export const HotDog = () => (
  <g>
    <C d={smooth([[10, 50], [20, 40], [80, 40], [90, 50], [80, 62], [20, 62]])} c="amber" />
    <C d={smooth([[6, 46], [14, 40], [86, 40], [94, 46], [86, 52], [14, 52]])} c="crimson" />
    <path d="M18 44c6-4 10 4 16 0s10 4 16 0 10 4 16 0 10 4 14 0" stroke="#fde047" strokeWidth="2.6" fill="none" />
    <C d={smooth([[8, 54], [20, 62], [80, 62], [92, 54], [86, 72], [14, 72]])} c="amber" />
  </g>
);
export const Milkshake = () => (
  <g>
    <path d="M58 4l-6 30" stroke="#dc2626" strokeWidth="4" />
    <path d="M36 30c-6-12 6-20 14-16 8-6 22 2 16 16z" fill="#fff1f2" stroke="#9f1239" strokeWidth="1" />
    <circle cx="52" cy="14" r="5" fill="#dc2626" />
    <C d="M26 32h48l-8 58H34z" c="rose" />
    <C d="M24 30h52v6H24z" c="silver" />
    <path d="M32 50h36M34 70h32" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
  </g>
);
export const Donut = () => (
  <g>
    <path d={`${ring(50, 52, 38)}${ring(50, 52, 12)}`} fill={m("e-amber")} fillRule="evenodd" stroke="#2a1802" strokeWidth="1.4" />
    <path d={smooth([[16, 46], [22, 26], [42, 16], [62, 16], [80, 26], [86, 46], [80, 58], [70, 52], [62, 60], [50, 54], [40, 62], [30, 54], [20, 60]])} fill={m("e-rose")} stroke="#26030f" strokeWidth="1" />
    <circle cx="50" cy="52" r="12" fill="#1a1008" />
    {[
      [30, 30, 20],
      [44, 24, -30],
      [60, 26, 50],
      [72, 38, 10],
      [26, 44, -40],
      [70, 50, 70],
    ].map(([x, y, a]) => (
      <rect key={x} x={x - 4} y={y - 1} width="8" height="2.4" rx="1" fill={x % 4 ? "#fde047" : "#67e8f9"} transform={`rotate(${a} ${x} ${y})`} />
    ))}
  </g>
);
export const Burger = () => (
  <g>
    <C d={smooth([[12, 44], [20, 22], [50, 12], [80, 22], [88, 44]])} c="amber" />
    {[
      [30, 24],
      [44, 18],
      [58, 20],
      [70, 28],
    ].map(([x, y]) => (
      <ellipse key={x} cx={x} cy={y} rx="2" ry="1.2" fill="#fff7c2" />
    ))}
    <path d="M10 46c8 6 14 0 20 4s12-2 20 2 14-4 20 0 12-2 20 0v4H10z" fill={m("e-emerald")} />
    <C d={rect(10, 52, 80, 10, 4)} c="crimson" />
    <path d="M10 64h80l-8 6H18z" fill="#fde047" />
    <C d={rect(10, 66, 80, 10, 4)} c="umber" />
    <C d={smooth([[12, 78], [88, 78], [84, 90], [16, 90]])} c="amber" />
  </g>
);
export const Fries = () => (
  <g>
    {[24, 32, 40, 48, 56, 64, 72].map((x, i) => (
      <C key={x} d={rect(x, 10 + (i % 3) * 6, 7, 44, 1)} c="gold" w={1} />
    ))}
    <C d="M18 40h64l-8 50H26z" c="crimson" />
    <path d="M36 62c4 8 24 8 28 0" stroke="#fde047" strokeWidth="3" fill="none" />
    <path d={starPath(50, 56, 6)} fill="#fde047" />
  </g>
);
export const Pretzel = () => (
  <g>
    <path d="M30 78C6 70 8 34 30 28c14-4 22 10 20 24M70 78c24-8 22-44 0-50-14-4-22 10-20 24M50 52c-6 12-18 22-28 28M50 52c6 12 18 22 28 28" stroke={m("e-amber")} strokeWidth="11" fill="none" strokeLinecap="round" />
    <path d="M30 78C6 70 8 34 30 28c14-4 22 10 20 24M70 78c24-8 22-44 0-50-14-4-22 10-20 24M50 52c-6 12-18 22-28 28M50 52c6 12 18 22 28 28" stroke="#2a1802" strokeWidth="1" fill="none" />
    {[
      [20, 40],
      [36, 30],
      [72, 34],
      [82, 52],
      [40, 70],
      [60, 66],
    ].map(([x, y]) => (
      <rect key={x} x={x} y={y} width="3" height="2" fill="#fff" />
    ))}
  </g>
);
export const Stein = () => (
  <g>
    <path d="M70 34h10c6 0 8 4 8 10v16c0 6-2 10-8 10H70" stroke={m("silver")} strokeWidth="6" fill="none" />
    <C d={rect(20, 26, 52, 64, 4)} c="silver" />
    <rect x="26" y="34" width="40" height="50" fill={m("e-amber")} opacity=".9" />
    <path d="M18 30c0-12 8-16 14-12 4-8 18-8 22 0 6-4 18 0 18 12z" fill="#fffbeb" stroke="#c9b48a" strokeWidth="1" />
    {[34, 46, 58].map((x) => (
      <circle key={x} cx={x} cy={50 + (x % 7)} r="2" fill="#fde68a" />
    ))}
  </g>
);
export const Dartboard = () => (
  <g>
    {[42, 34, 26, 18, 10].map((r, i) => (
      <circle key={r} cx="50" cy="50" r={r} fill={i % 2 ? m("e-crimson") : m("ivory")} stroke="#1f0c03" strokeWidth="1" />
    ))}
    <circle cx="50" cy="50" r="4" fill={m("e-emerald")} />
    <path d="M50 8v84M8 50h84M20 20l60 60M80 20L20 80" stroke="#1f0c03" strokeWidth=".8" opacity=".6" />
    <path d="M52 48l30-26" stroke={m("silver")} strokeWidth="3" />
    <path d="M80 24l8-6-2 10z" fill={m("e-lapis")} />
  </g>
);
export const MooseHead = () => (
  <g>
    <C d="M30 30c-12-2-22-10-22-22 4 6 8 8 12 6 0 6 4 8 8 6 0 4 4 6 8 4z" c="ivory" />
    <C d="M70 30c12-2 22-10 22-22-4 6-8 8-12 6 0 6-4 8-8 6 0 4-4 6-8 4z" c="ivory" />
    <C d={sym([[50, 24], [40, 26], [34, 34], [34, 50], [38, 64], [40, 78], [44, 88], [50, 90]])} c="umber" />
    <C d={sym([[50, 70], [42, 72], [40, 82], [44, 90], [50, 92]])} c="bronze" />
    <ellipse cx="45" cy="84" rx="2" ry="3" fill="#000" />
    <ellipse cx="55" cy="84" rx="2" ry="3" fill="#000" />
    <circle cx="40" cy="46" r="2.4" fill="#000" />
    <circle cx="60" cy="46" r="2.4" fill="#000" />
    <C d="M24 92h52v6H24z" c="umber" />
  </g>
);

// ---- Weather ----
export const Umbrella = () => (
  <g>
    <C d="M10 52c4-24 22-38 40-38s36 14 40 38c-6-4-12-4-16 0-4-4-12-4-16 0-4-4-12-4-16 0-4-4-10-4-16 0-4-4-10-4-16 0z" c="crimson" />
    <path d="M50 14c-8 12-10 26-8 38M50 14c8 12 10 26 8 38" stroke="#220303" strokeWidth="1" fill="none" />
    <path d="M50 52v32c0 6-8 6-8 0" stroke={m("onyx")} strokeWidth="4" fill="none" strokeLinecap="round" />
    {[20, 34, 66, 80].map((x) => (
      <ellipse key={x} cx={x} cy={70 + (x % 9)} rx="2" ry="4" fill="#fde047" />
    ))}
  </g>
);
export const Boots = () => (
  <g>
    {[0, 1].map((i) => (
      <g key={i} transform={`translate(${i * 30} ${i * 4})`}>
        <C d="M20 14h20v52h18c6 0 8 6 8 12v6H20z" c="amber" />
        <C d="M18 10h24v8H18z" c="amber" />
        <path d="M20 80h46" stroke="#2a1802" strokeWidth="3" />
      </g>
    ))}
  </g>
);
export const Rainbow = () => (
  <g>
    {["#ef4444", "#f59e0b", "#fde047", "#22c55e", "#3b82f6", "#8b5cf6"].map((c, i) => (
      <path key={c} d={`M${10 + i * 5} 74a${40 - i * 5} ${40 - i * 5} 0 0 1 ${80 - i * 10} 0`} stroke={c} strokeWidth="5.4" fill="none" />
    ))}
    <path d="M4 76c0-8 8-10 12-6 2-8 14-8 16 0 6-2 10 2 8 8H6z" fill="#f8fafc" stroke="#94a3b8" />
    <path d="M60 76c0-8 8-10 12-6 2-8 14-8 16 0 6-2 10 2 8 8H62z" fill="#f8fafc" stroke="#94a3b8" />
    <circle cx="50" cy="66" r="8" fill={m("gold")} stroke="#4a2a04" />
  </g>
);
export const Cloud = () => (
  <g>
    <path d="M14 58c-6-12 4-24 16-20 2-14 20-20 30-8 10-6 26 0 24 14 10 2 12 18 0 20H20c-4 0-6-2-6-6z" fill={m("slate")} stroke="#0b0f15" strokeWidth="1.4" />
    <path d="M14 58c-6-12 4-24 16-20 2-14 20-20 30-8 10-6 26 0 24 14 10 2 12 18 0 20H20c-4 0-6-2-6-6z" fill="url(#ws-sheen)" />
    <path d="M52 64l-10 16h10l-6 16 18-22H52l6-10z" fill={m("gold")} stroke="#4a2a04" strokeWidth="1" />
    {[24, 34, 72, 80].map((x) => (
      <circle key={x} cx={x} cy={78 + (x % 6)} r="3.6" fill={m("gold")} stroke="#4a2a04" strokeWidth=".6" />
    ))}
  </g>
);
export const Drop = () => (
  <g>
    <C d={smooth([[50, 6, 1], [66, 36], [74, 58], [66, 80], [50, 88], [34, 80], [26, 58], [34, 36]])} c="gold" />
    <path d="M40 54c0-8 4-14 8-18" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
  </g>
);

// ---- Sea and war ----
export const Torpedo = () => (
  <g>
    <C d={smooth([[8, 50], [16, 40], [70, 40], [80, 44], [80, 56], [70, 60], [16, 60]])} c="slate" />
    <C d="M80 40l10-8v36l-10-8z" c="onyx" />
    <C d={smooth([[8, 50], [16, 40], [24, 40], [24, 60], [16, 60]])} c="crimson" />
    <path d="M34 40v20M60 40v20" stroke="#0b0f15" strokeWidth="1.2" />
    {[94, 98].map((x) => (
      <circle key={x} cx={x - 6} cy={x === 94 ? 22 : 78} r="3" fill="#bfe3ff" opacity=".7" />
    ))}
  </g>
);
export const DivingHelmet = () => (
  <g>
    <C d={ring(50, 46, 34)} c="bronze" />
    <circle cx="50" cy="46" r="18" fill="#0c2a3e" stroke={m("gold")} strokeWidth="4" />
    <path d="M38 36l10-4" stroke="#bfe3ff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    <C d={ring(22, 36, 7)} c="gold" />
    <C d={ring(78, 36, 7)} c="gold" />
    <C d="M22 76h56l4 14H18z" c="bronze" />
    {[30, 44, 56, 70].map((x) => (
      <circle key={x} cx={x} cy="83" r="2" fill={m("silver")} />
    ))}
  </g>
);
export const Periscope = () => (
  <g>
    <path d="M4 82c12-4 22-4 34 0s22 4 34 0 18-4 24 0v12H4z" fill={m("e-lapis")} />
    <C d="M44 30h12v54H44z" c="slate" />
    <C d="M30 14h26v20H30z" c="slate" />
    <rect x="30" y="18" width="6" height="12" fill="#9fd3ff" />
    <path d="M30 24H4" stroke="#fff7c2" strokeWidth="1.4" strokeDasharray="3 3" />
    <C d="M42 52h16v6H42z" c="onyx" />
  </g>
);
export const Sonar = () => (
  <g>
    <circle cx="50" cy="50" r="42" fill="#03261b" stroke={m("silver")} strokeWidth="4" />
    {[32, 22, 12].map((r) => (
      <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#22c55e" strokeWidth="1" opacity=".7" />
    ))}
    <path d="M50 50L84 30A40 40 0 0 0 50 8z" fill="#22c55e" opacity=".35" />
    <path d="M50 8v84M8 50h84" stroke="#22c55e" strokeWidth=".6" opacity=".5" />
    <circle cx="66" cy="32" r="3.4" fill="#bbf7d0" />
    <circle cx="34" cy="64" r="2.4" fill="#bbf7d0" />
  </g>
);

// ---- Romance ----
export const Bouquet = () => (
  <g>
    {[
      [34, 30, "rose"],
      [52, 22, "crimson"],
      [66, 34, "rose"],
      [44, 44, "crimson"],
      [60, 48, "rose"],
    ].map(([x, y, c]) => (
      <g key={x + y}>
        <circle cx={x} cy={y} r="11" fill={m(`e-${c}`)} stroke="#26030f" strokeWidth="1" />
        <path d={`M${x - 5} ${y}c2-6 8-6 10 0M${x - 3} ${y + 4}c2 2 4 2 6 0`} stroke="#fda4af" strokeWidth="1.2" fill="none" />
      </g>
    ))}
    <C d="M34 56h32l-10 36h-12z" c="ivory" />
    <C d="M40 64l20 0-6 8h-8z" c="crimson" />
  </g>
);
export const Perfume = () => (
  <g>
    <C d="M42 8h16v12H42z" c="gold" />
    <C d="M46 20h8v8h-8z" c="gold" />
    <path d={smooth([[50, 28], [26, 40], [20, 64], [30, 86], [70, 86], [80, 64], [74, 40]])} fill={m("e-plum")} stroke="#1a041a" strokeWidth="1.4" />
    <path d={smooth([[50, 28], [26, 40], [20, 64], [30, 86], [70, 86], [80, 64], [74, 40]])} fill="url(#ws-sheen)" />
    <path d="M34 50c2-8 8-12 14-12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".6" fill="none" />
    <path d="M70 12c6-2 10 2 14 0M72 20c6 0 10 4 14 2" stroke="#f5d0fe" strokeWidth="1.4" fill="none" />
  </g>
);
export const Ring = () => (
  <g>
    <path d={`${ring(50, 62, 28)}${ring(50, 62, 21)}`} fill={m("gold")} fillRule="evenodd" stroke="#4a2a04" strokeWidth="1.2" />
    <path d="M36 30l14-20 14 20-14 10z" fill="#e0f2fe" stroke="#6d9fd1" strokeWidth="1.2" />
    <path d="M36 30h28M50 10l-6 20 6 10 6-10z" stroke="#6d9fd1" strokeWidth=".8" fill="none" />
    <C d="M40 34h20l-4 6H44z" c="gold" />
    {rays(50, 22, 18, 24, 8, "#fff", 1.2)}
  </g>
);
export const BrokenHeart = () => (
  <g>
    <path d="M48 26c-8-14-38-12-38 12 0 20 22 34 38 50l-6-22 8-12-6-12z" fill={m("e-crimson")} stroke="#220303" strokeWidth="1.4" />
    <path d="M54 26c8-14 38-12 38 12 0 20-22 34-38 50l4-22-8-12 6-12z" fill={m("e-crimson")} stroke="#220303" strokeWidth="1.4" transform="translate(4 2) rotate(6 54 50)" />
    <path d="M22 32c4-6 12-8 18-6" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".6" />
  </g>
);
export const Lipstick = () => (
  <g>
    <C d="M40 8l20 0 0 14-20 10z" c="crimson" />
    <C d="M38 32h24v14H38z" c="gold" />
    <C d={rect(34, 46, 32, 46, 3)} c="onyx" />
    <path d="M38 52h24" stroke={m("gold")} strokeWidth="2" />
    <path d="M70 70c6-4 14-4 20 0-6 4-14 4-20 0z" fill={m("e-crimson")} />
  </g>
);

// ---- Sideshow and lab ----
export const CrystalBall = () => (
  <g>
    <circle cx="50" cy="44" r="34" fill={m("e-violet")} stroke="#12062b" strokeWidth="1.4" />
    <circle cx="50" cy="44" r="34" fill="url(#ws-sheen)" />
    <path d="M36 36c6-8 16-6 18 2s-8 12-4 16 14 2 16-6" stroke="#e9d5ff" strokeWidth="2" fill="none" opacity=".8" />
    <circle cx="40" cy="30" r="5" fill="#fff" opacity=".7" />
    <C d="M28 74h44l6 16H22z" c="gold" />
  </g>
);
export const SnakeBasket = () => (
  <g>
    <C d={smooth([[22, 56], [78, 56], [74, 90], [26, 90]])} c="amber" />
    <path d="M24 64h52M25 74h50M26 84h48" stroke="#2a1802" strokeWidth="1.2" />
    <path d="M30 56v34M42 56v34M54 56v34M66 56v34" stroke="#2a1802" strokeWidth=".8" opacity=".5" />
    <path d="M50 56c-10-10 10-16 0-26s6-18 10-16" stroke={m("e-emerald")} strokeWidth="9" fill="none" strokeLinecap="round" />
    <path d={smooth([[52, 12], [64, 8], [72, 16], [66, 24], [56, 22]])} fill={m("e-emerald")} stroke="#03200f" strokeWidth="1" />
    <circle cx="64" cy="14" r="1.8" fill="#fde047" />
    <path d="M72 18l8 2-8 2" stroke="#dc2626" strokeWidth="1.4" fill="none" />
  </g>
);
export const RingmasterHat = () => (
  <g>
    <C d="M30 66l2-54h36l2 54z" c="crimson" />
    <C d="M30 54h40v8H30z" c="gold" />
    <C d={smooth([[10, 70], [30, 64], [50, 64], [70, 64], [90, 70], [70, 76], [50, 76], [30, 76]])} c="onyx" />
    <path d={starPath(50, 36, 9)} fill={m("gold")} stroke="#4a2a04" />
  </g>
);
export const Robot = () => (
  <g>
    <path d="M50 6v10" stroke={m("silver")} strokeWidth="3" />
    <circle cx="50" cy="6" r="4" fill="#f87171" />
    <C d={rect(26, 16, 48, 34, 6)} c="silver" />
    <circle cx="40" cy="32" r="6" fill="#0b0f15" />
    <circle cx="60" cy="32" r="6" fill="#0b0f15" />
    <circle cx="40" cy="32" r="3" fill="#67e8f9" />
    <circle cx="60" cy="32" r="3" fill="#67e8f9" />
    <path d="M40 43h20" stroke="#273344" strokeWidth="2" strokeDasharray="2 2" />
    <C d={rect(30, 54, 40, 34, 4)} c="silver" />
    <rect x="38" y="62" width="24" height="12" rx="2" fill={m("e-amber")} />
    <C d="M14 58h14v6H14zM72 58h14v6H72z" c="silver" />
  </g>
);
export const Bulb = () => (
  <g>
    {rays(50, 38, 32, 42, 10, "#fde68a", 2.4)}
    <circle cx="50" cy="38" r="26" fill="#fff7c2" stroke="#ca8a04" strokeWidth="1.6" />
    <path d="M42 40l4-8 4 8 4-8 4 8" stroke="#ca8a04" strokeWidth="1.6" fill="none" />
    <C d="M38 62h24v8H38zM40 70h20v8H40zM44 78h12v6H44z" c="silver" />
  </g>
);
export const Gears = () => {
  const gear = (cx, cy, r, n) =>
    `${Array.from({ length: n * 2 }, (_, i) => {
      const a = (Math.PI * i) / n;
      const rr = i % 2 ? r : r + 7;
      return `${i ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
    }).join("")}Z`;
  return (
    <g>
      <C d={gear(38, 56, 22, 10)} c="bronze" />
      <circle cx="38" cy="56" r="8" fill="#1f0c03" />
      <C d={gear(70, 30, 14, 8)} c="gold" />
      <circle cx="70" cy="30" r="5" fill="#1f0c03" />
    </g>
  );
};
export const TeslaCoil = () => (
  <g>
    <C d={ring(50, 18, 12)} c="silver" />
    <C d="M42 30h16v46H42z" c="bronze" />
    {[34, 40, 46, 52, 58, 64, 70].map((y) => (
      <path key={y} d={`M42 ${y}h16`} stroke="#3f1a05" strokeWidth="1.4" />
    ))}
    <C d="M28 76h44l6 14H22z" c="onyx" />
    <path d="M38 14L22 6l8 10-14 4M62 14l16-8-8 10 14 4M50 6V-2" stroke="#a5f3fc" strokeWidth="2" fill="none" strokeLinejoin="round" />
  </g>
);
export const BrainJar = () => (
  <g>
    <C d="M28 10h44v10H28z" c="silver" />
    <rect x="24" y="20" width="52" height="66" rx="8" fill="#0f3b33" opacity=".85" stroke="#9ca3af" strokeWidth="1.6" />
    <path d={smooth([[34, 52], [34, 40], [44, 34], [56, 34], [66, 40], [66, 52], [58, 60], [42, 60]])} fill={m("e-rose")} stroke="#26030f" strokeWidth="1" />
    <path d="M40 42c4 2 6 6 4 10M50 36v20M58 42c-4 2-6 6-4 10" stroke="#fda4af" strokeWidth="1.4" fill="none" />
    {[34, 48, 62].map((x) => (
      <circle key={x} cx={x} cy={72 - (x % 5)} r="2" fill="#a7f3d0" opacity=".7" />
    ))}
    <C d="M22 84h56v6H22z" c="silver" />
  </g>
);
export const Fuse = () => (
  <g>
    <C d={rect(30, 14, 40, 72, 6)} c="slate" />
    <rect x="38" y="24" width="24" height="52" rx="3" fill="#fef9c3" opacity=".8" />
    <path d="M50 24l-6 14h10l-6 12h8l-8 16" stroke="#ca8a04" strokeWidth="2" fill="none" />
    <C d="M26 10h48v8H26zM26 82h48v8H26z" c="gold" />
  </g>
);

// ---- Jungle prison ----
export const BoxingGloves = () => (
  <g>
    {[0, 1].map((i) => (
      <g key={i} transform={i ? "translate(100 0) scale(-1 1)" : undefined}>
        <C d={smooth([[16, 40], [20, 22], [34, 14], [46, 22], [48, 44], [44, 60], [22, 60]])} c="crimson" />
        <C d={rect(22, 60, 22, 16, 3)} c="ivory" />
        <path d="M24 34c4-4 10-4 14 0" stroke="#fca5a5" strokeWidth="2" fill="none" />
      </g>
    ))}
  </g>
);
export const TigerHead = () => (
  <g>
    <C d="M26 20l10 12-14 6zM74 20L64 32l14 6z" c="amber" />
    <C d={sym([[50, 18], [36, 20], [24, 30], [18, 46], [22, 62], [32, 74], [42, 82], [50, 84]])} c="amber" />
    <C d={sym([[50, 56], [40, 58], [34, 66], [40, 76], [50, 80]])} c="ivory" />
    <path d="M44 58h12l-6 6z" fill="#3a1606" />
    <path d="M28 34l8 6M24 46l10 2M26 58l8-2M72 34l-8 6M76 46l-10 2M74 58l-8-2M44 22l2 8M50 20v10M56 22l-2 8" stroke="#140802" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M32 44c4-5 11-4 13 1-4 3-9 3-13-1zM68 44c-4-5-11-4-13 1 4 3 9 3 13-1z" fill="url(#ws-glow-eye)" stroke="#2a1003" strokeWidth="1" />
    <ellipse cx="39" cy="44.3" rx="1" ry="2.6" fill="#120600" />
    <ellipse cx="61" cy="44.3" rx="1" ry="2.6" fill="#120600" />
  </g>
);
export const Lotus = () => (
  <g>
    {[-60, -30, 0, 30, 60].map((a) => (
      <path key={a} d={smooth([[50, 74], [40, 50], [50, 18, 1], [60, 50]])} transform={`rotate(${a} 50 74)`} fill={m("e-rose")} stroke="#26030f" strokeWidth="1" />
    ))}
    <path d={smooth([[50, 74], [42, 56], [50, 34, 1], [58, 56]])} fill="#fecdd3" stroke="#9f1239" strokeWidth="1" />
    <path d="M14 80c12-6 24-6 36 0s24 6 36 0" stroke={m("e-emerald")} strokeWidth="6" fill="none" strokeLinecap="round" />
  </g>
);

// ---- Escape ----
export const GuardTower = () => (
  <g>
    <path d="M30 22L6 6M30 22L18 2" stroke="#fff7c2" strokeWidth="6" opacity=".4" />
    <C d="M26 22h48l-6 16H32z" c="slate" />
    <C d="M22 14l28-10 28 10v8H22z" c="onyx" />
    <rect x="36" y="24" width="28" height="10" fill="#fef9c3" />
    <C d="M36 38h6l-6 52h-6zM58 38h6l6 52h-6z" c="slate" />
    <path d="M38 50l24 14M62 50L38 64M36 72l28 12M64 72l-28 12" stroke={m("slate")} strokeWidth="2.4" />
  </g>
);
export const RopeLadder = () => (
  <g>
    <path d="M30 4c-4 30 4 60-2 92M70 4c4 30-4 60 2 92" stroke={m("e-amber")} strokeWidth="5" fill="none" />
    {[14, 30, 46, 62, 78].map((y) => (
      <C key={y} d={rect(28, y, 44, 6, 2)} c="umber" />
    ))}
  </g>
);
export const TinCup = () => (
  <g>
    <path d="M70 40h8c6 0 8 4 8 10s-2 10-8 10h-8" stroke={m("silver")} strokeWidth="5" fill="none" />
    <C d="M22 30h50l-4 56H26z" c="silver" />
    <ellipse cx="47" cy="30" rx="25" ry="5" fill="#273344" stroke={m("silver")} strokeWidth="2" />
    <E d="M30 50c10 4 26 4 36 0" c="silver" o={0.5} />
    <path d="M38 64l6 6M52 58l4 8" stroke="#273344" strokeWidth="1.4" />
  </g>
);
export const Spoon = () => (
  <g>
    <C d={smooth([[50, 6], [64, 12], [68, 28], [60, 40], [50, 44], [40, 40], [32, 28], [36, 12]])} c="silver" />
    <C d="M46 42h8l2 50h-12z" c="silver" />
    <path d="M42 16c2-4 6-6 10-6" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    {[
      [22, 84],
      [30, 90],
      [70, 86],
      [78, 92],
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="3" fill={m("umber")} />
    ))}
  </g>
);
export const Brick = () => (
  <g>
    {[0, 1, 2].map((r) =>
      [0, 1].map((k) => <C key={`${r}${k}`} d={rect(10 + k * 40 + (r % 2 ? -20 : 0), 18 + r * 22, 40, 20, 2)} c="crimson" w={1} />),
    )}
    <rect x="34" y="40" width="34" height="20" fill="#0b0805" />
    <C d={rect(46, 34, 40, 20, 2)} c="crimson" />
    <path d="M40 64l-4 10M60 64l6 8" stroke="#4b5366" strokeWidth="2" />
  </g>
);
export const IronGate = () => (
  <g>
    <C d="M14 30c10-20 62-20 72 0v62H14z" c="onyx" />
    <path d="M14 30c10-20 62-20 72 0v62H14z" fill="#1f2533" opacity=".4" />
    {[24, 36, 50, 64, 76].map((x) => (
      <C key={x} d={`M${x - 2} ${x === 50 ? 14 : 22}h4v70h-4z`} c="silver" w={1} />
    ))}
    <C d="M14 50h72v5H14z" c="silver" />
    <C d={rect(44, 56, 12, 14, 2)} c="gold" />
    <circle cx="50" cy="62" r="2" fill="#000" />
  </g>
);
export const PocketWatch = () => (
  <g>
    <C d={ring(50, 12, 6)} c="gold" />
    <C d={ring(50, 56, 34)} c="gold" />
    <circle cx="50" cy="56" r="27" fill={m("ivory")} stroke="#6d5a37" strokeWidth="1" />
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return <circle key={i} cx={50 + Math.cos(a) * 22} cy={56 + Math.sin(a) * 22} r="1.4" fill="#3f1a05" />;
    })}
    <path d="M50 56V38M50 56l12 6" stroke="#3f1a05" strokeWidth="2.4" strokeLinecap="round" />
  </g>
);
export const Soul = () => (
  <g>
    <path d={smooth([[50, 14], [66, 22], [72, 42], [68, 62], [76, 82, 1], [62, 74], [52, 88, 1], [44, 72], [30, 82, 1], [32, 62], [28, 42], [34, 22]])} fill="#a7f3d0" opacity=".85" stroke="#059669" strokeWidth="1.2" />
    <ellipse cx="43" cy="42" rx="4" ry="6" fill="#064e3b" />
    <ellipse cx="57" cy="42" rx="4" ry="6" fill="#064e3b" />
    <ellipse cx="50" cy="58" rx="4" ry="5" fill="#064e3b" />
  </g>
);
export const SilverDollar = () => <SheriffStar c="silver" />;
