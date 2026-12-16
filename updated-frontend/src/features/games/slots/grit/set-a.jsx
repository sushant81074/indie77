// Last Mile Row (medieval executions), Static Ward (asylum) and Riot Amp (punk): painted-ink
// symbols on each machine's own tiles. Our own drawings.
import { Bolt, Drip, H, I, INK, L, S, Spark, Splat, Word, box, circ, ell, smooth, sym } from "./kit";
import { Dungeon, Flyer, LabelPlate, ScrollPlate, SprayPlate, WardTiles, machine, makeCoin } from "./tiles";

// ======================================================================================
// LAST MILE ROW
// ======================================================================================

const Executioner = () => (
  <g>
    <I d={sym([[50, 60], [36, 62], [20, 70], [11, 84], [9, 100, 1]])} m="tan" />
    <L d="M34 78c6 6 12 7 16 6M66 78c-6 6-12 7-16 6M50 84v14M30 92c4-2 8-2 12 0M58 92c4-2 8-2 12 0" o={0.6} />
    <Splat x={62} y={86} s={0.5} seed={4} drips={2} />
    <I d={sym([[50, 4, 1], [43, 12], [35, 26], [31, 42], [29, 56], [30, 68], [38, 74], [50, 76]])} m="black" />
    <L d="M50 6v20M38 30c4 6 4 14 2 22M62 30c-4 6-4 14-2 22" c="#000" o={0.6} />
    <H d="M42 14c-4 8-6 16-7 26" o={0.35} />
    <path d={ell(40.5, 45, 6, 3.6)} fill="#000" />
    <path d={ell(59.5, 45, 6, 3.6)} fill="#000" />
    <g filter="url(#gk-glow)">
      <circle cx="41" cy="45" r="1.9" fill="#ffd23a" />
      <circle cx="59" cy="45" r="1.9" fill="#ffd23a" />
    </g>
    <L d="M33 40l14 3M67 40l-14 3" w={1.8} c="#000" />
  </g>
);

const PlagueDoctor = () => (
  <g>
    <I d={sym([[50, 58], [36, 60], [22, 70], [13, 86], [11, 100, 1]])} m="cloth" />
    <L d="M30 74l6 26M70 74l-6 26M50 66v34" o={0.5} />
    <I d={sym([[50, 28], [40, 29], [33, 36], [31, 47], [34, 57], [42, 62], [50, 63]])} m="leather" />
    <I d={sym([[50, 48], [45, 51], [43.5, 62], [46.5, 76], [50, 90, 1]])} m="leather" />
    <L d="M50 50v38M46 58l8 0M45.5 66h9M46.6 74h6.8" o={0.55} w={1.1} />
    {[40.5, 59.5].map((x) => (
      <g key={x}>
        <I d={circ(x, 45, 6.4)} m="brass" r w={1.8} />
        <path d={circ(x, 45, 4.4)} fill="url(#gkr-red)" stroke={INK} strokeWidth="1" />
        <circle cx={x - 1.5} cy={43.5} r="1.3" fill="#fff" opacity=".8" />
      </g>
    ))}
    <I d={ell(50, 29, 36, 7.5)} m="black" />
    <I d="M31 29V12q0-5 5-5h28q5 0 5 5v17z" m="black" />
    <I d={box(31, 22, 38, 5)} m="leather" w={1.6} />
    <H d="M36 11v10" o={0.3} />
  </g>
);

const Noose = () => (
  <g>
    <I d={box(4, 8, 92, 11, 2)} m="darkwood" />
    <L d="M10 12h22M44 15h18M70 11h20" o={0.45} w={1} />
    <I d="M44 19h12v4H44z" m="iron" w={1.4} />
    <I d={box(47.5, 22, 5, 26)} m="khaki" w={1.6} />
    <L d="M47.5 26l5 3M47.5 32l5 3M47.5 38l5 3M47.5 44l5 3" w={0.9} o={0.6} />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <I key={i} d={box(42.5, 46 + i * 4.2, 15, 4.6, 2.2)} m="khaki" w={1.5} />
    ))}
    <path d={ell(50, 82, 15, 13) + ell(50, 82, 10, 8.5)} fill="url(#gk-khaki)" fillRule="evenodd" stroke={INK} strokeWidth="2" />
    <L d="M37 76l4 2M36 84l4 1M40 92l3-2M60 92l-3-2M64 84l-4 1M63 76l-4 2" w={0.9} o={0.6} />
  </g>
);

const Sword = () => (
  <g transform="rotate(-36 50 50)">
    <I d="M50 0l6 9v59H44V9z" m="steel" />
    <L d="M50 10v54" o={0.5} w={1.2} />
    <H d="M46.5 12v50" o={0.55} />
    <path d="M44 9l6-9 6 9v22c-1.5 3-2.6-1-3.6 4-1-5-2.4 3-3.4-1-1 4-2.6 1-3.4-3-1 3-1.6 1-1.6-2z" fill="#9c0b08" stroke={INK} strokeWidth=".8" />
    <I d={box(28, 66, 44, 6.5, 2.6)} m="iron" />
    <I d={box(45.5, 72, 9, 19, 2)} m="leather" />
    <L d="M45.5 76l9 3M45.5 81l9 3M45.5 86l9 3" w={1} o={0.6} />
    <I d={circ(50, 95, 5.4)} m="brass" r />
  </g>
);

