// Hollow Manor (haunted house), Grave Shift (gravedigger), Catacomb Keys (crypt relics),
// Oddity Show (freak show) and Heartbreak Havoc (unhinged ex). Our own painted-ink drawings.
import { Drip, H, I, INK, L, S, Spark, Splat, Word, box, circ, ell, smooth, sym } from "./kit";
import { Body, Ears, Eyes, Head, Mouth, Neck, Nose, Scar, Shade, Sweat } from "./people";
import { machine } from "./tiles";
import { Damask, Headstone, MarqueePlate, Ossuary, Polaroid, RansomPlate, Sideshow, StonePlate } from "./tiles-2";

const Candle = ({ x, y, h = 20, w = 7, m = "wax" }) => (
  <g>
    <I d={box(x - w / 2, y, w, h, 1)} m={m} w={1.4} />
    <path d={`M${x - w / 2 + 1} ${y + 1}c0 4 1 6 0 9`} stroke="#fff" strokeWidth="1" opacity=".5" fill="none" />
    <path d={`M${x} ${y}v-3`} stroke={INK} strokeWidth="1" />
    <path d={`M${x} ${y - 12}c3 3 4 6 3 8s-5 2-6 0 0-5 3-8z`} fill="url(#gk-hot)" stroke="#7a2a00" strokeWidth=".7" />
  </g>
);
const SkullHead = ({ m = "bone", eyes = "#160e06" }) => (
  <g>
    <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m={m} r />
    <path d={ell(39, 44, 7, 7.5)} fill={eyes} />
    <path d={ell(61, 44, 7, 7.5)} fill={eyes} />
    <path d="M46 60l4-8 4 8z" fill="#160e06" />
    <L d="M42 68v8M50 68v8M58 68v8" w={1.2} />
  </g>
);

// ======================================================================================
// HOLLOW MANOR
// ======================================================================================

const Lady = () => (
  <g>
    <Body m="black" />
    <I d="M36 66h28l-2 12H38z" m="white" w={1.4} />
    <path d="M38 70c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0" stroke="#bbb" strokeWidth="1" fill="none" />
    <I d={circ(50, 82, 4)} m="red" r w={1.2} />
    <Neck m="pale" y={56} h={12} w={12} />
    <I d={sym([[50, 2], [40, 3], [32, 8], [30, 16], [36, 18]])} m="black" />
    <Head m="pale" hw={21} />
    <path d="M29 38c0-16 10-24 21-24s21 8 21 24c-4-8-10-12-14-12-4 4-10 4-14 0-4 0-10 4-14 12z" fill="url(#gk-black)" stroke={INK} strokeWidth="1.6" />
    <Eyes y={42} kind="glow" glow="#fff" />
    <path d="M37 46c-1 6 0 12 1 16 1-4 1-10 0-16zM63 46c-1 6 0 12 1 16 1-4 1-10 0-16z" fill="#8c0c08" />
    <Nose y={52} />
    <path d="M42 60q8 3 16 0q-8 4-16 0z" fill="#5a0a2a" stroke={INK} strokeWidth="1.2" />
    <S d="M30 40c0 12 4 22 10 26-6-4-10-14-10-26z" o={0.25} />
  </g>
);

const Butler = () => (
  <g>
    <Body m="black" />
    <path d="M40 70l10 26 10-26" fill="url(#gk-white)" stroke={INK} strokeWidth="1.4" />
    <path d="M42 72l8 4 8-4-8 6z" fill="url(#gk-black)" stroke={INK} strokeWidth="1.2" />
    <Neck m="pale" />
    <Ears m="pale" />
    <Head m="pale" hw={21} jaw={0.9} />
    <path d="M30 32c0-14 8-20 20-20s20 6 20 20c-2-8-10-10-20-10s-18 2-20 10z" fill="#2a2a2e" stroke={INK} strokeWidth="1.4" />
    <path d={ell(40, 42, 7, 6)} fill="#3a3448" opacity=".55" />
    <path d={ell(60, 42, 7, 6)} fill="#3a3448" opacity=".55" />
    <Eyes y={42} kind="narrow" iris="#6a6a7a" />
    <Nose y={52} />
    <Mouth y={60} kind="flat" />
    <S d="M34 50c2 6 6 12 10 14l-2 2c-4-4-8-10-8-16z" o={0.25} />
    <Scar d="M38 26l-4 10" />
  </g>
);

const Candelabra = () => (
  <g>
    <I d="M48 36h4v40h-4z" m="brass" w={1.4} />
    <I d="M24 52c0 10 12 14 26 14s26-4 26-14h-4c0 6-10 10-22 10s-22-4-22-10z" m="brass" />
    <I d={smooth([[36, 76], [64, 76], [70, 92, 1], [30, 92, 1]])} m="brass" />
    <Candle x={26} y={34} h={18} />
    <Candle x={74} y={34} h={18} />
    <Candle x={50} y={22} h={16} />
    <path d="M23 36c-1 4 0 8-1 12M77 38c1 4 0 6 1 10" stroke="#efe0a8" strokeWidth="2" fill="none" />
    <path d="M42 80c4-2 12-2 16 0" stroke="#fff" strokeWidth="1" opacity=".5" fill="none" />
  </g>
);

const Mirror = () => (
  <g transform="rotate(-14 50 50)">
    <I d={box(45, 62, 10, 32, 3)} m="gold" />
    <I d={ell(50, 36, 26, 30)} m="gold" r />
    <path d={ell(50, 36, 20, 24)} fill="url(#gk-glass)" stroke={INK} strokeWidth="1.6" />
    <path d="M50 14l-4 14 8 6-6 10 4 14M50 34l12-6M48 40l-12 4" stroke={INK} strokeWidth="1.2" fill="none" />
    <path d="M38 24c-4 6-4 14-2 20" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
    <path d="M44 40c4-6 12-6 14 0-2 6-12 8-14 0z" fill="#8c0c08" opacity=".7" />
    <Drip x={44} y={46} w={14} seed={8} />
  </g>
);

const SkeletonKey = () => (
  <g transform="rotate(-40 50 50)">
    <path d={circ(50, 22, 14) + circ(50, 22, 7)} fillRule="evenodd" fill="url(#gkr-iron)" stroke={INK} strokeWidth="2" />
    <path d={circ(50, 22, 4)} fill="url(#gkr-iron)" stroke={INK} strokeWidth="1" />
    <I d={box(47, 34, 6, 54, 2)} m="iron" />
    <I d="M53 72h12v6h-6v6h6v6H53z" m="iron" w={1.6} />
    <H d="M38 16a12 12 0 0 1 8-6" o={0.6} />
    <circle cx="54" cy="56" r="2" fill="#93441b" opacity=".7" />
  </g>
);

const PocketWatch = () => (
  <g>
    <path d="M50 4c-8 0-8 10 0 10s8-10 0-10z" fill="none" stroke={INK} strokeWidth="3.4" />
    <path d="M50 4c-8 0-8 10 0 10s8-10 0-10z" fill="none" stroke="url(#gk-gold)" strokeWidth="1.8" />
    <I d={box(46, 12, 8, 8, 2)} m="gold" w={1.4} />
    <I d={circ(50, 56, 36)} m="gold" r />
    <path d={circ(50, 56, 29)} fill="url(#gk-paper)" stroke={INK} strokeWidth="1.6" />
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return <path key={i} d={`M${50 + Math.cos(a) * 24} ${56 + Math.sin(a) * 24}L${50 + Math.cos(a) * 27} ${56 + Math.sin(a) * 27}`} stroke={INK} strokeWidth="1.6" />;
    })}
    <path d="M50 56L50 36M50 56l14 6" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    <path d="M30 40l10 10 2 14 14 6 12 12" stroke={INK} strokeWidth="1.1" fill="none" />
    <path d="M28 46a24 24 0 0 1 14-16" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
  </g>
);

