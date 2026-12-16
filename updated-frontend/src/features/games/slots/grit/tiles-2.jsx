// More tile materials and word plates: one look per machine.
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
const Rivets = ({ pts, r = 2.2 }) =>
  pts.map(([x, y]) => (
    <g key={x + "-" + y}>
      <circle cx={x} cy={y} r={r} fill="url(#gkr-steel)" stroke={INK} strokeWidth=".7" />
      <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.3} fill="#fff" opacity=".6" />
    </g>
  ));
const corners = (d = 7) => [
  [d, d],
  [100 - d, d],
  [d, 100 - d],
  [100 - d, 100 - d],
];

/** Painted prison cinderblock with a stencilled yard number. */
export function Cinder({ id, tone, seed }) {
  const r = rand(seed * 3 + 2);
  const rows = [0, 20, 40, 60, 80, 100];
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-c`, tone)}</defs>
      <rect width="100" height="100" fill="#1a1a1a" />
      <g filter="url(#gk-grime)">
        {rows.slice(0, -1).map((y, i) =>
          [-1, 0, 1, 2].map((j) => {
            const x = j * 48 + (i % 2 ? 24 : 0) - 24;
            return <rect key={`${i}-${j}`} x={x + 1} y={y + 1} width="46" height="18" rx="1.2" fill={`url(#${id}-c)`} opacity={0.85 + r() * 0.15} />;
          }),
        )}
      </g>
      <rect x="0" y="62" width="100" height="10" fill="#e8620f" opacity=".55" />
      <text x="92" y="94" textAnchor="end" fontFamily="Roboto Condensed" fontWeight="900" fontSize="13" fill="#fff" opacity=".18" letterSpacing="1">
        {`B-${String(seed).padStart(2, "0")}`}
      </text>
      <Vig />
      <Edge />
    </g>
  );
}

/** Water-stained yellow concrete behind bamboo bars. */
export function Monsoon({ id, tone, seed }) {
  const r = rand(seed * 11 + 4);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-m`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-m)`} />
      </g>
      {[18, 46, 74].map((x, i) => (
        <path key={i} d={`M${x + r() * 6} 0c-2 20 4 30 0 52-1 10 2 16 0 26`} stroke="#3a2a10" strokeWidth={3 + r() * 3} opacity=".22" fill="none" />
      ))}
      {[8, 92].map((x) => (
        <g key={x}>
          <rect x={x - 4} y="0" width="8" height="100" fill="url(#gk-khaki)" stroke={INK} strokeWidth="1.6" />
          {[18, 50, 82].map((y) => (
            <path key={y} d={`M${x - 4} ${y}h8`} stroke={INK} strokeWidth="1.6" />
          ))}
        </g>
      ))}
      <path d="M0 6h100M0 94h100" stroke="url(#gk-khaki)" strokeWidth="7" />
      <path d="M0 2.5h100M0 9.5h100M0 90.5h100M0 97.5h100" stroke={INK} strokeWidth="1.4" />
      <Vig />
    </g>
  );
}

/** Packed earth of an escape tunnel, shored with timber. */
export function Tunnel({ id, tone, seed }) {
  const r = rand(seed * 7 + 9);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-e`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-e)`} />
      </g>
      {Array.from({ length: 14 }, (_, i) => (
        <ellipse key={i} cx={10 + r() * 80} cy={14 + r() * 72} rx={1.5 + r() * 3} ry={1 + r() * 2} fill="#2a1a0c" opacity=".55" />
      ))}
      <path d="M8 0v100M92 0v100" stroke="url(#gk-wood)" strokeWidth="10" />
      <path d="M3 0v100M13 0v100M87 0v100M97 0v100" stroke={INK} strokeWidth="1.4" />
      <rect x="0" y="0" width="100" height="10" fill="url(#gk-wood)" stroke={INK} strokeWidth="1.4" />
      <path d="M20 4h20M60 6h14" stroke={INK} strokeWidth=".8" opacity=".5" />
      <circle cx="50" cy="10" r="2" fill="#ffe08a" />
      <path d="M50 10l-10 90h20z" fill="#ffe8a0" opacity=".08" />
      <Vig />
    </g>
  );
}