const Rat = () => (
  <g>
    <L d="M24 70c-14 2-20-8-14-18 4-6 2-12-4-14" w={5} />
    <L d="M24 70c-14 2-20-8-14-18 4-6 2-12-4-14" w={2.6} c="#d88a8a" />
    <I d={smooth([[20, 66], [26, 52], [42, 44], [60, 45], [72, 50], [86, 56], [95, 62, 1], [84, 68], [70, 72], [44, 75], [26, 74]])} m="fur" />
    <S d="M26 70c14 4 34 4 48-1l-4 5c-14 2-30 2-42-1z" o={0.35} />
    <I d={circ(73, 46, 6)} m="pink" r w={1.6} />
    <path d={circ(73, 46, 3)} fill="#5a1630" opacity=".6" />
    <g filter="url(#gk-glow)">
      <circle cx="82" cy="56" r="2.1" fill="#ff2a1a" />
    </g>
    <circle cx="95" cy="62" r="2" fill="#e88aa0" stroke={INK} strokeWidth=".8" />
    <path d="M88 65l2 4 2-4z" fill="#fff" stroke={INK} strokeWidth=".6" />
    <L d="M88 60l10-4M89 62l11 1M88 64l9 5" w={0.6} o={0.7} />
    <L d="M34 52c2 4 2 8 0 12M44 48c2 4 2 9 0 14M54 48c2 4 2 9 0 14" w={0.8} o={0.45} />
    <I d={ell(36, 76, 5, 2.4)} m="pink" w={1.2} />
    <I d={ell(66, 75, 5, 2.4)} m="pink" w={1.2} />
  </g>
);

const Shackles = () => (
  <g>
    {[
      [38, 38],
      [46, 31],
      [54, 31],
      [62, 38],
    ].map(([x, y], i) => (
      <path key={i} d={ell(x, y, 5.4, 3.4) + ell(x, y, 3, 1.4)} fillRule="evenodd" fill="url(#gk-iron)" stroke={INK} strokeWidth="1.6" transform={`rotate(${[-40, -12, 12, 40][i]} ${x} ${y})`} />
    ))}
    {[29, 71].map((x) => (
      <g key={x}>
        <path d={circ(x, 62, 17) + circ(x, 62, 11)} fillRule="evenodd" fill="url(#gkr-iron)" stroke={INK} strokeWidth="2.2" />
        <H d={`M${x - 12} 54a14 14 0 0 1 10-8`} o={0.5} />
        <I d={box(x - 4, 42, 8, 7, 1.5)} m="iron" w={1.5} />
        <circle cx={x} cy={45.5} r="1.3" fill={INK} />
        <circle cx={x + 7} cy={72} r="2.4" fill="#93441b" opacity=".7" />
        <circle cx={x - 9} cy={69} r="1.6" fill="#93441b" opacity=".6" />
      </g>
    ))}
  </g>
);

const BrandingIron = () => (
  <g transform="rotate(-32 50 50)">
    <circle cx="50" cy="17" r="20" fill="url(#gk-hot)" opacity=".85" />
    <I d={box(47.6, 24, 4.8, 40)} m="iron" w={1.6} />
    <I d={box(45, 60, 10, 34, 3.5)} m="wood" />
    <L d="M45 68h10M45 76h10M45 84h10" o={0.5} w={1} />
    <I d="M35 7h30v5H54v6h11v5H35v-5h11v-6H35z" m="#ff9a2a" w={1.8} />
    <path d="M37 8.6h26v1.8H37z" fill="#fff4b0" opacity=".9" />
    {[
      [28, 6],
      [70, 2],
      [74, 22],
      [24, 26],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="1.2" fill="#ffd25a" />
    ))}
  </g>
);

const Crow = () => (
  <g>
    <I d={box(6, 78, 88, 7, 3.5)} m="darkwood" />
    <L d="M18 81h14M50 82h20" o={0.5} w={1} />
    <L d="M50 70l-3 9M58 70l2 9M44 79h6M57 79h6" w={2.2} c="#3a3a3a" />
    <I d="M30 58L8 70l4 5 24-9z" m="black" />
    <I d={smooth([[28, 58], [40, 44], [58, 40], [70, 46], [76, 56], [70, 66], [52, 72], [36, 68]])} m="black" />
    <I d={smooth([[36, 56], [48, 48], [62, 50], [66, 60], [52, 66], [38, 64]])} m="black" w={1.6} />
    <L d="M42 60l10-2M46 63l12-3M50 66l10-3" c="#8a8f9a" w={0.9} o={0.6} />
    <I d={circ(70, 38, 10.5)} m="black" r />
    <I d="M78 35l16 4-16 5z" m="iron" w={1.6} />
    <circle cx="72" cy="36" r="2.4" fill="#ffcc22" stroke={INK} strokeWidth=".7" />
    <circle cx="72.4" cy="36" r="1" fill="#000" />
    <H d="M64 32c2-3 5-4 8-4" o={0.35} />
  </g>
);

const Zombie = () => (
  <g>
    <clipPath id="lmr-shirt">
      <path d={sym([[50, 72], [34, 74], [18, 82], [11, 100, 1]])} />
    </clipPath>
    <I d={sym([[50, 72], [34, 74], [18, 82], [11, 100, 1]])} m="white" />
    <g clipPath="url(#lmr-shirt)" fill="#15120e">
      {[78, 86, 94].map((y) => (
        <rect key={y} x="0" y={y} width="100" height="4" />
      ))}
    </g>
    <I d={box(42, 62, 16, 14, 3)} m="rot" />
    <I d={sym([[50, 10], [38, 12], [28, 20], [24, 34], [25, 50], [29, 62], [37, 71], [50, 75]])} m="rot" r />
    <path d="M30 20c6-8 16-11 24-10 8 0 14 4 17 9-4-2-6 0-8-2-3 3-6 0-9 2-3-2-6 1-9-1-4 3-7 0-9 3-2-1-4 0-6-1z" fill="#2a2618" stroke={INK} strokeWidth="1.2" />
    <S d="M28 46c4 4 6 10 6 16-4-4-6-10-6-16zM68 40c3 6 3 10 1 14-2-4-3-9-1-14z" o={0.3} />
    <path d={ell(39, 42, 7.5, 6.5)} fill="#160e06" />
    <path d={ell(61, 42, 7.5, 6.5)} fill="#160e06" />
    <g filter="url(#gk-glow)">
      <circle cx="39.5" cy="42.5" r="2.6" fill="#d8ff4a" />
      <circle cx="60.5" cy="42.5" r="2.6" fill="#d8ff4a" />
    </g>
    <L d="M30 33l16 3M70 33l-16 3" w={2.2} />
    <path d="M47 54l3-7 3 7z" fill="#160e06" />
    <path d={ell(50, 63, 10, 5.5)} fill="#2a0505" stroke={INK} strokeWidth="1.4" />
    <path d="M41.5 60.5h17v2.6h-17z" fill="#efe6c2" />
    <L d="M44.5 60.5v2.6M47.5 60.5v2.6M50.5 60.5v2.6M53.5 60.5v2.6M56 60.5v2.6" w={0.6} />
    <path d="M44 66h12v1.6H44z" fill="#d8cfa8" />
    <L d="M28 26l14 11" w={1.2} c="#3a0a06" />
    <L d="M31 27l-1 4M35 30l-1 4M39 33l-1 4" w={0.9} />
    <Drip x={44} y={67.6} w={10} seed={5} />
    <Splat x={68} y={58} s={0.32} seed={9} drips={1} />
  </g>
);

