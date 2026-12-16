// Tiles and the machine builder for the painted-ink machines. A tile is the whole 100 x 100
// cell in one machine's material; each symbol of a machine sits on its own tone of that tile.
import { INK, Word, box, rand, Splat } from "./kit";

export const Svg = ({ children }) => (
  <svg viewBox="0 0 100 100" className="size-full overflow-visible">
    {children}
  </svg>
);

/** Tone colours: [light, mid, dark]. */
export const TONE = {
  blood: ["#a3302a", "#5e1210", "#220504"],
  rust: ["#a3582c", "#5e2e12", "#221006"],
  moss: ["#5d7a3a", "#2f4119", "#101806"],
  ash: ["#7b7f86", "#3e4148", "#121418"],
  bruise: ["#6a4a8a", "#33224a", "#110a1a"],
  bile: ["#9aa04a", "#545a1e", "#1c1f07"],
  sick: ["#8fb8a0", "#4c7462", "#16271f"],
  pale: ["#c9cfc4", "#868d82", "#353a33"],
  piss: ["#cfc07a", "#8d7e3c", "#352d10"],
  sky: ["#8fb0c9", "#4c6c86", "#17242f"],
  pink: ["#ff5fae", "#c21c73", "#4a0628"],
  acid: ["#d6f23a", "#8fae0e", "#2f3b02"],
  white: ["#f3efe6", "#c9c2b1", "#6a6252"],
  cyan: ["#4fe0f0", "#14889a", "#043038"],
  orange: ["#ff9a3a", "#c4520a", "#4a1a02"],
  red: ["#ff4d3d", "#b81410", "#3d0402"],
  gold: ["#ffd75e", "#c38a12", "#4a2c02"],
  navy: ["#4a6aa8", "#1f335f", "#080f22"],
  olive: ["#8a9440", "#4a5218", "#191c06"],
  sand: ["#d8b47a", "#9a7440", "#3a2810"],
  teal: ["#3fb0a0", "#156158", "#04221e"],
  violet: ["#9a6ad8", "#4c2a80", "#180a2c"],
  plum: ["#a84a8a", "#5a1a48", "#1e0618"],
  green: ["#5fbf5a", "#256f22", "#0a2808"],
  brown: ["#9a6a40", "#5a3818", "#201206"],
  slate: ["#6a7a8a", "#36424e", "#10161c"],
  cream: ["#f6e8c4", "#d2bd8a", "#7a6438"],
  black: ["#3a3a40", "#1c1c20", "#060608"],
};

const lin = (id, [a, b, c], vertical = true) => (
  <linearGradient id={id} x1="0" y1="0" x2={vertical ? 0 : 1} y2="1">
    <stop offset="0" stopColor={a} />
    <stop offset=".55" stopColor={b} />
    <stop offset="1" stopColor={c} />
  </linearGradient>
);

/** The glowing frame a wild, scatter or bonus tile gets. */
const HotFrame = ({ c = "#ffcf3a" }) => (
  <g>
    <rect x="1.6" y="1.6" width="96.8" height="96.8" rx="6.4" fill="none" stroke={c} strokeWidth="6" opacity=".35" filter="url(#gk-blur)" />
    <rect x="2" y="2" width="96" height="96" rx="6" fill="none" stroke={INK} strokeWidth="4.4" />
    <rect x="2" y="2" width="96" height="96" rx="6" fill="none" stroke={c} strokeWidth="2.4" />
    <rect x="4.6" y="4.6" width="90.8" height="90.8" rx="4.4" fill="none" stroke="#fff" strokeWidth=".8" opacity=".5" />
  </g>
);

// ---- Tile materials -----------------------------------------------------------------------
// Each is ({ id, tone, seed, hot, glow }) => drawing. id makes gradient ids unique on a page.

/** Soot-black dungeon stone blocks in an iron frame, each tone a stain on the stone. */
export function Dungeon({ id, tone, seed }) {
  const r = rand(seed * 7 + 1);
  const rows = [0, 22, 46, 70, 100];
  const blocks = [];
  rows.slice(0, -1).forEach((y, i) => {
    const h = rows[i + 1] - y;
    let x = i % 2 ? -14 : 0;
    while (x < 100) {
      const w = 28 + r() * 18;
      blocks.push([x, y, w, h]);
      x += w;
    }
  });
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-st`, tone)}</defs>
      <rect width="100" height="100" fill="#0c0806" />
      <g filter="url(#gk-grime)">
        {blocks.map(([x, y, w, h], i) => (
          <path key={i} d={box(x + 1.2, y + 1.2, w - 2.4, h - 2.4, 2.5)} fill={`url(#${id}-st)`} opacity={0.78 + r() * 0.22} />
        ))}
      </g>
      <g filter="url(#gk-rough2)" opacity=".55">
        <path d={`M${10 + r() * 30} ${r() * 20}l4 9-3 6 5 8`} stroke="#000" strokeWidth="1" fill="none" />
        <path d={`M${60 + r() * 30} ${60 + r() * 20}l-3 7 4 5-2 9`} stroke="#000" strokeWidth="1" fill="none" />
      </g>
      <rect width="100" height="100" fill="url(#gk-vig)" />
      {/* Iron frame with straps and rivets. */}
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#1b1c20" strokeWidth="5" />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="url(#gk-iron)" strokeWidth="3" />
      {[
        [7, 7],
        [93, 7],
        [7, 93],
        [93, 93],
      ].map(([x, y]) => (
        <g key={x + "-" + y}>
          <circle cx={x} cy={y} r="2.6" fill="url(#gkr-iron)" stroke={INK} strokeWidth=".8" />
          <circle cx={x - 0.7} cy={y - 0.7} r=".7" fill="#fff" opacity=".6" />
        </g>
      ))}
    </g>
  );
}

