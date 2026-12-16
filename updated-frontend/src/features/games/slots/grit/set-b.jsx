// Lockdown Yard (prison riot), Monsoon Cellblock (tropical jail), Tunnel Breakout (escape),
// Cold Contract (hitman) and Contraband Check (customs). Our own painted-ink drawings.
import { H, I, INK, L, S, Spark, Splat, Word, box, circ, ell, smooth, sym } from "./kit";
import { Body, Ears, Eyes, Head, Mouth, Neck, Nose, Scar, Shade, Stubble, Sweat, Tear } from "./people";
import { machine, makeCoin } from "./tiles";
import { BrassPlate, CaseFile, Cinder, Monsoon, Scanner, StencilPlate, Tunnel, WoodSign } from "./tiles-2";

// ---- shared props ----
const Flame = ({ x = 50, y = 30, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0-26c10 10 14 18 10 26-2 5-6 8-10 8s-9-3-11-8c-3-8 2-14 6-18 0 6 2 8 4 8-2-6-1-11 1-16z" fill="url(#gk-hot)" stroke="#7a1a00" strokeWidth="1.2" />
    <path d="M0-10c4 4 5 8 3 11-1 2-2 3-3 3s-3-1-4-3c-1-3 1-6 4-11z" fill="#fff6c0" />
  </g>
);

// ======================================================================================
// LOCKDOWN YARD
// ======================================================================================

const Inmate = () => (
  <g>
    <Body m="orange" />
    <I d="M40 72l10 10 10-10" m="none" w={1.6} />
    <Word x={70} y={92} text="0417" size={7} font="Roboto Condensed" fill="#140c07" stroke="none" w={0} weight="900" />
    <Neck />
    <Ears />
    <Head />
    <S d="M28 30c4-12 12-18 22-18s18 6 22 18c-6-6-14-8-22-8s-16 2-22 8z" o={0.35} />
    <Shade />
    <Eyes kind="angry" />
    <Nose />
    <Mouth kind="snarl" y={58} />
    <Stubble />
    <Scar d="M60 28l6 14" />
    <Tear x={38} y={48} />
    <path d="M30 56c2 3 2 6 0 8M34 60c1 2 1 4 0 6" stroke="#1a2a4a" strokeWidth="1.2" fill="none" opacity=".7" />
    <Splat x={64} y={20} s={0.22} seed={6} drips={1} />
  </g>
);

const RiotGuard = () => (
  <g>
    <Body m="navy" />
    <I d="M18 84h64" m="none" w={1.4} />
    <I d={box(40, 78, 20, 10, 2)} m="gold" w={1.4} />
    <Neck m="black" />
    <I d={sym([[50, 8], [36, 10], [26, 20], [22, 36], [22, 50], [26, 54]])} m="navy" r />
    <I d={box(22, 26, 56, 8, 3)} m="black" w={1.6} />
    <I d={sym([[50, 34], [38, 35], [30, 40], [28, 50], [32, 62], [42, 70], [50, 72]])} m="black" />
    {[39, 61].map((x) => (
      <g key={x}>
        <I d={circ(x, 46, 7.4)} m="steel" r w={1.8} />
        <path d={circ(x, 46, 5)} fill="url(#gk-glass)" opacity=".8" stroke={INK} strokeWidth="1" />
        <path d={`M${x - 3} 43a4 4 0 0 1 3-2`} stroke="#fff" strokeWidth="1.2" fill="none" />
      </g>
    ))}
    <I d={circ(50, 64, 8)} m="iron" r />
    {[0, 1, 2, 3, 4].map((i) => (
      <path key={i} d={`M${44 + i * 3} 58v12`} stroke={INK} strokeWidth="1" />
    ))}
    <H d="M30 18c6-6 14-8 20-8" o={0.5} />
  </g>
);

const GuardDog = () => (
  <g>
    <I d={smooth([[22, 30], [14, 16], [20, 8, 1], [32, 22]])} m="black" />
    <I d={smooth([[78, 30], [86, 16], [80, 8, 1], [68, 22]])} m="black" />
    <I d={sym([[50, 14], [36, 16], [24, 28], [20, 44], [24, 60], [34, 72], [40, 86], [50, 90]])} m="black" r />
    <I d={sym([[50, 50], [40, 52], [34, 62], [36, 76], [44, 86], [50, 88]])} m="tan" />
    <path d={ell(38, 38, 4, 3)} fill="url(#gk-tan)" />
    <path d={ell(62, 38, 4, 3)} fill="url(#gk-tan)" />
    <Eyes y={42} dx={11} kind="glow" glow="#ff3a1a" />
    <L d="M32 34l12 5M68 34l-12 5" w={2.6} />
    <I d={sym([[50, 56], [44, 57], [42, 62], [50, 66]])} m="black" w={1.4} />
    <path d="M36 74q14 12 28 0q-14 4-28 0z" fill="#3a0606" stroke={INK} strokeWidth="1.6" />
    <path d="M38 74l3 5 3-4 3 5 3-5 3 5 3-5 3 4 3-5" fill="#fffdf0" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
    <path d="M58 78c1 5 0 9-1 12 2-3 3-7 1-12z" fill="#dff4ff" opacity=".85" />
    <I d="M24 88h52v8H24z" m="leather" w={1.6} />
    {[30, 40, 50, 60, 70].map((x) => (
      <I key={x} d={`M${x - 2.4} 88l2.4-6 2.4 6z`} m="steel" w={0.9} />
    ))}
  </g>
);

const Shiv = () => (
  <g transform="rotate(-40 50 50)">
    <I d="M44 54V22l6-18 6 18v32z" m="steel" />
    <L d="M50 8v44" w={1} o={0.5} />
    <H d="M47 20v30" o={0.6} />
    <path d="M44 22l6-18 6 18v14c-2 2-3-1-4 3-1-3-2 2-3-1-1 2-2 0-3-2-1 2-2 0-2-2z" fill="#9c0b08" stroke={INK} strokeWidth=".7" />
    <I d={box(42, 54, 16, 38, 2)} m="#cfc8a8" />
    {[58, 64, 70, 76, 82, 88].map((y) => (
      <path key={y} d={`M42 ${y}l16 3`} stroke="#8a8468" strokeWidth="1.2" />
    ))}
    <Splat x={60} y={84} s={0.3} seed={11} drips={1} />
  </g>
);

const Cigarettes = () => (
  <g transform="rotate(-10 50 50)">
    <I d={box(26, 30, 48, 62, 3)} m="white" />
    <path d={box(26, 52, 48, 22)} fill="url(#gk-red)" stroke={INK} strokeWidth="1.6" />
    <Word y={67} text="YARD" size={11} font="Lilita One" fill="#fff" w={2.4} />
    <I d="M26 30h48l-4-10H30z" m="white" w={1.6} />
    {[34, 44, 54].map((x, i) => (
      <g key={x} transform={`translate(0 ${[-6, -12, -4][i]})`}>
        <I d={box(x, 10, 8, 22, 1)} m="white" w={1.4} />
        <path d={box(x, 10, 8, 6)} fill="url(#gk-orange)" stroke={INK} strokeWidth="1" />
      </g>
    ))}
    <path d="M70 30c4-6 2-10 6-14s2-10 6-12" stroke="#cfd6dc" strokeWidth="2" fill="none" opacity=".6" />
  </g>
);

const Cuffs = () => (
  <g>
    {[0, 1, 2].map((i) => (
      <path key={i} d={ell(44 + i * 6, 46 - i * 2, 4.4, 3) + ell(44 + i * 6, 46 - i * 2, 2.4, 1.2)} fillRule="evenodd" fill="url(#gk-steel)" stroke={INK} strokeWidth="1.4" />
    ))}
    {[
      [30, 62],
      [70, 56],
    ].map(([x, y], i) => (
      <g key={i} transform={`rotate(${i ? 20 : -20} ${x} ${y})`}>
        <path d={circ(x, y, 16) + circ(x, y, 11)} fillRule="evenodd" fill="url(#gkr-steel)" stroke={INK} strokeWidth="2.2" />
        <I d={box(x - 6, y - 22, 12, 10, 2)} m="steel" w={1.6} />
        <path d={`M${x - 10} ${y + 10}l4-4M${x - 13} ${y + 4}l5-2M${x - 14} ${y - 2}l5 0`} stroke={INK} strokeWidth="1" />
        <H d={`M${x - 11} ${y - 8}a13 13 0 0 1 8-6`} o={0.7} />
      </g>
    ))}
  </g>
);

const Knuckles = () => (
  <g>
    <I d="M14 44c0-8 6-12 12-12h48c6 0 12 4 12 12v8c0 10-6 16-14 20-8 4-14 14-22 14s-14-10-22-14c-8-4-14-10-14-20z" m="brass" />
    {[24, 41, 59, 76].map((x) => (
      <path key={x} d={circ(x, 46, 7.4)} fill="#1a0e04" stroke={INK} strokeWidth="1.6" />
    ))}
    <H d="M20 36h60" o={0.7} />
    <Splat x={68} y={36} s={0.3} seed={14} drips={1} />
  </g>
);

const Baton = () => (
  <g transform="rotate(-42 50 50)">
    <I d={box(44, 4, 12, 70, 5)} m="black" />
    <H d="M47.4 10v58" o={0.4} w={2} />
    <I d={box(36, 70, 28, 6, 2)} m="black" w={1.6} />
    <I d={box(45, 76, 10, 20, 3)} m="rubber" />
    {[80, 84, 88, 92].map((y) => (
      <path key={y} d={`M45 ${y}h10`} stroke="#555" strokeWidth=".8" />
    ))}
    <Splat x={50} y={14} s={0.3} seed={17} drips={2} />
  </g>
);

const Molotov = () => (
  <g>
    <circle cx="50" cy="24" r="22" fill="url(#gk-hot)" opacity=".55" />
    <I d="M42 26h16v12c0 4 10 8 10 20v30c0 4-4 8-8 8H40c-4 0-8-4-8-8V58c0-12 10-16 10-20z" m="green" o={0.92} />
    <path d="M34 62h32v26c0 3-3 6-6 6H40c-3 0-6-3-6-6z" fill="#e88a1a" opacity=".55" />
    <I d={box(40, 50, 20, 18, 1)} m="paper" w={1.4} />
    <Word y={63} text="XXX" size={9} font="Lilita One" fill="#c01010" stroke="none" w={0} />
    <H d="M38 60v28" o={0.6} w={2} />
    <I d="M44 14c2 4 10 4 12 0v14H44z" m="canvas" w={1.4} />
    <Flame x={50} y={14} s={0.75} />
    <Spark x={28} y={12} r={3} c="#ffd25a" />
  </g>
);

const Siren = () => (
  <g>
    <circle cx="50" cy="40" r="40" fill="url(#gk-glowr)" opacity=".9" />
    <path d="M50 40L4 18v44zM50 40l46-22v44z" fill="#ff5a3a" opacity=".22" />
    <I d={box(26, 70, 48, 16, 3)} m="iron" />
    <I d={box(22, 84, 56, 8, 2)} m="iron" w={1.8} />
    <I d="M30 70V42c0-12 8-22 20-22s20 10 20 22v28z" m="red" o={0.95} />
    <path d="M36 70V42c0-8 6-16 14-16" stroke="#ffd0c0" strokeWidth="2" fill="none" opacity=".6" />
    <I d={box(44, 30, 12, 26, 3)} m="#fff6c0" w={1.4} />
    <I d={box(46, 14, 8, 6, 2)} m="iron" w={1.4} />
  </g>
);

const lockdownyard = machine("lockdownyard", {
  tile: Cinder,
  plate: ({ word }) => <StencilPlate word={word} band="#e8620f" />,
  glow: "#ff7a1a",
  tones: { H1: "orange", H2: "slate", H3: "ash", H4: "pale", L1: "sand", L2: "slate", L3: "ash", L4: "pale", W: "orange", S: "slate" },
  art: { H1: Inmate, H2: RiotGuard, H3: GuardDog, H4: Shiv, L1: Cigarettes, L2: Cuffs, L3: Knuckles, L4: Baton, W: Molotov, S: Siren },
});

// ======================================================================================
// MONSOON CELLBLOCK
// ======================================================================================

const Fighter = () => (
  <g>
    <Body m="tan" />
    <path d="M30 80c4-6 8-8 12-6M70 80c-4-6-8-8-12-6M50 76v14M40 88l-6 6M60 88l6 6" stroke="#1a2a4a" strokeWidth="1.4" fill="none" opacity=".8" />
    <path d="M44 82l6-6 6 6-6 6z" fill="none" stroke="#1a2a4a" strokeWidth="1.2" opacity=".8" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <path d="M28 34c0-14 10-22 22-22s22 8 22 22c-6-6-12-8-22-8s-16 2-22 8z" fill="#140c08" stroke={INK} strokeWidth="1.6" />
    <I d="M26 30c8 3 40 3 48 0l-1 6c-8 3-38 3-46 0z" m="red" w={1.6} />
    <path d="M74 32c6 2 10 8 10 16" stroke="url(#gk-red)" strokeWidth="3" fill="none" />
    <Eyes y={44} kind="narrow" />
    <Nose y={54} />
    <Mouth y={61} kind="flat" />
    <Scar d="M36 50l-4 8" />
    <Splat x={62} y={56} s={0.18} seed={23} drips={1} />
  </g>
);

const Boss = () => (
  <g>
    <Body m="white" />
    <path d="M34 72c4 10 4 20 2 28M66 72c-4 10-4 20-2 28" stroke="#c9c2b1" strokeWidth="1" fill="none" />
    <path d="M38 74c4 8 8 10 12 10s8-2 12-10" stroke="url(#gk-gold)" strokeWidth="2.6" fill="none" />
    <Neck m="tan" w={18} />
    <Ears m="tan" />
    <Head m="tan" hw={25} jaw={1.08} />
    <path d="M27 30c2-12 12-18 23-18s21 6 23 18c-6-4-14-6-23-6s-17 2-23 6z" fill="#1a1410" stroke={INK} strokeWidth="1.4" />
    <Eyes y={42} kind="narrow" iris="#1a0e04" />
    <Nose y={52} />
    <Mouth y={60} kind="gold" />
    <path d="M30 50c2 4 2 8 0 10M70 50c-2 4-2 8 0 10" stroke="#1a2a4a" strokeWidth="1.2" fill="none" />
    <I d="M64 60l16 2v3l-16-1z" m="#e8dcc0" w={1} />
    <circle cx="81" cy="63" r="1.6" fill="#ff7a2a" />
    <path d="M82 60c2-4 0-6 2-10" stroke="#cfd6dc" strokeWidth="1.2" fill="none" opacity=".6" />
  </g>
);

const Gloves = () => (
  <g>
    {[
      [34, 52, -14],
      [66, 52, 14],
    ].map(([x, y, rot], i) => (
      <g key={i} transform={`rotate(${rot} ${x} ${y})`}>
        <I d={`M${x - 16} ${y - 10}c0-12 8-20 18-20s16 8 16 18v14c0 10-6 18-16 18h-4c-8 0-14-6-14-14z`} m="red" />
        <I d={`M${x - 16} ${y - 4}c-4 0-6 4-6 8s2 8 6 8z`} m="red" w={1.8} />
        <I d={box(x - 14, y + 20, 26, 14, 3)} m="white" w={1.8} />
        <L d={`M${x - 10} ${y + 24}l18 2M${x - 10} ${y + 29}l18 2`} w={0.9} o={0.6} />
        <H d={`M${x - 8} ${y - 22}c4-3 9-4 13-2`} o={0.7} w={2} />
      </g>
    ))}
    <L d="M44 80c4 6 8 10 14 12" w={2} c="#e8e0c8" />
    <Splat x={60} y={30} s={0.3} seed={31} drips={1} />
  </g>
);

const RiceBowl = () => (
  <g>
    <I d="M14 50h72c0 20-16 36-36 36S14 70 14 50z" m="white" />
    <path d="M18 60h64M22 70h56" stroke="#3a6ab8" strokeWidth="2" opacity=".6" />
    <I d="M16 50c2-10 16-18 34-18s32 8 34 18z" m="#f4f0e2" w={1.8} />
    {Array.from({ length: 16 }, (_, i) => (
      <ellipse key={i} cx={24 + ((i * 37) % 52)} cy={38 + ((i * 11) % 10)} rx="2.4" ry="1.2" fill="#fff" stroke="#c8c0a8" strokeWidth=".4" transform={`rotate(${i * 23} ${24 + ((i * 37) % 52)} ${38 + ((i * 11) % 10)})`} />
    ))}
    <g transform="rotate(-24 60 36)">
      <I d={ell(60, 36, 7, 4.4)} m="brown" w={1.4} />
      <L d="M54 34l-6-6M54 38l-7 2M66 34l6-6M66 38l7 2M60 32l-2-8M62 32l4-8" w={1} />
    </g>
    <L d="M72 14l-14 30M80 16l-18 30" w={3} c="#8a5a2a" />
  </g>
);

const Roach = () => (
  <g transform="rotate(-30 50 50)">
    <L d="M44 24c-4-10-10-16-18-20M56 24c4-10 10-16 18-20" w={1.4} />
    <L d="M36 46l-16-6-4 8M36 58l-18 4-2 10M38 70l-12 12M64 46l16-6 4 8M64 58l18 4 2 10M62 70l12 12" w={2} />
    <I d={ell(50, 58, 15, 26)} m="#7a3a10" r />
    <I d={ell(50, 28, 9, 7)} m="#3a1a06" w={1.6} />
    <path d="M50 34v48" stroke={INK} strokeWidth="1.6" />
    <H d="M42 44c-2 10-2 20 0 28" o={0.5} />
    <H d="M58 44c2 10 2 20 0 28" o={0.3} />
  </g>
);

const Chili = () => (
  <g transform="rotate(-30 50 50)">
    <I d="M40 22c8-6 18-4 22 4 2 4 0 10-2 18-4 18-10 34-22 46-2 2-6 0-4-4 6-14 4-28 2-40-2-10-2-18 4-24z" m="red" />
    <I d="M40 22c-2-6 2-12 8-12 4 0 6 2 8 6-4-2-8-2-10 2 4 0 8 2 8 6-6-4-10-4-14-2z" m="green" w={1.6} />
    <L d="M50 10c-2-4 0-8 4-8" w={2.6} c="#3a6a1a" />
    <H d="M46 30c-2 14 0 30-6 46" o={0.7} w={2} />
  </g>
);

const TattooGun = () => (
  <g transform="rotate(-32 50 50)">
    <I d={box(42, 46, 16, 40, 4)} m="black" />
    <L d="M42 54h16M42 62h16M42 70h16M42 78h16" w={0.9} c="#666" />
    <I d={box(38, 20, 24, 26, 3)} m="steel" />
    <I d={circ(50, 33, 7)} m="copper" r w={1.6} />
    <path d={circ(50, 33, 3)} fill={INK} />
    <I d={box(48, 86, 4, 8)} m="steel" w={1} />
    <path d="M50 94v6" stroke="#cfd6dc" strokeWidth="1" />
    <L d="M62 30c12 0 20 6 24 16" w={2.6} c="#2a2a2a" />
    <path d="M50 99c-1 1 0 3 1 3" stroke="#1a2a8a" strokeWidth="2" />
  </g>
);

const Padlock = () => (
  <g>
    <path d="M30 46V32c0-12 8-20 20-20s20 8 20 20v14h-8V32c0-8-4-12-12-12s-12 4-12 12v14z" fill="url(#gk-iron)" stroke={INK} strokeWidth="2" />
    <I d={box(22, 44, 56, 46, 6)} m="rust" />
    <path d="M44 62c0-4 2-6 6-6s6 2 6 6c0 2-1 4-3 5l2 10h-10l2-10c-2-1-3-3-3-5z" fill="#140a04" />
    {[
      [28, 52],
      [70, 84],
      [64, 50],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={2 + i} fill="#5a2008" opacity=".6" />
    ))}
    <H d="M28 50v34" o={0.4} w={2} />
  </g>
);

const Tiger = () => (
  <g>
    <I d={smooth([[24, 28], [16, 12], [32, 18]])} m="orange" />
    <I d={smooth([[76, 28], [84, 12], [68, 18]])} m="orange" />
    <I d={sym([[50, 14], [34, 16], [22, 28], [16, 44], [20, 60], [30, 72], [40, 82], [50, 86]])} m="orange" r />
    <I d={sym([[50, 52], [40, 54], [32, 62], [34, 74], [42, 84], [50, 86]])} m="white" />
    {[
      "M26 28l10 6-8 2",
      "M20 42l12 2-10 4",
      "M74 28l-10 6 8 2",
      "M80 42l-12 2 10 4",
      "M44 18l6 10 6-10",
      "M50 16v6",
    ].map((d, i) => (
      <path key={i} d={d} fill={INK} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    ))}
    <Eyes y={44} dx={11} kind="glow" glow="#ffe23a" />
    <L d="M30 38l12 4M70 38l-12 4" w={2.6} />
    <I d={sym([[50, 54], [44, 55], [43, 60], [50, 63]])} m="pink" w={1.4} />
    <path d="M36 70q14 14 28 0q-14 6-28 0z" fill="#5a0606" stroke={INK} strokeWidth="1.6" />
    <path d="M38 70l2 7 2-6M62 70l-2 7-2-6" fill="#fffdf0" stroke={INK} strokeWidth=".8" />
    <L d="M30 62l-12-2M30 66l-12 2M70 62l12-2M70 66l12 2" w={0.8} c="#fff" />
  </g>
);

const Lotus = () => (
  <g>
    <circle cx="50" cy="54" r="34" fill="url(#gk-glowr)" opacity=".5" />
    {[-60, -30, 0, 30, 60].map((rot) => (
      <g key={rot} transform={`rotate(${rot} 50 72)`}>
        <I d="M50 72c-10-10-12-26 0-46 12 20 10 36 0 46z" m="pink" />
        <L d="M50 70V34" w={0.8} o={0.4} />
      </g>
    ))}
    <I d={ell(50, 72, 16, 5)} m="gold" w={1.6} />
    <I d={ell(50, 84, 30, 7)} m="green" />
    <L d="M50 30v-14" w={1.6} c="#c8a040" />
    <path d="M50 16c-4-4 2-8 0-12" stroke="#cfd6dc" strokeWidth="1.2" fill="none" opacity=".7" />
    <circle cx="50" cy="16" r="1.6" fill="#ff7a2a" />
  </g>
);

const monsooncellblock = machine("monsooncellblock", {
  tile: Monsoon,
  plate: ({ word }) => <BrassPlate word={word} ink="#5a0606" />,
  glow: "#ffd23a",
  tones: { H1: "sand", H2: "piss", H3: "sand", H4: "cream", L1: "piss", L2: "cream", L3: "sand", L4: "piss", W: "orange", S: "sand" },
  art: { H1: Fighter, H2: Boss, H3: Gloves, H4: RiceBowl, L1: Roach, L2: Chili, L3: TattooGun, L4: Padlock, W: Tiger, S: Lotus },
});

// ======================================================================================
// TUNNEL BREAKOUT
// ======================================================================================

const Escapee = () => (
  <g>
    <clipPath id="tb-stripes">
      <path d={sym([[50, 70], [34, 72], [18, 80], [11, 92], [10, 100, 1]])} />
    </clipPath>
    <Body m="white" />
    <g clipPath="url(#tb-stripes)" fill="#14120e">
      {[76, 84, 92].map((y) => (
        <rect key={y} x="0" y={y} width="100" height="4" />
      ))}
    </g>
    <Neck />
    <Ears />
    <Head />
    <path d="M28 32c0-14 10-20 22-20s22 6 22 20c-4-6-8-6-10-6-2 2-6 4-12 2-4 2-8 2-12 0-4 0-8 2-10 4z" fill="#3a2a1a" stroke={INK} strokeWidth="1.4" />
    <path d="M32 52c4 2 8 6 8 12-6-2-8-6-8-12zM60 30c6 2 10 6 10 12" fill="#5a3a1a" opacity=".45" />
    <Eyes kind="mad" />
    <Nose />
    <Mouth kind="grin" y={58} />
    <Sweat x={70} y={34} />
  </g>
);

const Warden = () => (
  <g>
    <Body m="khaki" />
    <I d={box(60, 80, 12, 10, 2)} m="gold" w={1.4} />
    <Neck />
    <Ears />
    <Head hw={24} jaw={1.1} />
    <I d="M24 30c0-14 12-22 26-22s26 8 26 22z" m="khaki" />
    <I d="M18 30h64c0 4-4 6-8 6H26c-4 0-8-2-8-6z" m="black" w={1.8} />
    <I d={box(44, 14, 12, 8, 2)} m="gold" w={1.2} />
    <Eyes y={44} kind="narrow" />
    <Nose y={54} />
    <Mouth y={62} kind="frown" />
    <path d="M36 56c4-2 10-2 14 0 4-2 10-2 14 0-2 3-6 4-14 3-8 1-12 0-14-3z" fill="#3a2a1a" stroke={INK} strokeWidth="1" />
  </g>
);

const WireCutters = () => (
  <g transform="rotate(-20 50 50)">
    <I d="M44 44L36 6c4-2 8 0 9 4l7 34z" m="steel" />
    <I d="M56 44L64 6c-4-2-8 0-9 4l-7 34z" m="steel" />
    <I d={circ(50, 46, 5)} m="iron" r w={1.6} />
    <I d="M46 50L28 94c-2 4 4 6 6 2l14-42z" m="red" />
    <I d="M54 50l18 44c2 4-4 6-6 2L52 54z" m="red" />
    <H d="M41 12l5 28M59 12l-5 28" o={0.7} />
    <path d="M30 20c8 4 14 4 22 0" stroke="#bfbfbf" strokeWidth="1.2" fill="none" strokeDasharray="2 1" />
  </g>
);

const GuardTower = () => (
  <g>
    <path d="M52 30L96 6v40z" fill="#fff6c0" opacity=".25" />
    <I d="M30 40h40l6 56H24z" m="darkwood" />
    <L d="M30 40l40 56M70 40L30 96M27 68h46" w={1.6} o={0.7} />
    <I d={box(24, 26, 52, 16, 2)} m="wood" />
    <I d={box(30, 30, 40, 8, 1)} m="#1a1406" w={1.2} />
    <I d="M20 26h60l-8-12H28z" m="iron" />
    <I d={box(64, 28, 10, 8, 2)} m="steel" w={1.4} />
    <circle cx="74" cy="32" r="3" fill="#fff6c0" filter="url(#gk-glow)" />
  </g>
);

const BentSpoon = () => (
  <g transform="rotate(-30 50 50)">
    <I d={smooth([[50, 6], [62, 12], [64, 28], [56, 38], [44, 38], [36, 28], [38, 12]])} m="steel" r />
    <path d={smooth([[50, 12], [58, 16], [58, 28], [50, 32], [42, 28], [42, 16]])} fill="#5a6672" opacity=".35" />
    <I d="M47 38c0 10 0 16 4 22s4 18-2 34h6c6-16 6-28 2-34s-4-12-4-22z" m="steel" />
    <H d="M44 14c2-3 5-4 8-4" o={0.8} />
    <path d="M44 90c2 2 4 2 6 0" stroke="#5a3a1a" strokeWidth="2" fill="none" />
  </g>
);

const DirtBucket = () => (
  <g>
    <path d="M28 34c0-12 10-22 22-22s22 10 22 22" fill="none" stroke={INK} strokeWidth="4" />
    <path d="M28 34c0-12 10-22 22-22s22 10 22 22" fill="none" stroke="url(#gk-steel)" strokeWidth="2" />
    <I d="M22 34h56l-6 56H28z" m="steel" />
    <L d="M24 46h52M26 72h48" w={1.2} o={0.5} />
    <I d="M22 34c4-8 12-10 18-8 4-6 12-6 18-2 6-4 14-2 20 10z" m="mud" />
    {[
      [34, 26],
      [56, 22],
      [66, 28],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="3" fill="url(#gkr-mud)" stroke={INK} strokeWidth="1" />
    ))}
    <H d="M28 40l4 44" o={0.5} w={2} />
  </g>
);

