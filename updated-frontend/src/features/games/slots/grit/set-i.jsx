// Dusk Wolf (red mesa at dusk), Sparkler Sky (summer fireworks night), Safecracker Gulch (desert bank
// town), Carnival Heat (samba parade), Charm Cauldron (lucky meadow), North Star Night (snowy holiday)
// and Overload Circuit (a shorting circuit board). Our own drawings.
import { Bolt, H, I, INK, S, Spark, Word, circ, ell, smooth, sym } from "./kit";
import { Body, Ears, Eyes, Head, Mouth, Neck, Nose, Scar, Stubble } from "./people";
import { machine, makeCoin } from "./tiles";
import { MarqueePlate, StencilPlate, WoodSign } from "./tiles-2";
import { Adobe, Board, Bunting, Hide, IcePlate, Knit, Moss, RibbonPlate, Sequins } from "./tiles-3";
import { Seven, WildBurst, Zap } from "./fruit";
import { Clover } from "./set-f";

const Glow = ({ c, r = 40, y = 50, o = 0.35 }) => <circle cx="50" cy={y} r={r} fill={c} opacity={o} filter="url(#gk-blur)" />;

const Star = ({ x = 50, y = 50, r = 30, m = "gold", inner = 0.45 }) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * inner : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
  });
  return <I d={`M${pts.join("L")}z`} m={m} />;
};

// ======================================================================================
// DUSK WOLF
// ======================================================================================

const WolfHead = ({ m = "slate", howl }) => (
  <g>
    <I d="M20 40L16 8l22 18zM80 40l4-32-22 18z" m={m} />
    <path d="M22 34l-2-18 12 10zM78 34l2-18-12 10z" fill="#e7b6a0" stroke={INK} strokeWidth="1" />
    <I d={smooth([[50, 20], [72, 26], [84, 48], [76, 66], [62, 72], [58, 92, 1], [42, 92, 1], [38, 72], [24, 66], [16, 48], [28, 26]])} m={m} />
    <I d="M34 62c4 10 10 28 16 30 6-2 12-20 16-30-4-4-10-6-16-6s-12 2-16 6z" m="white" w={1.4} />
    <I d="M44 76h12l-6 8z" m="black" w={1.2} />
    {howl ? (
      <g>
        <path d="M42 50c2 2 6 2 8 0M58 50c-2 2-6 2-8 0" stroke={INK} strokeWidth="2" fill="none" />
        <I d="M42 86c2 6 14 6 16 0z" m="blood" w={1.2} />
      </g>
    ) : (
      <g>
        <I d={ell(38, 50, 6, 4)} m="yellow" w={1.4} />
        <I d={ell(62, 50, 6, 4)} m="yellow" w={1.4} />
        <path d="M38 47v6M62 47v6" stroke={INK} strokeWidth="2" />
        <path d="M28 44l14 2M72 44l-14 2" stroke={INK} strokeWidth="2.4" />
        <path d="M42 86l2 5 2-5M54 86l2 5 2-5" stroke="#fff" strokeWidth="1.4" />
      </g>
    )}
    <path d="M30 32l6 6M70 32l-6 6M50 26v8" stroke={INK} strokeWidth="1.2" opacity=".5" />
    <Scar d="M66 56l8 8" />
  </g>
);

const Elk = () => (
  <g>
    <I d="M30 30c-8-6-12-16-10-26M26 22l-10-4M22 12l-8 2M70 30c8-6 12-16 10-26M74 22l10-4M78 12l8 2" m="bone" w={5} fill="none" />
    <path d="M30 30c-8-6-12-16-10-26M26 22l-10-4M22 12l-8 2M70 30c8-6 12-16 10-26M74 22l10-4M78 12l8 2" stroke="url(#gk-bone)" strokeWidth="3" fill="none" strokeLinecap="round" />
    <I d="M24 36l-10-4 8 12zM76 36l10-4-8 12z" m="brown" w={1.4} />
    <I d={sym([[50, 28], [36, 30], [30, 44], [36, 70], [42, 88], [50, 92, 1]])} m="brown" />
    <I d="M40 80c2 8 18 8 20 0-4 4-16 4-20 0z" m="black" w={1.2} />
    <I d={ell(40, 50, 3.4, 3)} m="black" w={1} />
    <I d={ell(60, 50, 3.4, 3)} m="black" w={1} />
    <path d="M34 66c6 10 26 10 32 0" stroke="#e9d3a8" strokeWidth="3" opacity=".5" fill="none" />
  </g>
);

const Hawk = () => (
  <g>
    <I d="M50 44C36 30 18 26 4 30c10 4 14 10 16 18 8-4 16-4 22 0zM50 44c14-14 32-18 46-14-10 4-14 10-16 18-8-4-16-4-22 0z" m="brown" />
    {[12, 20, 28, 72, 80, 88].map((x) => (
      <path key={x} d={`M${x} ${x < 50 ? 34 : 34}l${x < 50 ? 2 : -2} 12`} stroke={INK} strokeWidth="1" opacity=".6" />
    ))}
    <I d={sym([[50, 26], [42, 30], [40, 44], [42, 70], [50, 86, 1]])} m="cream" />
    <I d="M42 70l-6 16 14-6 14 6-6-16z" m="rust" w={1.4} />
    <I d="M50 34l-6 4 6 8z" m="yellow" w={1.2} />
    <circle cx="45" cy="32" r="2.4" fill={INK} />
    <path d="M40 30l8 2" stroke={INK} strokeWidth="2" />
  </g>
);

const Rattler = () => (
  <g>
    <S d={ell(52, 88, 32, 4)} o={0.4} />
    <I d="M80 86c8-6 8-16 0-20-12-6-34 4-46-4-10-6-8-18 2-22 8-4 16 2 20 0" m="khaki" w={2} fill="none" />
    <path d="M80 86c8-6 8-16 0-20-12-6-34 4-46-4-10-6-8-18 2-22 8-4 16 2 20 0" stroke="url(#gk-khaki)" strokeWidth="10" fill="none" />
    <path d="M80 86c8-6 8-16 0-20-12-6-34 4-46-4-10-6-8-18 2-22 8-4 16 2 20 0" stroke={INK} strokeWidth="10" strokeDasharray="2 8" opacity=".55" fill="none" />
    {[0, 1, 2, 3].map((i) => (
      <I key={i} d={ell(84 - i * 5, 88 + i * 2, 4, 3)} m="bone" w={1} />
    ))}
    <I d="M52 32c6-10 20-12 26-4 4 6 0 14-8 14l-16-2z" m="khaki" />
    <circle cx="66" cy="32" r="2.4" fill="#ffd23a" stroke={INK} />
    <path d="M78 36l10 2-6 2 6 2" stroke="#c81e1e" strokeWidth="1.6" fill="none" />
    <path d="M58 38l2 6M64 40l1 5" stroke="#fff" strokeWidth="1.2" />
  </g>
);

const Arrowhead = () => (
  <g transform="rotate(-20 50 50)">
    <S d={ell(52, 90, 20, 4)} o={0.35} />
    <I d="M50 6l22 50-10 6 6 12H32l6-12-10-6z" m="slate" />
    {[[42, 24], [56, 30], [46, 44], [58, 52], [40, 56]].map(([x, y]) => (
      <path key={x} d={`M${x} ${y}l6 4`} stroke={INK} strokeWidth="1.2" opacity=".6" />
    ))}
    <I d="M44 74h12v20H44z" m="wood" w={1.4} />
    <path d="M40 78l20 6M40 84l20 6" stroke="url(#gk-leather)" strokeWidth="3" />
    <H d="M46 16l-12 30" w={2} />
  </g>
);

const Feather = ({ tip = "black" }) => (
  <g transform="rotate(25 50 50)">
    <I d="M50 4c18 16 20 50 2 86-18-36-16-70-2-86z" m="white" />
    <path d="M50 10c16 14 18 30 14 38-6-4-10-8-14-8s-8 4-14 8c-4-8-2-24 14-38z" fill={`url(#gk-${tip})`} stroke={INK} strokeWidth="1" />
    <path d="M51 10v84" stroke={INK} strokeWidth="1.6" />
    {[30, 44, 58, 70].map((y) => (
      <path key={y} d={`M51 ${y}l-12 6M51 ${y}l12 6`} stroke={INK} strokeWidth="1" opacity=".5" />
    ))}
    <I d="M46 84h10v10H46z" m="red" w={1.2} />
  </g>
);