const SkullEmblem = () => (
  <g>
    <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m="bone" r />
    <path d={ell(39, 44, 7, 7.5)} fill="#160e06" />
    <path d={ell(61, 44, 7, 7.5)} fill="#160e06" />
    <path d="M46 60l4-8 4 8z" fill="#160e06" />
    <L d="M42 68v8M50 68v8M58 68v8" w={1.2} />
  </g>
);

const Reaper = () => (
  <g>
    <g transform="rotate(18 50 50)">
      <I d={box(74, 4, 4.4, 94, 2)} m="darkwood" />
      <I d="M78 6c-20-4-40 2-56 18 14-6 30-8 44-6 4 0 8-2 12-6z" m="steel" />
      <H d="M28 20c12-8 26-10 40-10" o={0.6} />
    </g>
    <I d={sym([[50, 8], [36, 12], [24, 26], [19, 46], [20, 70], [14, 98, 1]])} m="black" />
    <L d="M30 40c-2 18-2 36 2 56M70 40c2 18 2 36-2 56" c="#000" o={0.55} />
    <path d={ell(50, 46, 14, 17)} fill="#050505" />
    <I d={sym([[50, 34], [42, 35], [38, 42], [39, 51], [43, 57], [50, 59]])} m="bone" r w={1.6} />
    <path d={ell(45, 45, 2.8, 3)} fill="#160e06" />
    <path d={ell(55, 45, 2.8, 3)} fill="#160e06" />
    <g filter="url(#gk-glow)">
      <circle cx="45" cy="45" r="1.1" fill="#ff3a1a" />
      <circle cx="55" cy="45" r="1.1" fill="#ff3a1a" />
    </g>
    <L d="M47 55v3M50 55v3M53 55v3" w={0.7} />
    <I d={smooth([[34, 70], [42, 66], [46, 72], [40, 78]])} m="bone" w={1.4} />
  </g>
);

const lastmilerow = machine("lastmilerow", {
  tile: Dungeon,
  plate: ({ word }) => <ScrollPlate word={word} />,
  glow: "#ffb22a",
  tones: { H1: "blood", H2: "moss", H3: "rust", H4: "bruise", L1: "ash", L2: "sky", L3: "bile", L4: "pale", W: "moss" },
  art: { H1: Executioner, H2: PlagueDoctor, H3: Noose, H4: Sword, L1: Rat, L2: Shackles, L3: BrandingIron, L4: Crow, W: Zombie },
  coin: makeCoin({ metal: "steel", emblem: SkullEmblem, ink: "#1f2630" }),
  collector: [Reaper, "blood"],
});

// ======================================================================================
// STATIC WARD
// ======================================================================================

const Doctor = () => (
  <g>
    <I d={sym([[50, 68], [34, 70], [18, 78], [11, 100, 1]])} m="white" />
    <L d="M50 70l-10 30M50 70l10 30M36 72l8 14M64 72l-8 14" o={0.55} />
    <Splat x={32} y={88} s={0.42} seed={7} drips={2} />
    <I d={box(43, 58, 14, 14, 3)} m="pale" />
    <I d={ell(26, 42, 4, 7)} m="pale" w={1.6} />
    <I d={ell(74, 42, 4, 7)} m="pale" w={1.6} />
    <I d={sym([[50, 8], [38, 10], [29, 18], [26, 32], [27, 46], [31, 58], [40, 66], [50, 68]])} m="pale" r />
    <L d="M27 24c10-4 36-4 46 0" w={3} c="#2a2a2a" />
    <I d={circ(50, 19, 7.5)} m="steel" r w={1.6} />
    <circle cx="50" cy="19" r="2" fill={INK} />
    <L d="M31 32l12 3M69 32l-12 3" w={2} />
    {[40, 60].map((x) => (
      <g key={x}>
        <path d={circ(x, 40, 7)} fill="url(#gk-glass)" opacity=".55" stroke={INK} strokeWidth="1.8" />
        <circle cx={x + 0.5} cy={40.5} r="1.2" fill={INK} />
        <path d={`M${x - 4} 37a5 5 0 0 1 4-3`} stroke="#fff" strokeWidth="1.2" fill="none" />
      </g>
    ))}
    <L d="M47 40h6" w={1.4} />
    <I d={sym([[50, 47], [38, 48], [30, 51], [31, 60], [39, 67], [50, 69]])} m="#a8dcd3" w={1.8} />
    <L d="M33 54h34M33 58h34M35 62h30" w={0.8} o={0.5} />
    <L d="M30 52l-4-8M70 52l4-8" w={1} />
    <Splat x={58} y={58} s={0.26} seed={3} drips={1} />
    <Splat x={40} y={62} s={0.18} seed={8} drips={0} />
  </g>
);

