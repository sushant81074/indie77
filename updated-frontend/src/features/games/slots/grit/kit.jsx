// The painted-ink kit for the 25 machines of 7 Dec 2026: thick dark outlines, three-tone
// material shading, grain, grime and blood. Every symbol is a 100 x 100 drawing: a full tile
// in that machine's own material (tiles.jsx) with one object painted on it. Gradients and
// filters live once in <GritDefs />, rendered by SlotDefs. All of it is our own art.

export const INK = "#140c07";

// Materials: [light, mid, dark]. Gradients run top-left light to bottom-right dark.
export const MAT = {
  steel: ["#f1f5f8", "#9eabb8", "#36404b"],
  iron: ["#9a9ca3", "#50535b", "#17181c"],
  rust: ["#e2925a", "#93441b", "#3a1606"],
  wood: ["#d29a5e", "#8f5829", "#3d210c"],
  darkwood: ["#946240", "#523018", "#1d0f05"],
  leather: ["#b4713f", "#6e3a17", "#2a1206"],
  black: ["#666873", "#2a2b31", "#09090b"],
  white: ["#ffffff", "#dfe4e8", "#86909a"],
  bone: ["#fff8e4", "#ddcba2", "#7a6640"],
  flesh: ["#f6cfae", "#cf9268", "#6f3f21"],
  tan: ["#e2a77a", "#a5643a", "#4b2410"],
  pale: ["#eef0e4", "#b4bea6", "#5a6452"],
  rot: ["#c3cf92", "#748446", "#2b3415"],
  blood: ["#f0443a", "#a50f0c", "#3d0202"],
  cloth: ["#8a8073", "#4f473c", "#1f1b16"],
  canvas: ["#d8caa2", "#958664", "#433a26"],
  paper: ["#fffbee", "#e8dcbc", "#a39268"],
  brass: ["#fff0b5", "#d79f32", "#6b4308"],
  gold: ["#fff7c9", "#f4c443", "#8a5806"],
  copper: ["#ffc59b", "#c76a33", "#5a2408"],
  glass: ["#f4ffff", "#a6dde6", "#2d6672"],
  rubber: ["#6a6a6a", "#2c2c2c", "#0c0c0c"],
  orange: ["#ffbf69", "#e86a10", "#6e2502"],
  red: ["#ff7a68", "#cf2020", "#4f0606"],
  green: ["#b2ec86", "#4f952b", "#1c3a0b"],
  olive: ["#b7bf6a", "#6a7428", "#262b0b"],
  teal: ["#8ff0e2", "#1f9e93", "#063b37"],
  blue: ["#a8d0ff", "#3172d6", "#0b2457"],
  navy: ["#6f86b8", "#263c6e", "#0a1430"],
  purple: ["#d6b4ff", "#7d3fd0", "#2b0b5a"],
  pink: ["#ffa9d6", "#e2378f", "#5e0a37"],
  yellow: ["#fff6a8", "#f2c614", "#7a5a02"],
  khaki: ["#e3d39a", "#a99556", "#4d421f"],
  mud: ["#b48a5d", "#6d4b2a", "#2a1a0c"],
  ice: ["#ffffff", "#c9ecff", "#5b9cc8"],
  wax: ["#fffbe3", "#efe0a8", "#a68b48"],
  fur: ["#9b8b7c", "#5c4e43", "#221a14"],
  slime: ["#e6ff9a", "#8fd12a", "#2f5a05"],
  violet: ["#e2c6ff", "#9b59e0", "#3b0f6e"],
  acid: ["#f4ff9a", "#c2e012", "#4a5a02"],
  brown: ["#b07a4a", "#6a4020", "#2a1406"],
  cream: ["#fffaf0", "#eadbb8", "#9a8458"],
  piss: ["#fff6b0", "#e2c83a", "#7a6206"],
  slate: ["#a8b4c2", "#5a6878", "#1e2630"],
};