const Campfire = () => (
  <g>
    <Glow c="#ff8a1a" r={36} y={48} o={0.45} />
    <I d="M14 82l70-14 4 8-70 14zM86 82L16 68l-4 8 70 14z" m="darkwood" />
    <I d="M50 10c10 14 22 22 22 42 0 14-10 22-22 22s-22-8-22-22c0-12 6-18 10-26 2 8 6 10 8 10 0-10 0-18 4-26z" m="orange" />
    <I d="M50 34c6 8 12 14 12 24 0 8-6 12-12 12s-12-4-12-12c0-6 4-10 6-14 2 4 4 6 4 6 0-6 0-10 2-16z" m="yellow" w={1.4} />
    {[[30, 20], [70, 26], [62, 8]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.6" fill="#ffd23a" />
    ))}
  </g>
);

const Cactus = () => (
  <g>
    <S d={ell(50, 92, 26, 4)} o={0.4} />
    <I d="M40 92V22c0-8 20-8 20 0v70z" m="green" />
    <I d="M40 54H28c-6 0-8-4-8-10V30c0-6 10-6 10 0v12h10zM60 44h12V22c0-6 10-6 10 0v24c0 6-2 10-8 10H60z" m="green" />
    {[46, 50, 54].map((x) => (
      <path key={x} d={`M${x} 20v68`} stroke={INK} strokeWidth="1" opacity=".5" />
    ))}
    {[[38, 32], [62, 40], [38, 66], [62, 74], [24, 36], [78, 30]].map(([x, y]) => (
      <path key={x + y} d={`M${x} ${y}l-3-2M${x} ${y}l3-2`} stroke="#fff" strokeWidth="1" />
    ))}
    <I d={circ(50, 14, 5)} m="pink" w={1.2} />
    <H d="M44 26v56" w={2} />
  </g>
);

const HowlingWolf = () => (
  <g>
    <I d={circ(62, 32, 26)} m="cream" />
    <circle cx="54" cy="26" r="5" fill="#000" opacity=".12" />
    <circle cx="70" cy="40" r="3.4" fill="#000" opacity=".12" />
    <I d="M10 96c4-18 10-30 18-38l-2-10 8 2 14-18 4 6-2 6 14-14 4 2-10 18c6 10 8 24 6 48z" m="black" />
    <path d="M10 96h80" stroke={INK} strokeWidth="4" />
    <I d="M6 96c10-6 24-8 40-6 16-2 32 0 48 6z" m="rust" w={1.6} />
  </g>
);

const MoonDrum = () => (
  <g>
    <Glow c="#ffd27a" o={0.35} />
    <S d={ell(52, 88, 32, 5)} o={0.4} />
    <I d="M16 34v34c0 10 16 18 34 18s34-8 34-18V34z" m="leather" />
    <I d={ell(50, 34, 34, 14)} m="cream" />
    <path d="M38 30c4-6 12-8 18-4-6-1-12 2-14 8z" fill="#c9a86a" stroke={INK} strokeWidth="1" />
    {[22, 34, 50, 66, 78].map((x) => (
      <path key={x} d={`M${x} ${42 + Math.abs(x - 50) * -0.1}l${x < 50 ? 4 : -4} 36`} stroke="#5a2a10" strokeWidth="1.6" />
    ))}
    <path d="M16 60c10 8 58 8 68 0" stroke="url(#gk-red)" strokeWidth="5" fill="none" />
    <I d="M80 46l14-14 4 4-14 14z" m="wood" w={1.2} />
  </g>
);

// ======================================================================================
// SPARKLER SKY
// ======================================================================================

const BaldEagle = () => (
  <g>
    <Body m="brown" wide={1.1} />
    <I d={smooth([[50, 16], [70, 22], [78, 40], [72, 60], [56, 70], [44, 70], [28, 60], [22, 40], [30, 22]])} m="white" />
    <I d="M54 42c10-2 22 2 26 10-4 10-12 14-20 12l-6-8z" m="yellow" />
    <path d="M60 58c6 0 12-2 16-6" stroke={INK} strokeWidth="1.4" fill="none" />
    <I d={ell(52, 38, 5, 4)} m="yellow" w={1.4} />
    <circle cx="53" cy="38" r="2" fill={INK} />
    <path d="M42 32l14 3" stroke={INK} strokeWidth="3" />
    <path d="M28 70c6 6 12 8 22 8s16-2 22-8" stroke="url(#gk-red)" strokeWidth="4" fill="none" />
    <path d="M30 76c6 6 12 8 20 8s14-2 20-8" stroke="url(#gk-blue)" strokeWidth="4" fill="none" />
  </g>
);

const Mortar = () => (
  <g>
    <Glow c="#ffd23a" y={20} r={26} o={0.45} />
    <S d={ell(50, 90, 30, 4)} o={0.4} />
    <I d="M30 40h40l4 50H26z" m="red" />
    <I d="M28 40h44v8H28zM26 82h48v8H26z" m="white" w={1.4} />
    {[38, 50, 62].map((x) => (
      <Star key={x} x={x} y={64} r={5} m="white" />
    ))}
    <I d={ell(50, 40, 20, 5)} m="black" w={1.4} />
    {[[50, 24, 0], [36, 14, -30], [64, 14, 30], [50, 6, 0]].map(([x, y], i) => (
      <Spark key={i} x={x} y={y} r={i === 3 ? 7 : 5} c={["#ffd23a", "#ff6a5a", "#7ac6ff", "#fff"][i]} />
    ))}
    <path d="M50 38V28M44 38l-6-16M56 38l6-16" stroke="#ffd23a" strokeWidth="1.6" strokeDasharray="2 3" />
  </g>
);

const MarchDrum = () => (
  <g>
    <S d={ell(50, 90, 32, 5)} o={0.4} />
    <I d="M18 36v36c0 8 14 16 32 16s32-8 32-16V36z" m="white" />
    <path d="M18 40l16 44M34 40l16 46M50 40l16 46M66 40l16 40" stroke="url(#gk-red)" strokeWidth="2.4" />
    <path d="M18 72c0 8 14 16 32 16s32-8 32-16" stroke="url(#gk-blue)" strokeWidth="6" fill="none" />
    <path d="M18 38c0 8 14 14 32 14s32-6 32-14" stroke="url(#gk-blue)" strokeWidth="6" fill="none" />
    <I d={ell(50, 36, 32, 12)} m="cream" />
    <I d="M30 8l20 26-3 2L28 10zM74 6L52 34l3 2L77 9z" m="wood" w={1.2} />
    <I d={circ(28, 9, 3)} m="white" w={1} />
    <I d={circ(76, 7, 3)} m="white" w={1} />
  </g>
);

const StarHat = () => (
  <g>
    <S d={ell(50, 86, 36, 5)} o={0.4} />
    <I d="M8 80c6 8 78 8 84 0-4-6-80-6-84 0z" m="blue" />
    <I d="M28 78L32 14c8-4 28-4 36 0l4 64z" m="white" />
    {[38, 50, 62].map((x) => (
      <path key={x} d={`M${x} 16v60`} stroke="url(#gk-red)" strokeWidth="5" />
    ))}
    <I d="M28 56h44l1 12H27z" m="blue" w={1.4} />
    {[38, 50, 62].map((x) => (
      <Star key={x} x={x} y={62} r={4} m="white" />
    ))}
    <H d="M34 20l-2 50" w={2} />
  </g>
);

const HotDog = () => (
  <g transform="rotate(-15 50 50)">
    <S d={ell(52, 74, 40, 6)} o={0.4} />
    <I d="M10 54c0-10 8-14 16-14h48c8 0 16 4 16 14 0 8-8 12-16 12H26c-8 0-16-4-16-12z" m="khaki" />
    <I d="M6 48c0-6 6-8 10-8h68c4 0 10 2 10 8s-6 8-10 8H16c-4 0-10-2-10-8z" m="rust" />
    <path d="M16 46c8-4 12 4 20 0s12 4 20 0 12 4 20 0 8 2 10 2" stroke="url(#gk-yellow)" strokeWidth="3.4" fill="none" />
    <path d="M16 46c8-4 12 4 20 0s12 4 20 0 12 4 20 0 8 2 10 2" stroke={INK} strokeWidth="1" fill="none" opacity=".5" />
    <H d="M22 44h50" w={1.4} />
  </g>
);

const Sparkler = () => (
  <g transform="rotate(30 50 50)">
    <I d="M48 40h4v56h-4z" m="iron" w={1} />
    <path d="M47 40h6v24h-6z" fill="url(#gk-slate)" stroke={INK} strokeWidth="1" />
    <Glow c="#ffe27a" y={30} r={26} o={0.6} />
    {Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      const r = 14 + (i % 3) * 7;
      return <path key={i} d={`M50 30L${50 + Math.cos(a) * r} ${30 + Math.sin(a) * r}`} stroke={i % 2 ? "#fff6b4" : "#ffb03a"} strokeWidth="1.6" />;
    })}
    <Spark x={50} y={30} r={9} c="#fff" />
  </g>
);