const Patient = () => (
  <g>
    <I d={sym([[50, 66], [34, 68], [16, 78], [10, 100, 1]])} m="canvas" />
    <I d="M10 82h80v7H10z" m="leather" w={1.6} />
    <I d={box(44, 80.5, 12, 10, 1.6)} m="steel" w={1.4} />
    <I d={box(47, 83, 6, 5)} m="#3a3a3a" w={0.8} />
    <L d="M30 68l-6 30M70 68l6 30" o={0.5} />
    <I d={box(43, 56, 14, 14, 3)} m="pale" />
    <I d={sym([[50, 7], [39, 9], [31, 17], [28, 30], [29, 46], [33, 58], [41, 66], [50, 68]])} m="pale" r />
    <path d="M31 22c4-10 12-14 19-14s15 4 19 14c-6-4-12-6-19-6s-13 2-19 6z" fill="#3e382c" opacity=".55" />
    <L d="M56 14c6 2 10 8 10 14" w={1.4} c="#5a0a08" />
    <L d="M58 15l-2 3M61 17l-2 3M64 20l-3 2M65 24l-3 1" w={0.9} />
    {[40, 60].map((x) => (
      <g key={x}>
        <circle cx={x} cy={38} r="6.6" fill="#fffdf0" stroke={INK} strokeWidth="1.8" />
        <circle cx={x + (x < 50 ? 1.6 : -1.6)} cy={38.4} r="1.5" fill={INK} />
        <path d={`M${x - 6} 45c3 2 9 2 12 0`} stroke="#6a3a6a" strokeWidth="1.4" fill="none" opacity=".7" />
      </g>
    ))}
    <L d="M33 29l12 4M67 29l-12 4" w={1.6} />
    <path d="M33 54q17 16 34 0q-17 6-34 0z" fill="#fffdf0" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    <L d="M39 56.5v4M44 57.6v5M50 58v5.6M56 57.6v5M61 56.5v4" w={0.8} />
    <path d="M47 46l3-4 3 4" stroke={INK} strokeWidth="1.2" fill="none" />
    <path d="M60 8c1 6-1 10 0 16 1-6 3-10 0-16z" fill="#8c0c08" />
  </g>
);

const BoneSaw = () => (
  <g transform="rotate(-24 50 50)">
    <I d="M8 38h60v22H14l-6-4z" m="steel" />
    <path d={"M10 57" + "l2 5l2-5".repeat(14) + "V60H10z"} fill="url(#gk-steel)" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
    <H d="M14 42h50" o={0.6} />
    <path d="M18 58l2 5 2-5 2 5 2-5 2 5 2-5 2 5 2-5v-6c-4 2-6-1-8 1-3-2-5 1-8 0z" fill="#9c0b08" stroke={INK} strokeWidth=".7" />
    <I d={smooth([[66, 34], [92, 32], [96, 46], [92, 66], [80, 70], [66, 64]])} m="wood" />
    <path d={smooth([[74, 42], [86, 41], [88, 52], [84, 60], [74, 58]])} fill="#2a1406" stroke={INK} strokeWidth="1.4" />
    <circle cx="70" cy="42" r="1.6" fill="url(#gk-brass)" stroke={INK} strokeWidth=".6" />
    <circle cx="70" cy="56" r="1.6" fill="url(#gk-brass)" stroke={INK} strokeWidth=".6" />
    <Splat x={36} y={46} s={0.3} seed={12} drips={1} />
  </g>
);

const Doll = () => (
  <g>
    <I d="M24 80c6-6 14-8 26-8s20 2 26 8l4 18H20z" m="pink" />
    <path d="M24 80c4 4 8 4 12 0 4 4 8 4 12 0 4 4 8 4 12 0 4 4 8 4 12 0" stroke="#fff" strokeWidth="2.4" fill="none" />
    {[
      [22, 30],
      [18, 44],
      [22, 58],
      [78, 30],
      [82, 44],
      [78, 58],
      [32, 18],
      [50, 13],
      [68, 18],
    ].map(([x, y], i) => (
      <I key={i} d={circ(x, y, 8)} m="wood" r w={1.6} />
    ))}
    <I d={sym([[50, 16], [38, 18], [29, 28], [27, 42], [31, 56], [40, 66], [50, 69]])} m="white" r />
    <circle cx="36" cy="52" r="4.4" fill="#ff7a9a" opacity=".45" />
    <circle cx="64" cy="52" r="4.4" fill="#ff7a9a" opacity=".45" />
    <circle cx="40" cy="41" r="6" fill="#fff" stroke={INK} strokeWidth="1.6" />
    <circle cx="40" cy="41" r="4" fill="url(#gkr-blue)" />
    <circle cx="40" cy="41" r="1.6" fill={INK} />
    <circle cx="38.6" cy="39.6" r=".9" fill="#fff" />
    <L d="M34 35l-2-3M37 34l-1-3M41 34v-3M44 35l1-3" w={0.9} />
    <path d={ell(60, 41, 5.4, 6)} fill="#0e0806" stroke={INK} strokeWidth="1.4" />
    <path d="M58.6 46c-1 6 0 10 1 14 1-4 2-9 1-14z" fill="#8c0c08" />
    <path d="M45 58q5 3 10 0q-5 3-10 0zM45 58q2.5-2 5 0q2.5-2 5 0" fill="#c8122a" stroke={INK} strokeWidth=".9" />
    <L d="M54 18l4 10-5 7 6 6M66 50l6 4-2 6" w={0.9} />
    <H d="M36 22c4-3 9-4 14-4" o={0.6} />
  </g>
);

const Syringe = () => (
  <g transform="rotate(-38 50 50)">
    <I d={box(43, 4, 14, 4, 1.4)} m="steel" w={1.6} />
    <I d={box(48.4, 8, 3.2, 14)} m="steel" w={1.2} />
    <I d={box(36, 22, 28, 4, 1.4)} m="steel" w={1.6} />
    <path d={box(41, 26, 18, 44, 2)} fill="url(#gk-glass)" opacity=".65" stroke={INK} strokeWidth="2" />
    <path d={box(42.5, 42, 15, 26.5, 1)} fill="url(#gkv-slime)" opacity=".9" />
    <L d="M44 32h5M44 38h5M44 44h5M44 50h5M44 56h5M44 62h5" w={0.8} />
    <H d="M54 30v34" o={0.7} />
    <I d="M44 70h12l-3 6h-6z" m="steel" w={1.4} />
    <path d="M49.4 76h1.2l-.2 20h-.8z" fill="#c9d4dc" stroke={INK} strokeWidth=".6" />
    <path d="M50 92c-1 3-1 6 0 8 1-2 1-5 0-8z" fill="#9c0b08" />
  </g>
);