/** A manila case file with a paper clip and a red stamp. */
export function CaseFile({ id, tone, seed }) {
  const r = rand(seed * 5 + 1);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-f`, tone)}</defs>
      <rect width="100" height="100" fill="#1c1a16" />
      <g filter="url(#gk-grime)">
        <path d="M4 12h30l5-6h57v90H4z" fill={`url(#${id}-f)`} />
      </g>
      <path d="M4 12h30l5-6h57v90H4z" fill="none" stroke={INK} strokeWidth="1.4" />
      <path d="M8 16h84" stroke="#000" strokeWidth=".8" opacity=".3" />
      <g opacity=".28" transform={`rotate(${-14 + r() * 6} 50 80)`}>
        <rect x="18" y="72" width="64" height="14" fill="none" stroke="#b01010" strokeWidth="2" />
        <text x="50" y="83" textAnchor="middle" fontFamily="Roboto Condensed" fontWeight="900" fontSize="10" fill="#b01010" letterSpacing="2">
          CLASSIFIED
        </text>
      </g>
      <path d="M78 2v22a5 5 0 0 0 10 0V8a3 3 0 0 0-6 0v14" fill="none" stroke={INK} strokeWidth="3.4" />
      <path d="M78 2v22a5 5 0 0 0 10 0V8a3 3 0 0 0-6 0v14" fill="none" stroke="url(#gk-steel)" strokeWidth="1.8" />
      {seed % 2 === 0 && <circle cx="20" cy="84" r="9" fill="none" stroke="#6a3a10" strokeWidth="2" opacity=".35" />}
      <Vig o={0.8} />
    </g>
  );
}

/** A customs X-ray scanner screen. */
export function Scanner({ id, tone, seed }) {
  return (
    <g clipPath="url(#gk-tile)">
      <defs>
        <radialGradient id={`${id}-x`} cx=".5" cy=".5" r=".7">
          <stop offset="0" stopColor={tone[0]} />
          <stop offset=".6" stopColor={tone[1]} />
          <stop offset="1" stopColor={tone[2]} />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id}-x)`} />
      <g stroke="#bff6ff" strokeWidth=".4" opacity=".22">
        {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((v) => (
          <path key={v} d={`M${v} 0v100M0 ${v}h100`} />
        ))}
      </g>
      <g stroke="#e8ffff" strokeWidth="2" fill="none" opacity=".8">
        <path d="M8 18V8h10M82 8h10v10M92 82v10H82M18 92H8V82" />
      </g>
      <rect x="0" y={20 + ((seed * 17) % 60)} width="100" height="1.4" fill="#e8ffff" opacity=".35" />
      <text x="10" y="96" fontFamily="Orbitron" fontSize="4.6" fill="#bff6ff" opacity=".7">{`SCAN ${String(seed * 137).padStart(4, "0")}`}</text>
      <Vig />
      <Edge c="#06161c" w={4} />
    </g>
  );
}

/** Victorian damask wallpaper in a gilded frame. */
export function Damask({ id, tone }) {
  const motif = (x, y) => `M${x} ${y - 8}c3 3 3 6 0 8 4-1 7 1 8 4-3 0-6 2-8 4 2 2 2 5 0 8-2-3-2-6 0-8-2-2-5-4-8-4 1-3 4-5 8-4-3-2-3-5 0-8z`;
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-d`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-d)`} />
      </g>
      <g fill="#000" opacity=".22">
        {[
          [25, 25],
          [75, 25],
          [50, 50],
          [25, 75],
          [75, 75],
          [0, 50],
          [100, 50],
        ].map(([x, y]) => (
          <path key={x + "-" + y} d={motif(x, y)} transform={`translate(${x} ${y}) scale(1.6) translate(${-x} ${-y})`} />
        ))}
      </g>
      <Vig />
      <rect x="3" y="3" width="94" height="94" rx="4" fill="none" stroke="#3a2406" strokeWidth="7" />
      <rect x="3" y="3" width="94" height="94" rx="4" fill="none" stroke="url(#gk-gold)" strokeWidth="5" />
      <rect x="7" y="7" width="86" height="86" rx="2" fill="none" stroke="#3a2406" strokeWidth="1.2" />
      {corners(6).map(([x, y]) => (
        <circle key={x + "-" + y} cx={x} cy={y} r="3.2" fill="url(#gkr-gold)" stroke="#3a2406" strokeWidth=".8" />
      ))}
    </g>
  );
}

/** A weathered headstone slab against a night sky. */
export function Headstone({ id, tone, seed }) {
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-g`, tone)}</defs>
      <rect width="100" height="100" fill="#0a0d14" />
      <circle cx="80" cy="14" r="9" fill="#e8ecd8" opacity=".55" />
      <g filter="url(#gk-grime)">
        <path d="M8 100V36C8 14 28 4 50 4s42 10 42 32v64z" fill={`url(#${id}-g)`} />
      </g>
      <path d="M8 100V36C8 14 28 4 50 4s42 10 42 32v64z" fill="none" stroke={INK} strokeWidth="2.4" />
      <path d="M14 100V37c0-18 16-27 36-27s36 9 36 27v63" fill="none" stroke="#000" strokeWidth="1" opacity=".35" />
      <g filter="url(#gk-rough2)" opacity=".5">
        <path d={`M${20 + (seed % 4) * 8} 10l4 12-3 8 5 10`} stroke="#000" strokeWidth="1" fill="none" />
      </g>
      <path d="M0 92c14-4 30-2 50-4s36 2 50 0v12H0z" fill="#16200e" />
      {[10, 18, 80, 88].map((x) => (
        <path key={x} d={`M${x} 92l1-7 1 7M${x + 3} 92l1-5 1 5`} stroke="#3a5a1a" strokeWidth="1" />
      ))}
      <Vig />
    </g>
  );
}