const BuntingFan = () => {
  const P = (deg, r) => `${(50 + Math.cos((deg * Math.PI) / 180) * r).toFixed(1)} ${(30 + Math.sin((deg * Math.PI) / 180) * r).toFixed(1)}`;
  return (
    <g>
      <S d={ell(50, 82, 40, 5)} o={0.4} />
      {Array.from({ length: 9 }, (_, i) => {
        const a0 = i * 20;
        const a1 = a0 + 20;
        return <path key={i} d={`M50 30L${P(a0, 46)}A46 46 0 0 1 ${P(a1, 46)}z`} fill={`url(#gk-${i % 2 ? "white" : "red"})`} stroke={INK} strokeWidth="1.2" />;
      })}
      <path d={`M${P(0, 46)}A46 46 0 0 1 ${P(180, 46)}`} stroke={INK} strokeWidth="2.4" fill="none" />
      <I d="M2 24h96v10H2z" m="blue" w={1.6} />
      {[12, 30, 70, 88].map((x) => (
        <Star key={x} x={x} y={29} r={3.4} m="white" />
      ))}
      <I d={circ(50, 34, 12)} m="blue" w={1.6} />
      <Star x={50} y={34} r={9} m="white" />
    </g>
  );
};

const ColaCup = () => (
  <g>
    <S d={ell(50, 90, 24, 4)} o={0.4} />
    <I d="M60 4l-6 26h-4l6-26z" m="red" w={1.2} />
    <I d="M24 24h52l-6 64H30z" m="red" />
    <I d="M22 20h56v8H22z" m="white" w={1.6} />
    <path d="M28 46h44M30 66h40" stroke="#fff" strokeWidth="5" opacity=".9" />
    <Star x={50} y={56} r={8} m="white" />
    <H d="M30 32l4 50" w={2} />
    {[[34, 12], [44, 8]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="2" fill="#fff" opacity=".6" />
    ))}
  </g>
);

const Torch = () => (
  <g>
    <Glow c="#ffb03a" y={24} r={30} o={0.55} />
    <I d="M44 50h12l-2 44h-8z" m="gold" />
    <I d="M34 40h32l-4 14H38z" m="gold" />
    <path d="M38 44h24" stroke={INK} strokeWidth="1.4" />
    <I d="M50 4c10 10 18 18 16 30-2 8-8 10-16 10s-14-2-16-10c-2-10 6-18 10-22 0 6 2 8 4 8 0-6 0-10 2-16z" m="orange" />
    <I d="M50 20c4 6 8 10 8 16 0 4-4 6-8 6s-8-2-8-6c0-4 2-6 4-8 0 2 2 4 2 4 0-4 0-8 2-12z" m="yellow" w={1.2} />
    <H d="M48 56l-1 30" w={1.6} />
  </g>
);

// ======================================================================================
// SAFECRACKER GULCH
// ======================================================================================

const Brim = ({ m = "brown", y = 30, band = "black" }) => (
  <g>
    <I d={`M10 ${y + 2}c10 6 70 6 80 0-4 8-24 10-40 10S14 ${y + 10} 10 ${y + 2}z`} m={m} />
    <I d={`M28 ${y + 2}c0-14 4-24 10-26 6 4 10 4 12 2 2 2 6 2 12-2 6 2 10 12 10 26z`} m={m} />
    <I d={`M28 ${y - 4}h44v6H28z`} m={band} w={1.2} />
  </g>
);

const Gunslinger = () => (
  <g>
    <Body m="leather" />
    <I d="M30 72l20 12 20-12-6 28H36z" m="red" w={1.2} />
    <Neck m="tan" />
    <Ears m="tan" y={48} />
    <Head m="tan" y0={30} y1={70} hw={19} />
    <Stubble y={56} />
    <Eyes y={48} kind="narrow" />
    <Nose y={56} />
    <Mouth y={62} kind="flat" />
    <path d="M58 64l10 2" stroke="#e9d3a8" strokeWidth="2.4" />
    <circle cx="69" cy="66" r="1.6" fill="#ff6a1a" />
    <Brim m="black" y={32} band="brown" />
    <Scar d="M36 44l6 10" />
  </g>
);

const Sheriff = () => (
  <g>
    <Body m="khaki" />
    <Star x={36} y={84} r={8} m="gold" />
    <Neck m="flesh" />
    <Ears m="flesh" y={48} />
    <Head m="flesh" y0={30} y1={70} hw={20} />
    <I d="M30 56c4 6 12 6 20 2 8 4 16 4 20-2-2 8-10 10-20 8-10 2-18 0-20-8z" m="brown" w={1.2} />
    <Eyes y={48} kind="angry" />
    <Nose y={54} />
    <Mouth y={66} kind="frown" w={8} />
    <Brim m="cream" y={32} band="brown" />
  </g>
);

const Clerk = () => (
  <g>
    <Body m="white" />
    <I d="M44 72l6 10 6-10-2 28h-8z" m="red" w={1.2} />
    <Neck m="pale" />
    <Ears m="pale" y={46} />
    <Head m="pale" y0={22} y1={68} hw={19} />
    <I d="M30 30c4-10 36-10 40 0-8-4-32-4-40 0z" m="black" w={1.2} />
    <I d="M20 26c10-10 50-10 60 0l-2 6H22z" m="teal" w={1.4} />
    {[40, 60].map((x) => (
      <I key={x} d={circ(x, 46, 6)} m="glass" w={1.4} />
    ))}
    <Eyes y={46} kind="mad" />
    <Nose y={54} />
    <Mouth y={60} kind="scream" w={8} />
    <path d="M26 40l-6-6M74 40l6-6" stroke="#bfe8ff" strokeWidth="2" />
    <I d="M70 36c2 3 2.4 5 0 6-2.4-1-2-3 0-6z" m="ice" w={0.8} />
  </g>
);

const Stallion = () => (
  <g>
    <I d="M24 100c0-22 6-36 14-46L28 34c4-16 16-26 30-28 10-2 18 4 22 12l8 22c2 6-2 10-8 8l-12-4c-4 10-4 28 2 56z" m="black" />
    <I d="M40 10l4-10 6 8zM54 6l6-6 2 10z" m="black" w={1.4} />
    <I d="M40 10c-12 10-18 26-16 44l10-6c-2-12 0-24 6-36z" m="white" w={1.4} />
    <path d="M60 22c4 8 10 14 18 18" stroke="#fff" strokeWidth="1.2" opacity=".3" fill="none" />
    <I d={ell(66, 26, 3, 2.6)} m="white" w={1} />
    <circle cx="66" cy="26" r="1.4" fill={INK} />
    <I d="M58 36l26 8-2 6-26-6z" m="leather" w={1.2} />
    <circle cx="86" cy="44" r="1.6" fill={INK} />
  </g>
);

const Dynamite = () => (
  <g transform="rotate(-20 50 50)">
    <S d={ell(52, 88, 30, 4)} o={0.4} />
    {[32, 50, 68].map((x) => (
      <I key={x} d={`M${x - 9} 30h18v56h-18z`} m="red" />
    ))}
    <I d="M20 50h60v8H20z" m="leather" w={1.4} />
    <path d="M50 30c0-10 8-14 16-16 6-2 10-6 10-10" stroke={INK} strokeWidth="2.4" fill="none" />
    <Spark x={76} y={4} r={7} c="#ffd23a" />
    <Spark x={70} y={10} r={3} c="#fff" />
    <H d="M26 34v48" w={1.6} />
  </g>
);

const Revolver = () => (
  <g transform="rotate(-10 50 50)">
    <S d={ell(52, 84, 36, 5)} o={0.4} />
    <I d="M8 32h58v12H8z" m="steel" />
    <I d="M44 28h26v24H44z" m="iron" />
    <I d={ell(54, 40, 10, 9)} m="steel" w={1.6} />
    {[[50, 36], [58, 36], [54, 44]].map(([x, y]) => (
      <circle key={x + y} cx={x} cy={y} r="2" fill={INK} />
    ))}
    <I d="M66 34c10 0 14 4 16 10l10 32c2 6-2 10-8 10H74c-4 0-6-4-6-8z" m="wood" />
    <path d="M74 52l6 22" stroke={INK} strokeWidth="1" opacity=".5" />
    <I d="M52 52c0 8 6 12 12 10" m="steel" w={2} fill="none" />
    <I d="M66 26l6-6 2 6z" m="steel" w={1.2} />
    <H d="M12 35h48" w={1.6} />
  </g>
);

