// Tile materials and plates for the second batch of 7 Dec 2026 (the Evoplay-style machines and
// the redrawn wild-lands machines). Same rules as tiles.jsx: a full 100 x 100 cell, one tone each.
import { INK, Word, rand, Spark } from "./kit";

const lin = (id, [a, b, c], x2 = 0) => (
  <linearGradient id={id} x1="0" y1="0" x2={x2} y2="1">
    <stop offset="0" stopColor={a} />
    <stop offset=".55" stopColor={b} />
    <stop offset="1" stopColor={c} />
  </linearGradient>
);
const Vig = ({ o = 1 }) => <rect width="100" height="100" fill="url(#gk-vig)" opacity={o} />;
const Edge = ({ c = "#0b0b08", w = 3 }) => <rect x="1.5" y="1.5" width="97" height="97" rx="6" fill="none" stroke={c} strokeWidth={w} />;
const Base = ({ id, tone, children, edge, x2 = 0, grime = true }) => (
  <g clipPath="url(#gk-tile)">
    <defs>{lin(`${id}-b`, tone, x2)}</defs>
    <g filter={grime ? "url(#gk-grime)" : undefined}>
      <rect width="100" height="100" fill={`url(#${id}-b)`} />
    </g>
    {children}
    <Vig />
    <Edge c={edge} />
  </g>
);

/** Mad-lab castle stone: green-lit blocks, bolts and dripping slime. */
export function LabStone({ id, tone, seed }) {
  const r = rand(seed * 5 + 3);
  return (
    <Base id={id} tone={tone}>
      {[0, 25, 50, 75].map((y, i) => (
        <path key={y} d={`M0 ${y}h100M${(i % 2) * 25 + 12} ${y}v25M${(i % 2) * 25 + 62} ${y}v25`} stroke="#000" strokeWidth="1.6" opacity=".45" />
      ))}
      <path d={`M${20 + r() * 50} 0c0 8 4 10 2 18s3 10 1 16`} stroke="#9be22a" strokeWidth="3" opacity=".45" fill="none" />
      {[
        [8, 8],
        [92, 8],
        [8, 92],
        [92, 92],
      ].map(([x, y]) => (
        <circle key={x + y} cx={x} cy={y} r="2.6" fill="url(#gkr-iron)" stroke={INK} strokeWidth=".8" />
      ))}
      <rect width="100" height="100" fill="#9be22a" opacity=".06" />
    </Base>
  );
}

/** A furnace grate: glowing coals behind black iron bars. */
export function Furnace({ id, tone, seed }) {
  const r = rand(seed * 7 + 5);
  return (
    <Base id={id} tone={tone} grime={false}>
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={60 + r() * 40} r={6 + r() * 10} fill="#ffb02e" opacity={0.18 + r() * 0.2} />
      ))}
      {[14, 32, 50, 68, 86].map((x) => (
        <rect key={x} x={x - 3} y="0" width="6" height="100" fill="#120604" opacity=".55" />
      ))}
      <rect y="0" width="100" height="10" fill="#120604" opacity=".6" />
      {Array.from({ length: 10 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 90} r={0.6 + r()} fill="#ffe27a" opacity=".8" />
      ))}
    </Base>
  );
}

/** Charred bark with glowing cracks. */
export function Charred({ id, tone, seed }) {
  const r = rand(seed * 13 + 1);
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 7 }, (_, i) => {
        const x = 6 + i * 15 + r() * 4;
        return <path key={i} d={`M${x} 0c${-3 + r() * 6} 30 ${-3 + r() * 6} 60 ${-2 + r() * 4} 100`} stroke="#000" strokeWidth={2 + r() * 2} opacity=".5" fill="none" />;
      })}
      <path d={`M${30 + r() * 30} 100l6-20-8-10 10-18-4-14`} stroke="#ff8a1e" strokeWidth="1.6" fill="none" opacity=".85" />
      <path d={`M${10 + r() * 20} 0l4 14-6 10 6 12`} stroke="#ff8a1e" strokeWidth="1.2" fill="none" opacity=".6" />
    </Base>
  );
}