const CandleTin = () => (
  <g>
    <circle cx="50" cy="26" r="20" fill="url(#gk-hot)" opacity=".5" />
    <I d={ell(50, 82, 30, 8)} m="steel" />
    <I d="M36 80V48c0-2 4-4 14-4s14 2 14 4v32z" m="wax" />
    <path d="M40 48c0 6 2 10 0 14M58 48c0 4-2 8 0 12" stroke="#d8c88a" strokeWidth="2" fill="none" />
    <I d={ell(50, 46, 14, 3.4)} m="wax" w={1.4} />
    <path d="M50 44v-6" stroke={INK} strokeWidth="1.4" />
    <path d="M50 18c6 6 8 12 6 16s-10 4-12 0 0-10 6-16z" fill="url(#gk-hot)" stroke="#7a2a00" strokeWidth="1" />
    <path d="M50 28c2 2 2 4 1 6h-2c-1-2-1-4 1-6z" fill="#fff6c0" />
  </g>
);

const RockHammer = () => (
  <g transform="rotate(-30 50 50)">
    <I d={box(46, 26, 8, 70, 3)} m="wood" />
    <L d="M46 80h8M46 86h8M46 92h8" w={0.9} o={0.6} />
    <I d="M22 16h40l14 6-14 6H22c-4 0-6-2-6-6s2-6 6-6z" m="iron" />
    <H d="M24 18h34" o={0.6} />
    <path d="M18 18c-4 2-4 6 0 8" stroke="#c9b48a" strokeWidth="1" fill="none" />
  </g>
);