const Whiskey = () => (
  <g>
    <S d={ell(50, 90, 28, 4)} o={0.4} />
    <I d="M42 6h16v8H42z" m="cream" w={1.4} />
    <I d="M42 14h16v14c12 4 18 12 18 22v34c0 4-4 6-8 6H32c-4 0-8-2-8-6V50c0-10 6-18 18-22z" m="glass" />
    <path d="M26 52h48v32c0 2-2 4-6 4H32c-4 0-6-2-6-4z" fill="url(#gk-orange)" stroke={INK} strokeWidth="1" />
    <I d="M30 56h40v22H30z" m="paper" w={1.4} />
    <Word y={70} text="XXX" size={12} fill="#7a1a0a" w={1} />
    <H d="M30 34c-2 6-2 12 0 18" w={2.2} />
  </g>
);

const Spurs = () => (
  <g>
    <S d={ell(50, 88, 30, 4)} o={0.4} />
    <path d="M14 50c0-14 14-22 30-22h6" stroke={INK} strokeWidth="10" fill="none" />
    <path d="M14 50c0-14 14-22 30-22h6" stroke="url(#gk-steel)" strokeWidth="6" fill="none" />
    <I d="M14 48h8v16h-8z" m="steel" w={1.4} />
    <I d="M50 24h12v8H50z" m="steel" w={1.4} />
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return <path key={i} d={`M74 30L${74 + Math.cos(a) * 16} ${30 + Math.sin(a) * 16}`} stroke={INK} strokeWidth="5" strokeLinecap="round" />;
    })}
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return <path key={i} d={`M74 30L${74 + Math.cos(a) * 14} ${30 + Math.sin(a) * 14}`} stroke="url(#gk-steel)" strokeWidth="2.6" strokeLinecap="round" />;
    })}
    <I d={circ(74, 30, 5)} m="gold" w={1.2} />
    <I d="M10 62c10 14 30 22 46 18l-2-8c-14 2-30-4-38-14z" m="leather" w={1.4} />
  </g>
);

const Bandit = () => (
  <g>
    <Body m="black" />
    <Neck m="tan" />
    <Ears m="tan" y={48} />
    <Head m="tan" y0={30} y1={70} hw={19} />
    <I d="M30 54c6-4 34-4 40 0l2 20c-6 6-14 8-22 8s-16-2-22-8z" m="red" w={1.6} />
    {[[38, 62], [50, 66], [62, 62], [44, 74], [56, 74]].map(([x, y]) => (
      <circle key={x + y} cx={x} cy={y} r="1.6" fill="#fff" opacity=".8" />
    ))}
    <path d="M70 58l14 6-10 4" stroke="url(#gk-red)" strokeWidth="4" fill="none" />
    <Eyes y={46} kind="angry" />
    <Brim m="black" y={32} band="red" />
  </g>
);

const LootBag = () => (
  <g>
    <S d={ell(50, 90, 30, 4)} o={0.4} />
    <I d="M38 30c-20 10-26 30-22 46 4 12 18 16 34 16s30-4 34-16c4-16-2-36-22-46z" m="canvas" />
    <I d="M36 22c4 6 24 6 28 0l-4 10H40z" m="canvas" w={1.4} />
    <path d="M36 30c8 4 20 4 28 0" stroke="url(#gk-leather)" strokeWidth="4" />
    <Word y={70} text="$" size={34} font="Cinzel" fill="#2a3a14" stroke="#e9dcb8" w={2} />
    {[[24, 86], [78, 88]].map(([x, y]) => (
      <I key={x} d={ell(x, y, 7, 3)} m="gold" w={1.2} />
    ))}
    <H d="M24 52c-2 8 0 18 4 24" w={2} />
  </g>
);

const BlownSafe = () => (
  <g>
    <Glow c="#ffb03a" r={36} o={0.45} />
    <I d="M14 20h60v70H14z" m="iron" />
    <I d="M20 26h48v58H20z" m="black" w={1.4} />
    {[[30, 70], [44, 64], [56, 72], [36, 56]].map(([x, y]) => (
      <I key={x + y} d={ell(x, y, 8, 4)} m="gold" w={1.2} />
    ))}
    <I d="M74 24l20 8v56l-20 2z" m="steel" />
    <I d={circ(84, 52, 6)} m="brass" w={1.4} />
    <path d="M14 20l-6-8M74 20l8-10M14 90l-8 4" stroke="#ffd23a" strokeWidth="2" />
    {[[8, 10], [86, 6], [6, 70]].map(([x, y]) => (
      <Spark key={x} x={x} y={y} r={4} c="#ffd23a" />
    ))}
  </g>
);

// ======================================================================================
// CARNIVAL HEAT
// ======================================================================================

const Plume = ({ cs = ["#ff3a8a", "#ffd23a", "#38d39f", "#3aa0ff", "#ff7a1a"], y = 30, spread = 40, n = 9 }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + ((i - (n - 1) / 2) / ((n - 1) / 2)) * (spread * (Math.PI / 180)) * 1.6;
      const x2 = 50 + Math.cos(a) * 46;
      const y2 = y + Math.sin(a) * 34;
      return <path key={i} d={`M50 ${y}Q${(50 + x2) / 2 + 6} ${(y + y2) / 2 - 4} ${x2} ${y2}`} stroke={cs[i % cs.length]} strokeWidth="9" strokeLinecap="round" fill="none" opacity=".95" />;
    })}
  </g>
);

const SambaDrummer = () => (
  <g>
    <Body m="yellow" />
    <path d="M24 78l52 16" stroke="url(#gk-green)" strokeWidth="6" />
    <Neck m="brown" />
    <Ears m="brown" y={48} />
    <Head m="brown" y0={28} y1={70} hw={19} />
    <I d="M28 36c0-14 44-14 44 0z" m="green" w={1.4} />
    <I d="M28 34h44v6H28z" m="yellow" w={1.2} />
    <Eyes y={48} kind="mad" />
    <Nose y={56} />
    <Mouth y={62} kind="grin" w={14} />
    <I d="M76 50l16-20 3 3-14 20z" m="wood" w={1.2} />
    <circle cx="95" cy="30" r="3" fill="url(#gkr-white)" stroke={INK} />
  </g>
);

const CarnivalQueen = () => (
  <g>
    <Plume y={30} spread={44} n={11} />
    <I d="M14 100c2-20 14-28 36-30 22 2 34 10 36 30z" m="pink" />
    {[22, 32, 44, 56, 68, 78].map((x, i) => (
      <circle key={x} cx={x} cy={84 + (i % 2) * 6} r="2.4" fill="url(#gkr-gold)" />
    ))}
    <Neck m="tan" />
    <Ears m="tan" y={48} />
    <Head m="tan" y0={30} y1={70} hw={19} />
    <I d="M26 32h48l-6 8H32z" m="gold" w={1.4} />
    <I d="M44 22l6-8 6 8-6 8z" m="red" w={1.2} />
    <Eyes y={48} kind="narrow" iris="#3a1a5a" />
    <path d="M34 44l8-2M66 44l-8-2" stroke={INK} strokeWidth="2" />
    <Nose y={56} />
    <Mouth y={62} kind="smirk" />
    <path d="M44 62c3 2 9 2 12 0" stroke="#d11a5a" strokeWidth="2.4" />
  </g>
);

const Parrot = () => (
  <g>
    <path d="M12 86h76" stroke="url(#gk-darkwood)" strokeWidth="7" strokeLinecap="round" />
    <I d="M44 76c-6 10-10 18-12 24l8-2 4 2 4-24z" m="blue" w={1.4} />
    <I d={smooth([[50, 14], [68, 22], [72, 42], [64, 66], [52, 84], [38, 76], [32, 54], [34, 28]])} m="red" />
    <I d="M44 46c-8 6-12 18-8 30 8-4 14-14 16-26z" m="blue" w={1.4} />
    <I d="M46 50c-4 4-6 10-6 16 4-2 8-8 10-14z" m="yellow" w={1} />
    <I d="M60 22c8 0 14 6 12 16-2 6-8 6-12 4z" m="cream" w={1.4} />
    <path d="M64 40c4 2 6 6 4 10" stroke={INK} strokeWidth="1.6" fill="none" />
    <I d={ell(54, 28, 6, 5)} m="white" w={1.2} />
    <circle cx="55" cy="28" r="2.4" fill={INK} />
  </g>
);

const Headdress = () => (
  <g>
    <Plume y={60} spread={50} n={13} />
    <I d="M14 70c10-10 62-10 72 0l-4 10c-12-6-52-6-64 0z" m="gold" />
    {[24, 36, 50, 64, 76].map((x, i) => (
      <I key={x} d={circ(x, 72, i === 2 ? 6 : 4)} m={["red", "green", "blue", "green", "red"][i]} w={1.2} />
    ))}
    {[20, 34, 48, 62, 76].map((x) => (
      <path key={x} d={`M${x} 80v10`} stroke="url(#gk-gold)" strokeWidth="2" />
    ))}
  </g>
);