const Rose = () => (
  <g transform="rotate(-20 50 50)">
    <path d="M50 46c0 16-2 30 0 48" stroke={INK} strokeWidth="5" fill="none" />
    <path d="M50 46c0 16-2 30 0 48" stroke="url(#gk-olive)" strokeWidth="2.6" fill="none" />
    <I d="M50 66c-10-4-18-2-22 4 8 2 14 2 22-4z" m="olive" w={1.4} />
    <I d="M50 78c10-6 18-4 20 0-6 4-12 4-20 0z" m="olive" w={1.4} />
    <I d={smooth([[50, 46], [36, 42], [30, 28], [36, 14], [50, 10], [64, 14], [70, 28], [64, 42]])} m="#5a0a2a" r />
    <path d="M50 18c-8 2-10 10-6 14 4 4 12 2 12-4s-4-6-6-4" stroke={INK} strokeWidth="1.4" fill="none" />
    <path d="M36 30c4 6 12 8 20 6M40 40c6 2 14 0 18-4" stroke={INK} strokeWidth="1.2" fill="none" />
    <path d="M30 34l-6 4 4 2M70 30l6 4-4 2" fill="#3a0618" stroke={INK} strokeWidth="1" />
    <path d="M54 14l4 8" stroke="#000" strokeWidth="1" opacity=".5" />
  </g>
);

const Poison = () => (
  <g>
    <I d={box(42, 8, 16, 10, 2)} m="darkwood" w={1.6} />
    <I d="M44 18h12v10c12 4 20 14 20 28 0 18-12 32-26 32S24 74 24 56c0-14 8-24 20-28z" m="purple" o={0.95} />
    <path d="M28 60c0 14 10 24 22 24s22-10 22-24c-8 4-14 4-22 2s-14-4-22-2z" fill="#3aff6a" opacity=".45" />
    <I d={box(32, 46, 36, 22, 2)} m="paper" w={1.4} />
    <g transform="translate(50 57) scale(.18) translate(-50 -48)">
      <SkullHead />
    </g>
    <path d="M30 34c-4 8-4 18-2 26" stroke="#fff" strokeWidth="2.4" opacity=".55" fill="none" />
  </g>
);

const Ghost = () => (
  <g>
    <circle cx="50" cy="44" r="40" fill="url(#gk-glowb)" opacity=".55" />
    <path d={smooth([[50, 8], [70, 14], [80, 34], [80, 60], [88, 86, 1], [74, 78], [66, 90, 1], [58, 78], [50, 92, 1], [42, 78], [34, 90, 1], [26, 78], [12, 86, 1], [20, 60], [20, 34], [30, 14]])} fill="url(#gkr-ice)" stroke={INK} strokeWidth="2.2" opacity=".93" />
    <path d={ell(39, 40, 7, 9)} fill="#0a0e1a" />
    <path d={ell(61, 40, 7, 9)} fill="#0a0e1a" />
    <circle cx="40" cy="41" r="2" fill="#8af0ff" filter="url(#gk-glow)" />
    <circle cx="60" cy="41" r="2" fill="#8af0ff" filter="url(#gk-glow)" />
    <path d={ell(50, 62, 8, 11)} fill="#0a0e1a" />
    <path d="M14 56c-6 2-8 8-6 14M86 56c6 2 8 8 6 14" stroke={INK} strokeWidth="2" fill="none" />
    {[
      [12, 70],
      [88, 70],
    ].map(([x, y], i) => (
      <g key={i}>
        {[0, 1, 2].map((k) => (
          <path key={k} d={ell(x + (i ? 1 : -1) * k * 2, y + 6 + k * 6, 3, 4) + ell(x + (i ? 1 : -1) * k * 2, y + 6 + k * 6, 1.4, 2.2)} fillRule="evenodd" fill="url(#gk-iron)" stroke={INK} strokeWidth="1" />
        ))}
      </g>
    ))}
  </g>
);

const LockedChest = () => (
  <g>
    <I d="M14 44c0-14 16-24 36-24s36 10 36 24z" m="darkwood" />
    <I d={box(14, 44, 72, 42, 3)} m="darkwood" />
    <path d="M14 44h72M30 22v64M70 22v64" stroke="url(#gk-iron)" strokeWidth="5" />
    <path d="M14 44h72M30 22v64M70 22v64" stroke={INK} strokeWidth="1" fill="none" opacity=".6" />
    <I d={box(42, 40, 16, 18, 2)} m="gold" w={1.6} />
    <Word y={56} text="?" size={16} font="Lilita One" fill="#3a1a02" stroke="#fff4b0" w={1} />
    <circle cx="50" cy="66" r="10" fill="url(#gk-glowb)" opacity=".5" />
  </g>
);

const Ouija = () => (
  <g transform="rotate(-6 50 50)">
    <I d={box(8, 18, 84, 64, 6)} m="wood" />
    <path d={box(12, 22, 76, 56, 4)} fill="none" stroke="#3a1a04" strokeWidth="1" />
    <text x="50" y="40" textAnchor="middle" fontFamily="Cinzel" fontWeight="900" fontSize="9" fill="#2a1204" letterSpacing="1.5">
      ABCDEFGHI
    </text>
    <text x="50" y="52" textAnchor="middle" fontFamily="Cinzel" fontWeight="900" fontSize="9" fill="#2a1204" letterSpacing="1.5">
      JKLMNOPQR
    </text>
    <text x="22" y="30" fontFamily="Cinzel" fontWeight="900" fontSize="7" fill="#2a1204">
      YES
    </text>
    <text x="66" y="30" fontFamily="Cinzel" fontWeight="900" fontSize="7" fill="#2a1204">
      NO
    </text>
    <circle cx="20" cy="28" r="3" fill="#2a1204" />
    <path d="M78 26a3 3 0 1 0 0 4" stroke="#2a1204" strokeWidth="1.4" fill="none" />
    <g transform="rotate(18 56 62)">
      <I d="M56 48c10 0 16 8 16 16s-8 12-16 12-16-4-16-12 6-16 16-16z" m="bone" />
      <path d={circ(56, 62, 5)} fill="url(#gk-glass)" stroke={INK} strokeWidth="1.4" />
    </g>
  </g>
);

const hollowmanor = machine("hollowmanor", {
  tile: Damask,
  plate: ({ word }) => <StonePlate word={word} ink="#e8dcff" band="#1a0a2a" />,
  glow: "#c8a0ff",
  tones: { H1: "violet", H2: "plum", H3: "teal", H4: "violet", L1: "plum", L2: "teal", L3: "violet", L4: "plum", W: "navy", M: "plum", S: "violet" },
  art: { H1: Lady, H2: Butler, H3: Candelabra, H4: Mirror, L1: SkeletonKey, L2: PocketWatch, L3: Rose, L4: Poison, W: Ghost, M: LockedChest, S: Ouija },
});

// ======================================================================================
// GRAVE SHIFT
// ======================================================================================