const PillCup = () => (
  <g>
    <I d="M24 40h52l-7 46H31z" m="white" />
    <L d="M30 42l4 42M38 42l2 44M46 42l1 44M54 42l-1 44M62 42l-2 44M70 42l-4 42" w={0.8} o={0.4} />
    <I d={ell(50, 40, 26, 5)} m="white" w={1.8} />
    <path d={ell(50, 40, 22, 3.4)} fill="#5a524a" opacity=".6" />
    {[
      [42, 34, "red", 0],
      [56, 32, "yellow", 30],
      [48, 28, "blue", -20],
      [62, 26, "pink", 10],
    ].map(([x, y, m, rot], i) => (
      <g key={i} transform={`rotate(${rot} ${x} ${y})`}>
        <I d={box(x - 7, y - 3.4, 14, 6.8, 3.4)} m="white" w={1.4} />
        <path d={`M${x} ${y - 3.4}h3.6a3.4 3.4 0 0 1 0 6.8H${x}z`} fill={`url(#gk-${m})`} stroke={INK} strokeWidth="1.2" />
      </g>
    ))}
    {[
      [20, 84, "white"],
      [80, 82, "pink"],
      [74, 92, "yellow"],
    ].map(([x, y, m], i) => (
      <I key={i} d={circ(x, y, 4.2)} m={m} r w={1.3} />
    ))}
  </g>
);

const Scalpel = () => (
  <g transform="rotate(40 50 50)">
    <I d={box(45, 44, 10, 50, 3)} m="steel" />
    <L d="M47 52h6M47 58h6M47 64h6M47 70h6M47 76h6M47 82h6" w={0.8} o={0.5} />
    <I d="M45 44V30c0-10 4-20 10-26 2 10 0 26 0 40z" m="steel" />
    <H d="M50 38c0-10 2-20 4-28" o={0.8} />
    <path d="M45 30c0-8 3-16 7-22-1 8-4 12-4 16 0 3-1 7-3 6z" fill="#a50f0c" stroke={INK} strokeWidth=".7" />
    <Splat x={32} y={78} s={0.38} seed={21} drips={0} />
  </g>
);

const Teddy = () => (
  <g>
    <I d={circ(28, 22, 9)} m="wood" r />
    <I d={circ(72, 22, 9)} m="wood" r />
    <circle cx="28" cy="22" r="4.4" fill="#d8b48a" />
    <I d={ell(50, 78, 24, 20)} m="wood" r />
    <I d={ell(50, 80, 12, 11)} m="#d8b48a" w={1.4} />
    <I d={ell(22, 74, 8, 12)} m="wood" w={1.8} />
    <path d="M70 66c8 2 14 8 14 14-4 2-8 0-10-4" fill="#f4f0e6" stroke={INK} strokeWidth="1.4" />
    <path d="M74 66c3 4 8 6 10 10M76 70c2 2 4 2 6 4" stroke="#c8c0b0" strokeWidth=".8" fill="none" />
    <I d={circ(50, 40, 22)} m="wood" r />
    <I d={ell(50, 50, 10, 8)} m="#d8b48a" w={1.4} />
    <path d={ell(50, 46, 4, 3)} fill={INK} />
    <L d="M50 49v4M46 54q4 3 8 0" w={1.2} />
    <I d={circ(41, 36, 4.4)} m="black" r w={1.2} />
    <L d="M39 34l4 4M43 34l-4 4" c="#888" w={0.8} />
    <L d="M56 32l8 8M64 32l-8 8" w={2.2} />
    <L d="M62 18l-6 10M60 21l3 2M58 24l3 2" w={1} />
    <L d="M44 70l-3 14M41 74l3 1M40 78l3 1" w={1} />
  </g>
);

const ShockBox = () => (
  <g>
    <Bolt x1={14} y1={40} x2={30} y2={6} seed={3} />
    <Bolt x1={86} y1={40} x2={72} y2={4} seed={8} />
    <I d={box(18, 44, 64, 46, 4)} m="khaki" />
    <I d={box(22, 48, 56, 18, 2)} m="#1c2a22" w={1.6} />
    <path d="M26 60l8-6 6 4 8-8 6 6 8-4 8 6" stroke="#5aff7a" strokeWidth="1.6" fill="none" filter="url(#gk-glow)" />
    {[32, 50, 68].map((x, i) => (
      <g key={x}>
        <I d={circ(x, 76, 6.4)} m="black" r w={1.6} />
        <L d={`M${x} 76l${[-3, 4, 1][i]} ${[-4, -2, -5][i]}`} c="#fff" w={1.4} />
      </g>
    ))}
    <circle cx="26" cy="86" r="1.6" fill="#ff3a2a" filter="url(#gk-glow)" />
    <circle cx="32" cy="86" r="1.6" fill="#ffd23a" />
    {[22, 78].map((x) => (
      <g key={x}>
        <L d={`M${x} 44c${x < 50 ? -10 : 10} -6 ${x < 50 ? -10 : 10} -14 ${x < 50 ? -6 : 6} -18`} w={2.4} c="#2a2a2a" />
        <I d={box(x - 7, 14, 14, 8, 3)} m="red" w={1.6} />
        <I d={box(x - 6, 22, 12, 3)} m="steel" w={1.2} />
      </g>
    ))}
  </g>
);

const BrainJar = () => (
  <g>
    <circle cx="50" cy="56" r="34" fill="url(#gk-glowg)" opacity=".7" />
    <I d={box(30, 12, 40, 10, 2)} m="iron" />
    <L d="M34 15v4M40 15v4M46 15v4M52 15v4M58 15v4M64 15v4" w={0.8} o={0.6} />
    <path d="M28 22h44c4 0 6 3 6 7v54c0 6-4 9-10 9H32c-6 0-10-3-10-9V29c0-4 2-7 6-7z" fill="url(#gkv-slime)" opacity=".45" stroke={INK} strokeWidth="2.2" />
    <I d={smooth([[34, 54], [36, 40], [46, 34], [56, 36], [66, 40], [68, 54], [62, 64], [50, 66], [38, 64]])} m="pink" r />
    <L d="M50 36v28M40 42c4 2 4 6 0 8M44 54c4-2 6 0 6 4M58 42c-4 2-4 6 0 8M56 54c-4-2-6 0-6 4M38 58c3-2 6-1 7 2M62 58c-3-2-6-1-7 2" w={1.1} c="#7a1440" />
    <L d="M46 66c0 6 2 12 4 18M54 66c0 6-2 12-4 18" w={2} c="#c84a7a" />
    {[
      [30, 76],
      [66, 30],
      [62, 80],
      [36, 32],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="1.6" fill="#f4ffd0" opacity=".7" />
    ))}
    <H d="M28 30v48" w={2.2} o={0.5} />
  </g>
);