const Sledge = () => (
  <g>
    {[
      [8, 58, 26, 14],
      [8, 74, 18, 14],
      [74, 62, 20, 14],
      [80, 78, 14, 14],
      [30, 86, 26, 12],
    ].map(([x, y, w, h], i) => (
      <I key={i} d={box(x, y, w, h, 1.5)} m="rust" w={1.6} />
    ))}
    {[
      [32, 48],
      [62, 50],
      [44, 70],
      [70, 46],
    ].map(([x, y], i) => (
      <path key={i} d={`M${x} ${y}l4-3 3 4-4 3z`} fill="url(#gk-rust)" stroke={INK} strokeWidth="1" />
    ))}
    <path d={ell(50, 72, 20, 14)} fill="#0a0604" stroke={INK} strokeWidth="2" />
    <path d={ell(50, 74, 12, 8)} fill="#fff6c0" opacity=".25" />
    <g transform="rotate(30 50 40)">
      <I d={box(46, 24, 8, 54, 3)} m="wood" />
      <I d={box(30, 8, 40, 20, 3)} m="iron" />
      <H d="M33 12h34" o={0.6} />
    </g>
    <Spark x={30} y={56} r={5} c="#fff7a0" />
    <Spark x={70} y={60} r={4} c="#fff7a0" />
  </g>
);