const Undertaker = () => (
  <g>
    <Body m="black" />
    <path d="M42 72l8 20 8-20" fill="url(#gk-white)" stroke={INK} strokeWidth="1.4" />
    <path d="M46 74h8l-4 8z" fill="url(#gk-black)" />
    <Neck m="pale" y={58} h={14} w={12} />
    <Ears m="pale" />
    <Head m="pale" y0={20} y1={72} hw={20} jaw={0.86} />
    <I d="M30 26V4h40v22z" m="black" />
    <I d="M18 26h64c0 4-4 6-8 6H26c-4 0-8-2-8-6z" m="black" w={1.8} />
    <path d="M30 20h40v4H30z" fill="url(#gk-red)" opacity=".6" />
    <path d="M30 40c2 8 2 16 2 24M70 40c-2 8-2 16-2 24" stroke="#2a2a2a" strokeWidth="5" opacity=".8" />
    <path d={ell(41, 46, 6, 5)} fill="#2a2a3a" opacity=".5" />
    <path d={ell(59, 46, 6, 5)} fill="#2a2a3a" opacity=".5" />
    <Eyes y={46} dx={9} kind="narrow" iris="#3a3a4a" />
    <Nose y={56} />
    <Mouth y={64} kind="grin" w={9} />
    <S d="M32 54c2 6 6 10 10 12-6 0-10-6-10-12zM68 54c-2 6-6 10-10 12 6 0 10-6 10-12z" o={0.3} />
  </g>
);

const RisingHand = () => (
  <g>
    <I d="M6 80c10-8 22-10 32-6 8-6 22-6 30 0 10-4 20-2 26 6v16H6z" m="mud" />
    {[
      [20, 84],
      [44, 88],
      [70, 86],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2.4" fill="url(#gkr-mud)" stroke={INK} strokeWidth=".8" />
    ))}
    <I d="M40 80V56c-4-2-8-8-8-14l2-14c0-3 5-3 5 0l1 12 2-24c0-3 5-3 5 0v22l2-26c0-3 5-3 5 0v26l2-22c0-3 5-3 5 0v26l4-8c2-3 6-1 5 2l-6 16c-2 8-6 12-10 14v24z" m="rot" />
    <path d="M44 62c4 2 8 2 12 0M46 70l8 0" stroke={INK} strokeWidth="1" opacity=".5" />
    <path d="M42 30l2 0M50 28h2M58 30h2" stroke="#3a3416" strokeWidth="2" />
    <Splat x={56} y={58} s={0.22} seed={51} drips={1} c="#4a3a10" />
    <path d="M36 80l-6 10M62 80l6 10" stroke={INK} strokeWidth="1.4" />
  </g>
);

const OpenCoffin = () => (
  <g>
    <I d="M36 4h28l16 22-8 70H28l-8-70z" m="darkwood" />
    <path d="M39 9h22l12 17-6 64H33l-6-64z" fill="#5a0a14" stroke={INK} strokeWidth="1.4" />
    <path d="M39 9h22l12 17-6 64H33l-6-64z" fill="url(#gk-hatch)" opacity=".15" />
    <g transform="translate(50 30) scale(.32) translate(-50 -45)">
      <SkullHead />
    </g>
    <path d="M50 46v34M40 52h20M42 58h16M42 64h16M44 70h12" stroke="url(#gk-bone)" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M50 46v34" stroke={INK} strokeWidth="1" />
    <path d="M40 76l-6 10M60 76l6 10" stroke="url(#gk-bone)" strokeWidth="3" strokeLinecap="round" />
  </g>
);

const GraveLantern = () => (
  <g>
    <circle cx="50" cy="56" r="34" fill="url(#gk-hot)" opacity=".4" />
    <path d={circ(50, 12, 7) + circ(50, 12, 4)} fillRule="evenodd" fill="url(#gk-iron)" stroke={INK} strokeWidth="1.4" />
    <I d="M34 26h32l-4-8H38z" m="iron" />
    <I d="M30 26h40v6H30z" m="iron" w={1.6} />
    <path d="M34 32h32l-2 46H36z" fill="url(#gk-glass)" opacity=".5" stroke={INK} strokeWidth="2" />
    <path d="M50 44c6 6 8 12 6 18s-12 6-12 0 0-12 6-18z" fill="url(#gk-hot)" />
    <path d="M34 32l2 46M66 32l-2 46M50 32v46" stroke="url(#gk-iron)" strokeWidth="2.4" />
    <I d="M30 78h40v8H30z" m="iron" w={1.6} />
    <I d="M34 86h32l-4 8H38z" m="iron" w={1.6} />
  </g>
);

const Shovel = () => (
  <g transform="rotate(-30 50 50)">
    <I d="M42 6h16v6h-4v4h-8v-4h-4z" m="wood" w={1.6} />
    <I d={box(47, 14, 6, 50, 2)} m="wood" />
    <I d="M38 64h24v14c0 8-6 16-12 18-6-2-12-10-12-18z" m="iron" />
    <path d="M40 80c2 6 6 10 10 12 4-2 8-6 10-12" fill="#5a3a1a" opacity=".7" />
    <H d="M42 68v10" o={0.5} />
  </g>
);

const GnawedBone = () => (
  <g transform="rotate(-35 50 50)">
    <I d="M44 22h12v56H44z" m="bone" />
    <I d="M44 22c-4-6-10-8-14-4s-2 10 4 10c-4 4-2 10 4 10 4 0 6-4 6-6zM56 22c4-6 10-8 14-4s2 10-4 10c4 4 2 10-4 10-4 0-6-4-6-6z" m="bone" />
    <I d="M44 78c-4 6-10 8-14 4s-2-10 4-10c-4-4-2-10 4-10 4 0 6 4 6 6zM56 78c4 6 10 8 14 4s2-10-4-10c4-4 2-10-4-10-4 0-6 4-6 6z" m="bone" />
    <path d="M56 44l-3 3 3 3M44 54l3 3-3 3" stroke={INK} strokeWidth="1.2" fill="none" />
    <path d="M60 60c4 0 6 2 6 4" stroke="#e8e0b0" strokeWidth="3" fill="none" />
    <path d="M58 58c3 2 6 2 8 0" stroke="#c8a8a0" strokeWidth="1.6" fill="none" />
  </g>
);

const ToeTag = () => (
  <g>
    <I d="M30 50c-6-8-6-18 2-24 6-4 14-2 18 4l8 16c4 8 4 16-2 22l-12 12c-6 4-14 2-16-4-2-6 2-10 2-14z" m="pale" />
    <path d="M30 34c2-2 6-2 8 0M28 42c2-2 6-2 8 0" stroke={INK} strokeWidth="1" opacity=".5" />
    <L d="M44 34c8-8 18-12 26-10" w={1.6} />
    <g transform="rotate(14 72 42)">
      <I d="M60 26h28v36H60l-6-18z" m="cream" />
      <circle cx="62" cy="44" r="2" fill="none" stroke={INK} strokeWidth="1" />
      <path d="M66 34h16M66 40h18M66 46h12M66 52h16" stroke="#3a3a6a" strokeWidth="1.2" />
    </g>
  </g>
);