/** Tufted royal velvet with gold buttons. */
export function Velvet({ id, tone }) {
  const pts = [];
  for (let y = -10; y <= 110; y += 25) for (let x = (y / 25) % 2 ? 12.5 : 0; x <= 110; x += 25) pts.push([x, y]);
  return (
    <Base id={id} tone={tone} grime={false}>
      {pts.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <path d={`M${x} ${y}l12.5 12.5M${x} ${y}l-12.5 12.5`} stroke="#000" strokeWidth="1.4" opacity=".35" />
          <circle cx={x} cy={y} r="2.4" fill="url(#gkr-gold)" stroke={INK} strokeWidth=".6" />
        </g>
      ))}
    </Base>
  );
}

/** Quilted satin in a jewel case. */
export function Satin({ id, tone }) {
  return (
    <Base id={id} tone={tone} grime={false} x2={1}>
      {[0, 20, 40, 60, 80, 100].map((v) => (
        <g key={v}>
          <path d={`M${v} 0l-100 100M${v} 0l100 100`} stroke="#fff" strokeWidth=".8" opacity=".18" />
        </g>
      ))}
      <path d="M0 18c30 8 70-6 100 4" stroke="#fff" strokeWidth="4" opacity=".1" fill="none" />
      <rect x="5" y="5" width="90" height="90" rx="4" fill="none" stroke="url(#gk-gold)" strokeWidth="1.4" opacity=".7" />
    </Base>
  );
}

/** Red lacquer with a gold key-fret border. */
export function Lacquer({ id, tone }) {
  const fret = "M0 0h6v6h-3v-3";
  return (
    <Base id={id} tone={tone} grime={false}>
      <rect x="6" y="6" width="88" height="88" rx="3" fill="none" stroke="url(#gk-gold)" strokeWidth="1.6" />
      {[10, 22, 34, 46, 58, 70, 82].map((x) => (
        <g key={x} stroke="url(#gk-gold)" strokeWidth="1" fill="none" opacity=".85">
          <path d={fret} transform={`translate(${x} 9)`} />
          <path d={fret} transform={`translate(${x + 6} 91) rotate(180)`} />
        </g>
      ))}
      <circle cx="50" cy="50" r="34" fill="none" stroke="#000" strokeWidth="1" opacity=".18" />
      <path d="M14 30c20-10 50-14 72-6" stroke="#fff" strokeWidth="3" opacity=".1" fill="none" />
    </Base>
  );
}

/** Frosted glass with a crack and a warm glow under the ice. */
export function FrostGlass({ id, tone, seed }) {
  const r = rand(seed * 17 + 9);
  return (
    <Base id={id} tone={tone} grime={false}>
      <ellipse cx="50" cy="104" rx="60" ry="22" fill="#ff7a1e" opacity=".32" />
      {Array.from({ length: 6 }, (_, i) => {
        const x = r() * 100;
        const y = r() * 100;
        return <path key={i} d={`M${x} ${y}l4-4m-4 4l-4-4m4 4v6m0-6l4 4m-4-4l-4 4m4-4v-6`} stroke="#fff" strokeWidth=".9" opacity=".5" />;
      })}
      <path d={`M${r() * 40} 0l12 22-6 10 14 18-4 12`} stroke="#fff" strokeWidth="1" opacity=".55" fill="none" />
      <path d="M0 0h100v12c-20-6-30 8-50 2s-30 6-50 0z" fill="#fff" opacity=".22" />
    </Base>
  );
}