const LooseBrick = () => (
  <g>
    <I d={box(14, 30, 72, 40, 3)} m="rust" />
    <path d="M18 34h64" stroke="#fff" strokeWidth="1" opacity=".3" />
    <Word y={60} text="?" size={30} font="Lilita One" fill="#ffd23a" w={3.4} />
    <path d="M14 70l8 8M86 70l-6 10M50 70l-2 10" stroke={INK} strokeWidth="1.6" />
    <circle cx="26" cy="40" r="2" fill="#3a1a06" opacity=".6" />
  </g>
);

const Blueprint = () => (
  <g transform="rotate(-6 50 50)">
    <I d="M10 18h80v64H10z" m="blue" />
    <g stroke="#cfe8ff" strokeWidth=".5" opacity=".5">
      {[26, 34, 42, 50, 58, 66, 74].map((v) => (
        <path key={v} d={`M10 ${v}h80`} />
      ))}
      {[20, 30, 40, 50, 60, 70, 80].map((v) => (
        <path key={v} d={`M${v} 18v64`} />
      ))}
    </g>
    <path d="M18 70h20v-24h24v-14h20" stroke="#fff" strokeWidth="2" fill="none" strokeDasharray="3 2" />
    <path d="M78 26l6 6M84 26l-6 6" stroke="#ff3a2a" strokeWidth="2.4" />
    <I d={box(16, 62, 12, 12, 1)} m="none" w={1.4} />
    <path d="M10 18c-4 2-4 62 0 64M90 18c4 2 4 62 0 64" stroke={INK} strokeWidth="2" fill="none" />
  </g>
);