/** An ossuary wall: rows of carved skull niches in old stone. */
export function Ossuary({ id, tone, seed }) {
  const r = rand(seed * 9 + 3);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-o`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-o)`} />
      </g>
      <g opacity=".22">
        {[16, 50, 84].map((x) =>
          [16, 50, 84].map((y) => (
            <g key={x + "-" + y}>
              <path d={`M${x - 9} ${y + 2}c0-8 4-12 9-12s9 4 9 12c0 4-3 6-5 7v4h-8v-4c-2-1-5-3-5-7z`} fill="#000" />
              <circle cx={x - 3.4} cy={y + 1} r="2.2" fill={tone[0]} />
              <circle cx={x + 3.4} cy={y + 1} r="2.2" fill={tone[0]} />
            </g>
          )),
        )}
      </g>
      {Array.from({ length: 5 }, (_, i) => (
        <ellipse key={i} cx={r() * 100} cy={r() * 100} rx={4 + r() * 6} ry={2 + r() * 3} fill="#3a5a1a" opacity=".35" />
      ))}
      <Vig />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#1a1610" strokeWidth="5" />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="url(#gk-bone)" strokeWidth="2.4" />
    </g>
  );
}

/** A sideshow poster: sunburst stripes in a star-studded border. */
export function Sideshow({ tone }) {
  return (
    <g clipPath="url(#gk-tile)">
      <rect width="100" height="100" fill={tone[1]} />
      <g filter="url(#gk-grime)">
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i * Math.PI) / 8;
          const b = a + Math.PI / 16;
          return <path key={i} d={`M50 50L${50 + Math.cos(a) * 90} ${50 + Math.sin(a) * 90}L${50 + Math.cos(b) * 90} ${50 + Math.sin(b) * 90}z`} fill={i % 2 ? tone[0] : tone[2]} opacity=".55" />;
        })}
      </g>
      <rect width="100" height="100" fill="url(#gk-dots)" opacity=".12" />
      <Vig />
      <rect x="3" y="3" width="94" height="94" rx="4" fill="none" stroke="#2a0a0a" strokeWidth="6" />
      <rect x="3" y="3" width="94" height="94" rx="4" fill="none" stroke="#f6e8c4" strokeWidth="3.6" />
      {Array.from({ length: 12 }, (_, i) => {
        const t = i / 12;
        const p = t < 0.25 ? [3 + t * 4 * 94, 3] : t < 0.5 ? [97, 3 + (t - 0.25) * 4 * 94] : t < 0.75 ? [97 - (t - 0.5) * 4 * 94, 97] : [3, 97 - (t - 0.75) * 4 * 94];
        return <circle key={i} cx={p[0]} cy={p[1]} r="1.6" fill="#ffd25a" stroke="#2a0a0a" strokeWidth=".6" />;
      })}
    </g>
  );
}