const Maracas = () => (
  <g>
    {[[-25, "red", "yellow"], [25, "green", "orange"]].map(([r, a, b]) => (
      <g key={r} transform={`rotate(${r} 50 90)`}>
        <I d="M47 58h6v36h-6z" m="wood" w={1.2} />
        <I d={ell(50, 36, 16, 24)} m={a} />
        <path d="M36 30c8 4 20 4 28 0M35 44c8 4 22 4 30 0" stroke={`url(#gk-${b})`} strokeWidth="4" fill="none" />
        <H d="M40 22c2-4 6-6 10-6" w={2} />
      </g>
    ))}
  </g>
);

const Cocktail = () => (
  <g>
    <S d={ell(50, 90, 24, 4)} o={0.4} />
    <I d="M20 20h60L56 54v26h12v8H32v-8h12V54z" m="glass" />
    <path d="M24 24h52L54 50h-8z" fill="url(#gk-orange)" stroke={INK} strokeWidth="1" />
    <path d="M30 34h40" stroke="url(#gk-pink)" strokeWidth="4" opacity=".9" />
    <I d={circ(72, 20, 10)} m="yellow" w={1.4} />
    <path d="M72 10v20M62 20h20M65 13l14 14M79 13L65 27" stroke={INK} strokeWidth=".8" opacity=".5" />
    <I d="M30 6l12 24" m="red" w={3} fill="none" />
    <I d="M24 6c6-6 14-4 16 2-6 0-10 0-16-2z" m="green" w={1.2} />
  </g>
);

const Pineapple = () => (
  <g>
    <S d={ell(50, 92, 24, 4)} o={0.4} />
    <I d="M50 34c-10-10-12-24-8-30 4 6 6 12 8 18 2-6 4-12 8-18 4 6 2 20-8 30zM50 34c-14-4-22-14-22-22 8 4 14 10 22 22zM50 34c14-4 22-14 22-22-8 4-14 10-22 22z" m="green" />
    <I d={ell(50, 64, 22, 28)} m="yellow" />
    {[44, 54, 64, 74, 84].map((y) => (
      <path key={y} d={`M30 ${y - 14}l40 22M30 ${y}l32-18`} stroke={INK} strokeWidth="1" opacity=".5" />
    ))}
    <H d="M34 54c-2 8 0 18 4 24" w={2} />
  </g>
);

const Tambourine = () => (
  <g>
    <S d={ell(52, 86, 34, 5)} o={0.4} />
    <path d={ell(50, 50, 36, 34)} fill="none" stroke={INK} strokeWidth="14" />
    <path d={ell(50, 50, 36, 34)} fill="none" stroke="url(#gk-red)" strokeWidth="10" />
    <I d={ell(50, 50, 30, 28)} m="cream" />
    {[0, 60, 120, 180, 240, 300].map((a) => {
      const r = (a * Math.PI) / 180;
      return <I key={a} d={ell(50 + Math.cos(r) * 36, 50 + Math.sin(r) * 34, 5, 3)} m="gold" w={1.2} />;
    })}
    {[[-30, "#ff3a8a"], [0, "#ffd23a"], [30, "#38d39f"]].map(([o, c]) => (
      <path key={o} d={`M50 84c${o * 0.4} 6 ${o * 0.6} 10 ${o * 0.8} 14`} stroke={c} strokeWidth="3" fill="none" />
    ))}
    <path d="M36 40c4-6 10-8 16-8" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
  </g>
);

const FeatherMask = () => (
  <g>
    <Plume y={36} spread={30} n={7} cs={["#ff3a8a", "#ffd23a", "#3aa0ff", "#38d39f"]} />
    <I d="M8 50c6-10 22-14 42-6 20-8 36-4 42 6-2 18-16 24-28 22-6-1-10-6-14-6s-8 5-14 6c-12 2-26-4-28-22z" m="gold" />
    <I d={ell(32, 54, 10, 7)} m="black" w={1.6} />
    <I d={ell(68, 54, 10, 7)} m="black" w={1.6} />
    {[[18, 48], [82, 48], [50, 48], [24, 64], [76, 64]].map(([x, y]) => (
      <I key={x + y} d={circ(x, y, 2.6)} m="red" w={0.8} />
    ))}
    <path d="M22 44c8-4 16-4 22 0M56 44c6-4 14-4 22 0" stroke="#fff" strokeWidth="1.6" opacity=".5" fill="none" />
  </g>
);

const ParadeFloat = () => (
  <g>
    <Glow c="#ff3a8a" o={0.35} />
    <Plume y={36} spread={36} n={9} />
    <I d="M10 52h80l-6 24H16z" m="purple" />
    {[18, 34, 50, 66, 82].map((x, i) => (
      <circle key={x} cx={x} cy={60} r="3" fill={["#ffd23a", "#ff3a8a", "#38d39f", "#3aa0ff", "#ffd23a"][i]} stroke={INK} />
    ))}
    <path d="M14 70h72" stroke="url(#gk-gold)" strokeWidth="3" />
    {[26, 74].map((x) => (
      <g key={x}>
        <I d={circ(x, 84, 9)} m="black" />
        <I d={circ(x, 84, 4)} m="gold" w={1} />
      </g>
    ))}
  </g>
);

const Surdo = () => (
  <g>
    <Glow c="#ffd23a" o={0.35} />
    <S d={ell(52, 90, 34, 5)} o={0.4} />
    <I d="M14 30v46c0 8 16 14 36 14s36-6 36-14V30z" m="green" />
    <path d="M14 30l12 58M30 34l12 56M50 36v54M70 34l-12 56M86 30L74 88" stroke="url(#gk-gold)" strokeWidth="2.4" />
    <path d="M14 76c0 8 16 14 36 14s36-6 36-14" stroke="url(#gk-yellow)" strokeWidth="5" fill="none" />
    <I d={ell(50, 30, 36, 12)} m="cream" />
    <I d="M70 22c8-8 16-14 24-14l-2 6c-6 0-12 4-18 10z" m="wood" w={1.2} />
    <I d={ell(68, 24, 6, 4)} m="white" w={1.2} />
  </g>
);

// ======================================================================================
// CHARM CAULDRON
// ======================================================================================

const PotOfGold = () => (
  <g>
    <Glow c="#ffd75e" y={36} o={0.45} />
    {[[30, 34], [44, 26], [58, 24], [70, 32], [38, 20], [52, 16], [64, 18]].map(([x, y]) => (
      <I key={x + y} d={ell(x, y, 8, 4)} m="gold" w={1.2} />
    ))}
    <I d="M14 40c0-4 72-4 72 0l-6 36c-2 10-16 16-30 16s-28-6-30-16z" m="black" />
    <I d="M10 38c2-6 78-6 80 0v6c-6 4-74 4-80 0z" m="iron" w={1.6} />
    <H d="M22 50c2 12 6 24 14 30" w={2.4} />
    {[30, 70].map((x) => (
      <I key={x} d={`M${x - 3} 86h6v8h-6z`} m="iron" w={1} />
    ))}
  </g>
);

const Rainbow = () => (
  <g>
    <S d={ell(50, 86, 40, 5)} o={0.35} />
    {["#ff3a3a", "#ff8a1a", "#ffd23a", "#38d39f", "#3aa0ff", "#8a5cff"].map((c, i) => (
      <path key={c} d={`M${10 + i * 5} 80a${40 - i * 5} ${44 - i * 5} 0 0 1 ${80 - i * 10} 0`} stroke={c} strokeWidth="5.6" fill="none" />
    ))}
    <path d="M8 80a42 46 0 0 1 84 0M38 80a12 16 0 0 1 24 0" stroke={INK} strokeWidth="1.6" fill="none" />
    {[[16, 80], [84, 80]].map(([x, y]) => (
      <I key={x} d={`M${x - 14} ${y + 4}c4-12 24-12 28 0z`} m="white" />
    ))}
  </g>
);

const Horseshoe = () => (
  <g>
    <Glow c="#ffd75e" o={0.3} />
    <path d="M26 84V46c0-14 10-26 24-26s24 12 24 26v38" stroke={INK} strokeWidth="20" fill="none" />
    <path d="M26 84V46c0-14 10-26 24-26s24 12 24 26v38" stroke="url(#gk-gold)" strokeWidth="15" fill="none" />
    {[[26, 50], [26, 68], [74, 50], [74, 68], [36, 30], [64, 30]].map(([x, y]) => (
      <circle key={x + y} cx={x} cy={y} r="2" fill={INK} />
    ))}
    <path d="M20 50c0-14 8-26 22-30" stroke="#fff" strokeWidth="2.4" opacity=".5" fill="none" />
    <Spark x={78} y={20} r={5} />
  </g>
);