const tunnelbreakout = machine("tunnelbreakout", {
  tile: Tunnel,
  plate: ({ word }) => <WoodSign word={word} />,
  glow: "#ffd23a",
  tones: { H1: "brown", H2: "sand", H3: "brown", H4: "sand", L1: "brown", L2: "sand", L3: "brown", L4: "sand", W: "brown", M: "sand", S: "brown" },
  art: { H1: Escapee, H2: Warden, H3: WireCutters, H4: GuardTower, L1: BentSpoon, L2: DirtBucket, L3: CandleTin, L4: RockHammer, W: Sledge, M: LooseBrick, S: Blueprint },
});

// ======================================================================================
// COLD CONTRACT
// ======================================================================================

const Hitman = () => (
  <g>
    <Body m="black" />
    <path d="M42 72l8 22 8-22" fill="url(#gk-white)" stroke={INK} strokeWidth="1.4" />
    <path d="M48 76h4l1 14-3 4-3-4z" fill="url(#gk-red)" stroke={INK} strokeWidth="1" />
    <Neck />
    <Ears />
    <Head hw={22} jaw={1.05} />
    <path d="M28 34c0-14 10-22 22-22s22 8 22 22c-2-6-6-10-10-10-6 0-8 2-14 2s-12-2-16 2c-2 2-4 4-4 6z" fill="#14100c" stroke={INK} strokeWidth="1.4" />
    <H d="M38 18c6-3 14-3 20 0" o={0.35} />
    <Eyes y={42} kind="shades" />
    <Nose y={52} />
    <Mouth y={60} kind="smirk" />
    <Scar d="M66 46l-4 14" />
    <Stubble />
  </g>
);