/** A polaroid pinned to a cork board with red string. */
export function Polaroid({ id, tone, seed }) {
  const r = rand(seed * 13 + 7);
  const rot = (r() - 0.5) * 8;
  return (
    <g clipPath="url(#gk-tile)">
      <rect width="100" height="100" fill="#8a5a30" />
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill="url(#gk-wood)" opacity=".6" />
      </g>
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r={0.4 + r() * 0.8} fill="#3a2010" opacity=".6" />
      ))}
      <g transform={`rotate(${rot} 50 50)`}>
        <rect x="9" y="7" width="82" height="88" fill="#000" opacity=".4" transform="translate(1.5 2)" />
        <rect x="9" y="7" width="82" height="88" fill="#f8f5ec" stroke={INK} strokeWidth="1" />
        <defs>{lin(`${id}-p`, tone)}</defs>
        <rect x="14" y="12" width="72" height="66" fill={`url(#${id}-p)`} />
        <rect x="14" y="12" width="72" height="66" fill="url(#gk-sheen)" opacity=".4" />
      </g>
      <path d={`M0 ${20 + r() * 20}L100 ${10 + r() * 30}`} stroke="#c01010" strokeWidth="1.2" opacity=".85" />
      <circle cx="50" cy="9" r="3.4" fill="url(#gkr-red)" stroke={INK} strokeWidth=".8" />
      <Vig o={0.6} />
    </g>
  );
}

/** Sun-bleached frontier planks, nails and the odd bullet hole. */
export function Planks({ id, tone, seed }) {
  const r = rand(seed * 3 + 11);
  const xs = [0, 21, 40, 61, 80, 100];
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-w`, tone, 0.3)}</defs>
      <rect width="100" height="100" fill="#140a04" />
      <g filter="url(#gk-grime)">
        {xs.slice(0, -1).map((x, i) => (
          <rect key={i} x={x + 0.8} y="0" width={xs[i + 1] - x - 1.6} height="100" fill={`url(#${id}-w)`} opacity={0.82 + r() * 0.18} />
        ))}
      </g>
      {xs.slice(0, -1).map((x, i) => (
        <g key={i} stroke="#2a1606" strokeWidth=".7" opacity=".5" fill="none">
          <path d={`M${x + 5} 0c2 20-2 40 1 60s-1 30 0 40`} />
          <path d={`M${x + 12} 0c-1 30 3 50 0 100`} />
          <circle cx={x + 10} cy={20 + r() * 60} r="2.4" fill="none" />
          <circle cx={x + 10} cy={8} r="1.2" fill="#3a3a3a" stroke="none" />
          <circle cx={x + 10} cy={92} r="1.2" fill="#3a3a3a" stroke="none" />
        </g>
      ))}
      {seed % 2 === 1 && (
        <g>
          <circle cx={20 + r() * 60} cy={20 + r() * 10} r="2.2" fill="#0a0502" />
          <circle cx={70 + r() * 20} cy={70 + r() * 10} r="1.8" fill="#0a0502" />
        </g>
      )}
      <Vig />
      <Edge c="#140a04" />
    </g>
  );
}

/** A scorched parchment notice nailed to a post. */
export function Notice({ id, tone, seed }) {
  return (
    <g clipPath="url(#gk-tile)">
      <rect width="100" height="100" fill="#2a1608" />
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill="url(#gk-darkwood)" />
      </g>
      <defs>
        <radialGradient id={`${id}-n`} cx=".5" cy=".45" r=".7">
          <stop offset="0" stopColor={tone[0]} />
          <stop offset=".7" stopColor={tone[1]} />
          <stop offset="1" stopColor={tone[2]} />
        </radialGradient>
      </defs>
      <g filter="url(#gk-rough)">
        <rect x="6" y="6" width="88" height="88" fill={`url(#${id}-n)`} />
      </g>
      <g filter="url(#gk-grime)">
        <rect x="6" y="6" width="88" height="88" fill="#fff" opacity=".01" />
      </g>
      <path d="M12 14h76M12 88h76" stroke="#3a2008" strokeWidth=".8" opacity=".5" />
      {[
        [12, 10],
        [88, 10],
        [50, 8],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.8" fill="url(#gkr-iron)" stroke={INK} strokeWidth=".6" />
      ))}
      {seed % 3 === 0 && <circle cx="78" cy="78" r="2.2" fill="#140a04" />}
      <Vig o={0.8} />
    </g>
  );
}