/** Bamboo slats bound with cord. */
export function BambooSlats({ id, tone }) {
  return (
    <Base id={id} tone={tone} x2={1}>
      {[0, 16.6, 33.3, 50, 66.6, 83.3].map((x) => (
        <g key={x}>
          <rect x={x + 1} y="0" width="14.6" height="100" fill="#000" opacity=".12" />
          <path d={`M${x + 1} 0v100`} stroke="#000" strokeWidth="1.2" opacity=".4" />
          <path d={`M${x + 4} 0v100`} stroke="#fff" strokeWidth="1" opacity=".18" />
          <path d={`M${x + 1} ${30 + (x % 3) * 6}h15M${x + 1} ${74 - (x % 3) * 4}h15`} stroke="#000" strokeWidth="1.6" opacity=".35" />
        </g>
      ))}
      <path d="M0 48h100M0 52h100" stroke="#3a2008" strokeWidth="1.6" opacity=".6" />
    </Base>
  );
}

/** A paper screen in a dark frame with blossom shadows. */
export function Shoji({ id, tone, seed }) {
  const r = rand(seed * 19 + 2);
  return (
    <Base id={id} tone={tone} grime={false}>
      {[25, 50, 75].map((v) => (
        <path key={v} d={`M${v} 0v100M0 ${v}h100`} stroke="#2a0f0a" strokeWidth="2.4" opacity=".8" />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r={1.6 + r() * 2.4} fill="#ff8fc4" opacity=".35" />
      ))}
      <path d="M100 10c-20 8-30 20-44 22" stroke="#2a0f0a" strokeWidth="2" opacity=".3" fill="none" />
      <rect x="2" y="2" width="96" height="96" fill="none" stroke="#2a0f0a" strokeWidth="5" />
    </Base>
  );
}

/** A stretched hide with stitched edges and painted dots. */
export function Hide({ id, tone, seed }) {
  const r = rand(seed * 23 + 7);
  return (
    <Base id={id} tone={tone}>
      <path d="M6 6h88v88H6z" fill="none" stroke="#2a1206" strokeWidth="1.2" strokeDasharray="3 3" opacity=".7" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={10 + r() * 80} cy={10 + r() * 80} r=".9" fill="#fff4d6" opacity=".5" />
      ))}
      <path d="M0 86l10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6" stroke="#fff4d6" strokeWidth="1.4" opacity=".35" fill="none" />
    </Base>
  );
}

/** Layered red-rock strata. */
export function Strata({ id, tone, seed }) {
  const r = rand(seed * 29 + 11);
  return (
    <Base id={id} tone={tone}>
      {[18, 36, 52, 70, 86].map((y, i) => (
        <path key={y} d={`M0 ${y + r() * 4}c30-${4 + i} 60 ${3 + i} 100-${2 + i}`} stroke="#000" strokeWidth={2 + (i % 2) * 2} opacity=".28" fill="none" />
      ))}
      <path d="M0 60c30-6 60 4 100-4v40H0z" fill="#000" opacity=".12" />
    </Base>
  );
}

/** Chrome diamond plate with painted hot-rod flames. */
export function HotRod({ id, tone }) {
  return (
    <Base id={id} tone={["#d9dde3", "#7d8590", "#24282e"]} grime={false} x2={1}>
      {Array.from({ length: 25 }, (_, i) => (
        <path key={i} d={`M${(i % 5) * 22 + 6} ${Math.floor(i / 5) * 22 + 6}l6 3`} stroke="#fff" strokeWidth="2" opacity=".35" strokeLinecap="round" />
      ))}
      <path d="M0 100V62c10 6 16-6 24 4 6-14 14-6 18 4 6-12 14-4 18 6 8-10 16-2 20 8 6-6 14 0 20 6v10z" fill={tone[1]} opacity=".9" />
      <path d="M0 100V76c10 4 16-4 24 4 6-10 14-4 18 4 6-8 14-2 18 4 8-6 16 0 20 6 6-4 14 0 20 4v2z" fill={tone[0]} opacity=".9" />
    </Base>
  );
}

