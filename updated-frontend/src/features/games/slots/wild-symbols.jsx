// The symbols of the seven "wild lands" machines (Canyon Stampede, Velvet Bull, Bison Coin
// Rush, Sunfire Pharaoh, Savanna Coins, Golden Mane, Winter Howl), drawn in SVG like the
// others but as cast-metal reliefs on enamel medallions rather than flat shapes. Each is a
// 100 x 100 drawing; the gradients (ids "ws-…") live once in <WildDefs />.

// ---- Drawing helpers ----
const R = (n) => Math.round(n * 10) / 10;

/**
 * A smooth outline through `pts` (Catmull-Rom as cubic Béziers). A point given a third item
 * (`[x, y, 1]`) is a sharp corner: horn and ear tips, claws.
 */
const smooth = (pts, closed = true) => {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${R(pts[0][0])} ${R(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const a = p1[2] ? [0, 0] : [(p2[0] - p0[0]) / 6, (p2[1] - p0[1]) / 6];
    const b = p2[2] ? [0, 0] : [(p3[0] - p1[0]) / 6, (p3[1] - p1[1]) / 6];
    d += `C${R(p1[0] + a[0])} ${R(p1[1] + a[1])} ${R(p2[0] - b[0])} ${R(p2[1] - b[1])} ${R(p2[0])} ${R(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
};
/** A symmetric outline from its left half (top middle to bottom middle). */
const mirror = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y, s]) => [100 - x, y, s])];
const sym = (half) => smooth(mirror(half));
/** The same points flipped left to right (the right-hand ear, horn, eye). */
const flip = (pts) => pts.map(([x, y, s]) => [100 - x, y, s]);

const METALS = {
  gold: ["#fff6cf", "#f6cf62", "#c08a26", "#6e4108"],
  bronze: ["#ffe1bd", "#d48a48", "#8a4517", "#3f1a05"],
  silver: ["#ffffff", "#dbe6f1", "#8fa3ba", "#3a475a"],
  frost: ["#f3fbff", "#bfe3ff", "#5f94c7", "#1d3557"],
  ivory: ["#fffdf3", "#f3e6c4", "#c9b48a", "#6d5a37"],
  onyx: ["#9aa3b5", "#4b5366", "#1f2533", "#07090f"],
};
const ENAMELS = {
  umber: ["#b8692f", "#5a2a0e", "#1f0c03"],
  ruby: ["#d0333a", "#6e0d15", "#240306"],
  velvet: ["#8e1d3b", "#430a1c", "#160208"],
  lapis: ["#2f5fd0", "#14286b", "#060c26"],
  jade: ["#1f9a7c", "#0b4b3e", "#03190f"],
  night: ["#355a9c", "#142448", "#050a1a"],
  ember: ["#e1652a", "#7c2208", "#250701"],
  savanna: ["#d99a33", "#7a420c", "#2a1303"],
  ice: ["#7cc3ef", "#24527f", "#0a1a30"],
  emerald: ["#2fbf6a", "#0d5a2e", "#03200f"],
  violet: ["#8b5cf6", "#3b1d7a", "#12062b"],
  teal: ["#22b8b0", "#0b4f52", "#031c1e"],
  rose: ["#f0507a", "#7a0f33", "#26030f"],
  slate: ["#64748b", "#28323f", "#0b0f15"],
  olive: ["#8a9a3a", "#3f4a14", "#141804"],
  crimson: ["#dc2626", "#6b0b0b", "#220303"],
  cyan: ["#22d3ee", "#0b5566", "#031a22"],
  amber: ["#f59e0b", "#7a4a05", "#2a1802"],
  plum: ["#b04ab0", "#4e124e", "#1a041a"],
};

/** The gradients the symbols use. Render once per page (inside <SlotDefs />). */
export function WildDefs() {
  return (
    <>
      {Object.entries(METALS).map(([name, [a, b, c, d]]) => (
        <linearGradient key={name} id={`ws-${name}`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset=".32" stopColor={b} />
          <stop offset=".68" stopColor={c} />
          <stop offset="1" stopColor={d} />
        </linearGradient>
      ))}
      {Object.entries(ENAMELS).map(([name, [a, b, c]]) => (
        <radialGradient key={name} id={`ws-e-${name}`} cx="50%" cy="38%" r="62%">
          <stop offset="0" stopColor={a} />
          <stop offset=".6" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </radialGradient>
      ))}
      <linearGradient id="ws-rim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff2b8" />
        <stop offset=".25" stopColor="#d9a43a" />
        <stop offset=".5" stopColor="#fbe7a1" />
        <stop offset=".75" stopColor="#a8701c" />
        <stop offset="1" stopColor="#5b3606" />
      </linearGradient>
      <linearGradient id="ws-rim-silver" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset=".3" stopColor="#a9bccf" />
        <stop offset=".55" stopColor="#f1f6fb" />
        <stop offset=".8" stopColor="#6f839b" />
        <stop offset="1" stopColor="#2c3747" />
      </linearGradient>
      <radialGradient id="ws-sheen" cx="32%" cy="22%" r="70%">
        <stop offset="0" stopColor="#fff" stopOpacity=".7" />
        <stop offset=".35" stopColor="#fff" stopOpacity=".12" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="ws-vignette" cx="50%" cy="45%" r="55%">
        <stop offset=".6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".55" />
      </radialGradient>
      <radialGradient id="ws-sun" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#fffbe6" />
        <stop offset=".35" stopColor="#ffd25e" />
        <stop offset=".75" stopColor="#f07a12" />
        <stop offset="1" stopColor="#9a2c05" />
      </radialGradient>
      <radialGradient id="ws-moon" cx="42%" cy="38%" r="60%">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset=".55" stopColor="#d7ecff" />
        <stop offset="1" stopColor="#6d9fd1" />
      </radialGradient>
      <radialGradient id="ws-glow-eye" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#fff7c2" />
        <stop offset=".5" stopColor="#ffc93c" />
        <stop offset="1" stopColor="#b45309" />
      </radialGradient>
    </>
  );
}

const m = (name) => `url(#ws-${name})`;
const DARK = { gold: "#4a2a04", bronze: "#2e1203", silver: "#273344", frost: "#132741", ivory: "#4f4026", onyx: "#020306" };

const Svg = ({ children, glow }) => (
  <svg viewBox="0 0 100 100" className="size-full overflow-visible" style={{ filter: glow ? `drop-shadow(0 0 5px ${glow}) drop-shadow(0 3px 2px rgba(0,0,0,.55))` : "drop-shadow(0 3px 3px rgba(0,0,0,.55))" }}>
    {children}
  </svg>
);

/** A cast-metal shape: a drop shadow, the metal, a dark edge and a sheen. */
const Cast = ({ d, metal = "gold", edge, width = 1.3 }) => (
  <g>
    <path d={d} fill="#000" opacity=".42" transform="translate(1.2 2.2)" />
    <path d={d} fill={m(metal)} stroke={edge ?? DARK[metal] ?? "#0b0603"} strokeWidth={width} strokeLinejoin="round" />
    <path d={d} fill="url(#ws-sheen)" />
  </g>
);
/** Engraved lines over a cast shape (fur, feathers, folds). */
const Etch = ({ d, metal = "gold", width = 1.2, opacity = 0.75 }) => <path d={d} fill="none" stroke={DARK[metal] ?? "#0b0603"} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />;
const Shine = ({ d, width = 1, opacity = 0.7 }) => <path d={d} fill="none" stroke="#fffbe8" strokeWidth={width} strokeLinecap="round" opacity={opacity} />;

/** The enamel medallion every animal sits on. */
const Medal = ({ enamel = "umber", rim = "ws-rim", children, glow }) => (
  <Svg glow={glow}>
    <circle cx="50" cy="50" r="47.5" fill={`url(#${rim})`} />
    <circle cx="50" cy="50" r="47.5" fill="none" stroke="#2a1603" strokeWidth=".8" opacity=".7" />
    <circle cx="50" cy="50" r="43" fill={m(`e-${enamel}`)} stroke="#1a0b02" strokeWidth="1.2" />
    <circle cx="50" cy="50" r="43" fill="url(#ws-vignette)" />
    <circle cx="50" cy="50" r="39.5" fill="none" stroke="#ffe7a8" strokeOpacity=".35" strokeWidth=".8" strokeDasharray="1.4 2.4" />
    {children}
    <path d="M18 30C26 14 44 8 62 10c-16 2-32 10-44 20z" fill="#fff" opacity=".16" />
  </Svg>
);

/** A ribbon across the bottom of a symbol ("WILD", "FREE SPINS"). */
const Ribbon = ({ text, fill = "#7f1d1d", ink = "#ffe08a", y = 80, size }) => {
  const s = size ?? (text.length > 6 ? 11.5 : 16);
  return (
    <g>
      <path d={`M4 ${y - 2}l8 -6h76l8 6-8 6v4H12v-4z`} fill="#000" opacity=".35" transform="translate(0 2)" />
      <path d={`M6 ${y - 7}h88l-5 7 5 7H6l5-7z`} fill={fill} stroke="url(#ws-rim)" strokeWidth="2.2" strokeLinejoin="round" />
      <text x="50" y={y + s * 0.36} textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize={s} fill={ink} stroke="#1c0a02" strokeWidth="2.6" paintOrder="stroke" letterSpacing=".5">
        {text}
      </text>
    </g>
  );
};

// ---- Card ranks and suits (the low symbols), engraved metal ----
const Rank = ({ ch, metal = "gold", glow }) => (
  <Svg glow={glow}>
    <text x="50" y="79" textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize="80" fill="#000" opacity=".45" transform="translate(1.5 2.5)">
      {ch}
    </text>
    <text x="50" y="79" textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize="80" fill={m(metal)} stroke={DARK[metal]} strokeWidth="2.4" paintOrder="stroke" strokeLinejoin="round">
      {ch}
    </text>
    <text x="50" y="79" textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize="80" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth=".8">
      {ch}
    </text>
  </Svg>
);
const ranks = (metals) => Object.fromEntries(["A", "K", "Q", "J"].map((ch, i) => [ch, () => <Rank ch={ch} metal={metals[i]} />]));

const SUIT_PATHS = {
  sp: smooth([[50, 12, 1], [62, 26], [78, 40], [80, 56], [68, 66], [56, 62], [60, 80], [68, 88, 1], [32, 88, 1], [40, 80], [44, 62], [32, 66], [20, 56], [22, 40], [38, 26]]),
  ht: smooth([[50, 86, 1], [30, 68], [16, 48], [18, 28], [34, 18], [50, 30, 1], [66, 18], [82, 28], [84, 48], [70, 68]]),
  dm: smooth([[50, 10, 1], [64, 32], [80, 50, 1], [64, 68], [50, 90, 1], [36, 68], [20, 50, 1], [36, 32]]),
  cl: `${smooth([[50, 12], [62, 18], [64, 32], [56, 42], [50, 44], [44, 42], [36, 32], [38, 18]])} ${smooth([[32, 40], [44, 46], [46, 58], [38, 68], [24, 68], [16, 58], [18, 46]])} ${smooth([[68, 40], [82, 46], [84, 58], [76, 68], [62, 68], [54, 58], [56, 46]])} ${smooth([[46, 56, 1], [54, 56, 1], [58, 76], [66, 88, 1], [34, 88, 1], [42, 76]])}`,
};
/** A suit cut from a jewel and set in metal. */
const Suit = ({ suit, jewel, metal = "gold", glow }) => (
  <Svg glow={glow}>
    <path d={SUIT_PATHS[suit]} fill="#000" opacity=".4" transform="translate(1.5 2.5)" />
    <path d={SUIT_PATHS[suit]} fill={m(metal)} stroke={DARK[metal]} strokeWidth="1.4" strokeLinejoin="round" />
    <path d={SUIT_PATHS[suit]} fill={m(`e-${jewel}`)} transform="translate(50 50) scale(.8) translate(-50 -50)" stroke="#000" strokeOpacity=".35" strokeWidth="1" />
    <path d={SUIT_PATHS[suit]} fill="url(#ws-sheen)" transform="translate(50 50) scale(.8) translate(-50 -50)" />
    <path d="M40 30l6-6 4 10z" fill="#fff" opacity=".55" />
  </Svg>
);

// ---- Coins ----
const TINT = { mini: ["#e9d5ff", "#9b5de5", "#3b0d6b"], minor: ["#d1fae5", "#22a861", "#0b3d22"], major: ["#ffe4e6", "#e5384f", "#5c0a17"] };
/** A minted coin: its emblem when it has no value yet, its value (and jackpot name) when it has. */
const Minted = ({ label, tag, emblem, metal = "gold" }) => {
  const tint = TINT[tag];
  const text = String(label ?? "");
  const size = text.length > 5 ? 19 : text.length > 3 ? 24 : 30;
  return (
    <Svg glow={tint ? tint[1] : "rgba(255,200,80,.85)"}>
      {tint && (
        <radialGradient id={`ws-coin-${tag}`} cx="40%" cy="32%" r="72%">
          <stop offset="0" stopColor={tint[0]} />
          <stop offset=".55" stopColor={tint[1]} />
          <stop offset="1" stopColor={tint[2]} />
        </radialGradient>
      )}
      <circle cx="51" cy="52.5" r="45" fill="#000" opacity=".4" />
      <circle cx="50" cy="50" r="45" fill={`url(#ws-rim)`} />
      {Array.from({ length: 36 }, (_, i) => {
        const a = (i * Math.PI) / 18;
        return <line key={i} x1={50 + Math.cos(a) * 42} y1={50 + Math.sin(a) * 42} x2={50 + Math.cos(a) * 45} y2={50 + Math.sin(a) * 45} stroke="#5b3606" strokeWidth="1.1" opacity=".7" />;
      })}
      <circle cx="50" cy="50" r="38" fill={tint ? `url(#ws-coin-${tag})` : m(metal)} stroke="#5b3606" strokeWidth="1.4" />
      <circle cx="50" cy="50" r="33" fill="none" stroke={tint ? "#fff" : "#7a4a0c"} strokeOpacity=".55" strokeWidth="1" />
      {label == null ? emblem : null}
      <circle cx="50" cy="50" r="38" fill="url(#ws-sheen)" />
      {tint && (
        <text x="50" y="40" textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize="13" fill="#ffe28a" stroke={tint[2]} strokeWidth="3" paintOrder="stroke">
          {tag.toUpperCase()}
        </text>
      )}
      {label != null && (
        <text x="50" y={tint ? 66 : 60} textAnchor="middle" fontFamily="'Lilita One', sans-serif" fontSize={tint ? Math.min(size, 23) : size} fill="#fff" stroke={tint ? tint[2] : "#6b3a06"} strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">
          {label}
        </text>
      )}
    </Svg>
  );
};
/** A collector: the animal's medallion, its value written under it at the end. */
const Collector = ({ label, enamel, children, word = "COLLECT" }) => (
  <Medal enamel={enamel} glow="rgba(74,222,128,.85)">
    {children}
    <Ribbon text={label != null ? String(label) : word} fill="#14532d" y={84} size={label != null ? 15 : 11} />
  </Medal>
);

// ---- Animal heads (each a function of its metal, drawn in the 100 x 100 box) ----

function Bison({ metal = "bronze" }) {
  const horn = [[21, 42], [11, 40], [5, 31], [6, 20, 1], [12, 30], [21, 34]];
  // A shaggy hump of fur over a small face and a long beard.
  const fur = sym([[50, 9], [36, 9], [24, 15], [16, 26], [13, 40], [16, 52], [24, 60], [30, 70], [34, 80], [38, 90], [44, 97, 1], [50, 92]]);
  return (
    <g>
      <Cast d={smooth(horn)} metal="ivory" />
      <Cast d={smooth(flip(horn))} metal="ivory" />
      <Cast d={fur} metal={metal} />
      <Etch d="M26 20c3 3 3 7 0 10M34 14c3 4 3 8 0 12M42 11c3 4 3 8 0 12M50 10v12M58 11c-3 4-3 8 0 12M66 14c-3 4-3 8 0 12M74 20c-3 3-3 7 0 10M20 32c3 3 3 7 0 10M80 32c-3 3-3 7 0 10M36 84c2 3 3 6 3 9M64 84c-2 3-3 6-3 9M44 88v6M56 88v6" metal={metal} />
      <path d={sym([[50, 34], [40, 35], [33, 42], [32, 54], [35, 66], [40, 76], [50, 80]])} fill={m("bronze")} opacity=".55" stroke={DARK[metal]} strokeWidth="1" />
      <path d={sym([[50, 62], [42, 63], [38, 69], [40, 77], [50, 80]])} fill={m("onyx")} stroke="#000" strokeWidth=".8" />
      <ellipse cx="45" cy="71.5" rx="2.2" ry="3" fill="#000" />
      <ellipse cx="55" cy="71.5" rx="2.2" ry="3" fill="#000" />
      <path d="M33 48c3-3 8-3 10 1-3 2-7 2-10-1zM67 48c-3-3-8-3-10 1 3 2 7 2 10-1z" fill="#140802" />
      <circle cx="38.6" cy="48.4" r="1" fill="#fff" />
      <circle cx="61.4" cy="48.4" r="1" fill="#fff" />
      <Shine d="M36 12c8-3 20-3 28 0" opacity=".55" />
    </g>
  );
}

function Bull({ metal = "gold" }) {
  const horn = [[33, 30], [22, 31], [12, 27], [6, 17], [9, 6, 1], [14, 17], [22, 23], [32, 23]];
  return (
    <g>
      <Cast d={smooth(horn)} metal="ivory" />
      <Cast d={smooth(flip(horn))} metal="ivory" />
      <Cast d={sym([[50, 18], [40, 19], [32, 24], [28, 34], [16, 33], [9, 38, 1], [18, 44], [28, 45], [31, 56], [33, 68], [34, 80], [40, 89], [50, 92]])} metal={metal} />
      <path d={smooth([[40, 20], [46, 15], [50, 22], [54, 15], [60, 20], [56, 28], [50, 26], [44, 28]])} fill={m("bronze")} stroke={DARK[metal]} strokeWidth=".8" />
      <Etch d="M36 36c4 2 8 6 10 12M64 36c-4 2-8 6-10 12M40 56c2 5 4 9 5 14M60 56c-2 5-4 9-5 14M42 34c3-2 6-2 8 1 2-3 5-3 8-1" metal={metal} />
      <path d={sym([[50, 70], [40, 71], [35, 77], [36, 85], [42, 91], [50, 92]])} fill={m(metal)} stroke={DARK[metal]} strokeWidth="1.1" />
      <path d={sym([[50, 70], [40, 71], [35, 77], [36, 85], [42, 91], [50, 92]])} fill="#000" opacity=".22" />
      <path d="M38 79c2-3 6-3 8 0-2 3-6 3-8 0zM62 79c-2-3-6-3-8 0 2 3 6 3 8 0z" fill="#1a0a02" />
      <path d="M43 86c0 9 14 9 14 0" fill="none" stroke={m("silver")} strokeWidth="2.8" />
      <path d="M33 46c3-3 8-3 10 1-3 2-7 2-10-1zM67 46c-3-3-8-3-10 1 3 2 7 2 10-1z" fill="#140802" />
      <circle cx="38.5" cy="46.5" r="1" fill="#fff" />
      <circle cx="61.5" cy="46.5" r="1" fill="#fff" />
    </g>
  );
}

function Horse({ metal = "bronze" }) {
  const ear = [[33, 24], [31, 13], [33, 4, 1], [40, 14], [40, 22]];
  return (
    <g>
      <Cast d={smooth(ear)} metal={metal} />
      <Cast d={smooth(flip(ear))} metal={metal} />
      <Cast d={sym([[50, 14], [41, 15], [34, 22], [31, 32], [32, 44], [35, 57], [38, 70], [39, 80], [42, 89], [50, 93]])} metal={metal} />
      <path d={smooth([[44, 14], [56, 12], [60, 20], [54, 30], [57, 40], [49, 34], [45, 26], [40, 30], [40, 20]])} fill={m("onyx")} stroke="#000" strokeWidth=".8" />
      <path d={sym([[50, 38], [47, 40], [46, 56], [46, 72], [50, 78]])} fill="#fff" opacity=".35" />
      <path d="M31 39c3-3 7-3 9 1-3 2-6 2-9-1zM69 39c-3-3-7-3-9 1 3 2 6 2 9-1z" fill="#140802" />
      <circle cx="35.6" cy="39.4" r=".9" fill="#fff" />
      <circle cx="64.4" cy="39.4" r=".9" fill="#fff" />
      <path d="M41 83c2-3 5-3 6 0-2 3-4 3-6 0zM59 83c-2-3-5-3-6 0 2 3 4 3 6 0z" fill="#1a0a02" />
      <Etch d="M35 50c2 6 4 12 5 20M65 50c-2 6-4 12-5 20M43 89c4 2 10 2 14 0" metal={metal} />
    </g>
  );
}

function Cougar({ metal = "gold" }) {
  const ear = [[30, 28], [22, 22], [19, 13], [26, 12], [35, 21]];
  return (
    <g>
      <Cast d={smooth(ear)} metal={metal} />
      <Cast d={smooth(flip(ear))} metal={metal} />
      <Cast d={sym([[50, 19], [39, 20], [30, 25], [22, 36], [18, 49], [21, 61], [28, 71], [38, 79], [50, 82]])} metal={metal} />
      <path d={sym([[50, 56], [42, 58], [36, 64], [38, 72], [44, 77], [50, 78]])} fill={m("ivory")} stroke={DARK[metal]} strokeWidth=".9" />
      <path d={smooth([[45, 57], [55, 57], [52, 63, 1], [48, 63, 1]])} fill="#3a1606" />
      <path d="M50 63v4M50 67c-2 3-6 3-8 1M50 67c2 3 6 3 8 1" stroke="#3a1606" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M31 45c4-5 11-4 13 1-4 3-9 3-13-1zM69 45c-4-5-11-4-13 1 4 3 9 3 13-1z" fill="url(#ws-glow-eye)" stroke="#2a1003" strokeWidth="1" />
      <ellipse cx="38" cy="45.3" rx="1" ry="2.6" fill="#120600" />
      <ellipse cx="62" cy="45.3" rx="1" ry="2.6" fill="#120600" />
      <Etch d="M44 48c-2 4-3 7-5 10M56 48c2 4 3 7 5 10M42 30c3-3 5-3 8 0 3-3 5-3 8 0" metal={metal} />
      <Shine d="M40 23c6-2 14-2 20 0" opacity=".55" />
    </g>
  );
}

function Eagle() {
  return (
    <g>
      <Cast d={smooth([[54, 14], [68, 16], [79, 25], [85, 40], [87, 58], [84, 76], [79, 92, 1], [55, 92, 1], [49, 80], [44, 68], [41, 60], [42, 46], [45, 30]])} metal="silver" />
      <Cast d={smooth([[44, 42], [30, 41], [18, 46], [11, 55], [12, 64, 1], [18, 58], [27, 58], [42, 61]])} metal="gold" />
      <Etch d="M18 52c6-2 14-2 24 1" metal="gold" />
      <Etch d="M60 72c5 3 9 8 12 14M66 62c5 3 10 8 13 14M52 66c3 4 6 9 8 16M70 50c4 2 8 6 11 10" metal="silver" opacity=".55" />
      <path d="M46 35c5-4 12-4 16 0-4 2-10 3-16 0z" fill="#3a2a10" opacity=".9" />
      <circle cx="54" cy="39.5" r="3.6" fill="url(#ws-glow-eye)" stroke="#2a1003" strokeWidth=".9" />
      <circle cx="54.5" cy="39.5" r="1.5" fill="#120600" />
      <Shine d="M56 18c9 1 18 7 22 16" opacity=".6" />
    </g>
  );
}

function Lion({ metal = "gold", mane = "bronze" }) {
  const spikes = Array.from({ length: 20 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 10;
    const r = i % 2 ? 31 : 41;
    return [50 + Math.cos(a) * r * 0.98, 52 + Math.sin(a) * r];
  });
  return (
    <g>
      <Cast d={smooth(spikes)} metal={mane} />
      <Etch d="M30 30c4 6 6 12 6 20M70 30c-4 6-6 12-6 20M22 50c5 2 9 6 12 12M78 50c-5 2-9 6-12 12M36 80c4-3 8-5 14-5s10 2 14 5" metal={mane} opacity=".6" />
      <Cast d={sym([[50, 24], [40, 25], [33, 31], [30, 42], [31, 55], [35, 66], [42, 75], [50, 78]])} metal={metal} />
      <path d={sym([[50, 58], [43, 59], [39, 65], [41, 71], [46, 74], [50, 75]])} fill={m("ivory")} stroke={DARK[metal]} strokeWidth=".9" />
      <path d={smooth([[44, 57], [56, 57], [52, 63, 1], [48, 63, 1]])} fill="#3a1606" />
      <path d="M50 63v3.5M50 66.5c-2 3-5 3-7 1M50 66.5c2 3 5 3 7 1" stroke="#3a1606" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M35 46c3-4 9-4 11 1-3 2-8 2-11-1zM65 46c-3-4-9-4-11 1 3 2 8 2 11-1z" fill="url(#ws-glow-eye)" stroke="#2a1003" strokeWidth="1" />
      <circle cx="40.5" cy="46.3" r="1.5" fill="#120600" />
      <circle cx="59.5" cy="46.3" r="1.5" fill="#120600" />
      <Etch d="M43 34c2 3 5 4 7 4s5-1 7-4M46 50c-1 3-1 5 0 7M54 50c1 3 1 5 0 7" metal={metal} />
    </g>
  );
}

function Elephant({ metal = "silver" }) {
  const ear = [[34, 26], [22, 20], [10, 26], [7, 42], [12, 58], [22, 66], [32, 60], [34, 46]];
  const tusk = [[41, 60], [36, 68], [30, 78], [26, 84, 1], [34, 80], [40, 72], [45, 64]];
  return (
    <g>
      <Cast d={smooth(ear)} metal={metal} />
      <Cast d={smooth(flip(ear))} metal={metal} />
      <Etch d="M14 32c4 6 6 14 5 22M22 28c3 6 5 14 4 24M86 32c-4 6-6 14-5 22M78 28c-3 6-5 14-4 24" metal={metal} opacity=".55" />
      <Cast d={sym([[50, 16], [40, 17], [33, 23], [30, 34], [32, 47], [38, 58], [42, 70], [44, 82], [46, 91], [50, 95]])} metal={metal} />
      <Cast d={smooth(tusk)} metal="ivory" />
      <Cast d={smooth(flip(tusk))} metal="ivory" />
      <Etch d="M45 66c3 1 7 1 10 0M45 72c3 1 7 1 10 0M46 78c2 1 6 1 8 0M46 84c2 1 6 1 8 0M40 28c3 3 7 4 10 4s7-1 10-4" metal={metal} />
      <path d="M35 42c3-3 7-3 9 1-3 2-6 2-9-1zM65 42c-3-3-7-3-9 1 3 2 6 2 9-1z" fill="#140802" />
      <circle cx="39.6" cy="42.4" r=".9" fill="#fff" />
      <circle cx="60.4" cy="42.4" r=".9" fill="#fff" />
    </g>
  );
}

function Rhino({ metal = "silver" }) {
  return (
    <g>
      <Cast d={smooth([[60, 22], [64, 9, 1], [72, 19], [84, 28], [91, 46], [91, 66], [88, 86, 1], [60, 88], [42, 82], [26, 74], [15, 66], [11, 57], [16, 51], [9, 24, 1], [27, 44], [33, 41], [37, 28, 1], [45, 38], [53, 30]])} metal={metal} />
      <path d={smooth([[16, 51], [9, 24, 1], [27, 44]], false)} fill="none" stroke="#fffbe8" strokeOpacity=".4" strokeWidth="1.2" />
      <Etch d="M62 38c4 8 6 16 6 26M72 34c5 10 7 20 6 32M50 60c6 3 12 4 18 4M30 64c4 3 8 4 12 4M66 16c1 4 3 6 5 8" metal={metal} />
      <path d="M49 47c3-3 7-3 9 1-3 2-6 2-9-1z" fill="#140802" />
      <circle cx="53.6" cy="47.4" r=".9" fill="#fff" />
      <path d="M17 61c2-2 4-2 5 0" stroke="#140802" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Zebra() {
  const head = smooth([[56, 4, 1], [64, 18], [76, 22], [87, 38], [92, 64], [90, 92, 1], [60, 94, 1], [53, 80], [46, 70], [33, 72], [19, 75], [12, 69], [12, 59], [17, 50], [27, 38], [38, 26], [48, 16]]);
  return (
    <g>
      <clipPath id="ws-zebra">
        <path d={head} />
      </clipPath>
      <Cast d={head} metal="silver" />
      <g clipPath="url(#ws-zebra)" fill="#141821" opacity=".88">
        <path d="M40 22c8 6 12 14 12 24l6-2c0-12-6-20-14-26zM52 14c10 8 14 18 14 30l6-2c0-12-6-24-16-32zM64 20c8 10 12 22 10 36l6 0c2-14-2-28-10-38zM78 28c6 12 8 26 6 42h6c2-16-2-32-8-44zM56 60c8 4 14 12 16 24l6-2c-2-12-10-22-20-26zM30 46c6 2 12 6 16 12l4-4c-4-6-10-10-18-12zM22 58c6 0 12 2 16 6l2-5c-5-4-11-6-18-6zM50 74c6 6 8 12 8 20h6c0-10-4-18-10-24z" />
      </g>
      <path d="M12 59c3-1 6 0 8 3-2 4-6 6-9 5z" fill="#141821" />
      <path d={smooth([[52, 6], [60, 4], [72, 12], [86, 24], [80, 26], [66, 18], [58, 14]])} fill={m("onyx")} />
      <path d="M44 37c3-3 7-3 9 1-3 2-6 2-9-1z" fill="#140802" stroke="#fff" strokeWidth=".6" />
      <circle cx="16.5" cy="64" r="1.5" fill="#000" />
    </g>
  );
}

function Giraffe({ metal = "gold" }) {
  const head = smooth([[58, 14], [48, 15], [36, 22], [22, 34], [11, 45], [10, 56], [17, 63], [31, 64], [43, 60], [53, 58], [58, 66], [60, 82], [61, 96, 1], [85, 96, 1], [80, 72], [74, 48], [86, 34, 1], [70, 32], [66, 22]]);
  return (
    <g>
      <clipPath id="ws-giraffe">
        <path d={head} />
      </clipPath>
      <path d="M56 16l-2-12M64 18l2-12" stroke={m("bronze")} strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="54" cy="4" r="3.6" fill={m("onyx")} />
      <circle cx="66" cy="6" r="3.6" fill={m("onyx")} />
      <Cast d={head} metal={metal} />
      <g clipPath="url(#ws-giraffe)" fill="#6e3608" opacity=".75">
        <path d={smooth([[62, 62], [72, 60], [76, 70], [68, 76], [60, 72]])} />
        <path d={smooth([[66, 82], [78, 80], [82, 90], [72, 96], [64, 92]])} />
        <path d={smooth([[66, 44], [74, 42], [76, 52], [68, 56]])} />
        <path d={smooth([[40, 30], [48, 28], [50, 36], [42, 40]])} />
        <path d={smooth([[28, 40], [34, 38], [36, 46], [28, 48]])} />
      </g>
      <path d="M41 36c3-3 7-3 9 1-3 2-6 2-9-1z" fill="#140802" />
      <circle cx="45.6" cy="36.4" r=".9" fill="#fff" />
      <path d="M14 54c2-1 4 0 5 2" stroke="#3a1606" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <Etch d="M18 62c6 1 12 1 18-2" metal={metal} />
    </g>
  );
}

function Stag({ metal = "bronze" }) {
  const antler = "M42 34C36 26 30 18 24 6M33 21c-5-2-10-2-16 0M28 13c2-4 4-7 8-10M30 18c-6-6-12-8-20-8";
  const ear = [[36, 40], [26, 36], [14, 38, 1], [22, 46], [35, 47]];
  return (
    <g>
      <g stroke="#000" strokeOpacity=".4" strokeWidth="5.5" strokeLinecap="round" fill="none" transform="translate(1.2 2)">
        <path d={antler} />
        <path d={antler} transform="translate(100 0) scale(-1 1)" />
      </g>
      <g stroke={m("ivory")} strokeWidth="4.2" strokeLinecap="round" fill="none">
        <path d={antler} />
        <path d={antler} transform="translate(100 0) scale(-1 1)" />
      </g>
      <Cast d={smooth(ear)} metal={metal} />
      <Cast d={smooth(flip(ear))} metal={metal} />
      <Cast d={sym([[50, 32], [42, 33], [36, 38], [35, 48], [38, 60], [42, 72], [45, 82], [50, 88]])} metal={metal} />
      <path d={sym([[50, 74], [46, 75], [44, 80], [46, 86], [50, 88]])} fill={m("onyx")} />
      <path d={sym([[50, 40], [46, 42], [45, 52], [47, 62], [50, 66]])} fill="#fff" opacity=".28" />
      <path d="M36 50c3-3 7-3 9 1-3 2-6 2-9-1zM64 50c-3-3-7-3-9 1 3 2 6 2 9-1z" fill="#140802" />
      <circle cx="40.6" cy="50.4" r=".9" fill="#fff" />
      <circle cx="59.4" cy="50.4" r=".9" fill="#fff" />
    </g>
  );
}

function Owl() {
  const tuft = [[34, 22], [26, 16], [22, 6, 1], [32, 12], [42, 18]];
  return (
    <g>
      <Cast d={smooth(tuft)} metal="frost" />
      <Cast d={smooth(flip(tuft))} metal="frost" />
      <Cast d={sym([[50, 16], [38, 17], [28, 22], [21, 34], [19, 50], [22, 66], [30, 80], [40, 88], [50, 91]])} metal="frost" />
      <circle cx="38" cy="44" r="13" fill={m("silver")} stroke="#132741" strokeWidth="1" />
      <circle cx="62" cy="44" r="13" fill={m("silver")} stroke="#132741" strokeWidth="1" />
      <circle cx="38" cy="44" r="6.5" fill="url(#ws-glow-eye)" stroke="#2a1003" strokeWidth="1" />
      <circle cx="62" cy="44" r="6.5" fill="url(#ws-glow-eye)" stroke="#2a1003" strokeWidth="1" />
      <circle cx="38" cy="44" r="3.2" fill="#0a0400" />
      <circle cx="62" cy="44" r="3.2" fill="#0a0400" />
      <circle cx="36.8" cy="42.6" r="1.1" fill="#fff" />
      <circle cx="60.8" cy="42.6" r="1.1" fill="#fff" />
      <path d={smooth([[46, 52, 1], [54, 52, 1], [50, 63, 1]])} fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />
      <Etch d="M38 66l4 4 4-4 4 4 4-4 4 4 4-4M34 74l4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4M40 82l4 3 4-3 4 3 4-3 4 3" metal="frost" opacity=".6" />
    </g>
  );
}

function Bear({ metal = "bronze" }) {
  const ear = [[31, 26], [24, 15], [14, 18], [14, 30], [24, 33]];
  return (
    <g>
      <Cast d={smooth(ear)} metal={metal} />
      <Cast d={smooth(flip(ear))} metal={metal} />
      <path d={smooth([[24, 19], [18, 21], [18, 28], [24, 29]])} fill="#2a1003" opacity=".6" />
      <path d={smooth(flip([[24, 19], [18, 21], [18, 28], [24, 29]]))} fill="#2a1003" opacity=".6" />
      <Cast d={sym([[50, 18], [38, 19], [29, 24], [22, 36], [19, 50], [23, 64], [32, 76], [42, 84], [50, 86]])} metal={metal} />
      <path d={sym([[50, 54], [41, 55], [35, 62], [36, 71], [43, 77], [50, 78]])} fill={m("ivory")} stroke={DARK[metal]} strokeWidth=".9" />
      <path d={smooth([[43, 58], [57, 58], [55, 64], [50, 67], [45, 64]])} fill="#1a0a02" />
      <path d="M50 67v3.5M50 70.5c-2 2.5-5 2.5-7 .5M50 70.5c2 2.5 5 2.5 7 .5" stroke="#1a0a02" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="37" cy="45" r="2.6" fill="#140802" />
      <circle cx="63" cy="45" r="2.6" fill="#140802" />
      <circle cx="36.2" cy="44.2" r=".8" fill="#fff" />
      <circle cx="62.2" cy="44.2" r=".8" fill="#fff" />
      <Etch d="M40 30c3 2 6 3 10 3s7-1 10-3M28 50c2 4 3 8 3 12M72 50c-2 4-3 8-3 12" metal={metal} opacity=".6" />
    </g>
  );
}

function Raven() {
  return (
    <g>
      <Cast d={smooth([[58, 12], [72, 16], [82, 28], [86, 46], [85, 68], [80, 92, 1], [52, 92, 1], [47, 78], [44, 66], [41, 58], [42, 40], [48, 22]])} metal="onyx" />
      <Cast d={smooth([[43, 40], [26, 44], [8, 50, 1], [26, 53], [42, 58]])} metal="onyx" />
      <path d="M10 50h30" stroke="#9aa3b5" strokeWidth=".9" opacity=".7" />
      <Etch d="M58 60c6 4 10 10 12 18M66 52c6 4 10 10 13 18M52 70c3 5 5 11 6 18" metal="onyx" opacity="0" />
      <path d="M58 60c6 4 10 10 12 18M66 52c6 4 10 10 13 18M52 70c3 5 5 11 6 18M62 30c6 2 12 8 16 14" stroke="#c7d2e6" strokeOpacity=".35" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <circle cx="54" cy="36" r="3.4" fill={m("silver")} stroke="#000" strokeWidth=".8" />
      <circle cx="54.6" cy="36" r="1.5" fill="#000" />
      <Shine d="M58 15c10 2 18 8 23 18" opacity=".5" />
    </g>
  );
}

function Wolf({ metal = "frost" }) {
  const ear = [[33, 27], [26, 6, 1], [16, 26]];
  return (
    <g>
      <Cast d={smooth(ear)} metal={metal} />
      <Cast d={smooth(flip(ear))} metal={metal} />
      <path d={smooth([[30, 25], [26, 12, 1], [21, 25]])} fill="#132741" opacity=".55" />
      <path d={smooth(flip([[30, 25], [26, 12, 1], [21, 25]]))} fill="#132741" opacity=".55" />
      <Cast d={sym([[50, 22], [40, 23], [31, 27], [19, 30], [15, 44], [18, 55], [11, 60, 1], [22, 64], [30, 74], [38, 84], [44, 92], [50, 94]])} metal={metal} />
      <path d={sym([[50, 50], [45, 54], [42, 66], [42, 78], [46, 87], [50, 89]])} fill="#fff" opacity=".45" />
      <path d={smooth([[44, 82], [56, 82], [54, 88], [50, 90], [46, 88]])} fill="#08101c" />
      <path d="M30 47c4-5 11-4 13 1-4 3-9 3-13-1zM70 47c-4-5-11-4-13 1 4 3 9 3 13-1z" fill="url(#ws-glow-eye)" stroke="#0b1626" strokeWidth="1" />
      <ellipse cx="37" cy="47.2" rx="1.1" ry="2.6" fill="#0a0400" />
      <ellipse cx="63" cy="47.2" rx="1.1" ry="2.6" fill="#0a0400" />
      <Etch d="M40 32c3 4 6 6 10 6s7-2 10-6M27 38c4 2 8 3 12 6M73 38c-4 2-8 3-12 6M20 58c4 2 8 4 11 8M80 58c-4 2-8 4-11 8" metal={metal} opacity=".6" />
    </g>
  );
}

// ---- Egyptian pieces ----
function PharaohMask() {
  const nemes = sym([[50, 7], [36, 8], [26, 14], [22, 27], [18, 46], [11, 70], [12, 88, 1], [30, 88, 1], [33, 70], [36, 62], [50, 74]]);
  return (
    <g>
      <clipPath id="ws-nemes">
        <path d={nemes} />
      </clipPath>
      <Cast d={nemes} metal="gold" />
      <g clipPath="url(#ws-nemes)">
        {[16, 26, 36, 46, 56, 66, 76, 86].map((y) => (
          <rect key={y} x="0" y={y} width="100" height="5" fill={m("e-lapis")} />
        ))}
      </g>
      <Cast d={sym([[50, 22], [41, 23], [35, 30], [34, 44], [36, 56], [40, 66], [45, 72], [50, 74]])} metal="gold" />
      <path d="M34 22c6-4 26-4 32 0" stroke={m("e-lapis")} strokeWidth="4" fill="none" />
      <path d="M50 12c4 2 4 7 0 10-4-3-4-8 0-10z" fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />
      <circle cx="50" cy="15" r="1.5" fill="#c81e1e" />
      <path d="M37 42c3-3 8-3 10 0-3 2-7 2-10 0zM63 42c-3-3-8-3-10 0 3 2 7 2 10 0z" fill="#0b1a3e" />
      <path d="M36 42h-4M64 42h4M38 37c3-1 6-1 9 0M62 37c-3-1-6-1-9 0" stroke="#0b1a3e" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M50 46v10M46 58c2 1 6 1 8 0M45 64c3 1.5 7 1.5 10 0" stroke="#4a2a04" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d={smooth([[45, 73], [55, 73], [55, 92, 1], [45, 92, 1]])} fill={m("gold")} stroke="#4a2a04" strokeWidth="1" />
      <path d="M45 78h10M45 83h10M45 88h10" stroke={m("e-lapis")} strokeWidth="2" />
    </g>
  );
}
function Ankh() {
  const d = `${smooth([[50, 8], [62, 12], [66, 24], [60, 38], [54, 44], [50, 46], [46, 44], [40, 38], [34, 24], [38, 12]])} ${smooth([[50, 15], [44, 18], [42, 26], [46, 35], [50, 38], [54, 35], [58, 26], [56, 18]])}`;
  return (
    <Svg glow="rgba(255,205,90,.8)">
      <path d={d} fillRule="evenodd" fill="#000" opacity=".4" transform="translate(1.5 2.5)" />
      <path d={d} fillRule="evenodd" fill={m("gold")} stroke="#4a2a04" strokeWidth="1.3" />
      <Cast d={smooth([[14, 46, 1], [86, 46, 1], [86, 57, 1], [14, 57, 1]])} metal="gold" />
      <Cast d={smooth([[45, 50, 1], [55, 50, 1], [58, 92, 1], [42, 92, 1]])} metal="gold" />
      <circle cx="50" cy="51.5" r="5" fill={m("e-lapis")} stroke="#fde68a" strokeWidth="1.2" />
      <circle cx="21" cy="51.5" r="3" fill={m("e-ruby")} />
      <circle cx="79" cy="51.5" r="3" fill={m("e-ruby")} />
      <path d="M47 64h6M46.5 72h7M46 80h8" stroke="#4a2a04" strokeWidth="1.2" />
    </Svg>
  );
}
function SacredEye() {
  return (
    <Medal enamel="lapis">
      <path d="M16 46c10-14 40-18 62-4-14 14-44 16-62 4z" fill={m("ivory")} stroke="#4a2a04" strokeWidth="2" />
      <circle cx="46" cy="44" r="9.5" fill={m("e-lapis")} stroke="#4a2a04" strokeWidth="1.6" />
      <circle cx="46" cy="44" r="4.2" fill="#050a1a" />
      <circle cx="43.6" cy="41.6" r="1.6" fill="#fff" />
      <path d="M14 32c16-10 44-12 64-2" stroke={m("gold")} strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <path d="M78 42c4 0 8 1 12 4" stroke={m("gold")} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M44 54l-4 18c-1 6 4 10 10 8" stroke={m("gold")} strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M56 54c6 8 14 14 22 14 6 0 8-6 4-9" stroke={m("gold")} strokeWidth="4.5" fill="none" strokeLinecap="round" />
    </Medal>
  );
}
function Scarab() {
  const wing = [[42, 44], [28, 38], [12, 40], [6, 50, 1], [16, 52], [28, 58], [40, 60]];
  return (
    <Medal enamel="jade">
      <circle cx="50" cy="22" r="10" fill="url(#ws-sun)" stroke="#4a2a04" strokeWidth="1.2" />
      <Cast d={smooth(wing)} metal="gold" />
      <Cast d={smooth(flip(wing))} metal="gold" />
      <Etch d="M14 46c8 0 16 2 24 6M86 46c-8 0-16 2-24 6M18 52c6 1 12 3 18 6M82 52c-6 1-12 3-18 6" />
      <Cast d={sym([[50, 34], [43, 36], [40, 44], [40, 60], [43, 72], [50, 78]])} metal="bronze" />
      <path d="M40 46h20M50 46v32" stroke="#2e1203" strokeWidth="1.3" />
      <path d="M41 70l-8 8M59 70l8 8M40 56l-10 2M60 56l10 2" stroke={m("gold")} strokeWidth="2.6" strokeLinecap="round" />
    </Medal>
  );
}
function CanopicJar() {
  const ear = [[40, 18], [36, 4, 1], [46, 14]];
  return (
    <Svg glow="rgba(255,205,90,.6)">
      <Cast d={smooth(ear)} metal="onyx" />
      <Cast d={smooth(flip(ear))} metal="onyx" />
      <Cast d={sym([[50, 12], [42, 13], [37, 20], [36, 30], [40, 38], [46, 46], [50, 48]])} metal="onyx" />
      <path d="M50 30l-8 14h16z" fill={m("onyx")} stroke="#000" strokeWidth=".8" />
      <path d="M40 26c2-2 5-2 6 0-2 1-4 1-6 0zM60 26c-2-2-5-2-6 0 2 1 4 1 6 0z" fill={m("gold")} />
      <path d="M36 36c8 4 20 4 28 0" stroke={m("gold")} strokeWidth="3" fill="none" />
      <Cast d={sym([[50, 46], [36, 47], [26, 54], [22, 66], [25, 80], [32, 90], [40, 94, 1], [50, 94]])} metal="ivory" />
      <path d="M26 60h48M24 72h52M28 84h44" stroke={m("e-lapis")} strokeWidth="3" />
      <path d="M44 64l6 4 6-4M42 76h16" stroke="#7a1d1d" strokeWidth="1.6" fill="none" />
    </Svg>
  );
}
function SunDisc() {
  return (
    <Svg glow="rgba(255,190,70,.95)">
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        const r1 = 30;
        const r2 = i % 2 ? 44 : 49;
        return <path key={i} d={`M${50 + Math.cos(a - 0.09) * r1} ${46 + Math.sin(a - 0.09) * r1}L${50 + Math.cos(a) * r2} ${46 + Math.sin(a) * r2}L${50 + Math.cos(a + 0.09) * r1} ${46 + Math.sin(a + 0.09) * r1}z`} fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />;
      })}
      <circle cx="50" cy="46" r="30" fill="url(#ws-sun)" stroke="url(#ws-rim)" strokeWidth="3" />
      <circle cx="50" cy="46" r="22" fill="none" stroke="#fff4c2" strokeOpacity=".6" strokeWidth="1" strokeDasharray="2 3" />
      <path d="M50 30c5 3 5 9 0 12-5-3-5-9 0-12z" fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />
      <Ribbon text="FREE SPINS" fill="#7c2d12" y={80} />
    </Svg>
  );
}

// ---- The scatters and wilds ----
const WildMedal = ({ enamel, children, glow = "rgba(255,210,90,.95)", word = "WILD", ribbon = "#7f1d1d" }) => (
  <Medal enamel={enamel} glow={glow}>
    <g transform="translate(50 46) scale(.84) translate(-50 -50)">{children}</g>
    <Ribbon text={word} fill={ribbon} y={84} />
  </Medal>
);
function SunDrum() {
  return (
    <Svg glow="rgba(255,170,60,.95)">
      <ellipse cx="51" cy="48" rx="42" ry="40" fill="#000" opacity=".35" />
      <circle cx="50" cy="45" r="41" fill={m("bronze")} stroke="#2e1203" strokeWidth="1.4" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return <path key={i} d={`M${50 + Math.cos(a) * 34} ${45 + Math.sin(a) * 34}L${50 + Math.cos(a) * 41} ${45 + Math.sin(a) * 41}`} stroke="#2e1203" strokeWidth="2.4" />;
      })}
      <circle cx="50" cy="45" r="33" fill={m("ivory")} stroke="#5a3a12" strokeWidth="1.2" />
      <circle cx="50" cy="45" r="14" fill="url(#ws-sun)" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        return <path key={i} d={`M${50 + Math.cos(a) * 17} ${45 + Math.sin(a) * 17}L${50 + Math.cos(a + 0.18) * 28} ${45 + Math.sin(a + 0.18) * 28}L${50 + Math.cos(a - 0.18) * 28} ${45 + Math.sin(a - 0.18) * 28}z`} fill="#b23a0c" opacity=".85" />;
      })}
      <path d="M22 26l8 6M78 26l-8 6M20 62l9-4M80 62l-9-4" stroke="#7a1d1d" strokeWidth="2" strokeLinecap="round" />
      <path d="M8 40c-4 6-4 14 0 20M92 40c4 6 4 14 0 20" stroke="#c2410c" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <circle cx="50" cy="45" r="41" fill="url(#ws-sheen)" />
      <Ribbon text="FREE SPINS" fill="#7c2d12" y={82} />
    </Svg>
  );
}
function KeyCard() {
  return (
    <Svg glow="rgba(250,204,21,.9)">
      <g transform="rotate(-8 50 50)">
        <rect x="15" y="9" width="70" height="84" rx="8" fill="#000" opacity=".4" transform="translate(1.5 2.5)" />
        <rect x="15" y="9" width="70" height="84" rx="8" fill={m("e-velvet")} stroke="url(#ws-rim)" strokeWidth="3.4" />
        <rect x="21" y="15" width="58" height="72" rx="5" fill="none" stroke="#fde68a" strokeOpacity=".55" strokeWidth="1" />
        <path d="M21 15l14 0-14 14zM79 15l-14 0 14 14zM21 87l14 0-14-14zM79 87l-14 0 14-14z" fill={m("gold")} opacity=".85" />
        <circle cx="50" cy="38" r="11" fill="none" stroke={m("gold")} strokeWidth="5" />
        <path d="M50 49v24M50 62h8M50 70h6" stroke={m("gold")} strokeWidth="5" strokeLinecap="round" />
        <text x="50" y="84" textAnchor="middle" fontFamily="'Cinzel', Georgia, serif" fontWeight="900" fontSize="10" fill="#fde68a" letterSpacing="1.2">
          MEMBER
        </text>
        <rect x="15" y="9" width="70" height="84" rx="8" fill="url(#ws-sheen)" />
      </g>
      <Ribbon text="FREE SPINS" fill="#4a0d1d" y={84} />
    </Svg>
  );
}
function DrumMask() {
  return (
    <Svg glow="rgba(255,150,60,.9)">
      <path d={sym([[50, 6], [36, 8], [26, 18], [22, 36], [24, 56], [32, 72], [42, 82], [50, 86]])} fill="#000" opacity=".4" transform="translate(1.5 2.5)" />
      <Cast d={sym([[50, 6], [36, 8], [26, 18], [22, 36], [24, 56], [32, 72], [42, 82], [50, 86]])} metal="bronze" />
      <path d="M26 30h48M24 44h52" stroke={m("gold")} strokeWidth="2.4" />
      <path d="M30 30l5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6" stroke="#f5e1b0" strokeWidth="1.4" fill="none" />
      <path d="M33 38c4-4 10-4 13 0-4 3-9 3-13 0zM67 38c-4-4-10-4-13 0 4 3 9 3 13 0z" fill="#1a0a02" />
      <path d="M50 42l-5 16h10z" fill={m("gold")} stroke="#4a2a04" strokeWidth=".8" />
      <path d="M38 66c8 5 16 5 24 0" stroke="#1a0a02" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M30 52l8 4M70 52l-8 4M28 60l8 2M72 60l-8 2" stroke="#e0f2f1" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 26c-10 4-14 14-12 26M78 26c10 4 14 14 12 26" stroke={m("gold")} strokeWidth="3" fill="none" />
      <circle cx="10" cy="54" r="3.5" fill={m("e-ruby")} />
      <circle cx="90" cy="54" r="3.5" fill={m("e-ruby")} />
      <Ribbon text="FREE SPINS" fill="#7c2d12" y={86} />
    </Svg>
  );
}
function HowlingMoon() {
  return (
    <Svg glow="rgba(147,197,253,.95)">
      <circle cx="50" cy="44" r="38" fill="url(#ws-moon)" stroke="url(#ws-rim-silver)" strokeWidth="3" />
      <circle cx="38" cy="32" r="6" fill="#9cc2e6" opacity=".5" />
      <circle cx="62" cy="54" r="8" fill="#9cc2e6" opacity=".4" />
      <circle cx="64" cy="28" r="3.5" fill="#9cc2e6" opacity=".45" />
      <path d={smooth([[30, 80, 1], [34, 64], [40, 56], [44, 46], [46, 36], [50, 26, 1], [52, 34], [56, 30, 1], [58, 38], [56, 46], [58, 56], [64, 64], [70, 80, 1]])} fill="#0b1626" />
      <path d="M6 82c14-8 24-6 34-12 6 4 12 2 18-2 10 6 22 2 36 14z" fill="#0b1626" />
      <circle cx="50" cy="44" r="38" fill="url(#ws-sheen)" />
      <Ribbon text="BONUS" fill="#1e3a8a" ink="#e0f2fe" y={86} />
    </Svg>
  );
}