/** Mossy cypress boards above murky bayou water. */
export function Swamp({ id, tone, seed }) {
  const r = rand(seed * 5 + 2);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-s`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-s)`} />
      </g>
      {[0, 25, 50, 75].map((y) => (
        <path key={y} d={`M0 ${y + 0.6}h100`} stroke="#0a1406" strokeWidth="1.2" />
      ))}
      <path d="M0 74c10-3 20 3 32 0s22-3 34 0 24 3 34 0v26H0z" fill="#0f2a1a" opacity=".85" />
      <path d="M6 80c6-2 12 0 18 0M50 86c8-2 14 0 22 0M30 94c6-1 10 0 16 0" stroke="#7fbf8a" strokeWidth=".8" opacity=".5" fill="none" />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={`M${r() * 100} 0c${-2 + r() * 4} 8 ${-2 + r() * 4} 14 0 ${16 + r() * 10}`} stroke="#4a6a2a" strokeWidth="2" opacity=".6" fill="none" />
      ))}
      <Vig />
      <Edge c="#0a1406" />
    </g>
  );
}

/** Hunting camouflage canvas. */
export function Camo({ tone, seed }) {
  const r = rand(seed * 19 + 1);
  const blob = (x, y, s) => `M${x} ${y}c${4 * s} ${-6 * s} ${12 * s} ${-4 * s} ${14 * s} ${2 * s} ${2 * s} ${6 * s} ${-4 * s} ${10 * s} ${-10 * s} ${8 * s} ${-6 * s} ${-2 * s} ${-8 * s} ${-6 * s} ${-4 * s} ${-10 * s}z`;
  return (
    <g clipPath="url(#gk-tile)">
      <rect width="100" height="100" fill={tone[1]} />
      <g filter="url(#gk-grime)">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={blob(r() * 100, r() * 100, 1.4 + r() * 1.4)} fill={i % 3 === 0 ? tone[0] : i % 3 === 1 ? tone[2] : "#3a2a14"} opacity=".8" />
        ))}
      </g>
      <rect width="100" height="100" fill="url(#gk-hatch)" opacity=".06" />
      <Vig />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#1a140a" strokeWidth="5" />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#6a5a3a" strokeWidth="1.4" strokeDasharray="3 2" />
    </g>
  );
}