/** All gradients and filters. Put once on the page. */
export function GritDefs() {
  return (
    <>
      {Object.entries(MAT).map(([k, [a, b, c]]) => (
        <linearGradient key={k} id={`gk-${k}`} x1=".15" y1="0" x2=".85" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset=".48" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      ))}
      {Object.entries(MAT).map(([k, [a, b, c]]) => (
        <radialGradient key={k} id={`gkr-${k}`} cx=".38" cy=".32" r=".75">
          <stop offset="0" stopColor={a} />
          <stop offset=".5" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </radialGradient>
      ))}
      {Object.entries(MAT).map(([k, [a, b, c]]) => (
        <linearGradient key={k} id={`gkv-${k}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset=".5" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      ))}
      <radialGradient id="gk-hot" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#fff9c4" />
        <stop offset=".35" stopColor="#ffb21e" />
        <stop offset=".75" stopColor="#e2380b" />
        <stop offset="1" stopColor="#5a0d00" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="gk-glowg" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#f2ffb0" stopOpacity=".95" />
        <stop offset=".5" stopColor="#8fe33a" stopOpacity=".5" />
        <stop offset="1" stopColor="#2a6b00" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="gk-glowb" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
        <stop offset=".45" stopColor="#7fd8ff" stopOpacity=".55" />
        <stop offset="1" stopColor="#0a4b8a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="gk-glowr" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#ffe0d0" stopOpacity=".95" />
        <stop offset=".45" stopColor="#ff3a1a" stopOpacity=".55" />
        <stop offset="1" stopColor="#5a0000" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="gk-vig" cx=".5" cy=".45" r=".62">
        <stop offset=".55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".62" />
      </radialGradient>
      <linearGradient id="gk-sheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".55" />
        <stop offset=".4" stopColor="#fff" stopOpacity=".05" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      {/* Speckled grain over a painted object, kept inside its shape. */}
      <filter id="gk-grain" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="7" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 .08  0 0 0 0 .05  0 0 0 0 .03  1.5 0 0 0 -.72" result="s" />
        <feComposite in="s" in2="SourceAlpha" operator="in" result="d" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="d" />
        </feMerge>
      </filter>
      {/* Blotchy grime for tiles. */}
      <filter id="gk-grime" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="3" result="n" />
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 .06  0 0 0 0 .04  0 0 0 0 .02  2.4 0 0 0 -1.05" result="s" />
        <feComposite in="s" in2="SourceAlpha" operator="in" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="11" result="f" />
        <feColorMatrix in="f" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.2 0 0 0 -.55" result="g" />
        <feComposite in="g" in2="SourceAlpha" operator="in" result="h" />
        <feMerge>
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="d" />
          <feMergeNode in="h" />
        </feMerge>
      </filter>
      {/* Ragged edges (torn paper, chipped stone). */}
      <filter id="gk-rough" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="5" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="gk-rough2" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".25" numOctaves="2" seed="9" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id="gk-drop" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="1.8" stdDeviation="1.4" floodColor="#000" floodOpacity=".75" />
      </filter>
      <filter id="gk-glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="2.2" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="gk-blur" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3" />
      </filter>
      {/* X-ray look: luminance to cyan glow. */}
      <filter id="gk-xray" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="-.3 -.6 -.1 0 1  -.2 -.5 -.1 0 1  -.1 -.3 -.1 0 1  0 0 0 1 0" result="inv" />
        <feColorMatrix in="inv" type="matrix" values=".2 .2 .2 0 0  .5 .5 .5 0 .05  .7 .7 .7 0 .12  0 0 0 1 0" result="c" />
        <feGaussianBlur in="c" stdDeviation="1.2" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="c" />
        </feMerge>
      </filter>
      <clipPath id="gk-tile" clipPathUnits="userSpaceOnUse">
        <rect width="100" height="100" rx="7" />
      </clipPath>
      <clipPath id="gk-round" clipPathUnits="userSpaceOnUse">
        <circle cx="50" cy="50" r="46" />
      </clipPath>
      {/* Halftone dots for print looks. */}
      <pattern id="gk-dots" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <circle cx="1.5" cy="1.5" r=".7" fill="#000" />
      </pattern>
      <pattern id="gk-hatch" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width=".8" height="2.6" fill="#000" />
      </pattern>
    </>
  );
}

// ---- Drawing primitives ---------------------------------------------------------------

const fillOf = (m, kind) => (m.startsWith("#") || m.startsWith("url") || m === "none" ? m : `url(#${kind === "r" ? "gkr" : kind === "v" ? "gkv" : "gk"}-${m})`);

/** A painted shape with an ink outline. m: material name (MAT) or a colour. r: radial, v: vertical. */
export const I = ({ d, m = "steel", w = 2.2, r, v, o, cap, ...rest }) => (
  <path d={d} fill={fillOf(m, r ? "r" : v ? "v" : "")} stroke={INK} strokeWidth={w} strokeLinejoin="round" strokeLinecap={cap || "round"} opacity={o} {...rest} />
);
/** Ink line work. */
export const L = ({ d, w = 1.6, c = INK, o, ...rest }) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={o} {...rest} />;
/** A highlight stroke. */
export const H = ({ d, w = 1.6, o = 0.7 }) => <path d={d} fill="none" stroke="#fff" strokeWidth={w} strokeLinecap="round" opacity={o} />;
/** A shadow shape painted over a part. */
export const S = ({ d, o = 0.32, c = "#000" }) => <path d={d} fill={c} opacity={o} />;
export const Dot = ({ x, y, r = 1.6, c = INK, o }) => <circle cx={x} cy={y} r={r} fill={c} opacity={o} />;

/** Circle path. */
export const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
export const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0z`;
/** Rectangle path, optional corner radius. */
export const box = (x, y, w, h, r = 0) =>
  r ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`;

/** Smooth closed path through points (Catmull-Rom). A point [x, y, 1] is a sharp corner. */
export function smooth(pts, closed = true) {
  const n = pts.length;
  const at = (i) => pts[(i + n) % n];
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    if (p1[2] || p2[2] || (!closed && (i === 0 || i === n - 2))) {
      const a = !closed && i === 0 ? p1 : p0;
      const b = !closed && i === n - 2 ? p2 : p3;
      const t1 = p1[2] ? [0, 0] : [(p2[0] - a[0]) / 6, (p2[1] - a[1]) / 6];
      const t2 = p2[2] ? [0, 0] : [(b[0] - p1[0]) / 6, (b[1] - p1[1]) / 6];
      d += `C${(p1[0] + t1[0]).toFixed(1)} ${(p1[1] + t1[1]).toFixed(1)} ${(p2[0] - t2[0]).toFixed(1)} ${(p2[1] - t2[1]).toFixed(1)} ${p2[0]} ${p2[1]}`;
    } else {
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
  }
  return closed ? d + "Z" : d;
}
/** Mirror points about x = 50 (for symmetric shapes, give the left half top to bottom). */
export const mirror = (pts) => [...pts, ...pts.slice(1, -1).reverse().map(([x, y, c]) => [100 - x, y, c])];
export const sym = (pts) => smooth(mirror(pts));

/** Small seeded random. */
export function rand(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A blood splat with droplets and drips. */
export function Splat({ x = 50, y = 50, s = 1, seed = 1, drips = 2, c = "#8f0907", o = 0.92 }) {
  const r = rand(seed);
  const pts = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = i % 2 ? 0.55 + r() * 0.3 : 0.9 + r() * 0.5;
    pts.push([+(Math.cos(a) * 9 * k).toFixed(1), +(Math.sin(a) * 9 * k).toFixed(1)]);
  }
  const drops = Array.from({ length: 6 }, () => {
    const a = r() * Math.PI * 2;
    const d = 12 + r() * 8;
    return [Math.cos(a) * d, Math.sin(a) * d, 0.8 + r() * 1.6];
  });
  const dr = Array.from({ length: drips }, (_, i) => [-6 + i * (12 / Math.max(1, drips - 1)) + r() * 3, 8 + r() * 14]);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
      <path d={smooth(pts)} fill={c} />
      {dr.map(([dx, len], i) => (
        <path key={i} d={`M${dx - 1.6} 4v${len}a1.9 1.9 0 0 0 3.8 0v${-len}z`} fill={c} />
      ))}
      {drops.map(([dx, dy, rr], i) => (
        <circle key={i} cx={dx} cy={dy} r={rr} fill={c} />
      ))}
      <path d={smooth(pts.map(([a, b]) => [a * 0.45 - 2, b * 0.45 - 2]))} fill="#d8261c" opacity=".55" />
    </g>
  );
}

/** Blood dripping off an edge: pass the edge's start x, y and width. */
export function Drip({ x, y, w = 20, seed = 3, c = "#9c0b08" }) {
  const r = rand(seed);
  const n = Math.max(2, Math.round(w / 6));
  let d = `M${x} ${y}`;
  for (let i = 0; i < n; i++) {
    const x0 = x + (i / n) * w;
    const len = 2 + r() * 9;
    const wd = w / n;
    d += `L${x0 + wd * 0.25} ${y}v${len}a${wd * 0.22} ${wd * 0.22} 0 0 0 ${wd * 0.44} 0V${y}`;
  }
  d += `L${x + w} ${y}v-2.2H${x}z`;
  return <path d={d} fill={c} stroke={INK} strokeWidth=".8" />;
}

/** Text with an ink outline. */
export const Word = ({ x = 50, y, text, size = 16, font = "Lilita One", fill = "#fff", stroke = INK, w = 3, ls = 0, rot = 0, weight, anchor = "middle", style, filter }) => (
  <g transform={rot ? `rotate(${rot} ${x} ${y})` : undefined} filter={filter}>
    <text x={x} y={y} textAnchor={anchor} fontFamily={font} fontSize={size} fontWeight={weight} letterSpacing={ls} fill="none" stroke={stroke} strokeWidth={w} strokeLinejoin="round" style={style}>
      {text}
    </text>
    <text x={x} y={y} textAnchor={anchor} fontFamily={font} fontSize={size} fontWeight={weight} letterSpacing={ls} fill={fill} style={style}>
      {text}
    </text>
  </g>
);

/** Four-point sparkle. */
export const Spark = ({ x, y, r = 4, c = "#fff", o = 0.95 }) => (
  <path d={`M${x} ${y - r}Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y}Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r}Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y}Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}z`} fill={c} opacity={o} />
);

/** A jagged lightning bolt from (x1, y1) to (x2, y2). */
export function Bolt({ x1, y1, x2, y2, seed = 1, w = 2.4, c = "#d6f6ff" }) {
  const r = rand(seed);
  const n = 6;
  let d = `M${x1} ${y1}`;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    d += `L${(x1 + (x2 - x1) * t + (r() - 0.5) * 8).toFixed(1)} ${(y1 + (y2 - y1) * t + (r() - 0.5) * 8).toFixed(1)}`;
  }
  d += `L${x2} ${y2}`;
  return (
    <g>
      <path d={d} fill="none" stroke="#5fc8ff" strokeWidth={w * 2.6} strokeLinecap="round" strokeLinejoin="round" opacity=".45" />
      <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}