const MobBoss = () => (
  <g>
    <Body m="navy" wide={1.05} />
    <path d="M28 76l8 24M72 76l-8 24" stroke="#c9d4e4" strokeWidth="1" strokeDasharray="2 2" />
    <path d="M42 72l8 12 8-12" fill="url(#gk-white)" stroke={INK} strokeWidth="1.4" />
    <path d="M44 82l6-4 6 4-6 4z" fill="url(#gk-gold)" stroke={INK} strokeWidth="1" />
    <Neck w={18} />
    <Ears />
    <Head hw={25} jaw={1.12} />
    <I d="M22 30c0-14 12-22 28-22s28 8 28 22z" m="black" />
    <I d="M12 30h76c0 3-3 5-6 5H18c-3 0-6-2-6-5z" m="black" w={1.8} />
    <path d="M24 26h52v3H24z" fill="url(#gk-red)" />
    <Eyes y={44} kind="narrow" />
    <Nose y={54} />
    <Mouth y={62} kind="flat" />
    <I d="M56 62l22 3v4l-22-2z" m="leather" w={1} />
    <circle cx="79" cy="67" r="2" fill="#ff7a2a" filter="url(#gk-glow)" />
    <path d="M80 62c4-4 0-8 4-12s0-8 2-10" stroke="#cfd6dc" strokeWidth="1.4" fill="none" opacity=".6" />
    <circle cx="36" cy="88" r="3" fill="url(#gkr-gold)" stroke={INK} strokeWidth=".8" />
  </g>
);

const Silenced = () => (
  <g transform="rotate(-12 50 50)">
    <I d={box(4, 30, 40, 12, 4)} m="black" />
    <L d="M10 32v8M16 32v8M22 32v8" w={0.8} c="#666" />
    <I d="M42 28h46v18H42z" m="steel" />
    <I d="M58 46h22l6 34c1 4-2 6-6 6h-8c-4 0-6-2-6-6z" m="black" />
    <L d="M66 54h12M66 60h12M67 66h12M68 72h12" w={0.9} c="#666" />
    <I d="M50 46c0 8 4 12 10 12" m="none" w={2} />
    <I d={box(84, 24, 4, 6)} m="steel" w={1} />
    <H d="M44 32h40" o={0.6} />
  </g>
);

const CashCase = () => (
  <g>
    <I d="M38 20h24v10h-6v-4H44v4h-6z" m="black" w={1.6} />
    <I d={box(10, 30, 80, 52, 4)} m="black" />
    <I d={box(14, 34, 72, 44, 2)} m="leather" w={1.4} />
    {[0, 1, 2].map((r) =>
      [0, 1, 2].map((c) => (
        <g key={r + "-" + c}>
          <I d={box(17 + c * 23, 37 + r * 13.4, 21, 12, 1)} m="green" w={1.2} />
          <path d={box(25 + c * 23, 37 + r * 13.4, 5, 12)} fill="url(#gk-paper)" stroke={INK} strokeWidth=".7" />
        </g>
      )),
    )}
    {[18, 82].map((x) => (
      <I key={x} d={box(x - 4, 28, 8, 6, 1)} m="gold" w={1} />
    ))}
  </g>
);

const Bullets = () => (
  <g>
    {[30, 50, 70].map((x, i) => (
      <g key={x} transform={`rotate(${(i - 1) * 10} ${x} 60)`}>
        <I d={`M${x - 7} 52h14v36h-14z`} m="brass" />
        <I d={`M${x - 7} 52c0-14 3-22 7-28 4 6 7 14 7 28z`} m="copper" />
        <I d={box(x - 8, 86, 16, 4, 1)} m="brass" w={1.4} />
        <H d={`M${x - 4} 56v28`} o={0.7} />
      </g>
    ))}
  </g>
);

const BurnerPhone = () => (
  <g transform="rotate(12 50 50)">
    <I d={box(30, 10, 40, 82, 6)} m="black" />
    <I d={box(34, 16, 32, 26, 2)} m="#7ad6a0" w={1.4} />
    <path d="M38 22h24M38 28h18M38 34h20" stroke="#1a4a2a" strokeWidth="1.6" />
    {[0, 1, 2, 3].map((r) =>
      [0, 1, 2].map((c) => (
        <I key={r + "-" + c} d={box(36 + c * 10, 48 + r * 10, 8, 7, 2)} m="steel" w={0.9} />
      )),
    )}
    <path d="M38 22l8 12M44 14l18 24" stroke="#fff" strokeWidth=".8" opacity=".4" />
    <path d="M60 18l6 8-4 4 6 8" stroke="#1a1a1a" strokeWidth="1.2" fill="none" />
  </g>
);

const Switchblade = () => (
  <g transform="rotate(-38 50 50)">
    <I d="M44 50V14c0-6 4-10 10-12v48z" m="steel" />
    <H d="M47 16v32" o={0.7} />
    <path d="M44 30V14c0-6 4-10 10-12v14c-3 4-4 0-6 6-1-4-3 2-4-2z" fill="#9c0b08" stroke={INK} strokeWidth=".7" />
    <I d={box(40, 50, 18, 44, 4)} m="black" />
    <I d={box(44, 56, 10, 30, 2)} m="steel" w={1} />
    <I d={circ(49, 54, 2.6)} m="gold" w={0.9} />
  </g>
);

const TargetPhoto = () => (
  <g transform="rotate(-8 50 50)">
    <I d={box(14, 10, 72, 80, 1)} m="white" />
    <rect x="20" y="16" width="60" height="56" fill="url(#gk-slate)" />
    <path d="M50 30c8 0 12 6 12 14s-4 14-12 14-12-6-12-14 4-14 12-14zM32 72c2-10 8-14 18-14s16 4 18 14z" fill="#1a1a20" />
    <path d="M26 22l48 46M74 22L26 68" stroke="#d01a10" strokeWidth="5" strokeLinecap="round" />
    <path d="M24 80h30" stroke="#3a3a3a" strokeWidth="2" />
  </g>
);