/** Rusty corrugated tin. */
export function Tin({ id, tone, seed }) {
  const r = rand(seed * 23 + 5);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>
        <pattern id={`${id}-cg`} width="10" height="100" patternUnits="userSpaceOnUse">
          <rect width="10" height="100" fill={tone[1]} />
          <rect width="4" height="100" fill={tone[0]} opacity=".7" />
          <rect x="7" width="3" height="100" fill={tone[2]} opacity=".7" />
        </pattern>
      </defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-cg)`} />
      </g>
      {Array.from({ length: 4 }, (_, i) => (
        <path key={i} d={`M${r() * 100} ${r() * 40}c-2 10 2 20 0 ${30 + r() * 30}`} stroke="#7a3008" strokeWidth={3 + r() * 4} opacity=".45" fill="none" />
      ))}
      {[6, 94].map((y) => [10, 30, 50, 70, 90].map((x) => <circle key={x + "-" + y} cx={x} cy={y} r="1.3" fill="url(#gkr-iron)" stroke={INK} strokeWidth=".5" />))}
      <Vig />
      <Edge c="#1a0c04" />
    </g>
  );
}

/** Dark lacquered bar wood with a brass rail and beer rings. */
export function BarTop({ id, tone, seed }) {
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-b`, tone, 0.4)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-b)`} />
      </g>
      <g stroke="#000" strokeWidth=".7" opacity=".3" fill="none">
        <path d="M0 18c30-4 60 4 100 0M0 40c26 3 70-3 100 2M0 64c40-4 60 3 100-1M0 84c30 2 70-2 100 1" />
      </g>
      <circle cx={30 + (seed % 3) * 20} cy={70} r="10" fill="none" stroke="#e8c27a" strokeWidth="1.4" opacity=".25" />
      <rect x="0" y="0" width="100" height="100" fill="url(#gk-sheen)" opacity=".25" />
      <Vig />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#1a0e04" strokeWidth="5" />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="url(#gk-brass)" strokeWidth="2.6" />
    </g>
  );
}

/** Riveted steel armour plate with a stencil mark. */
export function Armour({ id, tone, seed, mark = "★" }) {
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-a`, tone, 0.6)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-a)`} />
      </g>
      <path d="M0 50h100M50 0v100" stroke="#000" strokeWidth="1.2" opacity=".35" />
      <path d="M0 51h100M51 0v100" stroke="#fff" strokeWidth=".6" opacity=".18" />
      <Rivets pts={[...corners(7), [50, 7], [50, 93], [7, 50], [93, 50]]} />
      <text x="88" y="90" textAnchor="end" fontFamily="Roboto Condensed" fontWeight="900" fontSize="12" fill="#f2efe0" opacity=".16">{`${mark}${seed}`}</text>
      <Vig />
      <Edge c="#0a0c06" w={4} />
    </g>
  );
}

/** A submarine hull section under red battle lights. */
export function Hull({ id, tone, seed }) {
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-h`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-h)`} />
      </g>
      {[25, 75].map((y) => (
        <g key={y}>
          <path d={`M0 ${y}h100`} stroke="#000" strokeWidth="1.4" opacity=".45" />
          {[8, 24, 40, 56, 72, 88].map((x) => (
            <circle key={x} cx={x} cy={y + 3} r="1.4" fill="url(#gkr-steel)" stroke={INK} strokeWidth=".5" />
          ))}
        </g>
      ))}
      <circle cx="50" cy="0" r="40" fill="#ff2a10" opacity=".14" />
      <path d="M0 0h100v6H0z" fill="#000" opacity=".4" />
      {seed % 2 === 0 && <path d="M70 60c2 6 1 12-1 18" stroke="#9cd4ff" strokeWidth="1.2" opacity=".35" />}
      <Vig />
      <Edge c="#080a0e" w={4} />
    </g>
  );
}

/** Raw rock in a timber mine frame. */
export function Rock({ id, tone, seed }) {
  const r = rand(seed * 29 + 3);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-r`, tone)}</defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-r)`} />
      </g>
      {Array.from({ length: 7 }, (_, i) => {
        const x = r() * 100,
          y = r() * 100,
          s = 8 + r() * 10;
        return <path key={i} d={`M${x} ${y}l${s} ${-s * 0.3} ${s * 0.4} ${s * 0.8} ${-s * 0.9} ${s * 0.5}z`} fill={i % 2 ? "#000" : "#fff"} opacity=".1" stroke="#000" strokeOpacity=".25" strokeWidth=".7" />;
      })}
      {seed % 3 === 0 && <path d="M60 80l8-6 4 4 10-8" stroke="#ffd23a" strokeWidth="1.6" fill="none" opacity=".6" />}
      <path d="M6 0v100M94 0v100" stroke="url(#gk-wood)" strokeWidth="9" />
      <path d="M1.5 0v100M10.5 0v100M89.5 0v100M98.5 0v100" stroke={INK} strokeWidth="1.2" />
      <rect x="0" y="0" width="100" height="9" fill="url(#gk-wood)" stroke={INK} strokeWidth="1.2" />
      <Vig />
    </g>
  );
}

/** Tarred deck planks bound in rope. */
export function Deck({ id, tone, seed }) {
  const r = rand(seed * 31 + 7);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-k`, tone)}</defs>
      <g filter="url(#gk-grime)">
        {[0, 17, 34, 51, 68, 85].map((y, i) => (
          <rect key={i} x="0" y={y + 0.8} width="100" height="15.4" fill={`url(#${id}-k)`} opacity={0.85 + r() * 0.15} />
        ))}
      </g>
      {[0, 17, 34, 51, 68, 85].map((y) => (
        <path key={y} d={`M0 ${y + 0.4}h100`} stroke="#0a0602" strokeWidth="1.4" />
      ))}
      <Vig />
      <rect x="3" y="3" width="94" height="94" rx="5" fill="none" stroke="#1a0e04" strokeWidth="6" />
      <rect x="3" y="3" width="94" height="94" rx="5" fill="none" stroke="#d8b878" strokeWidth="3.4" strokeDasharray="4 2" />
    </g>
  );
}