const PillEmblem = () => (
  <g transform="rotate(-35 50 50)">
    <I d={box(20, 36, 60, 28, 14)} m="white" />
    <path d="M50 36h16a14 14 0 0 1 0 28H50z" fill="url(#gk-red)" stroke={INK} strokeWidth="2" />
    <H d="M28 42h40" o={0.7} w={2} />
  </g>
);

const staticward = machine("staticward", {
  tile: WardTiles,
  plate: ({ word }) => <LabelPlate word={word} />,
  glow: "#7dff8a",
  tones: { H1: "sick", H2: "pale", H3: "piss", H4: "sky", L1: "white", L2: "bile", L3: "sick", L4: "piss", W: "sky", S: "sick" },
  art: { H1: Doctor, H2: Patient, H3: BoneSaw, H4: Doll, L1: Syringe, L2: PillCup, L3: Scalpel, L4: Teddy, W: ShockBox, S: BrainJar },
  coin: makeCoin({ metal: "steel", emblem: PillEmblem, ink: "#1f2630" }),
});

// ======================================================================================
// RIOT AMP
// ======================================================================================

const PunkGirl = () => (
  <g>
    <I d={sym([[50, 70], [34, 72], [17, 80], [10, 100, 1]])} m="black" />
    <I d="M40 72l10 14 10-14z" m="white" w={1.6} />
    {[
      [22, 86],
      [30, 82],
      [70, 82],
      [78, 86],
    ].map(([x, y], i) => (
      <I key={i} d={`M${x - 2.4} ${y + 2}l2.4-5 2.4 5z`} m="steel" w={1} />
    ))}
    <I d={box(43, 60, 14, 14, 3)} m="flesh" />
    {[
      [26, 30, 10, 2],
      [30, 18, 20, 0],
      [42, 12, 36, -2],
      [56, 12, 64, 0],
      [68, 16, 82, 4],
      [74, 26, 92, 18],
    ].map(([x, y, tx, ty], i) => (
      <I key={i} d={`M${x - 6} ${y + 8}L${tx} ${ty}L${x + 8} ${y + 6}z`} m="pink" w={1.8} />
    ))}
    <I d={sym([[50, 14], [38, 16], [30, 24], [28, 38], [30, 52], [35, 62], [42, 68], [50, 70]])} m="flesh" r />
    <path d="M28 40c0-14 8-24 22-24s22 10 22 24c-4-8-6-12-10-12-2 4-8 6-14 2-4 4-10 2-12 0-4 2-6 4-8 10z" fill="url(#gk-pink)" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
    {[40, 60].map((x) => (
      <g key={x}>
        <path d={`M${x - 7} 42q7-6 14 0q-7 4-14 0z`} fill="#fff" stroke={INK} strokeWidth="1.6" />
        <circle cx={x} cy={41.5} r="2.2" fill="#2a8a4a" stroke={INK} strokeWidth=".7" />
        <path d={`M${x - 8} 42q8-9 16 0`} stroke={INK} strokeWidth="2.8" fill="none" />
        <path d={`M${x - 6} 45l-2 8M${x + 5} 45l1 7`} stroke="#1a1a1a" strokeWidth=".9" opacity=".7" />
      </g>
    ))}
    <L d="M33 35l13 2M67 35l-13 2" w={2.4} />
    <path d="M38 58q12-8 24 0q-12 3-24 0z" fill="#3a0a2a" stroke={INK} strokeWidth="1.6" />
    <path d="M42 58h16v1.6H42z" fill="#fff" />
    <circle cx="53.5" cy="51.5" r="1.8" fill="none" stroke="#c9d4dc" strokeWidth="1" />
    <I d="M28 46l-2 14 2.4 0 2-14z" m="steel" w={0.8} />
    <path d={circ(27, 61, 2)} fill="none" stroke="#c9d4dc" strokeWidth="1" />
  </g>
);

const Screamer = () => (
  <g>
    <I d={sym([[50, 72], [34, 74], [17, 82], [10, 100, 1]])} m="leather" />
    <I d={box(43, 62, 14, 14, 3)} m="flesh" />
    <I d={sym([[50, 18], [38, 20], [30, 28], [28, 42], [30, 56], [36, 66], [42, 72], [50, 74]])} m="flesh" r />
    {Array.from({ length: 7 }, (_, i) => (
      <I key={i} d={`M${41 + i * 3} 26L${36 + i * 4.6} ${2 + Math.abs(3 - i) * 2}L${44 + i * 3} 26z`} m="acid" w={1.6} />
    ))}
    <S d="M30 26c4-4 8-6 8-6v14l-8 4zM70 26c-4-4-8-6-8-6v14l8 4z" o={0.4} />
    <L d="M33 35l12 5M67 35l-12 5" w={2.6} />
    <path d="M36 42l8 2M64 42l-8 2" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    <path d={ell(50, 58, 10, 11)} fill="#3a0606" stroke={INK} strokeWidth="2" />
    <path d="M41 52h18v3H41z" fill="#fff" />
    <path d={ell(50, 64, 5, 3)} fill="#d84a5a" />
    <I d={box(46, 76, 8, 22, 2)} m="black" w={1.6} />
    <I d={ell(50, 76, 7, 8)} m="steel" r w={1.6} />
    <L d="M44 74h12M44 78h12M45 82h10" w={0.7} o={0.6} />
  </g>
);