/** Stars-and-stripes bunting cloth. */
export function Bunting({ id, tone }) {
  return (
    <Base id={id} tone={tone}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} y={i * 15} width="100" height="7.5" fill="#fff" opacity=".12" />
      ))}
      <rect width="40" height="38" fill="#0b1a4f" opacity=".55" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${6 + (i % 3) * 12} ${8 + Math.floor(i / 3) * 11}l1 3h3l-2.4 2 1 3-2.6-2-2.6 2 1-3-2.4-2h3z`} fill="#fff" opacity=".45" />
      ))}
    </Base>
  );
}

/** Sun-baked adobe with a torn bounty notice. */
export function Adobe({ id, tone, seed }) {
  const r = rand(seed * 31 + 5);
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${r() * 100} ${r() * 100}l${-6 + r() * 12} ${4 + r() * 8}`} stroke="#000" strokeWidth="1" opacity=".3" />
      ))}
      <path d="M66 6h28v34l-6-4-6 5-6-4-10 3z" fill="#f2e2b4" opacity=".45" />
      <path d="M70 12h20M70 17h16M70 22h20" stroke="#5a3a14" strokeWidth="1.4" opacity=".4" />
      {[14, 34].map((x) => (
        <circle key={x} cx={x} cy={84 - x / 4} r="2.2" fill="#140c07" opacity=".7" />
      ))}
    </Base>
  );
}

/** Carnival sequin mosaic. */
export function Sequins({ id, tone, seed }) {
  const r = rand(seed * 37 + 3);
  const cols = ["#ffe14a", "#2fe0ff", "#ff4fb4", "#59ff7a"];
  return (
    <Base id={id} tone={tone} grime={false}>
      {Array.from({ length: 100 }, (_, i) => (
        <circle key={i} cx={(i % 10) * 10 + 5 + (Math.floor(i / 10) % 2) * 2} cy={Math.floor(i / 10) * 10 + 5} r="3.6" fill={cols[Math.floor(r() * 4)]} opacity={0.08 + r() * 0.14} />
      ))}
      <path d="M0 100c20-30 40-20 50-50s30-40 50-50" stroke="#fff" strokeWidth="6" opacity=".06" fill="none" />
    </Base>
  );
}

/** A circuit board: traces, pads and a chip. */
export function Board({ id, tone, seed }) {
  const r = rand(seed * 41 + 13);
  return (
    <Base id={id} tone={tone} grime={false}>
      {Array.from({ length: 7 }, (_, i) => {
        const y = 8 + i * 14;
        const x = r() * 40;
        return <path key={i} d={`M0 ${y}h${x}l8 8h${30 + r() * 30}`} stroke="#5ff0ff" strokeWidth="1.4" opacity=".45" fill="none" />;
      })}
      {Array.from({ length: 10 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r="1.8" fill="#c8ff5a" opacity=".55" />
      ))}
    </Base>
  );
}

/** A storm cloud split by a bolt. */
export function Thunderhead({ id, tone, seed }) {
  const r = rand(seed * 43 + 1);
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 6 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 40} r={14 + r() * 12} fill="#fff" opacity=".07" />
      ))}
      <path d={`M${60 + r() * 30} 0l-8 18 6 2-10 20 6 2-8 16`} stroke="#e7e3ff" strokeWidth="1.6" fill="none" opacity=".6" />
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} d={`M${r() * 100} ${r() * 100}l-3 8`} stroke="#c7d2fe" strokeWidth=".8" opacity=".35" />
      ))}
    </Base>
  );
}

/** A star chart on old indigo paper. */
export function StarChart({ id, tone, seed }) {
  const r = rand(seed * 47 + 7);
  return (
    <Base id={id} tone={tone}>
      <circle cx="50" cy="50" r="40" fill="none" stroke="#e9d5ff" strokeWidth=".8" opacity=".3" />
      <circle cx="50" cy="50" r="28" fill="none" stroke="#e9d5ff" strokeWidth=".6" strokeDasharray="2 3" opacity=".3" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r={0.6 + r()} fill="#fff" opacity=".7" />
      ))}
      <path d={`M${r() * 30} ${r() * 30}l20 10 14-6 16 18`} stroke="#e9d5ff" strokeWidth=".7" opacity=".4" fill="none" />
    </Base>
  );
}