/** Cracked, grimy asylum wall tiles; some smeared with blood. */
export function WardTiles({ id, tone, seed }) {
  const r = rand(seed * 13 + 5);
  const n = 4;
  const s = 100 / n;
  const cells = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cells.push([x * s, y * s]);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-t`, tone)}</defs>
      <rect width="100" height="100" fill="#2a2a22" />
      <g filter="url(#gk-grime)">
        {cells.map(([x, y], i) => (
          <g key={i}>
            <rect x={x + 0.9} y={y + 0.9} width={s - 1.8} height={s - 1.8} rx="1.4" fill={`url(#${id}-t)`} opacity={0.82 + r() * 0.18} />
            <path d={`M${x + 2} ${y + 2.4}h${s - 5}`} stroke="#fff" strokeWidth=".9" opacity=".35" />
          </g>
        ))}
      </g>
      <g stroke="#140f0a" strokeWidth=".8" fill="none" opacity=".7">
        <path d={`M${20 + r() * 20} 0l3 8-4 7 6 9-2 6`} />
        <path d={`M100 ${50 + r() * 30}l-7 2-4 6-8 1`} />
      </g>
      {seed % 3 === 0 && <path d={`M${8 + r() * 20} 100c2-14 0-26 6-40 2 10 4 22 2 40z`} fill="#6e0a08" opacity=".7" />}
      {seed % 3 === 1 && <Splat x={84} y={14} s={0.55} seed={seed} drips={2} o={0.7} />}
      <rect width="100" height="100" fill="url(#gk-vig)" />
      <rect x="1.5" y="1.5" width="97" height="97" rx="6" fill="none" stroke="#0b0b08" strokeWidth="3" />
    </g>
  );
}

/** A torn photocopied gig flyer taped to a black wall. */
export function Flyer({ id, tone, seed }) {
  const r = rand(seed * 5 + 3);
  const rot = (r() - 0.5) * 6;
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-p`, tone)}</defs>
      <rect width="100" height="100" fill="#0d0d0f" />
      <rect width="100" height="100" fill="url(#gk-hatch)" opacity=".18" />
      <g transform={`rotate(${rot} 50 50)`}>
        <g filter="url(#gk-rough)">
          <rect x="6" y="6" width="88" height="88" fill={`url(#${id}-p)`} />
        </g>
        <rect x="6" y="6" width="88" height="88" fill="url(#gk-dots)" opacity=".22" />
        <path d="M6 70l22 6 30-8 36 10v16H6z" fill="#000" opacity=".12" />
        {/* Tape. */}
        <rect x="-2" y="2" width="22" height="8" fill="#f4eecf" opacity=".75" transform="rotate(-32 9 6)" />
        <rect x="80" y="86" width="22" height="8" fill="#f4eecf" opacity=".75" transform="rotate(-28 91 90)" />
      </g>
      <rect width="100" height="100" fill="url(#gk-vig)" opacity=".7" />
    </g>
  );
}

// ---- Word plates ----------------------------------------------------------------------------