const Jar = () => (
  <g>
    <I d={box(30, 12, 40, 10, 2)} m="steel" />
    <path d="M28 22h44c4 0 6 3 6 7v56c0 4-3 7-7 7H29c-4 0-7-3-7-7V29c0-4 2-7 6-7z" fill="url(#gkv-piss)" opacity=".7" stroke={INK} strokeWidth="2.2" />
    <I d={smooth([[40, 50], [46, 40], [56, 42], [62, 52], [58, 64], [48, 66], [40, 60]])} m="pale" r w={1.6} />
    <circle cx="48" cy="50" r="5" fill="#fff" stroke={INK} strokeWidth="1.2" />
    <circle cx="49" cy="50" r="2.4" fill="#3a6a2a" />
    <path d="M58 60c4 6 4 12 2 18M44 64c-2 6-4 10-8 14" stroke="#c84a4a" strokeWidth="1.4" fill="none" />
    <I d={box(32, 70, 36, 12, 1)} m="paper" w={1.2} />
    <path d="M36 74h20M36 78h14" stroke="#3a3a3a" strokeWidth="1" />
    <H d="M28 30v48" w={2.2} o={0.5} />
  </g>
);

const Tombstone = () => (
  <g>
    <I d="M22 92V36c0-18 12-28 28-28s28 10 28 28v56z" m="slate" r />
    <path d="M28 92V37c0-14 10-23 22-23s22 9 22 23v55" fill="none" stroke="#000" strokeWidth="1.2" opacity=".35" />
    <Word y={46} text="RIP" size={18} font="Cinzel" weight="900" fill="#d8dcd0" w={2} />
    <g transform="translate(50 66) scale(.28) translate(-50 -45)">
      <SkullHead eyes="#2a0a04" />
    </g>
    <path d="M60 14l-4 12 6 8-4 10" stroke={INK} strokeWidth="1.4" fill="none" />
    <path d="M14 92c10-6 22-6 36-4s26-2 36 4v6H14z" fill="url(#gk-mud)" stroke={INK} strokeWidth="1.6" />
    <path d="M30 34c2-8 8-14 16-16" stroke="#fff" strokeWidth="1.6" opacity=".3" fill="none" />
  </g>
);

const Wreath = () => (
  <g>
    <path d={circ(50, 46, 32) + circ(50, 46, 18)} fillRule="evenodd" fill="url(#gkr-green)" stroke={INK} strokeWidth="2" />
    {Array.from({ length: 14 }, (_, i) => {
      const a = (i * Math.PI * 2) / 14;
      return <path key={i} d={ell(50 + Math.cos(a) * 25, 46 + Math.sin(a) * 25, 7, 3.6)} fill="url(#gk-green)" stroke={INK} strokeWidth="1" transform={`rotate(${(a * 180) / Math.PI + 60} ${50 + Math.cos(a) * 25} ${46 + Math.sin(a) * 25})`} />;
    })}
    {[0, 2, 4, 6, 8, 10, 12].map((i) => {
      const a = (i * Math.PI * 2) / 14;
      return <circle key={i} cx={50 + Math.cos(a) * 25} cy={46 + Math.sin(a) * 25} r="3.4" fill="url(#gkr-pale)" stroke={INK} strokeWidth=".8" />;
    })}
    <I d="M40 70l-8 22 8-4 4 6 4-22zM60 70l8 22-8-4-4 6-4-22z" m="black" w={1.6} />
    <I d={circ(50, 72, 6)} m="black" r w={1.6} />
  </g>
);

const graveshift = machine("graveshift", {
  tile: Headstone,
  plate: ({ word }) => <StonePlate word={word} />,
  glow: "#b8ffd0",
  tones: { H1: "ash", H2: "moss", H3: "slate", H4: "ash", L1: "slate", L2: "moss", L3: "ash", L4: "slate", W: "moss", S: "ash" },
  art: { H1: Undertaker, H2: RisingHand, H3: OpenCoffin, H4: GraveLantern, L1: Shovel, L2: GnawedBone, L3: ToeTag, L4: Jar, W: Tombstone, S: Wreath },
});

// ======================================================================================
// CATACOMB KEYS
// ======================================================================================

const Mummy = () => (
  <g>
    <Body m="canvas" />
    <Neck m="canvas" />
    <Head m="canvas" />
    {[22, 30, 38, 46, 54, 62].map((y, i) => (
      <path key={y} d={`M26 ${y + (i % 2 ? 4 : 0)}c10 ${i % 2 ? -4 : 4} 36 ${i % 2 ? 6 : -6} 48 0`} stroke="#6a5a3a" strokeWidth="1.2" fill="none" />
    ))}
    <path d={ell(40, 42, 7, 4)} fill="#0e0804" />
    <circle cx="40" cy="42" r="2.2" fill="#ffd23a" filter="url(#gk-glow)" />
    <path d="M54 36c4-2 12-2 16 4" stroke="#6a5a3a" strokeWidth="5" />
    <path d="M42 58c4 2 10 2 16-2" stroke="#2a1a0a" strokeWidth="3" />
    <path d="M70 70l8 20M74 66l6 4" stroke="url(#gk-canvas)" strokeWidth="4" />
    <path d="M24 74c-4 6-6 12-4 20" stroke="#6a5a3a" strokeWidth="1.2" fill="none" />
  </g>
);

const SkeletonKing = () => (
  <g>
    <I d={sym([[50, 70], [34, 72], [18, 80], [11, 100, 1]])} m="purple" />
    <path d="M30 76l20 6 20-6" stroke="url(#gk-gold)" strokeWidth="3" fill="none" />
    <g transform="translate(0 6)">
      <SkullHead />
    </g>
    <circle cx="39" cy="50" r="2.2" fill="#ff3a3a" filter="url(#gk-glow)" />
    <circle cx="61" cy="50" r="2.2" fill="#ff3a3a" filter="url(#gk-glow)" />
    <I d="M26 24l6-18 9 12 9-14 9 14 9-12 6 18z" m="gold" />
    <I d={box(26, 22, 48, 8, 1)} m="gold" w={1.6} />
    {[34, 50, 66].map((x, i) => (
      <circle key={x} cx={x} cy="26" r="2.4" fill={i === 1 ? "url(#gkr-red)" : "url(#gkr-teal)"} stroke={INK} strokeWidth=".7" />
    ))}
  </g>
);

const Chalice = () => (
  <g>
    <I d="M24 14h52c0 22-10 36-26 36S24 36 24 14z" m="gold" />
    <path d="M28 18h44c-1 8-4 14-8 18H36c-4-4-7-10-8-18z" fill="#6a0a14" opacity=".75" />
    <I d={box(46, 50, 8, 22, 2)} m="gold" />
    <I d={circ(50, 58, 6)} m="gold" r w={1.6} />
    <I d="M30 82c0-6 10-10 20-10s20 4 20 10v6H30z" m="gold" />
    {[
      [34, 30, "red"],
      [50, 34, "teal"],
      [66, 30, "red"],
    ].map(([x, y, m]) => (
      <I key={x} d={ell(x, y, 3.6, 4.4)} m={m} r w={1} />
    ))}
    <path d="M30 18c2 10 6 18 12 22" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
  </g>
);

const Gargoyle = () => (
  <g>
    <I d="M14 30L4 8l20 12zM86 30L96 8 76 20z" m="slate" />
    <I d="M18 46c-10-6-14-20-6-30 4 10 10 14 18 14zM82 46c10-6 14-20 6-30-4 10-10 14-18 14z" m="slate" w={1.8} />
    <I d={sym([[50, 16], [36, 18], [26, 30], [24, 46], [28, 62], [36, 74], [44, 86], [50, 88]])} m="slate" r />
    <path d="M30 40l14 4M70 40l-14 4" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    <Eyes y={48} dx={11} kind="glow" glow="#ff6a1a" />
    <I d="M44 58h12l-2 8h-8z" m="slate" w={1.4} />
    <path d="M34 72q16 14 32 0q-16 6-32 0z" fill="#1a0a0a" stroke={INK} strokeWidth="1.6" />
    <path d="M38 72l2 8 3-7M62 72l-2 8-3-7" fill="#e8e0c8" stroke={INK} strokeWidth=".8" />
    <path d="M40 20l-4 10M60 20l4 10M50 18v12" stroke={INK} strokeWidth="1.2" opacity=".5" />
    <path d="M60 24l4 10-4 6" stroke={INK} strokeWidth="1" fill="none" />
  </g>
);