/** Greasy checkered fast-food paper. */
export function Checker({ id, tone, seed }) {
  const r = rand(seed * 37 + 1);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>
        <pattern id={`${id}-ch`} width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="#f6efe0" />
          <rect width="10" height="10" fill={tone[1]} />
          <rect x="10" y="10" width="10" height="10" fill={tone[1]} />
        </pattern>
      </defs>
      <g filter="url(#gk-grime)">
        <rect width="100" height="100" fill={`url(#${id}-ch)`} />
      </g>
      {Array.from({ length: 3 }, (_, i) => (
        <ellipse key={i} cx={r() * 100} cy={r() * 100} rx={8 + r() * 10} ry={6 + r() * 8} fill="#c8a040" opacity=".28" />
      ))}
      <Vig o={0.7} />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#3a0a04" strokeWidth="5" />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#ffd23a" strokeWidth="1.6" />
    </g>
  );
}

/** Storm glass: a window streaked with rain. */
export function RainGlass({ id, tone, seed }) {
  const r = rand(seed * 41 + 9);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>{lin(`${id}-rg`, tone)}</defs>
      <rect width="100" height="100" fill={`url(#${id}-rg)`} />
      <path d={`M${20 + r() * 50} 0l-6 22 6 4-10 24`} stroke="#fff" strokeWidth="1" opacity=".35" fill="none" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = r() * 100,
          y = r() * 100,
          s = 0.8 + r() * 1.8;
        return (
          <g key={i} opacity=".55">
            <path d={`M${x} ${y - s * 2}c${s} ${s * 1.6} ${s} ${s * 2.6} 0 ${s * 2.6}s${-s} ${-s} 0 ${-s * 2.6}z`} fill="#dff4ff" />
            <path d={`M${x} ${y + s}v${4 + r() * 10}`} stroke="#dff4ff" strokeWidth=".5" opacity=".6" />
          </g>
        );
      })}
      <Vig />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="#0a1020" strokeWidth="5" />
      <rect x="2.5" y="2.5" width="95" height="95" rx="5.5" fill="none" stroke="url(#gk-gold)" strokeWidth="2" />
    </g>
  );
}

// ---- Word plates ----------------------------------------------------------------------------

const fit = (word, big, mid, small) => (word.length > 8 ? small : word.length > 5 ? mid : big);