/** Bone lettering on a dark scroll, dripping blood. */
export const ScrollPlate = ({ word, fill = "#f3e6c4", band = "#2a0c08" }) => {
  const size = word.length > 8 ? 9.5 : word.length > 5 ? 12 : 15;
  return (
    <g>
      <path d="M8 76h84l-4 8 4 8H8l4-8z" fill={band} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M14 76c10 3 62 3 72 0" stroke="#fff" strokeWidth=".8" opacity=".25" fill="none" />
      <Word y={84 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill={fill} w={2.6} ls={0.5} />
    </g>
  );
};
/** Spray-painted word with drips. */
export const SprayPlate = ({ word, fill = "#ff2b8a" }) => {
  const size = word.length > 8 ? 12 : word.length > 5 ? 15 : 20;
  return (
    <g filter="url(#gk-rough2)">
      <Word y={90} text={word} size={size} font="Lilita One" fill={fill} w={3.4} rot={-6} />
      <path d={`M${50 - size} 92v5M${50 + size * 0.4} 88v7M${50 + size * 1.1} 85v5`} stroke={fill} strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
};
/** A stencilled word on a strip of tape (hospital label). */
export const LabelPlate = ({ word, fill = "#b8120e" }) => {
  const size = word.length > 8 ? 9 : word.length > 5 ? 11.5 : 14;
  return (
    <g>
      <g filter="url(#gk-rough2)">
        <rect x="12" y="76" width="76" height="17" fill="#efe9d2" stroke={INK} strokeWidth="1.6" transform="rotate(-2 50 84)" />
      </g>
      <Word y={84.5 + size * 0.36} text={word} size={size} font="Roboto Condensed" weight="900" fill={fill} stroke="#efe9d2" w={0.1} ls={1} rot={-2} />
    </g>
  );
};

// ---- Coins ----------------------------------------------------------------------------------
const TAGS = { mini: "#9b5de5", minor: "#22a861", major: "#e5384f", grand: "#f2b01e" };

/** A Hold & Win coin in the machine's own look: its emblem until it carries a value. */
export function makeCoin({ metal = "gold", emblem: Emblem, ink = "#3a1f02" }) {
  return function Coin({ label, tag }) {
    const text = String(label ?? "");
    const size = text.length > 5 ? 18 : text.length > 3 ? 23 : 29;
    const t = TAGS[tag];
    return (
      <Svg>
        <circle cx="51" cy="53" r="44" fill="#000" opacity=".5" />
        <circle cx="50" cy="50" r="44" fill={`url(#gkr-${metal})`} stroke={INK} strokeWidth="2.4" />
        <circle cx="50" cy="50" r="37" fill={t || `url(#gk-${metal})`} stroke={ink} strokeWidth="1.6" opacity={t ? 0.9 : 1} />
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i * Math.PI) / 12;
          return <circle key={i} cx={50 + Math.cos(a) * 40.6} cy={50 + Math.sin(a) * 40.6} r=".9" fill={ink} opacity=".6" />;
        })}
        <g filter="url(#gk-grain)">
          {label == null && Emblem ? (
            <g transform="translate(50 50) scale(.62) translate(-50 -50)">
              <Emblem />
            </g>
          ) : null}
        </g>
        <path d="M22 34c8-14 26-20 42-14" stroke="#fff" strokeWidth="2.4" fill="none" opacity=".5" strokeLinecap="round" />
        {t && <Word y={40} text={tag.toUpperCase()} size={12} font="Cinzel" weight="900" fill="#ffe28a" w={3} />}
        {label != null && <Word y={t ? 66 : 50 + size * 0.36} text={text} size={t ? Math.min(size, 22) : size} fill="#fff" w={4.2} />}
      </Svg>
    );
  };
}

// ---- The machine builder ----------------------------------------------------------------------

const WORDS = { W: "WILD", S: "FREE SPINS", M: "MYSTERY" };
const ORDER = ["H1", "H2", "H3", "H4", "L1", "L2", "L3", "L4", "W", "S", "M"];

/**
 * One machine. `art` maps symbol ids to drawings (100 x 100); `tones` gives each id its tile
 * tone; `tile` is the material; `plate` writes WILD / FREE SPINS / MYSTERY on special tiles.
 * `coin` (from makeCoin) and `collector` ([drawing, tone]) are the Hold & Win pieces. Ids outside
 * H1..M (a machine's own, like `bison`) come after them; `words` sets or clears a special's plate.
 */
export function machine(key, { tile: Tile, tones, plate: Plate, glow, art, coin, collector, scale = {}, words = {} }) {
  const set = {};
  const said = { ...WORDS, ...words };
  const ids = [...ORDER.filter((s) => art[s]), ...Object.keys(art).filter((s) => !ORDER.includes(s))];
  ids.forEach((sid, i) => {
    const Art = art[sid];
    const word = said[sid];
    const special = Boolean(word);
    const k = scale[sid] ?? (special ? 0.8 : 1);
    const ty = special ? 38 : 50;
    const tid = `gt-${key}-${sid}`;
    function Symbol() {
      return (
        <Svg>
          <Tile id={tid} tone={TONE[tones[sid]] || TONE.ash} seed={i + 1} hot={special} />
          <g filter="url(#gk-drop)">
            <g filter="url(#gk-grain)" transform={`translate(50 ${ty}) scale(${k}) translate(-50 -50)`}>
              <Art />
            </g>
          </g>
          {special && <HotFrame c={glow} />}
          {special && <Plate word={word} kind={sid} />}
        </Svg>
      );
    }
    Symbol.displayName = `${key}-${sid}`;
    set[sid] = Symbol;
  });
  if (coin) set.C = coin;
  if (collector) {
    const [Art, tone] = collector;
    const tid = `gt-${key}-col`;
    set.collector = function Collect({ label }) {
      return (
        <Svg>
          <Tile id={tid} tone={TONE[tone] || TONE.ash} seed={12} hot />
          <g filter="url(#gk-drop)">
            <g filter="url(#gk-grain)" transform="translate(50 38) scale(.8) translate(-50 -50)">
              <Art />
            </g>
          </g>
          <HotFrame c="#5ef08a" />
          <Plate word={label != null ? String(label) : "COLLECT"} kind="collector" />
        </Svg>
      );
    };
  }
  return set;
}