const CrossBones = () => (
  <g>
    {[45, -45].map((rot) => (
      <g key={rot} transform={`rotate(${rot} 50 50)`}>
        <I d="M45 16h10v68H45z" m="bone" />
        <I d="M45 16c-3-6-9-6-11-2s1 8 5 8c-3 3-1 8 3 8 3 0 4-3 4-4zM55 16c3-6 9-6 11-2s-1 8-5 8c3 3 1 8-3 8-3 0-4-3-4-4z" m="bone" w={1.8} />
        <I d="M45 84c-3 6-9 6-11 2s1-8 5-8c-3-3-1-8 3-8 3 0 4 3 4 4zM55 84c3 6 9 6 11 2s-1-8-5-8c3-3 1-8-3-8-3 0-4 3-4 4z" m="bone" w={1.8} />
      </g>
    ))}
  </g>
);

const KeyRing = () => (
  <g>
    <path d={circ(50, 26, 16) + circ(50, 26, 12)} fillRule="evenodd" fill="url(#gkr-iron)" stroke={INK} strokeWidth="1.8" />
    {[
      [-30, "iron"],
      [0, "brass"],
      [30, "rust"],
    ].map(([rot, m], i) => (
      <g key={i} transform={`rotate(${rot} 50 26)`}>
        <path d={circ(50, 46, 7) + circ(50, 46, 3.4)} fillRule="evenodd" fill={`url(#gk-${m})`} stroke={INK} strokeWidth="1.6" />
        <I d={box(48, 52, 4, 32, 1)} m={m} w={1.4} />
        <I d={`M52 72h8v4h-4v4h4v4h-8z`} m={m} w={1.2} />
      </g>
    ))}
  </g>
);

const Candles = () => (
  <g>
    <circle cx="50" cy="40" r="34" fill="url(#gk-hot)" opacity=".35" />
    <path d="M14 92c4-8 14-10 36-10s32 2 36 10z" fill="url(#gk-wax)" stroke={INK} strokeWidth="1.6" />
    <Candle x={30} y={52} h={34} w={10} />
    <Candle x={50} y={36} h={50} w={11} />
    <Candle x={70} y={56} h={30} w={9} />
    <path d="M44 40c-1 6 0 10-1 16M66 58c0 4 1 6 0 10" stroke="#efe0a8" strokeWidth="2.4" fill="none" />
  </g>
);

const Spider = () => (
  <g>
    <path d="M50 4v28" stroke="#d8d8d8" strokeWidth=".8" />
    {[
      [-1, 0],
      [1, 0],
    ].map(([s]) =>
      [0, 1, 2, 3].map((i) => (
        <path key={`${s}${i}`} d={`M${50 + s * 8} ${48 + i * 5}q${s * 18} ${-14 + i * 6} ${s * 30} ${-2 + i * 10}`} fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      )),
    )}
    {[
      [-1, 0],
      [1, 0],
    ].map(([s]) =>
      [0, 1, 2, 3].map((i) => (
        <path key={`b${s}${i}`} d={`M${50 + s * 8} ${48 + i * 5}q${s * 18} ${-14 + i * 6} ${s * 30} ${-2 + i * 10}`} fill="none" stroke="url(#gk-black)" strokeWidth="2" strokeLinecap="round" />
      )),
    )}
    <I d={ell(50, 66, 14, 16)} m="black" r />
    <path d="M50 56l-4 8 4 6 4-6z" fill="#d01a10" />
    <I d={ell(50, 42, 9, 8)} m="black" r />
    {[44, 48, 52, 56].map((x) => (
      <circle key={x} cx={x} cy={40} r="1.4" fill="#ff3a1a" />
    ))}
    <path d="M46 48l-2 4M54 48l2 4" stroke={INK} strokeWidth="1.6" />
  </g>
);

const JewelSkull = () => (
  <g>
    <circle cx="50" cy="46" r="40" fill="url(#gk-glowr)" opacity=".5" />
    <SkullHead m="gold" />
    <path d={ell(39, 44, 6, 6.6)} fill="url(#gkr-red)" stroke={INK} strokeWidth="1" />
    <path d={ell(61, 44, 6, 6.6)} fill="url(#gkr-red)" stroke={INK} strokeWidth="1" />
    <circle cx="37" cy="42" r="1.4" fill="#fff" />
    <circle cx="59" cy="42" r="1.4" fill="#fff" />
    <path d="M40 66h20v10H40z" fill="#160e06" />
    {[41, 46, 51, 56].map((x) => (
      <I key={x} d={box(x, 67, 4, 7, 1)} m={x === 46 ? "teal" : "gold"} w={0.8} />
    ))}
    <path d="M30 28c4-6 10-10 18-10" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
    <Spark x={76} y={22} r={5} />
    <Spark x={24} y={66} r={3.6} />
  </g>
);

const Sarcophagus = () => (
  <g>
    <I d="M34 4h32l14 20-6 72H26l-6-72z" m="gold" />
    <I d="M38 10h24l10 16-4 64H32l-4-64z" m="teal" />
    <path d="M38 34h24M36 48h28M36 62h28M38 76h24" stroke="url(#gk-gold)" strokeWidth="3" />
    <Word y={58} text="?" size={26} font="Lilita One" fill="#ffd23a" w={3.4} />
  </g>
);

const CryptKey = () => (
  <g transform="rotate(-35 50 50)">
    <circle cx="50" cy="26" r="22" fill="url(#gk-glowg)" opacity=".75" />
    <I d={sym([[50, 6], [38, 10], [32, 22], [36, 34], [44, 38], [46, 40]])} m="gold" r />
    <g transform="translate(50 22) scale(.24) translate(-50 -45)">
      <SkullHead />
    </g>
    <I d={box(46, 40, 8, 50, 2)} m="gold" />
    <I d="M54 70h12v6h-6v4h8v6H54z" m="gold" w={1.6} />
    <I d={box(42, 42, 16, 4, 1)} m="gold" w={1.2} />
    <H d="M48 44v40" o={0.6} />
  </g>
);

const catacombkeys = machine("catacombkeys", {
  tile: Ossuary,
  plate: ({ word }) => <StonePlate word={word} ink="#ffe6a0" band="#2a2010" />,
  glow: "#ffcf5a",
  tones: { H1: "sand", H2: "brown", H3: "cream", H4: "cream", L1: "sand", L2: "brown", L3: "cream", L4: "sand", W: "brown", M: "cream", S: "sand" },
  art: { H1: Mummy, H2: SkeletonKing, H3: Chalice, H4: Gargoyle, L1: CrossBones, L2: KeyRing, L3: Candles, L4: Spider, W: JewelSkull, M: Sarcophagus, S: CryptKey },
});

// ======================================================================================
// ODDITY SHOW
// ======================================================================================

