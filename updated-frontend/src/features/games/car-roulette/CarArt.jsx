import { useId } from "react";

// Original side-view cars (no brand marks): four body styles, painted in
// each car's colour.
const BODIES = {
  hyper: {
    body: "M5 45 L9 35 Q26 31 42 23 Q55 17 72 17 Q94 19 111 31 L116 39 L115 45 Z",
    glass: "M45 25 Q57 20 71 20 Q85 21 96 30 L50 31 Z",
    pillar: null,
    scoop: "M98 33 L108 34 L104 37 Z",
  },
  sedan: {
    body: "M5 45 L5 37 Q7 32 19 31 L33 30 L45 19 Q51 15 73 15 Q87 16 95 28 L109 30 Q116 32 116 39 L116 45 Z",
    glass: "M47 21 Q53 18 72 18 Q81 19 88 28 L42 29 Z",
    pillar: "M64 18 L63 29",
    scoop: null,
  },
  suv: {
    body: "M5 45 L5 30 Q5 25 11 25 L21 25 L29 11 Q31 9 37 9 L85 9 Q93 9 99 17 L105 25 L112 26 Q116 27 116 33 L116 45 Z",
    glass: "M31 13 L35 12 L83 12 Q89 12 94 19 L97 24 L27 24 Z",
    pillar: "M62 12 L62 24",
    scoop: null,
  },
  coupe: {
    body: "M5 45 L5 38 Q7 33 21 31 Q35 28 45 20 Q56 13 74 14 Q91 16 103 28 Q114 31 116 38 L116 45 Z",
    glass: "M49 21 Q58 16 73 16 Q85 17 93 27 L45 28 Z",
    pillar: null,
    scoop: null,
  },
};

function Wheel({ x }) {
  return (
    <g>
      <circle cx={x} cy={45} r={10} fill="#0b0d12" />
      <circle cx={x} cy={45} r={6.2} fill="#9aa3b2" />
      <circle cx={x} cy={45} r={2.4} fill="#2a2f3b" />
      {[0, 60, 120].map((angle) => (
        <rect key={angle} x={x - 0.7} y={39.6} width={1.4} height={10.8} rx={0.6} fill="#5b6475" transform={`rotate(${angle} ${x} 45)`} />
      ))}
    </g>
  );
}

/** A car in `tint`, body style `style` (hyper, sedan, suv or coupe). */
export function CarArt({ tint, style = "sedan", className }) {
  const id = useId().replace(/:/g, "");
  const shape = BODIES[style] ?? BODIES.sedan;
  return (
    <svg viewBox="0 0 121 58" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`paint${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.18" stopColor={tint} />
          <stop offset="1" stopColor={tint} stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={`glass${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c7e3ff" />
          <stop offset="0.55" stopColor="#3b4a63" />
          <stop offset="1" stopColor="#11161f" />
        </linearGradient>
      </defs>
      <ellipse cx="61" cy="53" rx="54" ry="3.6" fill="#000" opacity="0.45" />
      <path d={shape.body} fill={`url(#paint${id})`} stroke="#0b0d12" strokeWidth="1.6" strokeLinejoin="round" />
      <path d={shape.glass} fill={`url(#glass${id})`} stroke="#0b0d12" strokeWidth="1" />
      {shape.pillar && <path d={shape.pillar} stroke="#0b0d12" strokeWidth="2.2" />}
      {shape.scoop && <path d={shape.scoop} fill="#0b0d12" opacity="0.7" />}
      <path d="M8 40 L114 40" stroke="#0b0d12" strokeOpacity="0.35" strokeWidth="1" />
      <rect x="108" y="33" width="7" height="3.4" rx="1.6" fill="#fff6c2" />
      <rect x="5.5" y="34" width="4.5" height="3.2" rx="1.4" fill="#ff4d4d" />
      <Wheel x={30} />
      <Wheel x={92} />
    </svg>
  );
}
