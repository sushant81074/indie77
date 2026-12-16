// Cricketers drawn in SVG for Spin Strike's wheel: a batsman in yellow (the
// x14 jackpot), a bowler in green and a diving fielder in blue. Each figure
// stands on (0, 0) and is about 90 units tall, facing the viewer's right.
// <PlayerDefs /> must be rendered once inside the same <svg>.

const KIT = {
  yellow: ["#fff3a3", "#facc15", "#b45309"],
  green: ["#bbf7d0", "#22c55e", "#14532d"],
  blue: ["#bfdbfe", "#3b82f6", "#1e3a8a"],
};

export function PlayerDefs() {
  return (
    <>
      {Object.entries(KIT).map(([k, [hi, mid, lo]]) => (
        <linearGradient key={k} id={`cp-kit-${k}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={hi} />
          <stop offset=".45" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      ))}
      <linearGradient id="cp-skin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f3c299" />
        <stop offset="1" stopColor="#a8693f" />
      </linearGradient>
      <linearGradient id="cp-pad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#cbd5e1" />
      </linearGradient>
      <linearGradient id="cp-bat" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fde9c4" />
        <stop offset=".6" stopColor="#e8c48a" />
        <stop offset="1" stopColor="#b98a4e" />
      </linearGradient>
      <radialGradient id="cp-ball" cx=".35" cy=".35" r=".7">
        <stop offset="0" stopColor="#fca5a5" />
        <stop offset=".5" stopColor="#dc2626" />
        <stop offset="1" stopColor="#7f1d1d" />
      </radialGradient>
      <radialGradient id="cp-shadow" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#000" stopOpacity=".45" />
        <stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
    </>
  );
}

// A limb: a thick rounded stroke with a darker outline underneath.
function Limb({ d, fill, w = 7 }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke="#0f172a" strokeOpacity=".55" strokeWidth={w + 2} />
      <path d={d} stroke={fill} strokeWidth={w} />
    </g>
  );
}

function Shoe({ x, y, r = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M-5 -3 Q-5 -6 -1 -6 L4 -5 Q8 -4 8 0 L-5 0 Z" fill="#f8fafc" stroke="#0f172a" strokeOpacity=".6" strokeWidth="1" />
      <path d="M-5 0 L8 0" stroke="#475569" strokeWidth="1.4" />
    </g>
  );
}

function Batsman() {
  const kit = "url(#cp-kit-yellow)";
  return (
    <g>
      <ellipse cx="0" cy="1" rx="22" ry="4" fill="url(#cp-shadow)" />
      {/* Bat over the shoulder (follow-through), behind the body. */}
      <g transform="translate(12 -62) rotate(-128)">
        <rect x="-1.6" y="-2" width="3.2" height="12" rx="1.4" fill="#1f2937" />
        <rect x="-4" y="9" width="8" height="30" rx="3" fill="url(#cp-bat)" stroke="#7c5a2e" strokeWidth=".9" />
        <path d="M0 12 L0 36" stroke="#b98a4e" strokeWidth=".8" opacity=".7" />
      </g>
      {/* Legs with pads */}
      <Limb d="M3 -36 L10 -20 L13 -4" fill={kit} w={8} />
      <Limb d="M-3 -36 L-10 -20 L-15 -4" fill={kit} w={8} />
      <path d="M8 -24 L15 -4" stroke="url(#cp-pad)" strokeWidth="8.5" strokeLinecap="round" />
      <path d="M-9 -24 L-15 -4" stroke="url(#cp-pad)" strokeWidth="8.5" strokeLinecap="round" />
      {[-21, -16, -11].map((y) => (
        <g key={y} stroke="#94a3b8" strokeWidth=".7">
          <path d={`M${8 + (y + 24) * 0.33 - 3} ${y} l6 0`} />
          <path d={`M${-9 - (y + 24) * 0.29 - 3} ${y} l6 0`} />
        </g>
      ))}
      <Shoe x={14} y={0} />
      <Shoe x={-15} y={0} r={-4} />
      {/* Torso */}
      <path d="M-8 -36 Q-11 -50 -9 -58 Q0 -62 9 -58 Q11 -48 8 -36 Q0 -33 -8 -36 Z" fill={kit} stroke="#0f172a" strokeOpacity=".5" strokeWidth="1" />
      <path d="M-2 -58 L0 -50 L2 -58" fill="none" stroke="#b45309" strokeWidth="1.2" />
      <text x="0" y="-41" textAnchor="middle" fontSize="7" fontWeight="900" fill="#78350f" fontFamily="Inter,system-ui">14</text>
      {/* Arms up to the hands over the right shoulder */}
      <Limb d="M-7 -56 L2 -51 L12 -61" fill={kit} w={6} />
      <Limb d="M7 -56 L13 -55 L12 -61" fill={kit} w={6} />
      <circle cx="12" cy="-62" r="3.6" fill="url(#cp-pad)" stroke="#0f172a" strokeOpacity=".5" strokeWidth=".8" />
      {/* Head and helmet */}
      <circle cx="1" cy="-66" r="6.5" fill="url(#cp-skin)" />
      <path d="M-6.5 -66 Q-6 -75 2 -75 Q9 -74 9 -67 L9 -65 L-6.5 -65 Z" fill="#1e293b" stroke="#0b1220" strokeWidth=".8" />
      <path d="M8 -65 L10 -65" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
      <g stroke="#cbd5e1" strokeWidth=".8">
        <path d="M5 -64 L9 -64 M5 -62 L9 -62 M5 -60 L8.5 -60 M7 -65 L7 -59.5" />
      </g>
      <path d="M-4 -73 Q1 -76 6 -73" stroke="#facc15" strokeWidth="1.2" fill="none" />
    </g>
  );
}

function Bowler() {
  const kit = "url(#cp-kit-green)";
  return (
    <g>
      <ellipse cx="0" cy="1" rx="22" ry="4" fill="url(#cp-shadow)" />
      {/* Back leg kicked up, front leg planted */}
      <Limb d="M3 -36 L14 -27 L23 -15" fill={kit} w={8} />
      <Limb d="M-1 -36 L-8 -20 L-12 -4" fill={kit} w={8} />
      <Shoe x={24} y={-13} r={-50} />
      <Shoe x={-12} y={0} r={-4} />
      {/* Torso leaning into the delivery */}
      <path d="M-6 -36 Q-12 -48 -9 -58 Q-1 -62 6 -57 Q8 -46 6 -36 Q0 -33 -6 -36 Z" fill={kit} stroke="#0f172a" strokeOpacity=".5" strokeWidth="1" />
      <path d="M-5 -57 L-2 -50 L1 -58" fill="none" stroke="#14532d" strokeWidth="1.2" />
      <text x="-1" y="-41" textAnchor="middle" fontSize="7" fontWeight="900" fill="#052e16" fontFamily="Inter,system-ui">2</text>
      {/* Front arm pulling down, bowling arm straight up with the ball */}
      <Limb d="M-8 -55 L-17 -48 L-21 -39" fill={kit} w={6} />
      <circle cx="-21" cy="-38" r="2.6" fill="url(#cp-skin)" />
      <Limb d="M4 -56 L6 -71 L7 -84" fill={kit} w={6} />
      <circle cx="7" cy="-85" r="2.6" fill="url(#cp-skin)" />
      <circle cx="8" cy="-89" r="3.6" fill="url(#cp-ball)" />
      <path d="M5.5 -90 Q8 -88.5 10.6 -90" stroke="#fde68a" strokeWidth=".6" fill="none" />
      {/* Head with a cap */}
      <circle cx="-5" cy="-65" r="6.3" fill="url(#cp-skin)" />
      <path d="M-11 -66 Q-11 -73 -4 -73 Q2 -73 2 -67 Z" fill="#15803d" />
      <path d="M1 -67 L7 -66" stroke="#14532d" strokeWidth="2" strokeLinecap="round" />
      <circle cx="-1.5" cy="-64.5" r=".9" fill="#1f2937" />
    </g>
  );
}

function Fielder() {
  const kit = "url(#cp-kit-blue)";
  return (
    <g transform="translate(0 -6)">
      <ellipse cx="0" cy="7" rx="30" ry="4" fill="url(#cp-shadow)" />
      {/* Grass flicked up by the dive */}
      <g stroke="#4ade80" strokeWidth="1.2" strokeLinecap="round" opacity=".8">
        <path d="M-20 4 l-3 -5 M-15 5 l-1 -6 M-9 5 l1 -5" />
      </g>
      {/* Legs trailing behind */}
      <Limb d="M-12 -18 L-24 -22 L-35 -18" fill={kit} w={8} />
      <Limb d="M-12 -14 L-23 -10 L-33 -6" fill={kit} w={8} />
      <Shoe x={-38} y={-15} r={-110} />
      <Shoe x={-36} y={-3} r={-100} />
      {/* Body stretched out */}
      <path d="M-15 -22 Q-2 -33 9 -34 Q13 -28 10 -22 Q-2 -12 -14 -11 Q-18 -16 -15 -22 Z" fill={kit} stroke="#0f172a" strokeOpacity=".5" strokeWidth="1" />
      <text x="-3" y="-20" textAnchor="middle" fontSize="7" fontWeight="900" fill="#eff6ff" fontFamily="Inter,system-ui" transform="rotate(-18 -3 -22)">
        2
      </text>
      {/* Arms reaching for the ball */}
      <Limb d="M7 -32 L19 -40 L29 -45" fill={kit} w={6} />
      <Limb d="M8 -27 L20 -33 L30 -40" fill={kit} w={6} />
      <circle cx="30" cy="-44" r="3" fill="url(#cp-skin)" />
      <circle cx="31" cy="-40" r="3" fill="url(#cp-skin)" />
      <circle cx="35" cy="-44" r="3.6" fill="url(#cp-ball)" />
      <path d="M33 -46 Q35 -44 37.5 -46" stroke="#fde68a" strokeWidth=".6" fill="none" />
      {/* Head with a cap, looking at the ball */}
      <circle cx="15" cy="-39" r="6" fill="url(#cp-skin)" />
      <path d="M9 -40 Q9 -47 16 -47 Q22 -46 21 -40 Z" fill="#1d4ed8" />
      <path d="M20 -41 L26 -40" stroke="#1e3a8a" strokeWidth="2" strokeLinecap="round" />
      <circle cx="18.5" cy="-38" r=".9" fill="#1f2937" />
    </g>
  );
}

export function CricketPlayer({ colour }) {
  if (colour === "yellow") return <Batsman />;
  if (colour === "green") return <Bowler />;
  return <Fielder />;
}