const Ringmaster = () => (
  <g>
    <Body m="red" />
    <path d="M32 74l-4 26M68 74l4 26" stroke="url(#gk-gold)" strokeWidth="3" />
    {[78, 86, 94].map((y) => (
      <circle key={y} cx="50" cy={y} r="2" fill="url(#gkr-gold)" stroke={INK} strokeWidth=".6" />
    ))}
    <Neck />
    <Ears />
    <Head />
    <I d="M32 30V6h36v24z" m="black" />
    <path d="M32 22h36v5H32z" fill="url(#gk-red)" />
    <I d="M20 30h60c0 4-4 6-8 6H28c-4 0-8-2-8-6z" m="black" w={1.8} />
    <Eyes y={44} kind="narrow" />
    <Nose y={54} />
    <path d="M50 56c-6-4-14-4-20 2-2 2-6 2-8-2 4 2 6 0 8-4 8-4 14-2 20 2 6-4 12-6 20-2 2 4 4 6 8 4-2 4-6 4-8 2-6-6-14-6-20-2z" fill="url(#gk-black)" stroke={INK} strokeWidth="1.4" />
    <Mouth y={64} kind="grin" w={9} />
  </g>
);

const Strongman = () => (
  <g>
    <I d={sym([[50, 64], [30, 66], [12, 74], [4, 88], [4, 100, 1]])} m="tan" />
    <path d="M28 76c6 6 14 6 20 4M72 76c-6 6-14 6-20 4M50 80v18" stroke={INK} strokeWidth="1.4" fill="none" opacity=".6" />
    <path d="M58 64l26 36H68L50 72z" fill="url(#gk-yellow)" stroke={INK} strokeWidth="1.6" />
    {[
      [64, 76],
      [70, 86],
      [62, 90],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2" fill="#3a2a06" />
    ))}
    <Neck m="tan" w={20} h={12} y={54} />
    <Ears m="tan" />
    <Head m="tan" hw={23} jaw={1.12} />
    <H d="M36 18c8-4 20-4 28 0" o={0.6} />
    <Eyes y={40} kind="angry" />
    <Nose y={50} />
    <path d="M50 54c-8-6-18-6-24 0 0-6 4-8 8-8 6 0 10 2 16 6 6-4 10-6 16-6 4 0 8 2 8 8-6-6-16-6-24 0z" fill="url(#gk-black)" stroke={INK} strokeWidth="1.4" />
    <Mouth y={62} kind="flat" w={8} />
  </g>
);

const Fortune = () => (
  <g>
    <circle cx="50" cy="42" r="36" fill="url(#gk-glowb)" opacity=".55" />
    <I d={circ(50, 42, 28)} m="#6a3ad8" r o={0.95} />
    <path d="M38 32c4-4 10-6 14-4M40 50c6 4 14 4 20-2" stroke="#fff" strokeWidth="1.6" opacity=".5" fill="none" />
    <g opacity=".7">
      <path d="M44 42c0-4 3-6 6-6s6 2 6 6-3 6-6 6-6-2-6-6z" fill="#fff" />
      <circle cx="50" cy="42" r="2.4" fill="#2a0a5a" />
    </g>
    <path d="M30 26a28 28 0 0 1 14-10" stroke="#fff" strokeWidth="2.6" fill="none" opacity=".7" />
    <I d="M24 74c0-6 10-10 26-10s26 4 26 10l4 14H20z" m="gold" />
    <path d="M24 80h52" stroke={INK} strokeWidth="1.2" />
    {[30, 50, 70].map((x) => (
      <circle key={x} cx={x} cy="84" r="2.4" fill="url(#gkr-red)" stroke={INK} strokeWidth=".7" />
    ))}
    <Spark x={78} y={18} r={4} />
  </g>
);

const SnakeJar = () => (
  <g>
    <I d={box(28, 8, 44, 10, 2)} m="brass" />
    <path d="M26 18h48c4 0 6 3 6 7v60c0 4-3 7-7 7H27c-4 0-7-3-7-7V25c0-4 2-7 6-7z" fill="url(#gkv-piss)" opacity=".6" stroke={INK} strokeWidth="2.2" />
    <path d="M36 84c-6-10 4-16 14-14s18-4 14-14-16-8-18-18c-1-6 4-10 8-10" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
    <path d="M36 84c-6-10 4-16 14-14s18-4 14-14-16-8-18-18c-1-6 4-10 8-10" fill="none" stroke="url(#gk-green)" strokeWidth="5.4" strokeLinecap="round" />
    <I d={ell(56, 26, 6, 4)} m="green" w={1.4} />
    <I d={ell(40, 30, 6, 4)} m="green" w={1.4} />
    <path d="M46 34c-2-4-4-4-6-4" stroke={INK} strokeWidth="5" fill="none" />
    <path d="M46 34c-2-4-4-4-6-4" stroke="url(#gk-green)" strokeWidth="3" fill="none" />
    <circle cx="58" cy="25" r="1" fill="#ff3a1a" />
    <circle cx="38" cy="29" r="1" fill="#ff3a1a" />
    <path d="M62 27l4 2-4 1M34 31l-4 2 4 1" stroke="#c01010" strokeWidth=".8" fill="none" />
    <H d="M26 26v54" w={2.2} o={0.5} />
  </g>
);

const Knives = () => (
  <g>
    {[-30, 0, 30].map((rot, i) => (
      <g key={i} transform={`rotate(${rot} 50 90)`}>
        <I d="M46 54V18c0-6 2-10 4-14 2 4 4 8 4 14v36z" m="steel" />
        <H d="M48.6 16v36" o={0.7} />
        <I d={box(42, 54, 16, 4, 1)} m="brass" w={1.2} />
        <I d={box(46, 58, 8, 22, 2)} m={i === 1 ? "red" : "black"} w={1.6} />
      </g>
    ))}
  </g>
);

const Popcorn = () => (
  <g>
    {[
      [30, 24],
      [40, 16],
      [52, 14],
      [62, 18],
      [70, 26],
      [36, 32],
      [50, 26],
      [64, 30],
    ].map(([x, y], i) => (
      <I key={i} d={smooth([[x - 6, y], [x - 3, y - 6], [x + 3, y - 6], [x + 7, y - 1], [x + 4, y + 5], [x - 4, y + 5]])} m="wax" w={1.4} />
    ))}
    <I d="M24 34h52l-8 58H32z" m="white" />
    <clipPath id="os-pop">
      <path d="M24 34h52l-8 58H32z" />
    </clipPath>
    <g clipPath="url(#os-pop)" fill="url(#gk-red)">
      {[22, 38, 54, 70].map((x) => (
        <path key={x} d={`M${x} 34h8l-2 60h-8z`} />
      ))}
    </g>
    <path d="M24 34h52l-8 58H32z" fill="none" stroke={INK} strokeWidth="2.2" />
    <Word y={68} text="POP" size={12} font="Lilita One" fill="#ffd23a" w={2.6} />
  </g>
);

const Pins = () => (
  <g>
    {[-24, 0, 24].map((rot, i) => (
      <g key={i} transform={`rotate(${rot} 50 90)`}>
        <I d="M50 8c-5 0-7 4-7 8 0 6 4 8 4 14 0 8-8 16-8 34 0 14 4 24 11 24s11-10 11-24c0-18-8-26-8-34 0-6 4-8 4-14 0-4-2-8-7-8z" m={["teal", "white", "pink"][i]} />
        <path d="M44 32h12M43 36h14" stroke="url(#gk-red)" strokeWidth="2.4" />
        <H d="M45 46c-2 8-2 20 0 30" o={0.6} />
      </g>
    ))}
  </g>
);