const SmashedGuitar = () => (
  <g transform="rotate(-28 50 50)">
    <I d="M46 4h8v8h-8z" m="black" w={1.6} />
    <I d={box(46.5, 12, 7, 28)} m="wood" w={1.6} />
    <I d="M46.5 40l3-4 4 6-1.5 6z" m="wood" w={1.4} />
    <I d="M47 48l6-2 0 6-6 2z" m="wood" w={1.2} transform="rotate(16 50 50)" />
    <I d={smooth([[44, 52], [34, 50], [26, 60], [30, 72], [24, 84], [32, 96, 1], [62, 96, 1], [72, 84], [66, 72], [72, 60], [64, 50], [56, 52]])} m="red" />
    <path d="M58 54l6 8-6 4 8 10" stroke={INK} strokeWidth="1.6" fill="none" />
    <path d="M38 62l-6 4 4 6" stroke={INK} strokeWidth="1.2" fill="none" />
    <I d={box(40, 68, 20, 6, 1)} m="black" w={1.2} />
    <I d={box(40, 80, 20, 5, 1)} m="black" w={1.2} />
    <circle cx="62" cy="86" r="2" fill="url(#gkr-steel)" stroke={INK} strokeWidth=".7" />
    <circle cx="66" cy="80" r="2" fill="url(#gkr-steel)" stroke={INK} strokeWidth=".7" />
    <path d="M47 14c-4 18-10 26-20 30M50 14c2 20 2 28-2 34M53 14c8 14 14 22 26 22" stroke="#e6e6e6" strokeWidth=".7" fill="none" />
    <H d="M30 62c-2 6 0 10 0 10" o={0.5} />
    <Spark x={74} y={46} r={5} c="#fff7a0" />
  </g>
);

const Jacket = () => (
  <g>
    <I d="M30 14l-18 10-6 74h22l2-46z" m="black" />
    <I d="M70 14l18 10 6 74H72l-2-46z" m="black" />
    <I d="M30 14h40l4 84H26z" m="black" />
    <I d="M30 14l14 30-4 54h-6zM70 14L56 44l4 54h6z" m="black" w={1.6} />
    <L d="M50 44v54" w={1.4} c="#999" />
    <path d="M44 14l6 10 6-10" fill="url(#gk-red)" stroke={INK} strokeWidth="1.4" />
    {Array.from({ length: 6 }, (_, i) => [
      <I key={`a${i}`} d={`M${34 - i * 0.6} ${22 + i * 5}l2.2-3.6 2.2 3.6-2.2 3.6z`} m="steel" w={0.7} />,
      <I key={`b${i}`} d={`M${64 + i * 0.6} ${22 + i * 5}l2.2-3.6 2.2 3.6-2.2 3.6z`} m="steel" w={0.7} />,
    ])}
    <g transform="rotate(-10 30 70)">
      <I d={box(18, 62, 18, 14, 1)} m="acid" w={1.4} />
      <path d="M22 72l4-7 3 5 3-4" stroke={INK} strokeWidth="1.4" fill="none" />
    </g>
    <I d={circ(72, 72, 8)} m="white" w={1.4} />
    <path d="M67 68l10 8M77 68l-10 8" stroke="#d81e5a" strokeWidth="2" />
    <H d="M36 20c-2 10-2 20 0 28" o={0.25} />
  </g>
);