const Ladybird = () => (
  <g>
    <S d={ell(52, 88, 30, 4)} o={0.35} />
    <path d="M30 40l-12-6M30 54l-16 0M32 68l-12 8M70 40l12-6M70 54l16 0M68 68l12 8" stroke={INK} strokeWidth="2.4" />
    <I d={ell(50, 26, 14, 10)} m="black" />
    <I d={ell(50, 58, 26, 30)} m="red" />
    <path d="M50 30v58" stroke={INK} strokeWidth="2" />
    {[[38, 46, 6], [62, 46, 6], [36, 66, 5], [64, 66, 5], [44, 80, 4], [56, 80, 4]].map(([x, y, r]) => (
      <circle key={x + y} cx={x} cy={y} r={r} fill={INK} />
    ))}
    <path d="M44 18l-6-10M56 18l6-10" stroke={INK} strokeWidth="1.6" />
    <H d="M32 46c2-8 6-12 12-14" w={2.4} />
  </g>
);

const Toadstool = () => (
  <g>
    <S d={ell(50, 90, 26, 4)} o={0.4} />
    <I d="M40 50h20l4 40H36z" m="cream" />
    <I d="M8 54c0-26 20-40 42-40s42 14 42 40c-10 4-74 4-84 0z" m="red" />
    {[[30, 30, 6], [54, 24, 5], [72, 38, 6], [44, 42, 4], [20, 46, 3]].map(([x, y, r]) => (
      <I key={x} d={circ(x, y, r)} m="white" w={1} />
    ))}
    <I d="M38 62c6 4 18 4 24 0v4c-6 4-18 4-24 0z" m="white" w={1} />
    <H d="M20 40c4-10 12-18 22-20" w={2.4} />
  </g>
);

const Acorn = () => (
  <g transform="rotate(-12 50 50)">
    <S d={ell(52, 92, 22, 4)} o={0.4} />
    <I d="M30 46c0 24 8 40 20 44 12-4 20-20 20-44z" m="brown" />
    <I d="M24 48c0-18 12-28 26-28s26 10 26 28c-6 4-46 4-52 0z" m="khaki" />
    {[30, 40, 50, 60, 70].map((x) => (
      <path key={x} d={`M${x} 26l-4 20M${x - 4} 26l4 20`} stroke={INK} strokeWidth="1" opacity=".4" />
    ))}
    <I d="M48 20c0-8 4-12 8-14l2 4c-4 2-6 6-6 10z" m="darkwood" w={1.2} />
    <H d="M36 54c0 12 4 24 10 30" w={2.4} />
  </g>
);

const Cauldron = () => (
  <g>
    <Glow c="#7cff6a" y={30} o={0.5} />
    {[[40, 22], [56, 14], [62, 26]].map(([x, y], i) => (
      <I key={x} d={circ(x, y, 6 - i)} m="slime" w={1} />
    ))}
    <I d="M12 40c0-4 76-4 76 0l-4 30c-4 14-18 20-34 20S20 84 16 70z" m="black" />
    <path d="M14 40c6-6 66-6 72 0" stroke="url(#gk-slime)" strokeWidth="8" />
    <I d="M8 38c2-6 82-6 84 0v6c-6 4-78 4-84 0z" m="iron" w={1.6} />
    <Clover />
    <H d="M22 50c2 12 6 22 12 28" w={2.4} />
  </g>
);

const LuckCoinEmblem = () => (
  <g transform="translate(50 50) scale(.9) translate(-50 -50)">
    <Clover />
  </g>
);

// ======================================================================================
// NORTH STAR NIGHT
// ======================================================================================

const Snowman = () => (
  <g>
    <S d={ell(50, 92, 30, 4)} o={0.4} />
    <I d={circ(50, 70, 24)} m="white" />
    <I d={circ(50, 34, 18)} m="white" />
    <I d="M30 48c10 8 30 8 40 0l2 6c-12 8-32 8-44 0z" m="red" w={1.4} />
    <I d="M64 52l10 18-6 2-8-16z" m="red" w={1.2} />
    <I d="M34 20h32l-2-14H36z" m="black" w={1.4} />
    <I d="M28 20h44v4H28z" m="black" w={1.4} />
    <circle cx="44" cy="32" r="2.4" fill={INK} />
    <circle cx="56" cy="32" r="2.4" fill={INK} />
    <I d="M50 36l14 4-14 2z" m="orange" w={1} />
    {[64, 74, 84].map((y) => (
      <circle key={y} cx="50" cy={y} r="2.4" fill={INK} />
    ))}
    <path d="M28 66l-16-10M72 66l16-10" stroke="url(#gk-darkwood)" strokeWidth="3" />
  </g>
);