/** Military / prison stencil on a steel or tape band. */
export const StencilPlate = ({ word, band = "#f2c614", ink = "#140c07" }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <rect x="8" y="76" width="84" height="17" rx="1.5" fill={band} stroke={INK} strokeWidth="2" />
      <g fill="#000" opacity=".25">
        {[10, 22, 34, 46, 58, 70, 82].map((x) => (
          <path key={x} d={`M${x} 76l6 0-6 17h-6z`} transform="translate(0 0)" />
        ))}
      </g>
      <rect x="18" y="78.6" width="64" height="11.8" fill={band} />
      <text x="50" y={84.5 + size * 0.36} textAnchor="middle" fontFamily="Roboto Condensed" fontWeight="900" fontSize={size} fill={ink} letterSpacing="1.4">
        {word}
      </text>
    </g>
  );
};
/** A carved wooden sign. */
export const WoodSign = ({ word, ink = "#ffe6a8" }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <path d="M8 77l84-1 1 16-86 1z" fill="url(#gk-wood)" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 80c20 1 60-1 76 0" stroke="#3a1a04" strokeWidth=".7" opacity=".6" fill="none" />
      <circle cx="12" cy="84.5" r="1.3" fill="#2a2a2a" />
      <circle cx="88" cy="84" r="1.3" fill="#2a2a2a" />
      <Word y={84.6 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill={ink} w={2.6} />
    </g>
  );
};
/** An engraved brass plate. */
export const BrassPlate = ({ word, ink = "#2a1604" }) => {
  const size = fit(word, 14, 11.5, 9);
  return (
    <g>
      <rect x="10" y="77" width="80" height="15" rx="3" fill="url(#gk-brass)" stroke={INK} strokeWidth="2" />
      <circle cx="14.5" cy="84.5" r="1.2" fill={ink} />
      <circle cx="85.5" cy="84.5" r="1.2" fill={ink} />
      <text x="50" y={84.5 + size * 0.36} textAnchor="middle" fontFamily="Cinzel" fontWeight="900" fontSize={size} fill={ink} letterSpacing=".6">
        {word}
      </text>
    </g>
  );
};
/** Gothic lettering on a stone band. */
export const StonePlate = ({ word, ink = "#e8f0d8", band = "#2a2a26" }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <g filter="url(#gk-rough2)">
        <rect x="8" y="76" width="84" height="17" rx="2" fill={band} stroke={INK} strokeWidth="2" />
      </g>
      <Word y={84.5 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill={ink} w={2.4} />
    </g>
  );
};
/** Letters cut out of magazines, glued crooked. */
export const RansomPlate = ({ word }) => {
  const r = rand(word.length * 7 + 3);
  const chars = [...word];
  const step = Math.min(10.5, 80 / chars.length);
  const x0 = 50 - (step * (chars.length - 1)) / 2;
  const cols = [
    ["#fff", "#c01010"],
    ["#111", "#fff"],
    ["#ffd23a", "#111"],
    ["#e2378f", "#fff"],
    ["#f6efe0", "#111"],
  ];
  return (
    <g>
      {chars.map((ch, i) => {
        if (ch === " ") return null;
        const [bg, fg] = cols[Math.floor(r() * cols.length)];
        const rot = (r() - 0.5) * 18;
        const x = x0 + i * step;
        return (
          <g key={i} transform={`rotate(${rot} ${x} 85)`}>
            <rect x={x - step * 0.48} y="77.5" width={step * 0.96} height="15" fill={bg} stroke={INK} strokeWidth=".9" />
            <text x={x} y="89.4" textAnchor="middle" fontFamily={i % 2 ? "Cinzel" : "Lilita One"} fontWeight="900" fontSize={Math.min(13, step * 1.3)} fill={fg}>
              {ch}
            </text>
          </g>
        );
      })}
    </g>
  );
};
/** A marquee banner with bulbs. */
export const MarqueePlate = ({ word, band = "#a30f1a" }) => {
  const size = fit(word, 14, 11.5, 9);
  return (
    <g>
      <path d="M6 78h88l-3 7 3 7H6l3-7z" fill={band} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {[12, 22, 32, 42, 52, 62, 72, 82, 88].map((x) => (
        <circle key={x} cx={x} cy="78.6" r="1" fill="#fff4b0" />
      ))}
      <Word y={85 + size * 0.36} text={word} size={size} font="Lilita One" fill="#ffd25a" w={2.6} />
    </g>
  );
};
/** A diner neon sign. */
export const NeonPlate = ({ word, c = "#ff3a3a" }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <rect x="8" y="76" width="84" height="17" rx="8" fill="#140608" stroke={INK} strokeWidth="2" />
      <g filter="url(#gk-glow)">
        <text x="50" y={84.5 + size * 0.36} textAnchor="middle" fontFamily="Lilita One" fontSize={size} fill="none" stroke={c} strokeWidth="1.6">
          {word}
        </text>
        <text x="50" y={84.5 + size * 0.36} textAnchor="middle" fontFamily="Lilita One" fontSize={size} fill="#fff" opacity=".85">
          {word}
        </text>
      </g>
    </g>
  );
};
/** A blood-red gothic word with drips. */
export const BloodPlate = ({ word }) => {
  const size = fit(word, 17, 13, 10);
  return (
    <g>
      <rect x="6" y="76" width="88" height="18" rx="3" fill="#0a0404" opacity=".8" />
      <Word y={85 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill="#d01a10" stroke="#000" w={2.4} />
      <path d={`M${50 - size * 1.2} 90v4M${50 - size * 0.2} 90v6M${50 + size} 90v3`} stroke="#b01008" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  );
};
/** A painted rope-bound sign. */
export const RopePlate = ({ word, band = "#2a1608", ink = "#ffe08a" }) => {
  const size = fit(word, 15, 12, 9.5);
  return (
    <g>
      <rect x="8" y="76" width="84" height="17" rx="2" fill={band} stroke="#d8b878" strokeWidth="2.4" strokeDasharray="3 1.5" />
      <Word y={84.5 + size * 0.36} text={word} size={size} font="Cinzel" weight="900" fill={ink} w={2.4} />
    </g>
  );
};
/** Storm-gold lettering. */
export const GoldPlate = ({ word }) => {
  const size = fit(word, 16, 12.5, 10);
  return (
    <g>
      <rect x="8" y="76" width="84" height="17" rx="8" fill="#0a1430" stroke="url(#gk-gold)" strokeWidth="2" />
      <Word y={84.5 + size * 0.36} text={word} size={size} fill="url(#gkv-gold)" w={2.6} />
      <Spark x={14} y={78} r={3} />
      <Spark x={86} y={91} r={2.4} />
    </g>
  );
};