const Crosshair = () => (
  <g>
    <I d={circ(50, 50, 40)} m="black" r />
    <circle cx="50" cy="50" r="34" fill="url(#gk-glowr)" opacity=".55" />
    <path d={circ(50, 50, 34)} fill="none" stroke="#ff3a2a" strokeWidth="2.4" />
    <path d="M50 10v28M50 62v28M10 50h28M62 50h28" stroke="#ff3a2a" strokeWidth="2.4" />
    <path d="M44 50h12M50 44v12" stroke="#fff" strokeWidth="1.2" />
    <g transform="translate(50 52) scale(.34) translate(-50 -50)">
      <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m="bone" r />
      <path d={ell(39, 44, 7, 7.5)} fill="#160e06" />
      <path d={ell(61, 44, 7, 7.5)} fill="#160e06" />
    </g>
    <Splat x={68} y={34} s={0.36} seed={41} drips={2} />
  </g>
);

const Contract = () => (
  <g transform="rotate(-6 50 50)">
    <I d="M14 26h72v56H14z" m="paper" />
    <I d="M14 26l36 30 36-30z" m="paper" w={1.8} />
    <path d="M14 82l28-24M86 82L58 58" stroke={INK} strokeWidth="1.2" opacity=".5" />
    <I d={circ(50, 56, 9)} m="red" r />
    <path d="M45 52l10 8M55 52l-10 8" stroke="#5a0606" strokeWidth="1.6" />
    <path d="M42 64c-2 4 0 8 2 10M58 64c2 4 0 6-2 8" stroke="#9c0b08" strokeWidth="2.4" fill="none" />
    <Splat x={26} y={72} s={0.3} seed={44} drips={1} />
  </g>
);

const GunCoin = () => (
  <g>
    <g transform="rotate(30 50 50)">
      <I d="M26 44h40v10H26zM58 54h10l2 18h-10z" m="black" w={1.6} />
    </g>
    <g transform="rotate(-30 50 50) translate(100 0) scale(-1 1)">
      <I d="M26 44h40v10H26zM58 54h10l2 18h-10z" m="black" w={1.6} />
    </g>
    <path d="M50 70l3 6h6l-5 4 2 6-6-4-6 4 2-6-5-4h6z" fill="url(#gk-gold)" stroke={INK} strokeWidth="1" />
  </g>
);

const coldcontract = machine("coldcontract", {
  tile: CaseFile,
  plate: ({ word }) => <StencilPlate word={word} band="#b01010" ink="#fff4e6" />,
  glow: "#ff3a2a",
  tones: { H1: "cream", H2: "sand", H3: "cream", H4: "sand", L1: "cream", L2: "sand", L3: "cream", L4: "sand", W: "cream", S: "sand" },
  art: { H1: Hitman, H2: MobBoss, H3: Silenced, H4: CashCase, L1: Bullets, L2: BurnerPhone, L3: Switchblade, L4: TargetPhoto, W: Crosshair, S: Contract },
  coin: makeCoin({ metal: "gold", emblem: GunCoin }),
});

// ======================================================================================
// CONTRABAND CHECK
// ======================================================================================

const Officer = () => (
  <g>
    <Body m="navy" />
    <path d="M30 76l20 6 20-6" stroke="#c8a040" strokeWidth="2" fill="none" />
    <I d={box(60, 84, 12, 8, 1)} m="gold" w={1.2} />
    <Neck />
    <Ears />
    <Head />
    <I d="M24 30c0-12 12-20 26-20s26 8 26 20z" m="navy" />
    <I d="M22 30h56l-6 8H28z" m="black" w={1.8} />
    <path d="M24 28h52" stroke="url(#gk-gold)" strokeWidth="2.4" />
    <I d={circ(50, 20, 4.6)} m="gold" r w={1.2} />
    <g>
      <path d="M32 40h36l-2 8c-1 3-3 4-6 4h-6c-2 0-3-1-4-3-1 2-2 3-4 3h-6c-3 0-5-1-6-4z" fill="url(#gkv-gold)" stroke={INK} strokeWidth="1.6" />
      <path d="M36 42l6 0-4 6M54 42l6 0-4 6" stroke="#fff" strokeWidth="1.2" opacity=".8" fill="none" />
    </g>
    <Nose y={54} />
    <Mouth y={62} kind="flat" />
    <path d="M38 58c4-2 8-2 12 0 4-2 8-2 12 0-4 2-8 2-12 1-4 1-8 1-12-1z" fill="#3a2a1a" />
  </g>
);

const Smuggler = () => (
  <g>
    <Body m="#c8402a" />
    <path d="M30 78c6 4 6 10 4 16M46 76c4 6 2 12 0 18M62 78c4 4 2 10 0 14" stroke="#ffd23a" strokeWidth="2.4" fill="none" />
    <Neck />
    <Ears />
    <Head />
    <path d="M28 34c-2-14 8-22 22-22s24 8 22 22c-6-8-14-10-22-10s-16 2-22 10z" fill="#2a1a10" stroke={INK} strokeWidth="1.4" />
    <Eyes kind="mad" />
    <Nose />
    <Mouth y={60} kind="grin" w={10} />
    <Sweat x={30} y={30} />
    <Sweat x={70} y={36} />
    <Sweat x={66} y={52} />
    <Stubble />
  </g>
);

const Shepherd = () => (
  <g>
    <I d={smooth([[28, 34], [20, 8, 1], [40, 22]])} m="tan" />
    <I d={smooth([[72, 34], [80, 8, 1], [60, 22]])} m="tan" />
    <I d={sym([[50, 18], [36, 20], [26, 32], [24, 48], [30, 62], [38, 74], [44, 86], [50, 88]])} m="tan" r />
    <I d={sym([[50, 18], [42, 19], [36, 26], [36, 40], [42, 48], [50, 50]])} m="black" />
    <path d={smooth([[28, 34], [22, 16], [34, 24]])} fill="#3a1a1a" />
    <Eyes y={44} dx={11} kind="angry" iris="#5a3a10" />
    <I d={sym([[50, 66], [44, 67], [42, 72], [50, 76]])} m="black" w={1.4} />
    <path d="M42 80q8 8 16 0" stroke={INK} strokeWidth="1.8" fill="none" />
    <I d="M46 82c0 6 2 10 4 10s4-4 4-10z" m="pink" w={1.2} />
    <I d="M26 88h48v8H26z" m="red" w={1.6} />
    <I d={circ(50, 96, 3.4)} m="gold" r w={1} />
  </g>
);