const SafetyPin = () => (
  <g transform="rotate(32 50 50)">
    {[
      ["M43 84V20", 0],
      ["M57 84V30l-6-14", 1],
    ].map(([d, i]) => (
      <g key={i}>
        <path d={d} fill="none" stroke={INK} strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke="url(#gk-steel)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ))}
    <path d={circ(50, 86, 8) + circ(50, 86, 4.4)} fillRule="evenodd" fill="url(#gkr-steel)" stroke={INK} strokeWidth="1.8" />
    <I d="M36 22V12q0-6 6-6h12q6 0 6 6v10q0 4-4 4H40q-4 0-4-4z" m="steel" />
    <path d="M40 22V12q0-2 2-2h12q2 0 2 2v10z" fill="#5a6672" opacity=".5" />
    <H d="M40 9h14" o={0.8} />
    <H d="M41 30v50" o={0.6} w={1.2} />
    <Splat x={64} y={14} s={0.28} seed={2} drips={1} />
  </g>
);

const BeerCan = () => (
  <g transform="rotate(-14 50 50)">
    <I d="M32 18h36l-2 10 4 12-6 10 6 12-4 12 2 10H32l2-10-4-12 6-12-6-10 4-12z" m="steel" />
    <path d="M33 30l5 10-5 10 5 12-4 12h32l-4-12 5-12-5-10 4-10z" fill="url(#gk-red)" stroke={INK} strokeWidth="1.4" />
    <Word y={60} text="BEER" size={10} font="Lilita One" fill="#fff" w={2.4} rot={-6} />
    <I d={ell(50, 18, 18, 4)} m="steel" w={1.6} />
    <path d={ell(55, 17.6, 4, 1.4)} fill={INK} />
    <L d="M38 36l6 4M58 66l6-4M42 76l8 2" w={1} c="#fff" o={0.6} />
    <path d="M60 14c4-4 6-8 4-12" stroke="#f2e6a8" strokeWidth="2" fill="none" opacity=".7" />
  </g>
);

const SprayCan = () => (
  <g transform="rotate(12 50 50)">
    <path d="M60 10c10-6 20-2 26 6-8-4-16-2-22 4z" fill="#ff2b8a" opacity=".55" filter="url(#gk-blur)" />
    <circle cx="74" cy="14" r="6" fill="#ff2b8a" opacity=".5" />
    <I d={box(43, 10, 12, 8, 2)} m="white" w={1.6} />
    <I d={box(52, 12, 6, 3)} m="steel" w={1} />
    <I d="M36 22c0-4 6-6 14-6s14 2 14 6v6H36z" m="steel" />
    <I d={box(34, 28, 32, 62, 4)} m="black" />
    <path d={box(34, 42, 32, 30)} fill="url(#gk-pink)" stroke={INK} strokeWidth="1.6" />
    <path d="M38 64l8-14 6 10 6-8 6 12" stroke={INK} strokeWidth="1.6" fill="none" />
    <H d="M38 32v52" o={0.45} w={2} />
    <path d="M40 90v5M58 90v7" stroke="#ff2b8a" strokeWidth="2" strokeLinecap="round" />
  </g>
);

const Boot = () => (
  <g>
    <I d={smooth([[24, 6, 1], [58, 6, 1], [58, 50], [68, 56], [86, 62], [96, 72], [94, 84, 1], [18, 84, 1], [18, 62], [22, 40]])} m="black" />
    <path d="M58 50c10 6 26 10 36 22" fill="none" stroke={INK} strokeWidth="1.4" />
    <I d={smooth([[74, 62], [88, 64], [96, 74], [94, 84, 1], [74, 84, 1]])} m="black" w={1.8} />
    <H d="M80 66c6 0 10 3 12 6" o={0.4} />
    <I d={box(12, 82, 88, 12, 4)} m="rubber" w={2} />
    <path d="M14 88h84" stroke="#f2c614" strokeWidth="1.8" strokeDasharray="3 2" />
    <I d="M46 8h12v42H46z" m="#3a3a3a" w={1.4} />
    {[12, 20, 28, 36, 44].map((y) => (
      <g key={y}>
        <path d={`M44 ${y}l16 4M44 ${y + 4}l16 -4`} stroke="#e8e8e8" strokeWidth="1.3" />
        <circle cx="44" cy={y + 2} r="1.6" fill="url(#gk-brass)" stroke={INK} strokeWidth=".6" />
        <circle cx="60" cy={y + 2} r="1.6" fill="url(#gk-brass)" stroke={INK} strokeWidth=".6" />
      </g>
    ))}
    <path d="M24 6h34v5H24z" fill="#2a2a2a" stroke={INK} strokeWidth="1.2" />
    <H d="M27 14v52" o={0.3} w={2.4} />
  </g>
);

const MohawkSkull = () => (
  <g>
    {Array.from({ length: 7 }, (_, i) => (
      <I key={i} d={`M${38 + i * 4} 26L${32 + i * 6} ${2 + Math.abs(3 - i) * 2.4}L${42 + i * 4} 26z`} m="pink" w={1.8} />
    ))}
    <I d={sym([[50, 18], [34, 20], [24, 32], [22, 48], [27, 62], [34, 68], [35, 82], [50, 84]])} m="bone" r />
    <path d={ell(39, 48, 8, 9)} fill="#120a06" />
    <path d={ell(61, 48, 8, 9)} fill="#120a06" />
    <g filter="url(#gk-glow)">
      <circle cx="39" cy="49" r="2.6" fill="#ff2b8a" />
      <circle cx="61" cy="49" r="2.6" fill="#ff2b8a" />
    </g>
    <path d="M45 66l5-9 5 9z" fill="#120a06" />
    <path d="M36 72h28v12H36z" fill="#120a06" />
    {[38, 43, 48, 53, 58].map((x) => (
      <I key={x} d={box(x, 72, 4.4, 5.4, 1)} m="bone" w={0.9} />
    ))}
    {[38, 43, 48, 53, 58].map((x) => (
      <I key={x} d={box(x, 78.6, 4.4, 5.4, 1)} m="bone" w={0.9} />
    ))}
    <L d="M62 22l-4 10 6 6-4 8" w={1.2} />
    <I d="M22 50l-6 2 2 3 6-2z" m="steel" w={0.8} />
    <path d={circ(68, 30, 2.4)} fill="none" stroke="#c9d4dc" strokeWidth="1.2" />
  </g>
);

const AmpStack = () => (
  <g>
    <I d={box(16, 8, 68, 22, 3)} m="black" />
    <I d={box(20, 12, 60, 8, 1)} m="#d8c08a" w={1.2} />
    <Word x={50} y={18.6} text="RIOT" size={7} font="Lilita One" fill="#140c07" stroke="#d8c08a" w={0.1} />
    {[26, 34, 42, 58, 66, 74].map((x) => (
      <I key={x} d={circ(x, 25, 2)} m="steel" r w={0.8} />
    ))}
    <I d={box(14, 32, 72, 62, 3)} m="black" />
    <path d={box(18, 36, 64, 54, 2)} fill="url(#gk-hatch)" opacity=".5" stroke={INK} strokeWidth="1.2" />
    {[
      [34, 52],
      [66, 52],
      [34, 76],
      [66, 76],
    ].map(([x, y]) => (
      <g key={x + "-" + y}>
        <I d={circ(x, y, 10)} m="black" r w={1.6} />
        <path d={circ(x, y, 4)} fill="url(#gkr-iron)" stroke={INK} strokeWidth="1" />
      </g>
    ))}
    <L d="M22 36l10 20M78 90l-12-18" w={1.6} c="#7a7a7a" />
  </g>
);

const Vinyl = () => (
  <g>
    <I d={circ(50, 50, 42)} m="black" r />
    {[36, 32, 28, 24, 20].map((r) => (
      <path key={r} d={circ(50, 50, r)} fill="none" stroke="#5a5a64" strokeWidth=".7" />
    ))}
    <I d={circ(50, 50, 14)} m="pink" r w={1.6} />
    <path d="M46 42l8 0-6 8 6 0-10 10 2-8-4 0z" fill="#140c07" />
    <circle cx="50" cy="50" r="1.8" fill="#0c0c0c" />
    <path d="M50 8l4 16-6 6 8 10-4 6" stroke="#0c0c0c" strokeWidth="2" fill="none" />
    <path d="M30 22a34 34 0 0 1 22-10" stroke="#fff" strokeWidth="2.2" fill="none" opacity=".4" strokeLinecap="round" />
  </g>
);

const riotamp = machine("riotamp", {
  tile: Flyer,
  plate: ({ word }) => <SprayPlate word={word} />,
  glow: "#ff3a9a",
  tones: { H1: "pink", H2: "acid", H3: "white", H4: "cyan", L1: "white", L2: "orange", L3: "acid", L4: "pink", W: "acid", M: "white", S: "cyan" },
  art: { H1: PunkGirl, H2: Screamer, H3: SmashedGuitar, H4: Jacket, L1: SafetyPin, L2: BeerCan, L3: SprayCan, L4: Boot, W: MohawkSkull, M: AmpStack, S: Vinyl },
});

export const GRIT_A = { lastmilerow, staticward, riotamp };