// ---- Coin emblems ----
const emblem = (Head, props, scale = 0.56) => (
  <g transform={`translate(50 51) scale(${scale}) translate(-50 -50)`} opacity=".9">
    <Head {...props} />
  </g>
);

/** symbol id -> drawing, per machine (merged into SYMBOLS). */
export const WILD_SYMBOLS = {
  canyonstampede: {
    bison: () => (
      <Medal enamel="ember">
        <Bison />
      </Medal>
    ),
    horse: () => (
      <Medal enamel="umber">
        <Horse />
      </Medal>
    ),
    cougar: () => (
      <Medal enamel="ruby">
        <Cougar />
      </Medal>
    ),
    eagle: () => (
      <Medal enamel="lapis">
        <Eagle />
      </Medal>
    ),
    ...ranks(["bronze", "gold", "silver", "bronze"]),
    W: () => (
      <WildMedal enamel="ember">
        <Bison metal="gold" />
      </WildMedal>
    ),
    S: SunDrum,
    C: ({ label, tag }) => <Minted label={label} tag={tag} emblem={emblem(Bison, { metal: "bronze" })} />,
  },
  velvetbull: {
    sp: () => <Suit suit="sp" jewel="night" glow="rgba(147,197,253,.6)" />,
    ht: () => <Suit suit="ht" jewel="ruby" glow="rgba(248,113,113,.6)" />,
    dm: () => <Suit suit="dm" jewel="emerald" glow="rgba(74,222,128,.6)" />,
    cl: () => <Suit suit="cl" jewel="lapis" glow="rgba(96,165,250,.6)" />,
    ...ranks(["gold", "gold", "gold", "gold"]),
    W: () => (
      <WildMedal enamel="velvet" ribbon="#3b0716">
        <Bull />
      </WildMedal>
    ),
    S: KeyCard,
  },
  bisoncoinrush: {
    C: ({ label, tag }) => <Minted label={label} tag={tag} emblem={emblem(Bison, { metal: "bronze" })} />,
    collector: ({ label }) => (
      <Collector label={label} enamel="emerald">
        <g transform="translate(50 44) scale(.8) translate(-50 -50)">
          <Bison metal="gold" />
        </g>
      </Collector>
    ),
  },
  sunfirepharaoh: {
    ankh: Ankh,
    eye: SacredEye,
    scarab: Scarab,
    jar: CanopicJar,
    sp: () => <Suit suit="sp" jewel="lapis" />,
    ht: () => <Suit suit="ht" jewel="ruby" />,
    dm: () => <Suit suit="dm" jewel="jade" />,
    cl: () => <Suit suit="cl" jewel="ember" />,
    W: () => (
      <WildMedal enamel="lapis">
        <PharaohMask />
      </WildMedal>
    ),
    S: SunDisc,
  },
  savannacoins: {
    C: ({ label, tag }) => <Minted label={label} tag={tag} emblem={emblem(Lion, { metal: "bronze", mane: "bronze" })} />,
    collector: ({ label }) => (
      <Collector label={label} enamel="emerald">
        <g transform="translate(50 44) scale(.8) translate(-50 -50)">
          <Lion />
        </g>
      </Collector>
    ),
  },
  goldenmane: {
    elephant: () => (
      <Medal enamel="savanna">
        <Elephant />
      </Medal>
    ),
    rhino: () => (
      <Medal enamel="umber">
        <Rhino />
      </Medal>
    ),
    zebra: () => (
      <Medal enamel="ember">
        <Zebra />
      </Medal>
    ),
    giraffe: () => (
      <Medal enamel="jade">
        <Giraffe />
      </Medal>
    ),
    ...ranks(["gold", "bronze", "gold", "bronze"]),
    W: () => (
      <WildMedal enamel="savanna">
        <Lion />
      </WildMedal>
    ),
    S: DrumMask,
    C: ({ label, tag }) => <Minted label={label} tag={tag} emblem={emblem(Lion, { metal: "bronze", mane: "bronze" })} />,
  },
  winterhowl: {
    stag: () => (
      <Medal enamel="night" rim="ws-rim-silver">
        <Stag />
      </Medal>
    ),
    owl: () => (
      <Medal enamel="ice" rim="ws-rim-silver">
        <Owl />
      </Medal>
    ),
    bear: () => (
      <Medal enamel="night" rim="ws-rim-silver">
        <Bear />
      </Medal>
    ),
    raven: () => (
      <Medal enamel="ice" rim="ws-rim-silver">
        <Raven />
      </Medal>
    ),
    ...ranks(["frost", "silver", "frost", "silver"]),
    W: () => (
      <WildMedal enamel="night" glow="rgba(147,197,253,.95)" ribbon="#1e3a8a">
        <Wolf />
      </WildMedal>
    ),
    S: HowlingMoon,
  },
};

// Shared with the 7 Dec 2026 machines (noir-symbols.jsx).
export { smooth, sym, flip, mirror, m, DARK, Svg, Cast, Etch, Shine, Medal, Ribbon, Rank, Minted, Collector, WildMedal, emblem, Raven, Wolf };