const FalseCase = () => (
  <g>
    <I d="M40 14h20v8h-4v-4H44v4h-4z" m="black" w={1.4} />
    <I d={box(12, 22, 76, 50, 4)} m="leather" />
    <L d="M14 46h72" w={1.4} />
    <I d="M12 72h76l-4 18H16z" m="leather" />
    {[24, 40, 56, 72].map((x, i) => (
      <g key={x} transform={`rotate(${(i % 2 ? 1 : -1) * 4} ${x + 6} 80)`}>
        <I d={box(x - 2, 74, 14, 12, 2)} m="paper" w={1.2} />
        <path d={`M${x - 2} 80h14M${x + 5} 74v12`} stroke="#8a7a50" strokeWidth="1.4" />
      </g>
    ))}
    <I d={box(20, 26, 8, 6, 1)} m="gold" w={1} />
    <I d={box(72, 26, 8, 6, 1)} m="gold" w={1} />
    <path d="M30 34h40" stroke="#3a1a06" strokeWidth=".8" opacity=".5" />
  </g>
);

const Passport = () => (
  <g transform="rotate(-10 50 50)">
    <I d={box(22, 12, 56, 76, 4)} m="navy" />
    <I d={circ(50, 42, 12)} m="gold" r w={1.4} />
    <path d="M42 42h16M50 34v16" stroke="#3a2402" strokeWidth="1.6" />
    <Word y={70} text="PASSPORT" size={7} font="Cinzel" fill="url(#gk-gold)" w={0.1} weight="900" />
    <g opacity=".85" transform="rotate(-18 58 60)">
      <rect x="40" y="52" width="38" height="16" rx="2" fill="none" stroke="#d01a10" strokeWidth="2" />
      <text x="59" y="64" textAnchor="middle" fontFamily="Roboto Condensed" fontWeight="900" fontSize="9" fill="#d01a10">
        DENIED
      </text>
    </g>
  </g>
);

const Brick = () => (
  <g transform="rotate(-8 50 50)">
    <I d="M14 34l32-14 40 14v32L54 82 14 66z" m="paper" />
    <I d="M14 34l40 14 32-14M54 48v34" m="none" w={1.6} />
    <path d="M14 46l40 14 32-14M30 26l40 14v36" stroke="#a89060" strokeWidth="3.4" fill="none" opacity=".75" />
    <path d="M14 34l40 14 32-14" stroke={INK} strokeWidth="1.8" fill="none" />
    <path d="M24 56c4 2 8 2 12 4" stroke="#c01010" strokeWidth="1.6" />
    <Word x={70} y={62} text="X" size={14} font="Lilita One" fill="#c01010" w={2} rot={-20} />
  </g>
);

const CashRoll = () => (
  <g>
    <I d={ell(28, 50, 12, 24)} m="green" />
    <I d="M28 26h46c6 0 12 10 12 24s-6 24-12 24H28z" m="green" />
    <path d={ell(28, 50, 8, 18)} fill="url(#gk-green)" stroke={INK} strokeWidth="1.2" />
    <path d={ell(28, 50, 4, 9)} fill="none" stroke={INK} strokeWidth="1" />
    <I d={box(48, 26, 8, 48, 1)} m="red" w={1.4} />
    <L d="M62 30v40M70 30v40" w={0.8} o={0.4} />
    <Word x={78} y={54} text="$" size={14} font="Lilita One" fill="#cfe8c0" w={2} />
  </g>
);

const Glove = () => (
  <g transform="rotate(-10 50 50)">
    <I d="M30 92V56c-6-4-10-12-10-22 0-4 4-6 6-2l6 14V14c0-4 6-4 6 0v28h2V8c0-4 6-4 6 0v34h2V12c0-4 6-4 6 0v32h2V20c0-4 6-4 6 0v40c0 12-4 20-10 24v8z" m="#7ab8f0" />
    <H d="M38 16v26M48 12v28M58 16v26" o={0.6} />
    <I d={box(28, 86, 34, 8, 2)} m="#5a98d0" w={1.4} />
    <path d="M64 30c4 2 6 6 4 10" stroke="#c9e4ff" strokeWidth="2" fill="none" />
  </g>
);

const Stamp = () => (
  <g>
    <I d={ell(50, 24, 14, 6)} m="red" />
    <I d="M36 24c0 10 6 14 6 22h16c0-8 6-12 6-22z" m="red" />
    <I d={box(40, 46, 20, 10, 2)} m="darkwood" />
    <I d={box(20, 56, 60, 14, 2)} m="darkwood" />
    <I d={box(22, 70, 56, 8, 1)} m="rubber" w={1.6} />
    <path d="M26 86c8-3 40-3 48 0" stroke="#d01a10" strokeWidth="2.4" opacity=".7" />
  </g>
);

const Parcel = () => (
  <g>
    <I d="M16 34l34-14 34 14v40L50 88 16 74z" m="canvas" />
    <I d="M16 34l34 14 34-14M50 48v40" m="none" w={1.6} />
    <path d="M33 27l34 14v14" stroke="#8a6a3a" strokeWidth="5" fill="none" />
    <Word x={50} y={74} text="?" size={30} font="Lilita One" fill="#ffd23a" w={3.4} />
  </g>
);

const Badge = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="url(#gk-glowb)" opacity=".6" />
    <I d="M50 8l10 8 14-2 4 14 12 8-6 12 6 12-12 8-4 14-14-2-10 8-10-8-14 2-4-14-12-8 6-12-6-12 12-8 4-14 14 2z" m="gold" r />
    <I d={circ(50, 50, 20)} m="navy" r w={1.8} />
    <path d="M50 36l4 9h10l-8 6 3 10-9-6-9 6 3-10-8-6h10z" fill="url(#gk-gold)" stroke={INK} strokeWidth="1" />
    <Word y={80} text="CUSTOMS" size={7} font="Cinzel" fill="#3a2402" stroke="none" w={0} weight="900" />
  </g>
);

const contrabandcheck = machine("contrabandcheck", {
  tile: Scanner,
  plate: ({ word }) => <StencilPlate word={word} band="#2fd8f0" />,
  glow: "#5ae8ff",
  tones: { H1: "navy", H2: "teal", H3: "navy", H4: "teal", L1: "navy", L2: "teal", L3: "navy", L4: "teal", W: "navy", M: "teal", S: "navy" },
  art: { H1: Officer, H2: Smuggler, H3: Shepherd, H4: FalseCase, L1: Passport, L2: Brick, L3: CashRoll, L4: Glove, W: Stamp, M: Parcel, S: Badge },
});

export const GRIT_B = { lockdownyard, monsooncellblock, tunnelbreakout, coldcontract, contrabandcheck };
