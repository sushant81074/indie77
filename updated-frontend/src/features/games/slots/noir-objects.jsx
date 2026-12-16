// The objects on the 7 Dec 2026 machines, cast-metal reliefs in a 100 x 100 box (wild-symbols.jsx
// style). Colours: a metal (gold, bronze, silver, frost, ivory, onyx) or an enamel through P().
import { P, starPath } from "./noir-busts";
import { Cast, Etch, m, smooth, sym, flip } from "./wild-symbols";

const C = ({ d, c = "gold", edge, w }) => <Cast d={d} metal={P(c)} edge={edge} width={w} />;
const E = ({ d, c = "gold", w, o }) => <Etch d={d} metal={P(c)} width={w} opacity={o} />;
const ring = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const rect = (x, y, w, h, r = 0) =>
  r ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`;
const Flame = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0-14c6 6 7 11 3 16-2 2-6 2-8-1-3-4 0-9 5-15z" fill="url(#ws-sun)" />
    <path d="M0-6c2 3 2 6 0 7-2 0-3-3 0-7z" fill="#fff7c2" />
  </g>
);

// ---- Haunted, crypt and graveyard ----
export const Candelabra = () => (
  <g>
    <C d="M48 30h4v44h-4z" />
    <C d="M24 50c0 12 12 16 26 16s26-4 26-16h-4c0 8-10 12-22 12s-22-4-22-12z" />
    <C d="M22 40h8v12h-8zM70 40h8v12h-8zM46 22h8v10h-8z" c="ivory" />
    <C d={smooth([[36, 74], [64, 74], [70, 90, 1], [30, 90, 1]])} />
    <Flame x={26} y={38} />
    <Flame x={74} y={38} />
    <Flame x={50} y={20} s={1.15} />
    <E d="M36 82h28" />
  </g>
);
export const Ghost = () => (
  <g>
    <path d={smooth([[50, 10], [70, 16], [80, 36], [80, 62], [86, 84, 1], [74, 78], [66, 88, 1], [58, 78], [50, 90, 1], [42, 78], [34, 88, 1], [26, 78], [14, 84, 1], [20, 62], [20, 36], [30, 16]])} fill="#e8f1ff" stroke="#7c8fb8" strokeWidth="1.4" opacity=".95" />
    <path d={smooth([[50, 10], [70, 16], [80, 36], [80, 62], [86, 84, 1], [74, 78], [66, 88, 1], [58, 78], [50, 90, 1], [42, 78], [34, 88, 1], [26, 78], [14, 84, 1], [20, 62], [20, 36], [30, 16]])} fill="url(#ws-sheen)" />
    <ellipse cx="40" cy="42" rx="6" ry="8" fill="#141a2b" />
    <ellipse cx="60" cy="42" rx="6" ry="8" fill="#141a2b" />
    <ellipse cx="50" cy="62" rx="6" ry="8" fill="#141a2b" />
    <circle cx="42" cy="40" r="1.6" fill="#a5f3fc" />
    <circle cx="62" cy="40" r="1.6" fill="#a5f3fc" />
  </g>
);
export const Coffin = ({ c = "umber" }) => (
  <g>
    <C d="M38 8h24l14 22-8 62H32l-8-62z" c={c} />
    <C d="M41 13h18l11 17-6 56H36l-6-56z" c={c} />
    <C d="M47 28h6v34h-6zM38 40h24v6H38z" c="gold" />
    {[
      [36, 20],
      [64, 20],
      [34, 80],
      [66, 80],
    ].map(([x, y]) => (
      <circle key={x + y} cx={x} cy={y} r="1.8" fill={m("gold")} />
    ))}
  </g>
);
export const Bell = ({ c = "bronze" }) => (
  <g>
    <C d="M44 10h12v8H44z" c="onyx" />
    <C d={smooth([[50, 16], [38, 20], [32, 34], [30, 54], [24, 70, 1], [76, 70, 1], [70, 54], [68, 34], [62, 20]])} c={c} />
    <C d={rect(20, 68, 60, 8, 3)} c={c} />
    <C d={ring(50, 82, 6)} c="onyx" />
    <E d="M36 40c8-3 20-3 28 0M34 56c10-3 22-3 32 0" c={c} />
    <path d="M14 50c-4-6-4-14 0-20M86 50c4-6 4-14 0-20M8 56c-6-10-6-22 0-32M92 56c6-10 6-22 0-32" stroke="#e0e7ff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".7" />
  </g>
);
export const Skull = ({ c = "ivory" }) => (
  <g>
    <C d={sym([[50, 10], [36, 12], [24, 22], [20, 38], [22, 52], [30, 60], [32, 72], [40, 76], [50, 77]])} c={c} />
    <C d={rect(36, 72, 28, 14, 3)} c={c} />
    <path d="M42 74v12M50 74v12M58 74v12" stroke="#2a2210" strokeWidth="1.4" />
    <path d={smooth([[28, 42], [36, 36], [44, 40], [44, 50], [34, 54]])} fill="#0b0805" />
    <path d={smooth(flip([[28, 42], [36, 36], [44, 40], [44, 50], [34, 54]]))} fill="#0b0805" />
    <path d="M50 54l-5 10h10z" fill="#0b0805" />
    <circle cx="37" cy="45" r="2.2" fill="url(#ws-glow-eye)" />
    <circle cx="63" cy="45" r="2.2" fill="url(#ws-glow-eye)" />
    <E d="M30 26c6-6 14-8 20-8" c={c} o={0.4} />
  </g>
);
export const Bat = () => (
  <g>
    <C d={smooth([[50, 34], [40, 30], [28, 22], [10, 24, 1], [16, 34], [8, 42, 1], [20, 46], [18, 58, 1], [32, 54], [42, 62], [50, 70, 1], [58, 62], [68, 54], [82, 58, 1], [80, 46], [92, 42, 1], [84, 34], [90, 24, 1], [72, 22], [60, 30]])} c="onyx" />
    <C d="M42 34l-2-10 6 6h8l6-6-2 10c0 8-4 14-8 14s-8-6-8-14z" c="onyx" />
    <circle cx="46" cy="36" r="1.8" fill="#f87171" />
    <circle cx="54" cy="36" r="1.8" fill="#f87171" />
    <path d="M47 44l1 3 1-3M51 44l1 3 1-3" fill="#fff" />
    <E d="M20 30c8 4 14 10 20 18M80 30c-8 4-14 10-20 18M16 42c8 2 14 6 20 12M84 42c-8 2-14 6-20 12" c="onyx" o={0.6} />
  </g>
);
export const Gargoyle = () => (
  <g>
    <C d="M14 30c6 4 12 14 18 22l-6 8c-6-8-10-18-12-30zM86 30c-6 4-12 14-18 22l6 8c6-8 10-18 12-30z" c="slate" />
    <C d={sym([[50, 18], [40, 20], [34, 14, 1], [32, 26], [28, 38], [30, 52], [36, 62], [44, 66], [50, 67]])} c="silver" />
    <C d={rect(30, 64, 40, 24, 4)} c="silver" />
    <C d="M24 86h52v6H24z" c="slate" />
    <path d="M38 38c3-3 7-3 9 0-2 2-7 2-9 0zM62 38c-3-3-7-3-9 0 2 2 7 2 9 0z" fill="url(#ws-glow-eye)" />
    <path d="M42 54c4 4 12 4 16 0l-2 5h-12z" fill="#1f2533" />
    <path d="M44 54v3M48 55v3M52 55v3M56 54v3" stroke="#fff" strokeWidth="1" />
    <E d="M36 70c4 6 4 12 0 16M64 70c-4 6-4 12 0 16" c="silver" />
  </g>
);
export const Chalice = () => (
  <g>
    <C d={smooth([[24, 18, 1], [76, 18, 1], [72, 36], [62, 48], [50, 52], [38, 48], [28, 36]])} />
    <C d="M46 50h8v20h-8z" />
    <C d="M30 82c4-8 12-12 20-12s16 4 20 12z" />
    <C d="M28 82h44v6H28z" />
    <C d="M40 30c2-6 18-6 20 0-2 6-18 6-20 0z" c="ivory" />
    <circle cx="50" cy="60" r="3" fill={m("e-crimson")} stroke="#4a2a04" strokeWidth=".8" />
    <E d="M30 26c10 3 30 3 40 0" />
  </g>
);
export const CryptKey = () => (
  <g>
    <C d={ring(32, 32, 16)} c="bronze" />
    <circle cx="32" cy="32" r="8" fill="#1a0b02" />
    <C d="M42 40l40 40-6 6-6-6-4 4-4-4 4-4-6-6-4 4-4-4 4-4-20-20z" c="bronze" />
    <path d={starPath(32, 32, 5)} fill={m("gold")} />
  </g>
);
export const Shovel = () => (
  <g>
    <C d="M47 8h6v52h-6z" c="umber" />
    <C d="M40 8h20v6H40z" c="onyx" />
    <C d={smooth([[34, 58, 1], [66, 58, 1], [66, 76], [58, 88], [50, 94, 1], [42, 88], [34, 76]])} c="silver" />
    <E d="M42 64c2 10 4 18 8 24M58 64c-2 10-4 18-8 24" c="silver" o={0.5} />
    <path d="M24 92c8-4 16-4 22 0M56 92c8-4 14-4 20 0" stroke={m("umber")} strokeWidth="4" strokeLinecap="round" />
  </g>
);
export const Tombstone = ({ text = "RIP" }) => (
  <g>
    <C d="M24 90V40c0-18 12-28 26-28s26 10 26 28v50z" c="slate" />
    <C d="M30 84V42c0-14 9-22 20-22s20 8 20 22v42z" c="silver" />
    <text x="50" y="56" textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize="15" fill="#1f2533">
      {text}
    </text>
    <E d="M38 66h24M40 74h20" c="silver" />
    <path d="M14 92c10-6 20-4 26-2s20 4 26 0 16-2 20 2z" fill={m("e-emerald")} />
  </g>
);
export const Wreath = () => (
  <g>
    {Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const x = 50 + Math.cos(a) * 30;
      const y = 50 + Math.sin(a) * 30;
      return <ellipse key={i} cx={x} cy={y} rx="9" ry="5" transform={`rotate(${(a * 180) / Math.PI + 60} ${x} ${y})`} fill={m("e-emerald")} stroke="#03200f" strokeWidth="1" />;
    })}
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      return <circle key={i} cx={50 + Math.cos(a) * 30} cy={50 + Math.sin(a) * 30} r="4.5" fill={m("e-crimson")} stroke="#220303" strokeWidth=".8" />;
    })}
    <C d="M40 76l10 6 10-6 4 14-8-4-6 8-6-8-8 4z" c="ivory" />
  </g>
);
export const Lantern = ({ c = "bronze", glass = "url(#ws-sun)" }) => (
  <g>
    <C d={ring(50, 12, 6)} c={c} />
    <C d="M34 20h32l-4 8H38z" c={c} />
    <rect x="36" y="28" width="28" height="44" rx="3" fill={glass} opacity=".95" />
    <C d="M34 28h4v44h-4zM62 28h4v44h-4zM48 28h4v44h-4z" c={c} />
    <C d="M30 72h40l-4 10H34z" c={c} />
    <circle cx="50" cy="50" r="10" fill="#fff7c2" opacity=".5" />
  </g>
);

// ---- Mines, crates and tools ----
export const Pickaxe = () => (
  <g>
    <C d="M46 26l8 0 6 66h-20z" c="umber" />
    <C d={smooth([[8, 34, 1], [30, 18], [50, 14], [70, 18], [92, 34, 1], [70, 28], [50, 26], [30, 28]])} c="silver" />
    <C d={rect(42, 18, 16, 14, 2)} c="onyx" />
    <E d="M48 40l2 46" c="umber" o={0.5} />
  </g>
);
export const GoldVein = () => (
  <g>
    <C d={smooth([[22, 30, 1], [44, 14, 1], [74, 20, 1], [88, 50, 1], [74, 82, 1], [40, 88, 1], [14, 64, 1]])} c="slate" />
    <path d="M24 40l20 8 10-12 16 14 12-4M30 70l16-10 14 8 14-6" stroke={m("gold")} strokeWidth="5" fill="none" strokeLinejoin="round" />
    {[
      [44, 48, 6],
      [62, 44, 5],
      [52, 66, 7],
      [34, 62, 4],
    ].map(([x, y, r]) => (
      <path key={x} d={`M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z`} fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />
    ))}
  </g>
);
export const MineCart = () => (
  <g>
    <C d="M14 36h72l-8 34H22z" c="bronze" />
    <E d="M18 46h64M20 56h60" c="bronze" />
    <path d="M18 36c4-14 18-18 26-10 6-10 22-10 28 2 8-4 14 2 12 8z" fill={m("gold")} stroke="#4a2a04" strokeWidth="1.2" />
    <C d={ring(32, 76, 9)} c="onyx" />
    <C d={ring(68, 76, 9)} c="onyx" />
    <circle cx="32" cy="76" r="3" fill={m("silver")} />
    <circle cx="68" cy="76" r="3" fill={m("silver")} />
    <path d="M6 88h88" stroke={m("silver")} strokeWidth="3" />
  </g>
);
export const HardHat = () => (
  <g>
    <C d={smooth([[22, 64], [24, 40], [36, 24], [50, 20], [64, 24], [76, 40], [78, 64]])} c="amber" />
    <C d={smooth([[10, 66], [30, 60], [50, 60], [70, 60], [90, 66], [70, 72], [50, 72], [30, 72]])} c="amber" />
    <C d="M46 20h8v42h-8z" c="gold" />
    <C d={ring(50, 46, 9)} c="silver" />
    <circle cx="50" cy="46" r="5.5" fill="#fffbe6" />
    <path d="M50 46l30-10v20z" fill="#fff7c2" opacity=".35" />
  </g>
);
export const Crate = ({ label = "TNT", c = "umber", ink = "#b91c1c" }) => (
  <g>
    <C d={rect(16, 22, 68, 62, 3)} c={c} />
    <E d="M16 42h68M16 64h68" c={c} />
    <C d="M20 26l60 54M80 26L20 80" c={c} w={1} />
    <rect x="28" y="40" width="44" height="26" rx="3" fill="#fef3c7" stroke="#3f1a05" strokeWidth="1.2" />
    <text x="50" y="60" textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize="18" fill={ink}>
      {label}
    </text>
    {label === "TNT" ? <path d="M70 22c4-8 10-10 14-6" stroke="#4b5366" strokeWidth="2" fill="none" /> : null}
    {label === "TNT" ? <Flame x={84} y={18} s={0.7} /> : null}
  </g>
);
export const MinerLamp = () => (
  <g>
    <C d="M40 10h20l-4 10H44z" c="onyx" />
    <C d={smooth([[50, 18], [34, 22], [30, 40], [36, 56], [64, 56], [70, 40], [66, 22]])} c="bronze" />
    <rect x="38" y="56" width="24" height="18" rx="3" fill="url(#ws-sun)" />
    <C d="M36 74h28l-4 12H40z" c="bronze" />
    <circle cx="50" cy="64" r="12" fill="#fff7c2" opacity=".35" />
  </g>
);

// ---- Water, boats and fish ----
export const Boat = ({ fan, c = "teal" }) => (
  <g>
    <path d="M6 76c10-4 20-4 30 0s20 4 30 0 20-4 28 0v16H6z" fill={m("e-lapis")} opacity=".9" />
    <C d={smooth([[10, 56, 1], [90, 56, 1], [80, 74], [20, 74]])} c={c} />
    <E d="M16 62h68" c={c} />
    {fan ? (
      <g>
        <C d="M68 20h6v36h-6z" c="onyx" />
        <C d={ring(71, 32, 14)} c="silver" />
        <path d="M71 18v28M57 32h28M61 22l20 20M81 22l-20 20" stroke="#273344" strokeWidth="1.6" />
        <C d="M30 44h22v12H30z" c="ivory" />
      </g>
    ) : (
      <g>
        <C d="M30 48l-16-22 4-2 16 22z" c="umber" />
        <C d="M70 48l16-22-4-2-16 22z" c="umber" />
      </g>
    )}
  </g>
);
export const Catfish = ({ crown }) => (
  <g>
    <C d={smooth([[10, 50], [24, 34], [50, 28], [72, 34], [84, 44, 1], [94, 30, 1], [92, 50], [94, 70, 1], [84, 56, 1], [72, 64], [50, 70], [24, 64]])} c="bronze" />
    <path d="M18 54c-6 4-10 10-12 18M20 58c-4 6-6 12-6 20M16 46c-6-2-10-2-14 0" stroke={m("bronze")} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <C d="M46 30l10-14 8 18z" c="bronze" />
    <circle cx="26" cy="44" r="3.4" fill="#fff" />
    <circle cx="27" cy="44" r="1.8" fill="#000" />
    <E d="M40 40c6 6 6 14 0 20M56 38c4 8 4 16 0 24M70 40c3 6 3 12 0 18" c="bronze" o={0.5} />
    {crown ? <C d="M16 30l-2-14 6 6 4-10 4 10 6-6-2 14z" c="gold" /> : null}
  </g>
);
export const Gator = () => (
  <g>
    <C d={smooth([[8, 58], [20, 46], [40, 40], [62, 40], [80, 44], [94, 52, 1], [80, 58], [62, 62], [40, 64], [20, 66]])} c="olive" />
    <C d={smooth([[8, 58], [20, 64], [40, 66], [62, 66], [86, 62, 1], [62, 74], [40, 76], [20, 72]])} c="olive" />
    <path d="M24 64l3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4" stroke="#fff" strokeWidth="1.4" fill="none" />
    <circle cx="56" cy="38" r="5" fill={m("e-olive")} stroke="#141804" strokeWidth="1" />
    <ellipse cx="57" cy="37" rx="2.6" ry="2" fill="url(#ws-glow-eye)" />
    <ellipse cx="57.5" cy="37" rx=".8" ry="1.8" fill="#000" />
    {[30, 40, 50, 66, 76].map((x) => (
      <path key={x} d={`M${x} 44l3-4 3 4`} fill={m("olive")} />
    ))}
  </g>
);
export const FishingReel = () => (
  <g>
    <C d={ring(46, 54, 26)} c="silver" />
    <C d={ring(46, 54, 16)} c="gold" />
    <circle cx="46" cy="54" r="5" fill={m("onyx")} />
    <C d="M66 60l18 8-4 6-16-6z" c="onyx" />
    <C d={ring(84, 72, 5)} c="ivory" />
    <C d="M30 24h32v6H30z" c="silver" />
    <path d="M8 18c20 10 30 20 38 36" stroke="#e5e7eb" strokeWidth="1.2" fill="none" />
    <E d="M30 54h32M46 38v32" c="gold" o={0.5} />
  </g>
);
export const Bucket = () => (
  <g>
    <path d="M24 30c0-20 52-20 52 0" stroke={m("silver")} strokeWidth="3" fill="none" />
    <C d="M22 30h56l-8 58H30z" c="silver" />
    <E d="M24 42h52M27 64h46" c="silver" />
    <path d="M30 30c6-6 14-8 20-2 6-6 16-4 20 2" fill={m("e-rose")} stroke="#26030f" strokeWidth="1" />
    <path d="M40 26c2-8 8-10 8-14M58 26c0-6 6-8 4-14" stroke={m("e-rose")} strokeWidth="3" fill="none" strokeLinecap="round" />
  </g>
);
export const Pearl = () => (
  <g>
    <C d={smooth([[10, 60], [30, 40], [50, 34], [70, 40], [90, 60], [70, 64], [50, 66], [30, 64]])} c="slate" />
    <circle cx="50" cy="46" r="20" fill="url(#ws-moon)" stroke="#6d9fd1" strokeWidth="1" />
    <circle cx="44" cy="40" r="6" fill="#fff" opacity=".8" />
  </g>
);
export const Duck = ({ decoy }) => (
  <g>
    <C d={smooth([[14, 60], [30, 50], [56, 52], [78, 56], [92, 50, 1], [86, 66], [70, 78], [40, 80], [20, 74]])} c={decoy ? "umber" : "bronze"} />
    <C d={smooth([[30, 54], [26, 36], [34, 22], [46, 20], [52, 30], [48, 44], [44, 56]])} c={decoy ? "emerald" : "emerald"} />
    <C d="M24 30l-16 4 16 4z" c="amber" />
    <circle cx="36" cy="30" r="2.4" fill="#000" />
    <path d="M30 46c4 2 10 2 14 0" stroke="#fff" strokeWidth="2.4" />
    <E d="M50 62c10-2 20 0 28 6M46 70c10 0 20 2 26 6" c="bronze" o={0.6} />
    {decoy ? <path d="M30 82h40v6H30z" fill={m("umber")} /> : null}
  </g>
);
export const DuckCall = () => (
  <g>
    <C d={smooth([[12, 44], [40, 38], [70, 40], [88, 46, 1], [88, 58, 1], [70, 62], [40, 64], [12, 58]])} c="umber" />
    <C d="M66 40h8v22h-8z" c="gold" />
    <C d="M10 44h8v14h-8z" c="onyx" />
    <E d="M24 46c8-2 16-2 24 0M24 56c8 2 16 2 24 0" c="umber" />
    <path d="M90 42c4 2 6 6 6 10s-2 8-6 10M94 36c6 4 8 10 8 16" stroke="#fde68a" strokeWidth="1.6" fill="none" />
    <path d="M60 72l6 18" stroke={m("e-crimson")} strokeWidth="2.6" />
  </g>
);
export const Feather = () => (
  <g>
    <C d={smooth([[74, 10, 1], [84, 30], [78, 54], [60, 74], [36, 86], [20, 90, 1], [30, 72], [42, 50], [56, 28]])} c="amber" />
    <path d="M74 12C60 40 40 66 18 92" stroke="#3f1a05" strokeWidth="2" fill="none" />
    <E d="M66 26l12 2M60 36l16 4M54 46l16 6M48 56l14 6M42 64l12 6M58 30l-10-6M52 40l-12-4M46 50l-14-2M40 60l-12 0" c="amber" o={0.6} />
  </g>
);
export const DogHead = ({ c = "bronze", collar = "crimson" }) => (
  <g>
    <C d={smooth([[30, 22], [18, 26], [14, 46], [20, 62], [30, 56], [32, 40]])} c={c} />
    <C d={smooth(flip([[30, 22], [18, 26], [14, 46], [20, 62], [30, 56], [32, 40]]))} c={c} />
    <C d={sym([[50, 18], [40, 20], [32, 28], [30, 44], [32, 58], [38, 70], [44, 80], [50, 82]])} c={c} />
    <C d={sym([[50, 60], [42, 62], [40, 70], [44, 78], [50, 80]])} c="ivory" />
    <ellipse cx="50" cy="63" rx="6" ry="4" fill="#120803" />
    <path d="M38 42c3-3 7-3 9 1-3 2-6 2-9-1zM62 42c-3-3-7-3-9 1 3 2 6 2 9-1z" fill="#140802" />
    <circle cx="42" cy="42" r=".9" fill="#fff" />
    <circle cx="58" cy="42" r=".9" fill="#fff" />
    <C d="M30 82c10 6 30 6 40 0l2 8c-12 6-32 6-44 0z" c={collar} />
    <C d={ring(50, 92, 4)} c="gold" />
  </g>
);

// ---- Vehicles ----
export const Car = ({ c = "onyx", jeep, hearse }) => (
  <g>
    <C d={jeep ? "M14 50h18l8-14h28l4 14h14v22H14z" : hearse ? "M8 48h12l10-16h50l6 16h6v24H8z" : "M10 52h14l12-16h28l14 16h12v20H10z"} c={c} />
    <path d={jeep ? "M42 40h24l3 10H38z" : hearse ? "M34 36h18v12H28zM56 36h22l4 12H56z" : "M38 40h12v12H30zM54 40h10l10 12H54z"} fill="#9fd3ff" opacity=".8" stroke="#0b0f15" strokeWidth="1" />
    {hearse ? <path d="M58 40c4 0 8 2 10 6M62 40c4 0 8 2 10 6" stroke={m("silver")} strokeWidth="1.4" fill="none" /> : null}
    {jeep ? <C d="M78 40h8v10h-8z" c="olive" /> : null}
    <C d={ring(28, 74, 9)} c="onyx" />
    <C d={ring(72, 74, 9)} c="onyx" />
    <circle cx="28" cy="74" r="3.6" fill={m("silver")} />
    <circle cx="72" cy="74" r="3.6" fill={m("silver")} />
    <rect x="86" y="56" width="6" height="5" rx="1" fill="#fff7c2" />
    {jeep ? <path d={starPath(54, 62, 6)} fill="#fff" opacity=".85" /> : null}
  </g>
);
export const Tank = () => (
  <g>
    <C d={rect(10, 62, 80, 22, 11)} c="onyx" />
    {[22, 36, 50, 64, 78].map((x) => (
      <C key={x} d={ring(x, 73, 6)} c="silver" />
    ))}
    <C d="M14 50h72l6 12H8z" c="olive" />
    <C d={smooth([[30, 50], [32, 36], [50, 30], [68, 36], [70, 50]])} c="olive" />
    <C d="M64 38h30v6H64z" c="olive" />
    <path d={starPath(46, 42, 5)} fill="#fff" opacity=".85" />
    <C d="M44 26h8v6h-8z" c="onyx" />
  </g>
);
export const Submarine = () => (
  <g>
    <path d="M4 80c12-4 22-4 34 0s22 4 34 0 18-4 24 0" stroke="#7cc3ef" strokeWidth="2" fill="none" opacity=".7" />
    <C d={smooth([[10, 58], [20, 46], [50, 42], [80, 46], [92, 56], [80, 68], [50, 72], [20, 68]])} c="slate" />
    <C d="M40 44V30h22l4 14z" c="slate" />
    <C d="M54 30V16h4v14z" c="onyx" />
    <C d="M54 16h12v4H54z" c="onyx" />
    <C d="M92 56l6-10v20z" c="onyx" />
    {[30, 46, 62].map((x) => (
      <g key={x}>
        <circle cx={x} cy="58" r="4.6" fill={m("gold")} />
        <circle cx={x} cy="58" r="3" fill="#9fd3ff" />
      </g>
    ))}
  </g>
);
export const TukTuk = () => (
  <g>
    <C d="M16 30c0-8 6-12 14-12h40c8 0 14 4 14 12v8H16z" c="crimson" />
    <C d="M18 38h66v32H18z" c="amber" />
    <path d="M24 42h18v16H24zM48 42h16v16H48z" fill="#9fd3ff" opacity=".8" stroke="#2a1802" strokeWidth="1" />
    <C d={ring(26, 74, 8)} c="onyx" />
    <C d={ring(76, 74, 8)} c="onyx" />
    <C d={ring(50, 76, 6)} c="onyx" />
    <circle cx="88" cy="56" r="4" fill="#fff7c2" />
    <E d="M18 62h66" c="amber" />
  </g>
);