const Reindeer = () => (
  <g>
    <path d="M30 30c-6-8-6-18-2-26M28 18l-10-4M70 30c6-8 6-18 2-26M72 18l10-4" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M30 30c-6-8-6-18-2-26M28 18l-10-4M70 30c6-8 6-18 2-26M72 18l10-4" stroke="url(#gk-khaki)" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <I d="M26 40l-10-6 6 14zM74 40l10-6-6 14z" m="brown" w={1.4} />
    <I d={sym([[50, 28], [36, 32], [30, 48], [36, 70], [44, 84], [50, 88, 1]])} m="brown" />
    <I d={circ(50, 82, 8)} m="red" />
    <circle cx="47" cy="79" r="2.4" fill="#fff" opacity=".7" />
    <I d={ell(40, 52, 4, 4.6)} m="white" w={1} />
    <I d={ell(60, 52, 4, 4.6)} m="white" w={1} />
    <circle cx="41" cy="53" r="2.2" fill={INK} />
    <circle cx="59" cy="53" r="2.2" fill={INK} />
    <path d="M24 92c8-6 44-6 52 0" stroke="url(#gk-red)" strokeWidth="6" fill="none" />
  </g>
);

const GiftSack = () => (
  <g>
    <S d={ell(50, 90, 30, 4)} o={0.4} />
    <I d="M30 16h18v18H30z" m="green" w={1.4} />
    <I d="M52 10h20v22H52z" m="blue" w={1.4} />
    <path d="M39 16v18M62 10v22" stroke="url(#gk-gold)" strokeWidth="3" />
    <I d="M24 40c-10 14-12 34-6 44 6 8 18 8 32 8s26 0 32-8c6-10 4-30-6-44z" m="red" />
    <I d="M22 34c8 6 48 6 56 0l-2 8c-10 4-42 4-52 0z" m="white" w={1.4} />
    <H d="M24 52c-2 10 0 22 4 28" w={2.4} />
  </g>
);

const Gingerbread = () => (
  <g>
    <S d={ell(50, 92, 28, 4)} o={0.4} />
    <I d="M40 38c-6 0-10-6-10-14s8-14 20-14 20 6 20 14-4 14-10 14h20c6 0 8 8 2 10l-16 4 4 32c0 6-6 8-10 4l-10-14-10 14c-4 4-10 2-10-4l4-32-16-4c-6-2-4-10 2-10z" m="rust" />
    <path d="M40 38c-6 0-10-6-10-14s8-14 20-14 20 6 20 14-4 14-10 14h20c6 0 8 8 2 10l-16 4 4 32c0 6-6 8-10 4l-10-14-10 14c-4 4-10 2-10-4l4-32-16-4c-6-2-4-10 2-10z" stroke="#fff" strokeWidth="1.6" strokeDasharray="2 3" fill="none" transform="translate(50 50) scale(.9) translate(-50 -50)" />
    <circle cx="44" cy="22" r="2.4" fill={INK} />
    <circle cx="56" cy="22" r="2.4" fill={INK} />
    <path d="M44 30c3 3 9 3 12 0" stroke="#fff" strokeWidth="1.6" fill="none" />
    {[48, 58, 68].map((y, i) => (
      <circle key={y} cx="50" cy={y} r="3" fill={["#ff3a3a", "#38d39f", "#ffd23a"][i]} stroke={INK} />
    ))}
  </g>
);

const CandyCane = () => (
  <g transform="rotate(15 50 50)">
    <path d="M58 94V30c0-12-8-20-18-20S22 18 22 28" stroke={INK} strokeWidth="18" fill="none" strokeLinecap="round" />
    <path d="M58 94V30c0-12-8-20-18-20S22 18 22 28" stroke="url(#gk-white)" strokeWidth="13" fill="none" strokeLinecap="round" />
    <path d="M58 94V30c0-12-8-20-18-20S22 18 22 28" stroke="url(#gk-red)" strokeWidth="13" fill="none" strokeDasharray="6 7" strokeLinecap="butt" />
    <path d="M54 88V32" stroke="#fff" strokeWidth="2" opacity=".5" />
    <I d="M44 60l-12 6 12 6 12-6z" m="green" w={1.2} />
  </g>
);

const Bauble = ({ m = "red" }) => (
  <g>
    <path d="M50 4v14" stroke="url(#gk-gold)" strokeWidth="2" />
    <I d="M42 14h16v10H42z" m="gold" w={1.4} />
    <I d={circ(50, 56, 32)} m={m} />
    <path d="M20 50c10 6 50 6 60 0M18 62c10 6 54 6 64 0" stroke="url(#gk-gold)" strokeWidth="3" fill="none" />
    {[32, 50, 68].map((x) => (
      <Star key={x} x={x} y={56} r={4} m="gold" />
    ))}
    <path d="M30 38c4-6 10-10 18-10" stroke="#fff" strokeWidth="3" opacity=".6" fill="none" />
  </g>
);

const Stocking = () => (
  <g transform="rotate(-8 50 50)">
    <I d="M30 26h32v40l18 10c8 4 8 18-4 18H44c-10 0-16-8-16-16z" m="red" />
    <I d="M26 14h40v16H26z" m="white" />
    {[[64, 84], [44, 50], [52, 64]].map(([x, y]) => (
      <Star key={x} x={x} y={y} r={4} m="white" />
    ))}
    <path d="M30 76c8 0 12 4 14 12" stroke="#fff" strokeWidth="3" opacity=".5" fill="none" />
    <I d="M56 6l6 10-8-2z" m="green" w={1.2} />
    <I d={circ(48, 8, 4)} m="gold" w={1} />
  </g>
);

const SleighBell = () => (
  <g>
    <S d={ell(52, 88, 30, 4)} o={0.4} />
    <path d="M20 22c10-12 50-12 60 0" stroke="url(#gk-red)" strokeWidth="6" fill="none" />
    <path d="M20 22c10-12 50-12 60 0" stroke={INK} strokeWidth="1" fill="none" />
    {[[34, 54], [66, 54]].map(([x, y]) => (
      <g key={x}>
        <I d={circ(x, y, 18)} m="gold" />
        <path d={`M${x - 18} ${y}h36`} stroke={INK} strokeWidth="1.4" />
        <I d={`M${x - 6} ${y + 6}h12v3H${x - 6}z`} m="black" w={0.8} />
        <circle cx={x} cy={y + 10} r="2.4" fill={INK} />
        <path d={`M${x - 10} ${y - 8}c3-4 6-6 10-6`} stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
      </g>
    ))}
    <path d="M34 36v-12M66 36v-12" stroke="url(#gk-gold)" strokeWidth="3" />
    <I d="M44 20c-8-8-14-4-12 2 4 2 8 0 12-2zM56 20c8-8 14-4 12 2-4 2-8 0-12-2z" m="green" w={1.2} />
  </g>
);

const NorthStar = () => (
  <g>
    <Glow c="#fff2a8" r={42} o={0.55} />
    <I d="M50 2l6 36 36 12-36 12-6 36-6-36L8 50l36-12z" m="gold" />
    <I d="M50 20l3 18 18 12-18 12-3 18-3-18-18-12 18-12z" m="white" w={1} />
    <Spark x={50} y={50} r={8} />
    {[[20, 20], [80, 22], [78, 80], [22, 78]].map(([x, y]) => (
      <Spark key={x + y} x={x} y={y} r={3} c="#fff6c8" />
    ))}
  </g>
);

// ======================================================================================
// OVERLOAD CIRCUIT
// ======================================================================================

const RobotHead = () => (
  <g>
    <Body m="steel" />
    <I d="M47 4h6v12h-6z" m="iron" w={1.2} />
    <I d={circ(50, 6, 4)} m="red" w={1} />
    <I d="M18 18h64v48c0 4-4 8-8 8H26c-4 0-8-4-8-8z" m="steel" />
    <I d="M10 34h8v18h-8zM82 34h8v18h-8z" m="iron" w={1.2} />
    <I d="M26 28h48v18H26z" m="black" w={1.4} />
    <circle cx="38" cy="37" r="5" fill="#ff3a2a" />
    <circle cx="62" cy="37" r="5" fill="#ff3a2a" />
    <circle cx="38" cy="37" r="9" fill="#ff3a2a" opacity=".3" />
    <circle cx="62" cy="37" r="9" fill="#ff3a2a" opacity=".3" />
    <I d="M32 54h36v10H32z" m="iron" w={1.2} />
    {[38, 44, 50, 56, 62].map((x) => (
      <path key={x} d={`M${x} 54v10`} stroke={INK} strokeWidth="1.2" />
    ))}
    <Bolt x1={74} y1={20} x2={92} y2={8} seed={11} c="#7af6ff" w={1.4} />
    <path d="M22 22l8 8" stroke={INK} strokeWidth="1.2" opacity=".6" />
  </g>
);

const TeslaCoil = () => (
  <g>
    <I d="M30 82h40l6 12H24z" m="iron" />
    <I d="M40 34h20v48H40z" m="copper" />
    {[38, 44, 50, 56, 62, 68, 74].map((y) => (
      <path key={y} d={`M40 ${y}h20`} stroke={INK} strokeWidth="1.2" opacity=".6" />
    ))}
    <I d={ell(50, 26, 22, 10)} m="steel" />
    <Glow c="#7af6ff" y={20} r={30} o={0.45} />
    <Bolt x1={30} y1={22} x2={6} y2={8} seed={13} c="#c6f6ff" w={1.6} />
    <Bolt x1={70} y1={22} x2={94} y2={12} seed={15} c="#c6f6ff" w={1.6} />
    <Bolt x1={50} y1={18} x2={54} y2={2} seed={17} c="#c6f6ff" w={1.4} />
  </g>
);

const Battery = () => (
  <g transform="rotate(-20 50 50)">
    <S d={ell(52, 88, 24, 4)} o={0.4} />
    <I d="M42 6h16v8H42z" m="steel" w={1.4} />
    <I d="M28 14h44v76H28z" m="black" />
    <I d="M28 14h44v24H28z" m="copper" w={1.6} />
    <I d="M32 48h36v8H32zM32 60h36v8H32zM32 72h36v8H32z" m="acid" w={1} />
    <Word y={32} text="+" size={20} fill="#fff" w={2} />
    <H d="M32 18v66" w={1.6} />
  </g>
);

const Bulb = () => (
  <g>
    <Glow c="#ffe27a" y={40} r={36} o={0.55} />
    <I d="M50 8c18 0 30 12 30 28 0 12-8 18-12 26v10H32V62c-4-8-12-14-12-26C20 20 32 8 50 8z" m="glass" />
    <path d="M42 62c0-14-6-18-6-26M58 62c0-14 6-18 6-26M36 36c4 4 8-4 14 0s10-4 14 0" stroke="#ffb03a" strokeWidth="2" fill="none" />
    <I d="M32 72h36v6H32zM34 78h32v6H34zM38 84h24v6H38z" m="steel" w={1.2} />
    <path d="M30 22c4-6 10-10 16-10" stroke="#fff" strokeWidth="3" opacity=".7" fill="none" />
    <Zap seed={3} />
  </g>
);

const Plug = () => (
  <g transform="rotate(-25 50 50)">
    <path d="M50 66c0 14-6 22-20 26" stroke={INK} strokeWidth="9" fill="none" />
    <path d="M50 66c0 14-6 22-20 26" stroke="url(#gk-black)" strokeWidth="5" fill="none" />
    <I d="M30 30h40v30c0 6-8 10-20 10s-20-4-20-10z" m="black" />
    <I d="M36 10h8v22h-8zM56 10h8v22h-8z" m="brass" />
    <Bolt x1={40} y1={8} x2={30} y2={-2} seed={21} c="#c6f6ff" w={1.4} />
    <Bolt x1={60} y1={8} x2={70} y2={-2} seed={23} c="#c6f6ff" w={1.4} />
    <H d="M34 36v18" w={2} />
  </g>
);

const Fuse = () => (
  <g transform="rotate(-30 50 50)">
    <S d={ell(52, 80, 30, 4)} o={0.4} />
    <I d="M16 36h14v28H16zM70 36h14v28H70z" m="brass" />
    <I d="M30 38h40v24H30z" m="glass" />
    <path d="M30 50c6-4 10 4 14 0s6-6 8-2" stroke="#ffd23a" strokeWidth="1.6" fill="none" />
    <path d="M56 46c4 4 8 8 14 4" stroke="#7a4a1a" strokeWidth="1.6" fill="none" />
    <Spark x={54} y={48} r={6} c="#ffd23a" />
    <path d="M34 40h30" stroke="#fff" strokeWidth="1.6" opacity=".5" />
    <path d="M50 30c-2-6 2-10 0-16M58 30c2-6-2-10 0-14" stroke="#9aa" strokeWidth="1.6" opacity=".6" fill="none" />
  </g>
);

const Gear = () => (
  <g>
    <S d={ell(52, 90, 30, 4)} o={0.4} />
    {Array.from({ length: 10 }, (_, i) => (
      <I key={i} d="M44 8h12l2 12H42z" m="steel" w={1.2} transform={`rotate(${i * 36} 50 50)`} />
    ))}
    <I d={circ(50, 50, 32)} m="steel" />
    <I d={circ(50, 50, 12)} m="black" w={1.4} />
    {[0, 90, 180, 270].map((a) => (
      <I key={a} d={circ(50 + Math.cos((a * Math.PI) / 180) * 22, 50 + Math.sin((a * Math.PI) / 180) * 22, 5)} m="iron" w={1} />
    ))}
    <path d="M26 36c4-8 12-14 20-14" stroke="#fff" strokeWidth="2.4" opacity=".6" fill="none" />
  </g>
);

const Chip = () => (
  <g>
    <S d={ell(52, 90, 30, 4)} o={0.4} />
    {[26, 38, 50, 62, 74].map((v) => (
      <g key={v}>
        <path d={`M${v} 8v14M${v} 78v14M8 ${v}h14M78 ${v}h14`} stroke="url(#gk-gold)" strokeWidth="4" />
        <path d={`M${v} 8v14M${v} 78v14M8 ${v}h14M78 ${v}h14`} stroke={INK} strokeWidth="1" opacity=".4" />
      </g>
    ))}
    <I d="M20 20h60v60H20z" m="black" />
    <I d="M32 32h36v36H32z" m="slate" w={1.4} />
    <path d="M38 40h24M38 50h16M38 60h20" stroke="#7af6ff" strokeWidth="1.6" opacity=".7" />
    <circle cx="26" cy="26" r="2" fill="#fff" opacity=".6" />
  </g>
);

const Diode = () => (
  <g transform="rotate(-20 50 50)">
    <Glow c="#ff3a3a" y={40} r={26} o={0.5} />
    <path d="M42 66v28M58 66v20" stroke="url(#gk-steel)" strokeWidth="3" />
    <I d="M32 44c0-20 8-30 18-30s18 10 18 30v18H32z" m="red" />
    <I d="M28 62h44v6H28z" m="red" w={1.4} />
    <path d="M40 24c2-4 6-6 10-6" stroke="#fff" strokeWidth="3" opacity=".7" fill="none" />
    <path d="M46 52l4-12 4 12M44 40h12" stroke={INK} strokeWidth="1.2" opacity=".5" fill="none" />
  </g>
);

const SurgeBolt = () => (
  <g>
    <Glow c="#7af6ff" r={42} o={0.55} />
    <I d="M58 4L22 54h22L34 96l44-56H54z" m="yellow" />
    <path d="M58 4L22 54h22L34 96" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
    <Bolt x1={16} y1={20} x2={30} y2={36} seed={25} c="#c6f6ff" w={1.4} />
    <Bolt x1={84} y1={62} x2={70} y2={80} seed={27} c="#c6f6ff" w={1.4} />
  </g>
);

const CircuitWild = () => (
  <g>
    <WildBurst m="pink" ray="ice" />
  </g>
);

// ======================================================================================

const DUSK = { bison: "slate", horse: "rust", cougar: "sand", eagle: "orange", A: "brown", K: "rust", Q: "red", J: "sand", W: "violet", S: "orange" };

export const FRONTIER = {
  duskwolf: machine("duskwolf", {
    tile: Hide,
    plate: WoodSign,
    glow: "#ff8a3a",
    tones: DUSK,
    art: {
      bison: () => <WolfHead m="slate" />,
      horse: Elk,
      cougar: Hawk,
      eagle: Rattler,
      A: Arrowhead,
      K: Feather,
      Q: Campfire,
      J: Cactus,
      W: HowlingWolf,
      S: MoonDrum,
    },
    coin: makeCoin({ metal: "copper", emblem: () => <WolfHead m="iron" howl />, ink: "#3a1606" }),
  }),

  sparklersky: machine("sparklersky", {
    tile: Bunting,
    plate: ({ word }) => <StencilPlate word={word} band="#f2f2f2" ink="#14286b" />,
    glow: "#7ac6ff",
    tones: { rocket: "navy", drum: "red", balloon: "sky", spark: "navy", A: "orange", K: "violet", Q: "white", J: "red", W: "gold" },
    art: { rocket: BaldEagle, drum: Mortar, balloon: MarchDrum, spark: StarHat, A: HotDog, K: Sparkler, Q: BuntingFan, J: ColaCup, W: Torch },
    coin: makeCoin({ metal: "gold", emblem: () => <Star r={32} m="white" />, ink: "#14286b" }),
  }),

  safecracker: machine("safecracker", {
    tile: Adobe,
    plate: WoodSign,
    glow: "#ffb03a",
    tones: { H1: "brown", H2: "sand", H3: "cream", H4: "rust", L1: "red", L2: "slate", L3: "orange", L4: "ash", W: "black", C: "gold" },
    art: { H1: Gunslinger, H2: Sheriff, H3: Clerk, H4: Stallion, L1: Dynamite, L2: Revolver, L3: Whiskey, L4: Spurs, W: Bandit },
    coin: makeCoin({ metal: "gold", emblem: LootBag, ink: "#3a1f02" }),
    collector: [BlownSafe, "black"],
  }),

  carnivalheat: machine("carnivalheat", {
    tile: Sequins,
    plate: MarqueePlate,
    glow: "#ff3a8a",
    tones: { H1: "green", H2: "pink", H3: "teal", H4: "violet", L1: "orange", L2: "pink", L3: "green", L4: "red", W: "gold", M: "violet", S: "green" },
    art: { H1: SambaDrummer, H2: CarnivalQueen, H3: Parrot, H4: Headdress, L1: Maracas, L2: Cocktail, L3: Pineapple, L4: Tambourine, W: FeatherMask, M: ParadeFloat, S: Surdo },
  }),

  charmcauldron: machine("charmcauldron", {
    tile: Moss,
    plate: ({ word }) => <RibbonPlate word={word} band="#14532d" />,
    glow: "#7cff6a",
    tones: { s7: "gold", st: "sky", ml: "green", gr: "olive", or: "green", lm: "moss", ch: "brown", W: "violet" },
    art: { s7: PotOfGold, st: Rainbow, ml: Horseshoe, gr: Clover, or: Ladybird, lm: Toadstool, ch: Acorn, W: Cauldron },
    coin: makeCoin({ metal: "gold", emblem: LuckCoinEmblem, ink: "#14532d" }),
  }),

  northstar: machine("northstar", {
    tile: Knit,
    plate: IcePlate,
    glow: "#fff2a8",
    tones: { s7: "sky", bl: "brown", ml: "red", gr: "orange", pl: "white", or: "green", lm: "red", ch: "green", S: "navy" },
    words: { S: "SCATTER" },
    art: { s7: Snowman, bl: Reindeer, ml: GiftSack, gr: Gingerbread, pl: CandyCane, or: () => <Bauble m="red" />, lm: Stocking, ch: SleighBell, S: NorthStar },
  }),

  overloadcircuit: machine("overloadcircuit", {
    tile: Board,
    plate: ({ word }) => <StencilPlate word={word} band="#7af6ff" ink="#0b2a3a" />,
    glow: "#7af6ff",
    tones: { s7: "black", bl: "slate", hs: "teal", bar: "acid", ml: "gold", gr: "slate", or: "orange", pl: "ash", lm: "green", ch: "red", W: "cyan", S: "navy" },
    art: {
      s7: () => (
        <g>
          <Glow c="#ff3a8a" o={0.5} />
          <Seven m="pink" rim="steel" />
        </g>
      ),
      bl: RobotHead,
      hs: TeslaCoil,
      bar: Battery,
      ml: Bulb,
      gr: Plug,
      or: Fuse,
      pl: Gear,
      lm: Chip,
      ch: Diode,
      W: CircuitWild,
      S: SurgeBolt,
    },
    coin: makeCoin({ metal: "steel", emblem: SurgeBolt, ink: "#0b2a3a" }),
  }),
};

export { Glow, Star, WolfHead, Feather, Campfire, Cactus };