const Torch = () => (
  <g transform="rotate(-24 50 50)">
    <circle cx="50" cy="22" r="22" fill="url(#gk-hot)" opacity=".6" />
    <I d={box(46, 36, 8, 58, 3)} m="wood" />
    <I d={box(42, 32, 16, 10, 2)} m="iron" />
    <path d="M50 2c12 10 16 20 10 28-3 4-7 4-10 4s-8-1-10-4c-6-8 0-18 10-28z" fill="url(#gk-hot)" stroke="#7a2a00" strokeWidth="1.4" />
    <path d="M50 14c4 4 6 8 4 12-1 2-3 3-4 3s-3-1-4-3c-2-4 0-8 4-12z" fill="#fff6c0" />
  </g>
);

const Clown = () => (
  <g>
    {[
      [20, 34],
      [14, 48],
      [22, 22],
      [80, 34],
      [86, 48],
      [78, 22],
    ].map(([x, y], i) => (
      <I key={i} d={circ(x, y, 10)} m="red" r w={1.6} />
    ))}
    <I d={sym([[50, 12], [36, 14], [26, 26], [24, 44], [28, 60], [36, 72], [50, 78]])} m="white" r />
    <path d="M34 34l6 10 6-10M54 34l6 10 6-10" stroke="#1a3ad8" strokeWidth="2.4" fill="none" />
    <Eyes y={44} kind="glow" glow="#ffe23a" />
    <path d="M30 56q20 22 40 0q-6 4-20 4t-20-4z" fill="#c8122a" stroke={INK} strokeWidth="1.8" />
    <path d="M34 58l3 6 3-5 3 6 3-6 3 6 3-6 3 6 3-6 3 5 3-6" fill="#fffdf0" stroke={INK} strokeWidth=".8" strokeLinejoin="round" />
    <I d={circ(50, 52, 6.4)} m="red" r />
    <circle cx="48" cy="50" r="1.6" fill="#fff" opacity=".8" />
    <Drip x={42} y={66} w={12} seed={61} />
  </g>
);

const Ticket = () => (
  <g transform="rotate(-10 50 50)">
    <I d="M10 30h80v12a6 6 0 0 0 0 16v12H10V58a6 6 0 0 0 0-16z" m="red" />
    <path d="M70 30v40" stroke="#ffe8c0" strokeWidth="1.6" strokeDasharray="3 2" />
    <rect x="14" y="34" width="52" height="32" fill="none" stroke="#ffe8c0" strokeWidth="1" />
    <Word x={40} y={50} text="ADMIT" size={11} font="Cinzel" weight="900" fill="#ffe8c0" w={1.8} />
    <Word x={40} y={62} text="ONE" size={9} font="Cinzel" weight="900" fill="#ffd23a" w={1.6} />
    <path d="M80 44l2 4h4l-3 3 1 4-4-2-4 2 1-4-3-3h4z" fill="url(#gk-gold)" stroke={INK} strokeWidth=".6" />
  </g>
);

const oddityshow = machine("oddityshow", {
  tile: Sideshow,
  plate: ({ word }) => <MarqueePlate word={word} />,
  glow: "#ffd25a",
  tones: { H1: "red", H2: "gold", H3: "violet", H4: "teal", L1: "plum", L2: "red", L3: "teal", L4: "gold", W: "violet", S: "red" },
  art: { H1: Ringmaster, H2: Strongman, H3: Fortune, H4: SnakeJar, L1: Knives, L2: Popcorn, L3: Pins, L4: Torch, W: Clown, S: Ticket },
});

// ======================================================================================
// HEARTBREAK HAVOC
// ======================================================================================

const Ex = () => (
  <g>
    <Body m="pink" />
    <path d="M34 74l16 10 16-10" stroke="#fff" strokeWidth="1.4" fill="none" />
    <Neck />
    {[
      [22, 30],
      [16, 46],
      [20, 62],
      [78, 30],
      [84, 46],
      [80, 62],
      [30, 16],
      [50, 10],
      [70, 16],
    ].map(([x, y], i) => (
      <I key={i} d={`M${x} ${y}c-6 4-8 10-6 16 4-4 8-6 12-6 0-4-2-8-6-10z`} m="black" w={1.4} />
    ))}
    <Head />
    <path d="M28 36c0-16 10-24 22-24s22 8 22 24c-4-10-10-14-16-14-4 4-10 4-12 0-6 0-12 4-16 14z" fill="url(#gk-black)" stroke={INK} strokeWidth="1.6" />
    <Eyes kind="mad" iris="#3a6a2a" />
    <path d="M38 46c-1 4 0 10-2 14M62 46c1 4 0 8 2 12" stroke="#1a1a2a" strokeWidth="1.6" fill="none" />
    <Nose />
    <path d="M36 56q14 10 28 0q-14 5-28 0z" fill="#fffdf0" stroke="#c8122a" strokeWidth="2.6" />
    <path d="M62 56c4 2 6 4 8 8" stroke="#c8122a" strokeWidth="2.4" fill="none" />
    <Splat x={30} y={60} s={0.2} seed={71} drips={1} />
  </g>
);

const Terrified = () => (
  <g>
    <Body m="blue" />
    <Neck />
    <Ears />
    <Head />
    <path d="M28 32c0-14 10-20 22-20s22 6 22 20c-6-6-14-8-22-8s-16 2-22 8z" fill="#5a3a1a" stroke={INK} strokeWidth="1.4" />
    <Eyes kind="mad" />
    <Nose />
    <Mouth y={60} kind="scream" w={10} />
    <Sweat x={28} y={34} />
    <Sweat x={72} y={30} />
    <Sweat x={70} y={50} />
    <Shade />
  </g>
);

const BloodyKnife = () => (
  <g transform="rotate(-40 50 50)">
    <I d="M42 56V16c0-6 6-12 14-14v54z" m="steel" />
    <H d="M46 18v34" o={0.7} />
    <path d="M42 40V16c0-6 6-12 14-14v26c-3 4-4-1-6 5-1-4-3 3-4-1-1 3-3 1-4-2z" fill="#a50f0c" stroke={INK} strokeWidth=".7" />
    <I d={box(38, 56, 22, 6, 2)} m="black" w={1.6} />
    <I d={box(42, 62, 14, 32, 3)} m="black" />
    {[68, 76, 84].map((y) => (
      <circle key={y} cx="49" cy={y} r="1.6" fill="url(#gkr-steel)" />
    ))}
    <Splat x={60} y={84} s={0.34} seed={73} drips={2} />
  </g>
);

const MissedCalls = () => (
  <g transform="rotate(-8 50 50)">
    <I d={box(28, 6, 44, 86, 7)} m="black" />
    <I d={box(32, 14, 36, 66, 2)} m="#1a1428" w={1.2} />
    <I d={circ(50, 38, 12)} m="red" r w={1.6} />
    <Word y={43} text="99+" size={11} font="Lilita One" fill="#fff" w={1.6} />
    <path d="M36 58h28M36 64h22M36 70h26" stroke="#ff5a7a" strokeWidth="2" />
    <path d="M30 20l10 18-6 8 10 14M64 10l-6 14" stroke="#fff" strokeWidth="1" opacity=".5" fill="none" />
    <circle cx="50" cy="86" r="2.6" fill="none" stroke="#666" strokeWidth="1.2" />
  </g>
);