/** Carved jade with cloud scrolls. */
export function Jade({ id, tone }) {
  return (
    <Base id={id} tone={tone} grime={false} x2={1}>
      {[
        [20, 22],
        [78, 74],
        [80, 20],
        [18, 80],
      ].map(([x, y]) => (
        <path key={x + y} d={`M${x - 8} ${y}c0-6 8-8 10-2 2-6 10-4 8 2`} stroke="#fff" strokeWidth="1.4" fill="none" opacity=".25" />
      ))}
      <path d="M10 40c20 10 60-12 80 4" stroke="#fff" strokeWidth="5" opacity=".08" fill="none" />
      <rect x="5" y="5" width="90" height="90" rx="8" fill="none" stroke="#000" strokeWidth="1.2" opacity=".3" />
    </Base>
  );
}

/** A knitted holiday sweater. */
export function Knit({ id, tone }) {
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 10 }, (_, row) => (
        <path key={row} d={Array.from({ length: 11 }, (_, i) => `M${i * 10 - 2} ${row * 10 + 2}l5 6 5-6`).join("")} stroke="#fff" strokeWidth="1.2" opacity=".12" fill="none" />
      ))}
      <path d="M0 14h100M0 86h100" stroke="#fff" strokeWidth="5" opacity=".35" strokeDasharray="5 5" />
    </Base>
  );
}

/** Mossy stone with clover sprigs. */
export function Moss({ id, tone, seed }) {
  const r = rand(seed * 53 + 17);
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 5 }, (_, i) => {
        const x = r() * 100;
        const y = r() * 100;
        return (
          <g key={i} opacity=".35">
            {[0, 90, 180, 270].map((a) => (
              <circle key={a} cx={x + Math.cos((a * Math.PI) / 180) * 2.4} cy={y + Math.sin((a * Math.PI) / 180) * 2.4} r="2.2" fill="#b6f28a" />
            ))}
          </g>
        );
      })}
      <path d="M0 70c20-8 40 6 60-2s30 4 40-2v34H0z" fill="#0a2a10" opacity=".25" />
    </Base>
  );
}

/** Riveted chainmail. */
export function Mail({ id, tone }) {
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 11 }, (_, row) =>
        Array.from({ length: 11 }, (_, i) => <circle key={`${row}-${i}`} cx={i * 10 + (row % 2) * 5} cy={row * 10} r="5" fill="none" stroke="#fff" strokeWidth="1" opacity=".16" />),
      )}
      <path d="M70 0l-20 100" stroke="#7f0d0b" strokeWidth="5" opacity=".35" />
    </Base>
  );
}

/** Casino felt with a stitched card-table rail. */
export function Felt({ id, tone }) {
  return (
    <Base id={id} tone={tone}>
      <rect x="6" y="6" width="88" height="88" rx="10" fill="none" stroke="#e9c46a" strokeWidth="1.2" strokeDasharray="2 2" opacity=".6" />
      <path d="M14 70c24-14 48-14 72 0" stroke="#fff" strokeWidth="1" opacity=".12" fill="none" />
    </Base>
  );
}

/** Papyrus fibre with painted bands of hieratic marks. */
export function Papyrus({ id, tone }) {
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d={`M0 ${i * 9 + 2}h100M${i * 9 + 2} 0v100`} stroke="#5a3a10" strokeWidth=".7" opacity=".18" />
      ))}
      <rect y="0" width="100" height="8" fill="#1f4fae" opacity=".5" />
      <rect y="92" width="100" height="8" fill="#1f4fae" opacity=".5" />
      {[10, 30, 50, 70, 90].map((x) => (
        <path key={x} d={`M${x - 3} 4h6M${x} 94v4`} stroke="#ffd75e" strokeWidth="1.4" opacity=".8" />
      ))}
    </Base>
  );
}

/** Woven savanna grass. */
export function GrassWeave({ id, tone }) {
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 10 }, (_, row) =>
        Array.from({ length: 10 }, (_, i) => (
          <path key={`${row}-${i}`} d={(row + i) % 2 ? `M${i * 10} ${row * 10 + 5}h10` : `M${i * 10 + 5} ${row * 10}v10`} stroke="#000" strokeWidth="4" opacity=".12" />
        )),
      )}
      <path d="M0 50h100" stroke="#a30f0c" strokeWidth="3" opacity=".25" />
    </Base>
  );
}

/** Frozen pine bark under hoar frost. */
export function IceBark({ id, tone, seed }) {
  const r = rand(seed * 59 + 21);
  return (
    <Base id={id} tone={tone}>
      {Array.from({ length: 8 }, (_, i) => {
        const x = i * 13 + r() * 4;
        return <path key={i} d={`M${x} 0c${-3 + r() * 6} 40 ${-3 + r() * 6} 70 0 100`} stroke="#000" strokeWidth={2 + r() * 2} opacity=".3" fill="none" />;
      })}
      <path d="M0 0h100v16c-14-6-24 6-36 0s-24 8-36 0-18 4-28 0z" fill="#fff" opacity=".4" />
    </Base>
  );
}

/** A spaceship hull window onto stars. */
export function Starfield({ id, tone, seed }) {
  const r = rand(seed * 61 + 4);
  return (
    <Base id={id} tone={tone} grime={false}>
      {Array.from({ length: 22 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r={0.4 + r() * 1.2} fill="#fff" opacity={0.4 + r() * 0.5} />
      ))}
      <circle cx={70 + r() * 20} cy={20 + r() * 20} r="14" fill="#8fb0ff" opacity=".15" />
      <rect x="4" y="4" width="92" height="92" rx="14" fill="none" stroke="url(#gk-steel)" strokeWidth="3" />
    </Base>
  );
}

// ---- Plates -----------------------------------------------------------------------------------

const fit = (word, big, mid, small) => (word.length > 8 ? small : word.length > 5 ? mid : big);

/** Gold characters on a red lacquer bar. */
export const LacquerPlate = ({ word }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <rect x="8" y="76" width="84" height="17" rx="2" fill="#a3140f" stroke="url(#gk-gold)" strokeWidth="2.2" />
      <path d="M8 84.5h-4l4-4zM92 84.5h4l-4-4z" fill="url(#gk-gold)" />
      <Word y={84.6 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill="#ffe28a" w={2.4} />
    </g>
  );
};

/** An ice bar with frost lettering. */
export const IcePlate = ({ word }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <path d="M8 76h84l-2 17H10z" fill="url(#gk-ice)" stroke={INK} strokeWidth="2" />
      <path d="M14 76v4M30 76v6M62 76v3M80 76v5" stroke="#fff" strokeWidth="1.6" />
      <Word y={84.6 + size * 0.36} text={word} size={size} fill="#0b3a66" stroke="#fff" w={2.4} />
    </g>
  );
};

/** A velvet ribbon with gold-leaf letters. */
export const RibbonPlate = ({ word, band = "#7a0f14" }) => {
  const size = fit(word, 14, 11.5, 9);
  return (
    <g>
      <path d="M4 78h10l-4 7 4 7H4zM96 78H86l4 7-4 7h10z" fill={band} stroke={INK} strokeWidth="1.6" />
      <rect x="10" y="76" width="80" height="17" rx="1.5" fill={band} stroke={INK} strokeWidth="2" />
      <Word y={84.6 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill="#ffd75e" w={2.4} />
    </g>
  );
};

/** A glowing rune bar. */
export const RunePlate = ({ word, c = "#b88cff" }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <rect x="8" y="76" width="84" height="17" rx="8.5" fill="#120a24" stroke={c} strokeWidth="2" />
      <Spark x={14} y={84.5} r={3} c={c} />
      <Spark x={86} y={84.5} r={3} c={c} />
      <Word y={84.6 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill="#fff" stroke={c} w={2.2} />
    </g>
  );
};