const Lipstick = () => (
  <g transform="rotate(-28 50 50)">
    <I d={box(38, 54, 24, 38, 3)} m="gold" />
    <I d={box(40, 40, 20, 16, 1)} m="gold" w={1.6} />
    <I d="M42 40V20l16-10v30z" m="red" />
    <H d="M44 22v16" o={0.6} />
    <H d="M42 58v30" o={0.6} w={2} />
    <path d="M70 76c4-10 14-16 24-14" stroke="#c8122a" strokeWidth="4" strokeLinecap="round" fill="none" />
  </g>
);

const TornPhoto = () => (
  <g>
    <g transform="rotate(-10 34 50)">
      <path d="M12 14h40l-6 14 6 10-4 14 4 12-6 14 6 12H12z" fill="url(#gk-white)" stroke={INK} strokeWidth="1.6" />
      <rect x="16" y="18" width="30" height="58" fill="url(#gk-pink)" />
      <path d="M30 30c6 0 8 4 8 10s-2 10-8 10-8-4-8-10 2-10 8-10zM18 76c2-10 6-14 12-14s10 4 12 14z" fill="#3a1a2a" />
    </g>
    <g transform="rotate(12 66 50)">
      <path d="M88 14H52l6 14-6 10 4 14-4 12 6 14-6 12h36z" fill="url(#gk-white)" stroke={INK} strokeWidth="1.6" />
      <rect x="58" y="18" width="26" height="58" fill="url(#gk-blue)" />
      <path d="M72 30c6 0 8 4 8 10s-2 10-8 10-8-4-8-10 2-10 8-10zM60 76c2-10 6-14 12-14s10 4 12 14z" fill="#1a1a3a" />
      <path d="M66 36l12 8M78 36l-12 8" stroke="#c8122a" strokeWidth="3" />
    </g>
  </g>
);

const VoodooDoll = () => (
  <g>
    <I d="M50 8c8 0 14 6 14 14s-4 12-8 14h18c4 0 6 6 2 8l-14 4v14l8 22c2 4-4 6-6 2l-8-16h-12l-8 16c-2 4-8 2-6-2l8-22V48l-14-4c-4-2-2-8 2-8h18c-4-2-8-6-8-14s6-14 14-14z" m="canvas" />
    <path d="M42 18l6 6M48 18l-6 6M54 18l6 6M60 18l-6 6" stroke={INK} strokeWidth="1.6" />
    <path d="M44 28q6 4 12 0" stroke={INK} strokeWidth="1.4" fill="none" />
    <path d="M36 40h28M38 56h24" stroke="#5a4a2a" strokeWidth="1.2" strokeDasharray="2 2" />
    {[
      [40, 48, -30, "red"],
      [58, 44, 20, "yellow"],
      [50, 62, -10, "blue"],
      [56, 20, 40, "red"],
    ].map(([x, y, rot, c], i) => (
      <g key={i} transform={`rotate(${rot} ${x} ${y})`}>
        <path d={`M${x} ${y}v-20`} stroke="#d8dce0" strokeWidth="1.4" />
        <circle cx={x} cy={y - 20} r="3" fill={`url(#gkr-${c})`} stroke={INK} strokeWidth=".8" />
      </g>
    ))}
    <I d="M44 46c2-4 10-4 12 0-2 6-10 6-12 0z" m="red" w={1.2} />
  </g>
);

const Letter = () => (
  <g transform="rotate(8 50 50)">
    <I d="M12 26h76v52H12z" m="pink" />
    <I d="M12 26l38 30 38-30" m="none" w={1.8} />
    <path d="M12 78l28-22M88 78L60 56" stroke={INK} strokeWidth="1.2" opacity=".5" />
    <path d="M50 64c-6-6-14-6-14 2 0 6 8 10 14 16 6-6 14-10 14-16 0-8-8-8-14-2z" fill="url(#gk-red)" stroke={INK} strokeWidth="1.6" />
    <Splat x={76} y={36} s={0.3} seed={77} drips={2} />
  </g>
);

const BrokenHeart = () => (
  <g>
    <circle cx="50" cy="46" r="38" fill="url(#gk-glowr)" opacity=".55" />
    <g transform="translate(-4 0) rotate(-6 50 50)">
      <path d="M50 26c-8-12-34-14-36 8-2 18 20 32 36 48l-6-14 8-8-8-10 8-10z" fill="url(#gkr-red)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    </g>
    <g transform="translate(4 0) rotate(6 50 50)">
      <path d="M50 26c8-12 34-14 36 8 2 18-20 32-36 48l-6-14 8-8-8-10 8-10z" fill="url(#gkr-red)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    </g>
    <path d="M24 30c4-8 12-10 18-6" stroke="#fff" strokeWidth="2.6" opacity=".6" fill="none" />
    <path d="M40 40l6 2M38 50l6 1M58 42l6-2M60 52l6-1" stroke={INK} strokeWidth="1.6" />
    <Drip x={42} y={74} w={18} seed={79} />
  </g>
);

const GiftBox = () => (
  <g>
    <I d={box(18, 40, 64, 48, 2)} m="pink" />
    <I d={box(14, 30, 72, 12, 2)} m="pink" />
    <path d="M50 30v58" stroke="url(#gk-black)" strokeWidth="8" />
    <path d="M50 30c-8-14-24-14-22-4 2 6 14 6 22 4zM50 30c8-14 24-14 22-4-2 6-14 6-22 4z" fill="url(#gk-black)" stroke={INK} strokeWidth="1.6" />
    <Word y={74} text="?" size={24} font="Lilita One" fill="#fff" w={3} />
    <path d="M66 88c2 4 4 6 6 6" stroke="#9c0b08" strokeWidth="2.4" fill="none" />
  </g>
);

const DeadRoses = () => (
  <g>
    {[-22, 0, 22].map((rot, i) => (
      <g key={i} transform={`rotate(${rot} 50 92)`}>
        <path d="M50 92V40" stroke={INK} strokeWidth="4.4" />
        <path d="M50 92V40" stroke="url(#gk-olive)" strokeWidth="2.4" />
        <I d={smooth([[50, 40], [40, 36], [38, 24], [44, 16], [50, 14], [56, 16], [62, 24], [60, 36]])} m="#3a0614" r w={1.8} />
        <path d="M46 24c2 4 6 4 8 0" stroke={INK} strokeWidth="1" fill="none" />
      </g>
    ))}
    <I d="M34 64h32l-6 28H40z" m="black" w={1.8} />
    <path d="M34 64c6 4 26 4 32 0" stroke="#c8122a" strokeWidth="2.4" fill="none" />
    {[
      [30, 82],
      [72, 78],
      [66, 90],
    ].map(([x, y], i) => (
      <path key={i} d={`M${x} ${y}c3-3 6-2 6 1s-4 3-6 1z`} fill="#3a0614" stroke={INK} strokeWidth=".7" />
    ))}
  </g>
);

const heartbreakhavoc = machine("heartbreakhavoc", {
  tile: Polaroid,
  plate: ({ word }) => <RansomPlate word={word} />,
  glow: "#ff4a8a",
  tones: { H1: "pink", H2: "sky", H3: "red", H4: "plum", L1: "pink", L2: "sky", L3: "plum", L4: "red", W: "red", M: "pink", S: "plum" },
  art: { H1: Ex, H2: Terrified, H3: BloodyKnife, H4: MissedCalls, L1: Lipstick, L2: TornPhoto, L3: VoodooDoll, L4: Letter, W: BrokenHeart, M: GiftBox, S: DeadRoses },
});

export const GRIT_C = { hollowmanor, graveshift, catacombkeys, oddityshow, heartbreakhavoc };
