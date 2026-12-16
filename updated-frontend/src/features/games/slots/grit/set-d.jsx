// Outlaw Ridge (bounty hunters), Boomtown Marshal (frontier town), Bayou Bounty (swamp),
// Marsh Decoy (duck hunt), Mudcat Run (catfish river) and Lodge Happy Hour (hunting-lodge bar).
// Our own painted-ink drawings.
import { H, I, INK, L, S, Spark, Splat, Word, box, circ, ell, smooth, sym } from "./kit";
import { Body, Ears, Eyes, Head, Mouth, Neck, Nose, Scar, Stubble } from "./people";
import { machine, makeCoin } from "./tiles";
import { BarTop, BrassPlate, Camo, Notice, Planks, RopePlate, StencilPlate, Swamp, Tin, WoodSign } from "./tiles-2";

const Hat = ({ m = "leather", y = 30, band = "black" }) => (
  <g>
    <I d={`M28 ${y}c0-14 6-22 22-22s22 8 22 22z`} m={m} />
    <path d={`M34 ${y - 14}c4-4 12-4 16 0 4-4 12-4 16 0`} stroke={INK} strokeWidth="1.2" fill="none" opacity=".6" />
    <I d={`M${50 - 7} ${y - 6}h14v5h-14z`} m={band} w={1} />
    <I d={`M10 ${y + 2}c10-6 70-6 80 0-4 6-12 6-16 4H26c-4 2-12 2-16-4z`} m={m} />
  </g>
);
const Bottle = ({ m = "brown", label = "paper", text, x = 50 }) => (
  <g transform={`translate(${x - 50} 0)`}>
    <I d={box(45, 8, 10, 8, 1)} m="darkwood" w={1.4} />
    <I d="M45 16h10v14c10 4 14 10 14 20v38c0 4-3 6-6 6H37c-3 0-6-2-6-6V50c0-10 4-16 14-20z" m={m} o={0.95} />
    <I d={box(34, 54, 32, 24, 2)} m={label} w={1.4} />
    {text && <Word y={70} text={text} size={9} font="Cinzel" weight="900" fill="#3a1a04" stroke="none" w={0} />}
    <H d="M36 48v38" o={0.55} w={2} />
  </g>
);

// ======================================================================================
// OUTLAW RIDGE
// ======================================================================================

const Bounty = () => (
  <g>
    <Body m="leather" />
    <path d="M24 82l52-10" stroke="url(#gk-leather)" strokeWidth="6" />
    {[30, 38, 46, 54, 62, 70].map((x, i) => (
      <I key={x} d={box(x, 74 - i * 1.6, 3, 7, 1)} m="brass" w={0.7} />
    ))}
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d="M30 52c6 6 14 8 20 8s14-2 20-8l2 14c-6 6-14 8-22 8s-16-2-22-8z" m="red" />
    <path d="M36 60l4 8M50 62v8M62 60l-4 8" stroke="#5a0606" strokeWidth="1" />
    <Hat y={32} />
    <Eyes y={44} kind="narrow" />
    <Nose y={52} />
    <Scar d="M34 34l6 16" />
  </g>
);

const Preacher = () => (
  <g>
    <Body m="black" />
    <path d="M44 70h12v6H44z" fill="url(#gk-white)" stroke={INK} strokeWidth="1.2" />
    <I d="M47 80h6v14h-6zM43 84h14v4H43z" m="steel" w={1} />
    <Neck m="pale" />
    <Ears m="pale" />
    <Head m="pale" hw={20} jaw={0.9} />
    <I d="M30 30c0-8 8-12 20-12s20 4 20 12z" m="black" />
    <I d="M12 30h76c-2 5-10 6-14 5H26c-4 1-12 0-14-5z" m="black" w={1.8} />
    <Eyes y={44} kind="narrow" iris="#4a5a7a" />
    <path d="M54 38h14c0 6-2 10-7 10s-7-4-7-10zM54 40l-16-6M68 40l6-2" fill="url(#gk-black)" stroke={INK} strokeWidth="1.6" />
    <Nose y={54} />
    <Mouth y={62} kind="frown" w={8} />
    <S d="M32 50c2 8 6 14 10 16-6-2-10-8-10-16z" o={0.3} />
  </g>
);

const Revolver = () => (
  <g transform="rotate(-14 50 50)">
    <path d="M6 30c-4-4-6-10-2-14M10 24c-6-6-4-14 2-16" stroke="#d8dcd8" strokeWidth="2.4" fill="none" opacity=".55" />
    <I d={box(8, 30, 48, 9, 2)} m="steel" />
    <I d="M52 26h18l4 6v16H52z" m="steel" />
    <I d={ell(60, 38, 9, 10)} m="steel" r w={1.8} />
    {[34, 38, 42].map((y) => (
      <path key={y} d={`M53 ${y}h14`} stroke={INK} strokeWidth="1" opacity=".5" />
    ))}
    <I d="M66 46h10l10 34c2 6-2 10-8 10h-6c-4 0-6-4-6-8z" m="wood" />
    <L d="M70 56l8 26" w={0.9} o={0.5} />
    <I d="M58 48c0 8 2 12 8 12" m="none" w={2} />
    <I d="M72 26l8-6 4 4-6 6z" m="steel" w={1.4} />
    <H d="M10 32h40" o={0.7} />
  </g>
);

const SteerSkull = () => (
  <g>
    <I d="M30 30C18 30 8 24 4 12c8 6 16 8 26 8zM70 30c12 0 22-6 26-18-8 6-16 8-26 8z" m="bone" />
    <I d={sym([[50, 16], [38, 18], [30, 28], [32, 44], [38, 58], [40, 76], [44, 88], [50, 90]])} m="bone" r />
    <path d={ell(40, 40, 6, 7)} fill="#160e06" />
    <path d={ell(60, 40, 6, 7)} fill="#160e06" />
    <path d={ell(46, 80, 2.4, 4)} fill="#160e06" />
    <path d={ell(54, 80, 2.4, 4)} fill="#160e06" />
    <path d="M50 20l-2 12 4 8-3 10M36 60c4 2 6 6 6 10" stroke={INK} strokeWidth="1.2" fill="none" />
    <path d="M40 24c4-4 8-6 10-6" stroke="#fff" strokeWidth="1.6" opacity=".6" fill="none" />
  </g>
);

const Spur = () => (
  <g>
    <I d="M10 54c0-16 14-28 32-28h8v8h-8c-12 0-22 10-22 20z" m="steel" />
    <I d={box(48, 30, 16, 4, 1)} m="steel" w={1.4} />
    <g transform="translate(72 32)">
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5;
        return <path key={i} d={`M0 0L${Math.cos(a) * 18} ${Math.sin(a) * 18}`} stroke={INK} strokeWidth="3.6" strokeLinecap="round" />;
      })}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5;
        return <path key={i} d={`M0 0L${Math.cos(a) * 17} ${Math.sin(a) * 17}`} stroke="url(#gk-brass)" strokeWidth="1.8" strokeLinecap="round" />;
      })}
      <circle r="5" fill="url(#gkr-brass)" stroke={INK} strokeWidth="1.4" />
    </g>
    <I d="M10 54c-2 8 4 14 10 14h10v-6H20c-4 0-6-4-4-8z" m="leather" w={1.6} />
    <H d="M16 48c2-8 10-14 20-16" o={0.7} />
  </g>
);

const Whiskey = () => (
  <g transform="rotate(-8 50 50)">
    <Bottle m="brown" text="XXX" />
    <path d="M34 80c0 4 2 6 4 6h24c2 0 4-2 4-6" fill="#c8801a" opacity=".5" />
  </g>
);

const Rattler = () => (
  <g>
    <path d="M14 82c10-10 30-6 44-12s18-18 6-24-26 2-30-6 6-16 16-14" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
    <path d="M14 82c10-10 30-6 44-12s18-18 6-24-26 2-30-6 6-16 16-14" fill="none" stroke="url(#gk-khaki)" strokeWidth="8" strokeLinecap="round" />
    <path d="M14 82c10-10 30-6 44-12s18-18 6-24-26 2-30-6 6-16 16-14" fill="none" stroke="#5a4a1a" strokeWidth="8" strokeDasharray="3 5" strokeLinecap="butt" opacity=".7" />
    {[0, 1, 2, 3].map((i) => (
      <I key={i} d={ell(10 - i * 3, 86 + i * 2, 4, 3)} m="bone" w={1.2} />
    ))}
    <I d={smooth([[48, 24], [56, 14], [72, 14], [82, 22], [74, 30], [56, 32]])} m="khaki" />
    <circle cx="70" cy="20" r="2.2" fill="#ffd23a" stroke={INK} strokeWidth=".8" />
    <path d="M70 18.6v3" stroke={INK} strokeWidth="1" />
    <path d="M80 28q6 6 2 14M80 28q-2 6 2 14" stroke="#9c0b08" strokeWidth="1.8" fill="none" />
    <path d="M76 28l1 5 2-4" fill="#fff" stroke={INK} strokeWidth=".6" />
  </g>
);

const Horseshoe = () => (
  <g transform="rotate(10 50 50)">
    <path d="M24 86V46c0-18 12-30 26-30s26 12 26 30v40h-12V46c0-10-6-16-14-16s-14 6-14 16v40z" fill="url(#gk-iron)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    {[
      [30, 76],
      [28, 60],
      [32, 42],
      [70, 76],
      [72, 60],
      [68, 42],
    ].map(([x, y], i) => (
      <path key={i} d={box(x - 1.6, y - 2.4, 3.2, 4.8, 1)} fill="#140c07" />
    ))}
    <H d="M30 46c0-12 8-22 18-24" o={0.6} />
    <circle cx="60" cy="24" r="2" fill="#93441b" opacity=".7" />
  </g>
);

const ShotStar = () => (
  <g>
    <circle cx="50" cy="50" r="38" fill="url(#gk-glowr)" opacity=".45" />
    <I d="M50 6l11 24 26-2-18 18 12 24-24-10-7 26-7-26-24 10 12-24L13 28l26 2z" m="gold" r />
    {[
      [50, 6],
      [87, 28],
      [81, 70],
      [50, 96],
      [19, 70],
      [13, 28],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="3.4" fill="url(#gkr-gold)" stroke={INK} strokeWidth="1" />
    ))}
    <I d={circ(50, 50, 13)} m="gold" r w={1.6} />
    <Word y={54} text="LAW" size={9} font="Cinzel" weight="900" fill="#3a2402" stroke="none" w={0} />
    <circle cx="62" cy="30" r="3" fill="#140a04" />
    <circle cx="36" cy="64" r="2.4" fill="#140a04" />
    <Splat x={66} y={36} s={0.28} seed={81} drips={2} />
  </g>
);

const Wanted = () => (
  <g transform="rotate(-6 50 50)">
    <I d="M16 8h68v84H16z" m="paper" />
    <Word y={24} text="WANTED" size={13} font="Cinzel" weight="900" fill="#3a1a04" stroke="none" w={0} />
    <rect x="28" y="30" width="44" height="34" fill="url(#gk-canvas)" stroke={INK} strokeWidth="1.2" />
    <path d="M50 36c6 0 8 4 8 10s-2 8-8 8-8-2-8-8 2-10 8-10zM34 64c2-8 8-10 16-10s14 2 16 10z" fill="#3a2a1a" />
    <path d="M40 38c4-4 16-4 20 0l-2 2H42z" fill="#2a1a0a" />
    <Word y={78} text="$5,000" size={11} font="Lilita One" fill="#8a1a08" stroke="none" w={0} />
    <path d="M22 86h56" stroke="#3a1a04" strokeWidth="1" />
    <circle cx="74" cy="16" r="3" fill="#140a04" />
  </g>
);

const outlawridge = machine("outlawridge", {
  tile: Planks,
  plate: ({ word }) => <WoodSign word={word} />,
  glow: "#ffb02a",
  tones: { H1: "sand", H2: "brown", H3: "sand", H4: "cream", L1: "brown", L2: "sand", L3: "cream", L4: "brown", W: "sand", S: "brown" },
  art: { H1: Bounty, H2: Preacher, H3: Revolver, H4: SteerSkull, L1: Spur, L2: Whiskey, L3: Rattler, L4: Horseshoe, W: ShotStar, S: Wanted },
});

// ======================================================================================
// BOOMTOWN MARSHAL
// ======================================================================================

const Marshal = () => (
  <g>
    <Body m="cloth" />
    <path d="M36 72l-4 28M64 72l4 28" stroke="url(#gk-black)" strokeWidth="6" />
    <path d="M60 82l3 6h6l-5 4 2 6-6-4-6 4 2-6-5-4h6z" fill="url(#gk-gold)" stroke={INK} strokeWidth="1" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <Hat m="black" y={30} band="leather" />
    <Eyes y={44} kind="angry" />
    <Nose y={52} />
    <path d="M50 56c-8-4-18-4-24 4 0 4 4 6 6 6 4-4 10-6 18-4 8-2 14 0 18 4 2 0 6-2 6-6-6-8-16-8-24-4z" fill="url(#gk-wood)" stroke={INK} strokeWidth="1.6" />
    <Mouth y={66} kind="flat" w={6} />
  </g>
);

const Gambler = () => (
  <g>
    <Body m="#5a0a1a" />
    <path d="M42 72l8 12 8-12" fill="url(#gk-white)" stroke={INK} strokeWidth="1.2" />
    <path d="M40 72c4 2 6 6 10 6s6-4 10-6" stroke="url(#gk-black)" strokeWidth="3" fill="none" />
    <Neck />
    <Ears />
    <Head />
    <I d="M30 30c0-10 8-16 20-16s20 6 20 16z" m="black" />
    <I d="M16 30h68c0 4-6 6-10 5H26c-4 1-10-1-10-5z" m="black" w={1.8} />
    <path d="M30 26h40v3H30z" fill="url(#gk-gold)" />
    <Eyes y={44} kind="narrow" />
    <Nose y={52} />
    <Mouth y={60} kind="smirk" />
    <path d="M42 56h16c-2 3-6 4-8 4s-6-1-8-4z" fill="#2a1a0a" />
    {[-20, -6, 8].map((rot, i) => (
      <g key={i} transform={`rotate(${rot} 74 92)`}>
        <I d={box(66, 62, 16, 24, 2)} m="white" w={1.4} />
        <path d={i === 1 ? "M74 70c-3-4-7 0-4 3l4 4 4-4c3-3-1-7-4-3z" : "M74 68l4 6-4 6-4-6z"} fill={i === 2 ? "#140c07" : "#c8122a"} />
      </g>
    ))}
  </g>
);

const GunBelt = () => (
  <g>
    <path d="M6 30c20 10 68 10 88 0" fill="none" stroke={INK} strokeWidth="13" />
    <path d="M6 30c20 10 68 10 88 0" fill="none" stroke="url(#gk-leather)" strokeWidth="10" />
    {[16, 24, 32, 40, 60, 68, 76, 84].map((x) => (
      <I key={x} d={box(x - 2, 28 + Math.abs(50 - x) * -0.06, 4, 9, 1.4)} m="brass" w={0.8} />
    ))}
    <I d={box(42, 30, 16, 12, 2)} m="steel" w={1.4} />
    <I d="M56 38h16l4 40c0 6-4 12-12 12s-12-6-12-12z" m="leather" />
    <I d="M58 26h10l2 16H56z" m="wood" w={1.6} />
    <I d={box(60, 20, 4, 8)} m="steel" w={1} />
    <path d="M58 50c4 2 10 2 14 0" stroke={INK} strokeWidth="1" opacity=".5" />
  </g>
);

const BootHill = () => (
  <g>
    <I d="M34 4h32l16 22-8 70H26l-8-70z" m="darkwood" />
    <path d="M38 10h24l12 17-6 64H32l-6-64z" fill="none" stroke={INK} strokeWidth="1" opacity=".5" />
    <I d={box(26, 42, 48, 16, 1)} m="paper" w={1.4} />
    <Word y={53} text="BOOT HILL" size={7} font="Cinzel" weight="900" fill="#3a1a04" stroke="none" w={0} />
    {[
      [40, 26],
      [62, 70],
      [44, 80],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2.4" fill="#0a0502" />
    ))}
    <path d="M36 4l10 14M64 30l6 10" stroke={INK} strokeWidth="1.2" opacity=".6" />
  </g>
);

const Chips = () => (
  <g>
    {[0, 1, 2, 3, 4].map((i) => (
      <g key={i}>
        <I d={ell(38, 82 - i * 8, 22, 7)} m={["red", "blue", "red", "black", "red"][i]} w={1.6} />
        <path d={`M16 ${82 - i * 8}v4c0 4 10 7 22 7s22-3 22-7v-4`} fill={`url(#gk-${["red", "blue", "red", "black", "red"][i]})`} stroke={INK} strokeWidth="1.4" />
      </g>
    ))}
    <I d={ell(38, 50, 22, 7)} m="red" w={1.6} />
    {[24, 38, 52].map((x) => (
      <path key={x} d={box(x - 2, 46, 4, 3)} fill="#fff" />
    ))}
    <g transform="rotate(20 74 40)">
      <I d={circ(74, 40, 16)} m="gold" r />
      <path d={circ(74, 40, 10)} fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="3 3" />
    </g>
  </g>
);

const Dice = () => (
  <g>
    <g transform="rotate(-14 34 58)">
      <I d={box(14, 38, 40, 40, 7)} m="white" />
      {[
        [24, 48],
        [44, 48],
        [34, 58],
        [24, 68],
        [44, 68],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.4" fill="#140c07" />
      ))}
    </g>
    <g transform="rotate(18 68 42)">
      <I d={box(50, 24, 36, 36, 6)} m="red" />
      {[
        [59, 33],
        [68, 42],
        [77, 51],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.2" fill="#fff" />
      ))}
    </g>
  </g>
);

const Cigar = () => (
  <g>
    <path d="M20 40c-4-8 2-14-2-22M28 36c-2-6 4-10 0-18" stroke="#cfd6dc" strokeWidth="2.4" fill="none" opacity=".55" />
    <g transform="rotate(-20 50 56)">
      <I d="M18 50h62c6 0 8 4 8 6s-2 6-8 6H18z" m="leather" />
      <I d={box(14, 50, 6, 12, 1)} m="#5a5a5a" w={1.4} />
      <circle cx="13" cy="56" r="3" fill="#ff6a1a" filter="url(#gk-glow)" />
      <I d={box(54, 48, 14, 16, 1)} m="red" w={1.4} />
      <path d="M56 54h10M56 58h10" stroke="url(#gk-gold)" strokeWidth="1.4" />
      <path d="M24 54c10-2 24-2 28 0" stroke="#3a1a04" strokeWidth=".8" fill="none" />
    </g>
  </g>
);

const Nugget = () => (
  <g>
    <circle cx="50" cy="54" r="34" fill="url(#gk-hot)" opacity=".3" />
    <I d={smooth([[22, 58], [30, 36], [48, 26], [68, 30], [80, 46], [76, 66], [58, 78], [34, 76]])} m="gold" r />
    <path d="M36 48l10-6 8 6M58 56l8-4M40 64l12 2" stroke="#8a5806" strokeWidth="1.6" fill="none" />
    <path d="M34 42c6-8 14-12 24-10" stroke="#fff" strokeWidth="2.4" opacity=".7" fill="none" />
    <Spark x={74} y={30} r={5} />
    <Spark x={28} y={72} r={3.4} />
  </g>
);

const BoneSlinger = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="url(#gk-glowr)" opacity=".4" />
    <I d={sym([[50, 28], [38, 30], [30, 40], [30, 54], [36, 64], [38, 76], [50, 78]])} m="bone" r />
    <path d={ell(41, 50, 6, 6.6)} fill="#160e06" />
    <path d={ell(59, 50, 6, 6.6)} fill="#160e06" />
    <circle cx="41" cy="50" r="1.8" fill="#ff6a1a" filter="url(#gk-glow)" />
    <circle cx="59" cy="50" r="1.8" fill="#ff6a1a" filter="url(#gk-glow)" />
    <path d="M47 64l3-6 3 6z" fill="#160e06" />
    <L d="M42 70v6M46 70v6M50 70v6M54 70v6M58 70v6" w={1} />
    <I d="M22 32c0-14 8-22 28-22s28 8 28 22z" m="black" />
    <I d="M4 32c12-8 80-8 92 0-4 8-14 8-20 6H24c-6 2-16 2-20-6z" m="black" />
    <I d="M42 26h16v5H42z" m="gold" w={1} />
    <g transform="rotate(-30 70 76)">
      <I d={box(58, 72, 30, 6, 1.4)} m="steel" w={1.4} />
      <I d="M80 76h8l2 14h-8z" m="wood" w={1.4} />
    </g>
  </g>
);

const MoneySack = () => (
  <g>
    <I d="M38 26c-6-6-4-14 2-14 4 0 6 4 10 4s6-4 10-4c6 0 8 8 2 14z" m="canvas" w={1.8} />
    <I d={smooth([[38, 26], [62, 26], [78, 44], [84, 68], [74, 88, 1], [26, 88, 1], [16, 68], [22, 44]])} m="canvas" />
    <path d="M36 28c8 3 20 3 28 0" stroke="url(#gk-leather)" strokeWidth="4" />
    <Word y={72} text="$" size={30} font="Cinzel" weight="900" fill="#2a5a1a" stroke="#d8caa2" w={1} />
    {[
      [24, 90],
      [76, 90],
      [50, 94],
    ].map(([x, y], i) => (
      <I key={i} d={ell(x, y, 7, 3)} m="gold" w={1.2} />
    ))}
  </g>
);

const StarCoin = () => <path d="M50 16l9 22 24 2-18 16 6 24-21-13-21 13 6-24-18-16 24-2z" fill="url(#gk-steel)" stroke={INK} strokeWidth="2" />;

const boomtownmarshal = machine("boomtownmarshal", {
  tile: Notice,
  plate: ({ word }) => <BrassPlate word={word} />,
  glow: "#ffd25a",
  tones: { H1: "cream", H2: "sand", H3: "cream", H4: "sand", L1: "cream", L2: "sand", L3: "cream", L4: "sand", W: "sand" },
  art: { H1: Marshal, H2: Gambler, H3: GunBelt, H4: BootHill, L1: Chips, L2: Dice, L3: Cigar, L4: Nugget, W: BoneSlinger },
  coin: makeCoin({ metal: "steel", emblem: StarCoin, ink: "#1f2630" }),
  collector: [MoneySack, "cream"],
});

// ======================================================================================
// BAYOU BOUNTY
// ======================================================================================

const Hermit = () => (
  <g>
    <Body m="olive" />
    <path d="M36 72v28M64 72v28" stroke="url(#gk-canvas)" strokeWidth="5" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d={sym([[50, 50], [36, 52], [30, 62], [34, 80], [42, 90], [50, 94]])} m="pale" />
    <path d="M40 62c2 8 2 16 4 24M50 64v26M60 62c-2 8-2 16-4 24" stroke="#8a8a7a" strokeWidth="1" fill="none" />
    <I d="M24 30c0-12 12-20 26-20s26 8 26 20z" m="khaki" />
    <I d="M8 30c14-6 70-6 84 0-6 6-14 6-20 4H28c-6 2-14 2-20-4z" m="khaki" />
    <path d="M12 30c10-2 20-2 30 0M58 30c10-2 20-2 30 0" stroke="#7a6a3a" strokeWidth="1" fill="none" />
    <Eyes y={42} kind="narrow" />
    <Nose y={52} />
    <path d="M44 58h12" stroke={INK} strokeWidth="2" />
    <I d="M56 56l14 0v3l-14 0z" m="wood" w={1} />
    <path d="M70 54c4-4 0-8 4-12" stroke="#cfd6dc" strokeWidth="1.4" fill="none" opacity=".6" />
  </g>
);

const GatorHunter = () => (
  <g>
    <Body m="khaki" />
    <I d={box(30, 78, 6, 22)} m="leather" w={1.2} />
    <I d={box(64, 78, 6, 22)} m="leather" w={1.2} />
    {[22, 30, 70, 78].map((x) => (
      <I key={x} d={`M${x - 3} 86l3 6 3-6z`} m="bone" w={0.8} />
    ))}
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d="M26 34c0-14 10-22 24-22s24 8 24 22c-10-4-38-4-48 0z" m="red" />
    <path d="M74 30l10 4-6 4" fill="url(#gk-red)" stroke={INK} strokeWidth="1.2" />
    <Eyes y={44} kind="mad" />
    <Nose y={52} />
    <path d="M36 58q14 10 28 0q-14 5-28 0z" fill="#fffdf0" stroke={INK} strokeWidth="1.6" />
    <path d="M44 58h4v3h-4zM54 58h3v3h-3z" fill="#3a0606" />
    <Stubble />
  </g>
);

const Moonshine = () => (
  <g>
    <I d="M42 10h16v6H42z" m="darkwood" w={1.4} />
    <I d="M44 16h12v8c18 4 28 16 28 32 0 22-16 36-34 36S16 78 16 56c0-16 10-28 28-32z" m="cream" />
    <path d="M18 50c4-6 10-10 16-12 2 6 2 10 0 14-6 0-12 0-16-2z" fill="url(#gk-wood)" opacity=".5" />
    <path d="M60 22c10 4 18 10 22 20" stroke={INK} strokeWidth="5" fill="none" />
    <path d="M60 22c10 4 18 10 22 20" stroke="url(#gk-cream)" strokeWidth="3" fill="none" />
    <Word y={68} text="XXX" size={16} font="Lilita One" fill="#3a1a04" stroke="none" w={0} />
    <path d="M22 50c0-10 8-18 18-22" stroke="#fff" strokeWidth="2.4" opacity=".55" fill="none" />
  </g>
);

const BearTrap = () => (
  <g>
    <I d={ell(50, 78, 38, 10)} m="iron" />
    <path d={ell(50, 78, 28, 6)} fill="#1a1a1a" />
    <I d={box(42, 72, 16, 8, 2)} m="rust" w={1.4} />
    <path d="M14 76c0-30 14-50 36-50s36 20 36 50" fill="none" stroke={INK} strokeWidth="7" />
    <path d="M14 76c0-30 14-50 36-50s36 20 36 50" fill="none" stroke="url(#gk-iron)" strokeWidth="4.4" />
    {Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI + ((i + 1) * Math.PI) / 10;
      const x = 50 + Math.cos(a) * 34;
      const y = 76 + Math.sin(a) * 48;
      return <path key={i} d={`M${x - 3} ${y + 1}l3 7 3-7`} fill="url(#gk-steel)" stroke={INK} strokeWidth=".9" transform={`rotate(${(a * 180) / Math.PI + 90} ${x} ${y})`} />;
    })}
    <path d="M86 78c4 2 8 8 8 14" stroke={INK} strokeWidth="2.6" fill="none" />
    <Splat x={30} y={36} s={0.32} seed={91} drips={2} />
  </g>
);

const Frog = () => (
  <g>
    <I d="M18 82c-4-8 2-16 10-16l6 6c-4 2-6 6-4 10zM82 82c4-8-2-16-10-16l-6 6c4 2 6 6 4 10z" m="green" w={1.6} />
    <I d={smooth([[22, 70], [26, 48], [40, 38], [60, 38], [74, 48], [78, 70], [66, 82], [34, 82]])} m="green" r />
    <I d={smooth([[34, 62], [42, 56], [58, 56], [66, 62], [60, 76], [40, 76]])} m="khaki" w={1.4} />
    {[36, 64].map((x) => (
      <g key={x}>
        <I d={circ(x, 38, 9)} m="green" r w={1.8} />
        <circle cx={x} cy="38" r="5.4" fill="#ffd23a" stroke={INK} strokeWidth="1.2" />
        <path d={`M${x - 4} 38h8`} stroke={INK} strokeWidth="2.6" />
      </g>
    ))}
    <path d="M36 56q14 6 28 0" stroke={INK} strokeWidth="1.8" fill="none" />
    {[
      [30, 52],
      [70, 60],
      [50, 48],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2" fill="#2a5a1a" opacity=".7" />
    ))}
  </g>
);

const Crawfish = () => (
  <g transform="rotate(-18 50 50)">
    <I d="M30 22c-8-10-20-8-22 0 6-2 12 0 14 6zM70 22c8-10 20-8 22 0-6-2-12 0-14 6z" m="red" />
    <I d="M30 22l10 14M70 22L60 36" m="none" w={4} />
    <I d={ell(50, 42, 12, 10)} m="red" r />
    {[52, 60, 68, 76].map((y, i) => (
      <I key={y} d={ell(50, y, 11 - i * 1.4, 5)} m="red" w={1.6} />
    ))}
    <I d="M40 80l-8 12h36l-8-12z" m="red" w={1.6} />
    <circle cx="45" cy="36" r="2" fill={INK} />
    <circle cx="55" cy="36" r="2" fill={INK} />
    <L d="M44 32c-6-10-14-16-22-18M56 32c6-10 14-16 22-18" w={1} />
    <L d="M38 46l-10 4M38 52l-10 6M62 46l10 4M62 52l10 6" w={1.4} />
  </g>
);

const Hook = () => (
  <g>
    <path d="M50 4v14" stroke="#d8dce0" strokeWidth="1" />
    <path d="M50 18v46c0 12 8 20 18 20s16-8 16-16" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    <path d="M50 18v46c0 12 8 20 18 20s16-8 16-16" fill="none" stroke="url(#gk-steel)" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M84 68l-4-8 8 2z" fill="url(#gk-steel)" stroke={INK} strokeWidth="1" />
    <path d={circ(50, 16, 3.4)} fill="none" stroke={INK} strokeWidth="2.6" />
    <path d="M44 40c-6 4-6 12 0 16s4 12-2 16" fill="none" stroke="#9a4a6a" strokeWidth="6" strokeLinecap="round" />
    <path d="M44 40c-6 4-6 12 0 16s4 12-2 16" fill="none" stroke="#e88aa8" strokeWidth="3.4" strokeLinecap="round" />
  </g>
);

const Mosquito = () => (
  <g transform="rotate(-20 50 50)">
    <path d="M44 40C30 26 14 24 8 30c6 8 22 14 36 12zM56 40c14-14 30-16 36-10-6 8-22 14-36 12z" fill="url(#gk-ice)" opacity=".7" stroke={INK} strokeWidth="1.4" />
    <L d="M44 56l-16 16-6 10M48 58l-10 22M52 58l10 22M56 56l16 16 6 10" w={1.4} />
    <I d={ell(50, 64, 6, 18)} m="#8a1a10" r />
    <I d={ell(50, 42, 7, 7)} m="black" r />
    <I d={circ(50, 32, 6)} m="black" r w={1.6} />
    <circle cx="47" cy="31" r="2" fill="#ff3a1a" />
    <circle cx="53" cy="31" r="2" fill="#ff3a1a" />
    <path d="M50 36L46 4" stroke={INK} strokeWidth="1.8" />
    <path d="M50 78c-1 4 0 8 0 10" stroke="#c01010" strokeWidth="1.6" />
  </g>
);

const GatorJaws = () => (
  <g>
    <I d="M8 46c6-14 24-24 46-24 18 0 30 4 38 10l-6 10c-10-4-22-6-34-4z" m="olive" r />
    <I d="M8 58c10 6 30 10 46 8 14-2 26-2 34 4l-4 12c-12-4-24-4-34-2-18 2-34-2-42-14z" m="olive" />
    <path d="M14 48l36-6 34 0M16 60l34 6 32 0" stroke="#6a0a0a" strokeWidth="4" fill="none" />
    {Array.from({ length: 9 }, (_, i) => (
      <path key={i} d={`M${18 + i * 8} ${44 - i * 0.4}l3 7 3-7`} fill="#fffdf0" stroke={INK} strokeWidth=".8" />
    ))}
    {Array.from({ length: 8 }, (_, i) => (
      <path key={i} d={`M${22 + i * 8} ${66 + i * 0.2}l3-7 3 7`} fill="#fffdf0" stroke={INK} strokeWidth=".8" />
    ))}
    <I d={ell(70, 26, 8, 6)} m="olive" r w={1.6} />
    <circle cx="71" cy="25" r="3" fill="#ffd23a" stroke={INK} strokeWidth="1" />
    <path d="M71 22.4v5.2" stroke={INK} strokeWidth="1.4" />
    {[30, 44, 58].map((x) => (
      <path key={x} d={`M${x} 30l4-4 4 4`} fill="url(#gk-olive)" stroke={INK} strokeWidth="1" />
    ))}
    <Splat x={40} y={80} s={0.3} seed={95} drips={2} />
  </g>
);

const SwampLamp = () => (
  <g>
    <circle cx="50" cy="52" r="34" fill="url(#gk-glowg)" opacity=".8" />
    <path d="M40 12c0-8 20-8 20 0" fill="none" stroke={INK} strokeWidth="3.4" />
    <I d="M34 22h32l-4-8H38z" m="rust" />
    <path d="M34 22h32l-4 52H38z" fill="url(#gk-glass)" opacity=".45" stroke={INK} strokeWidth="2" />
    <path d="M50 36c6 6 8 14 4 18s-10 2-10-4 2-10 6-14z" fill="#c8ff6a" filter="url(#gk-glow)" />
    <I d="M30 74h40v8H30z" m="rust" w={1.6} />
  </g>
);

const GatorEmblem = () => (
  <g>
    <I d="M10 52c6-10 22-16 40-16s30 4 40 10l-6 8c-10-2-24-2-34 0-14 2-30 4-40-2z" m="olive" />
    <circle cx="66" cy="42" r="2.4" fill="#ffd23a" stroke={INK} strokeWidth=".8" />
    {[24, 34, 44, 54].map((x) => (
      <path key={x} d={`M${x} 50l2 5 2-5`} fill="#fff" stroke={INK} strokeWidth=".6" />
    ))}
  </g>
);

const bayoubounty = machine("bayoubounty", {
  tile: Swamp,
  plate: ({ word }) => <RopePlate word={word} band="#14301a" ink="#d8ff9a" />,
  glow: "#9aff5a",
  tones: { H1: "moss", H2: "olive", H3: "teal", H4: "moss", L1: "olive", L2: "teal", L3: "moss", L4: "olive", W: "teal" },
  art: { H1: Hermit, H2: GatorHunter, H3: Moonshine, H4: BearTrap, L1: Frog, L2: Crawfish, L3: Hook, L4: Mosquito, W: GatorJaws },
  coin: makeCoin({ metal: "gold", emblem: GatorEmblem }),
  collector: [SwampLamp, "moss"],
});

// ======================================================================================
// MARSH DECOY
// ======================================================================================

const DuckHunter = () => (
  <g>
    <Body m="olive" />
    <path d="M26 78h48" stroke="url(#gk-orange)" strokeWidth="8" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d={sym([[50, 48], [36, 50], [30, 58], [32, 72], [42, 82], [50, 84]])} m="brown" />
    <path d="M42 58q8 4 16 0" stroke={INK} strokeWidth="2" fill="none" />
    <I d="M26 32c0-12 10-20 24-20s24 8 24 20z" m="orange" />
    <I d="M24 32h52l14 6H24z" m="orange" w={1.8} />
    <Eyes y={42} kind="shades" />
    <Nose y={50} />
  </g>
);

const Retriever = () => (
  <g>
    <I d="M24 26c-10 4-14 18-10 32 6-4 10-12 12-20zM76 26c10 4 14 18 10 32-6-4-10-12-12-20z" m="tan" />
    <I d={sym([[50, 16], [36, 18], [28, 28], [26, 44], [30, 58], [38, 68], [44, 76], [50, 78]])} m="yellow" r />
    <Eyes y={40} dx={11} kind="angry" iris="#5a3a10" />
    <I d={sym([[50, 56], [44, 57], [42, 62], [50, 66]])} m="black" w={1.4} />
    <g transform="rotate(-8 50 76)">
      <I d={smooth([[16, 76], [30, 66], [56, 66], [76, 70], [86, 64], [92, 70], [84, 80], [56, 86], [26, 86]])} m="brown" />
      <I d={circ(84, 68, 7)} m="green" r w={1.6} />
      <path d="M88 70l8 2-8 3z" fill="url(#gk-yellow)" stroke={INK} strokeWidth="1" />
      <path d="M78 74h-6" stroke="#fff" strokeWidth="2" />
      <path d="M86 66l-2 2 2 2" stroke={INK} strokeWidth="1" fill="none" />
      <path d="M30 70c8 4 16 4 24 2" stroke={INK} strokeWidth="1" fill="none" opacity=".6" />
    </g>
  </g>
);

const Shotgun = () => (
  <g transform="rotate(-26 50 50)">
    <I d={box(4, 40, 56, 5, 1)} m="iron" w={1.6} />
    <I d={box(4, 45, 56, 5, 1)} m="iron" w={1.6} />
    <I d="M58 38h14v14H58z" m="steel" />
    <I d="M72 40c6 0 10 2 14 4l10 14c2 4 0 6-4 6h-6l-14-10z" m="wood" />
    <I d="M56 50c0 6 4 8 8 8" m="none" w={2} />
    <path d="M6 36c-4-4-4-8-2-12M8 54c-6 2-6 6-4 10" stroke="#cfd6dc" strokeWidth="2" fill="none" opacity=".55" />
    <H d="M8 41h50" o={0.6} />
  </g>
);

const FallingDuck = () => (
  <g>
    {[
      [20, 22, -30],
      [80, 30, 40],
      [30, 80, 20],
      [72, 78, -20],
    ].map(([x, y, r], i) => (
      <path key={i} d={`M${x} ${y}c4-6 8-8 12-8-2 6-6 10-12 8z`} fill="url(#gk-khaki)" stroke={INK} strokeWidth=".8" transform={`rotate(${r} ${x} ${y})`} />
    ))}
    <I d={smooth([[22, 60], [34, 44], [56, 40], [72, 46], [78, 60], [66, 70], [40, 72]])} m="brown" />
    <I d="M44 48c-6-14-16-24-28-26 4 10 12 22 28 28z" m="khaki" />
    <path d="M56 42c-2-6-8-10-14-10" stroke={INK} strokeWidth="1" fill="none" />
    <I d={circ(76, 48, 9)} m="green" r />
    <path d="M70 54h12" stroke="#fff" strokeWidth="2" />
    <I d="M84 46l12 2-12 5z" m="yellow" w={1.4} />
    <Eyes y={46} dx={0} kind="dead" />
    <Splat x={54} y={58} s={0.24} seed={101} drips={1} />
  </g>
);

const Shells = () => (
  <g>
    {[-16, 0, 16].map((rot, i) => (
      <g key={i} transform={`rotate(${rot} 50 90)`}>
        <I d="M42 22h16v52H42z" m="red" />
        <I d={box(40, 74, 20, 12, 1)} m="brass" />
        <path d="M42 32h16M42 40h16" stroke="#6a0606" strokeWidth="1" />
        <path d={ell(50, 22, 8, 2.4)} fill="#5a0a0a" stroke={INK} strokeWidth="1" />
        <H d="M45 26v44" o={0.6} />
      </g>
    ))}
  </g>
);

const DuckCall = () => (
  <g transform="rotate(-24 50 50)">
    <I d="M30 40h30l20 6v8l-20 6H30z" m="wood" />
    <I d="M14 44h18v12H14z" m="black" w={1.6} />
    <I d="M80 44h8l2 6-2 6h-8z" m="black" w={1.6} />
    <path d="M40 40v20M52 40v20" stroke="url(#gk-brass)" strokeWidth="3" />
    <path d="M60 64c6 4 8 10 6 18" stroke={INK} strokeWidth="2" fill="none" />
    <circle cx="66" cy="84" r="3.4" fill="none" stroke={INK} strokeWidth="1.6" />
    <H d="M32 43h44" o={0.6} />
  </g>
);

const Feather = () => (
  <g transform="rotate(30 50 50)">
    <I d="M50 8c14 10 20 30 16 50s-10 32-16 36c-6-4-12-16-16-36s2-40 16-50z" m="khaki" />
    <path d="M50 10v84" stroke={INK} strokeWidth="1.6" />
    {Array.from({ length: 9 }, (_, i) => (
      <path key={i} d={`M50 ${20 + i * 8}l${i % 2 ? 12 : -12} ${-6}`} stroke="#5a4a2a" strokeWidth="1" />
    ))}
    <path d="M58 30l6 4-6 2M40 50l-6 4 6 2" fill="#2a5a2a" stroke={INK} strokeWidth=".8" />
  </g>
);

const Binoculars = () => (
  <g>
    {[32, 68].map((x) => (
      <g key={x}>
        <I d={box(x - 12, 30, 24, 50, 6)} m="olive" />
        <I d={ell(x, 80, 12, 5)} m="black" w={1.6} />
        <path d={ell(x, 80, 8, 3)} fill="url(#gk-glass)" />
        <I d={box(x - 8, 20, 16, 12, 3)} m="black" w={1.6} />
        <path d={`M${x - 10} 46h20M${x - 10} 54h20`} stroke={INK} strokeWidth="1" opacity=".5" />
      </g>
    ))}
    <I d={box(44, 34, 12, 10, 2)} m="black" w={1.6} />
    <I d={circ(50, 30, 5)} m="steel" r w={1.2} />
  </g>
);

const GoldDecoy = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="url(#gk-hot)" opacity=".4" />
    <I d={smooth([[14, 64], [22, 48], [44, 44], [66, 48], [80, 58], [72, 72], [40, 76], [20, 74]])} m="gold" r />
    <I d={circ(72, 38, 12)} m="gold" r />
    <I d="M82 36l14 2-14 6z" m="brass" w={1.4} />
    <circle cx="74" cy="35" r="2" fill={INK} />
    <path d="M30 56c10-4 22-4 32 0M28 64c12 2 26 2 38 0" stroke="#8a5806" strokeWidth="1.4" fill="none" />
    <path d="M24 52c8-6 20-8 30-6" stroke="#fff" strokeWidth="2.4" opacity=".65" fill="none" />
    <Spark x={22} y={30} r={5} />
  </g>
);

const Target = () => (
  <g>
    {[38, 30, 22, 14, 6].map((r, i) => (
      <I key={r} d={circ(50, 50, r)} m={i % 2 ? "white" : "red"} w={1.6} />
    ))}
    <g transform="rotate(-30 58 44)">
      <path d="M58 44L96 22" stroke={INK} strokeWidth="3.4" />
      <path d="M58 44L96 22" stroke="url(#gk-wood)" strokeWidth="1.8" />
      <path d="M92 18l8 2-4 4 4 2-8 2z" fill="url(#gk-orange)" stroke={INK} strokeWidth=".8" />
    </g>
  </g>
);

const marshdecoy = machine("marshdecoy", {
  tile: Camo,
  plate: ({ word }) => <StencilPlate word={word} band="#ff6a0a" />,
  glow: "#ff8a1a",
  tones: { H1: "olive", H2: "sand", H3: "olive", H4: "brown", L1: "sand", L2: "olive", L3: "brown", L4: "sand", W: "olive", S: "brown" },
  art: { H1: DuckHunter, H2: Retriever, H3: Shotgun, H4: FallingDuck, L1: Shells, L2: DuckCall, L3: Feather, L4: Binoculars, W: GoldDecoy, S: Target },
});

// ======================================================================================
// MUDCAT RUN
// ======================================================================================

const Redneck = () => (
  <g>
    <Body m="#c8402a" />
    <path d="M18 80h64M18 90h64M30 72v28M50 72v28M70 72v28" stroke="#5a0a0a" strokeWidth="1.6" opacity=".6" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <path d="M26 44c-4 10-4 20 0 28 2-6 2-10 4-14M74 44c4 10 4 20 0 28-2-6-2-10-4-14" fill="url(#gk-wood)" stroke={INK} strokeWidth="1.2" />
    <I d="M26 32c0-12 10-20 24-20s24 8 24 20z" m="white" />
    <path d="M26 32c0-12 10-20 24-20v20z" fill="url(#gk-blue)" />
    <I d="M24 32h52c2 0 4 2 0 4l-16 4H24z" m="blue" w={1.8} />
    <Eyes y={44} kind="mad" />
    <Nose y={52} />
    <path d="M36 58q14 10 28 0q-14 5-28 0z" fill="#fffdf0" stroke={INK} strokeWidth="1.6" />
    <path d="M46 58h4v3h-4z" fill="#3a0606" />
  </g>
);

const Pickup = () => (
  <g>
    <I d="M8 54h18l12-20h30l8 20h16v24H8z" m="rust" />
    <path d={box(40, 38, 26, 14, 2)} fill="url(#gk-glass)" stroke={INK} strokeWidth="1.6" />
    <path d="M44 40l8 10" stroke="#fff" strokeWidth="1.2" opacity=".6" />
    <I d={box(84, 58, 12, 8, 2)} m="#fff6c0" w={1.2} />
    <I d={box(6, 72, 90, 6, 2)} m="steel" w={1.6} />
    {[26, 76].map((x) => (
      <g key={x}>
        <I d={circ(x, 80, 11)} m="rubber" r />
        <path d={circ(x, 80, 5)} fill="url(#gkr-steel)" stroke={INK} strokeWidth="1" />
      </g>
    ))}
    {[
      [20, 60],
      [60, 64],
      [36, 66],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={2 + i} fill="#3a1606" opacity=".6" />
    ))}
    <path d="M12 54c4-6 10-8 14-8" stroke="#6a4a2a" strokeWidth="3" />
  </g>
);

const Cooler = () => (
  <g>
    <I d={box(14, 36, 72, 50, 4)} m="red" />
    <I d={box(10, 28, 80, 12, 3)} m="white" />
    <I d={box(36, 22, 28, 8, 3)} m="white" w={1.6} />
    <path d="M14 50h72" stroke="#fff" strokeWidth="2" opacity=".5" />
    {[24, 40, 56].map((x, i) => (
      <g key={x} transform={`rotate(${(i - 1) * 8} ${x + 8} 20)`}>
        <I d={box(x + 2, 2, 12, 26, 2)} m="steel" w={1.4} />
        <path d={box(x + 2, 10, 12, 10)} fill="url(#gk-blue)" />
      </g>
    ))}
    {[
      [22, 76],
      [76, 70],
    ].map(([x, y], i) => (
      <path key={i} d={`M${x} ${y}c2 3 2 5 0 6-2-1-2-3 0-6z`} fill="#bfe8ff" stroke={INK} strokeWidth=".7" />
    ))}
  </g>
);

const BentRod = () => (
  <g>
    <path d="M14 92C30 70 50 30 86 14" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    <path d="M14 92C30 70 50 30 86 14" fill="none" stroke="url(#gk-darkwood)" strokeWidth="3" strokeLinecap="round" />
    <path d="M86 14c4 20 6 44 4 70" stroke="#d8dce0" strokeWidth="1" fill="none" />
    <I d={circ(26, 76, 8)} m="steel" r w={1.6} />
    <path d="M26 76l8-4" stroke={INK} strokeWidth="2" />
    <path d="M78 84c4 4 10 4 14 0-4-4-10-4-14 0z" fill="url(#gk-khaki)" stroke={INK} strokeWidth="1.2" />
    <path d="M84 88c-4 4-2 8 2 8" stroke="#d8dce0" strokeWidth="1" fill="none" />
  </g>
);

const WormCan = () => (
  <g>
    <I d="M26 40h48v46c0 4-4 6-8 6H34c-4 0-8-2-8-6z" m="steel" />
    <I d={ell(50, 40, 24, 6)} m="mud" w={1.8} />
    {[34, 46, 58, 68].map((x) => (
      <path key={x} d={`M${x} 40c-2-8 4-12 2-20 4 4 6 10 2 20`} fill="url(#gk-pink)" stroke={INK} strokeWidth="1.2" />
    ))}
    <I d={box(30, 54, 40, 18, 1)} m="paper" w={1.2} />
    <Word y={66} text="BAIT" size={10} font="Lilita One" fill="#8a1a08" stroke="none" w={0} />
    <H d="M30 46v36" o={0.5} w={2} />
  </g>
);

const Lure = () => (
  <g transform="rotate(-20 50 50)">
    <I d={smooth([[20, 50], [34, 40], [60, 40], [80, 50], [60, 60], [34, 60]])} m="yellow" r />
    <path d="M60 40c4 6 4 14 0 20" stroke="url(#gk-red)" strokeWidth="6" />
    <circle cx="70" cy="48" r="3" fill="#fff" stroke={INK} strokeWidth="1" />
    <circle cx="70.6" cy="48" r="1.4" fill={INK} />
    <I d="M80 50l14-6-2 6 2 6z" m="steel" w={1.2} />
    {[30, 50].map((x) => (
      <g key={x}>
        <path d={`M${x} 60v10`} stroke={INK} strokeWidth="1.6" />
        <path d={`M${x} 70c-4 0-6 4-4 8M${x} 70c4 0 6 4 4 8M${x} 70v8`} stroke="url(#gk-steel)" strokeWidth="1.8" fill="none" />
      </g>
    ))}
    <path d="M20 50L4 40" stroke="#d8dce0" strokeWidth="1" />
  </g>
);

const Reel = () => (
  <g>
    <I d={circ(46, 54, 28)} m="steel" r />
    <path d={circ(46, 54, 18)} fill="url(#gk-iron)" stroke={INK} strokeWidth="1.6" />
    <path d={circ(46, 54, 14)} fill="none" stroke="#e8e0c8" strokeWidth="5" opacity=".7" />
    <I d={circ(46, 54, 5)} m="steel" r w={1.2} />
    <path d="M46 54l26-20" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    <path d="M46 54l26-20" stroke="url(#gk-steel)" strokeWidth="2.6" strokeLinecap="round" />
    <I d={ell(76, 30, 6, 4)} m="black" w={1.4} />
    <I d="M30 84h32l4 8H26z" m="steel" w={1.4} />
  </g>
);

const Bottle2 = () => (
  <g transform="rotate(10 50 50)">
    <Bottle m="green" label="cream" text="BEER" />
  </g>
);

const BigCatfish = () => (
  <g>
    <I d={smooth([[6, 60], [20, 40], [50, 32], [76, 38], [92, 50], [88, 64], [70, 72], [40, 74], [16, 70]])} m="mud" r />
    <I d="M6 60L0 44l14 10zM6 60l-4 18 12-12z" m="mud" w={1.6} />
    <I d="M40 36l10-14 10 14z" m="mud" w={1.6} />
    <path d="M60 64q14 6 30-4q-6 12-24 12z" fill="#3a0606" stroke={INK} strokeWidth="1.6" />
    {Array.from({ length: 6 }, (_, i) => (
      <path key={i} d={`M${66 + i * 4} ${66 - i * 1}l2 4 2-4`} fill="#fffdf0" stroke={INK} strokeWidth=".6" />
    ))}
    <circle cx="76" cy="46" r="4" fill="#ffd23a" stroke={INK} strokeWidth="1.2" />
    <path d="M76 43v6" stroke={INK} strokeWidth="1.8" />
    <path d="M86 56c6 4 8 12 6 22M84 58c2 8 0 16-6 22M90 52c6 0 10 2 10 6" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <path d="M30 48c8-4 18-4 28 0" stroke="#fff" strokeWidth="2" opacity=".35" fill="none" />
    {[
      [30, 56],
      [44, 60],
      [56, 50],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2" fill="#2a1a0a" opacity=".6" />
    ))}
  </g>
);

const Net = () => (
  <g>
    <path d="M50 8v24" stroke={INK} strokeWidth="5" />
    <path d="M50 8v24" stroke="url(#gk-wood)" strokeWidth="3" />
    <path d={circ(50, 44, 14) + circ(50, 44, 11)} fillRule="evenodd" fill="url(#gk-steel)" stroke={INK} strokeWidth="1.4" />
    <path d="M36 44c0 20 6 40 14 44 8-4 14-24 14-44" fill="url(#gk-mud)" opacity=".3" stroke={INK} strokeWidth="1.4" />
    <path d="M40 50l20 10M38 60l24 10M40 70l18 8M60 50L40 60M62 60L38 70M58 72l-14 6" stroke="#d8caa2" strokeWidth="1" />
    <g transform="rotate(70 50 70)">
      <I d={smooth([[34, 70], [44, 62], [60, 64], [68, 70], [60, 76], [44, 78]])} m="yellow" w={1.4} />
      <circle cx="62" cy="69" r="1.4" fill={INK} />
    </g>
  </g>
);

const HookEmblem = () => (
  <g>
    <path d="M50 14v42c0 10 8 18 16 18s14-8 14-14" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
    <path d="M50 14v42c0 10 8 18 16 18s14-8 14-14" fill="none" stroke="url(#gk-steel)" strokeWidth="4.6" strokeLinecap="round" />
    <path d="M80 60l-4-8 8 2z" fill="url(#gk-steel)" stroke={INK} strokeWidth="1" />
  </g>
);

const mudcatrun = machine("mudcatrun", {
  tile: Tin,
  plate: ({ word }) => <RopePlate word={word} band="#3a1606" ink="#ffd08a" />,
  glow: "#ffb04a",
  tones: { H1: "rust", H2: "slate", H3: "rust", H4: "slate", L1: "rust", L2: "slate", L3: "rust", L4: "slate", W: "rust" },
  art: { H1: Redneck, H2: Pickup, H3: Cooler, H4: BentRod, L1: WormCan, L2: Lure, L3: Reel, L4: Bottle2, W: BigCatfish },
  coin: makeCoin({ metal: "gold", emblem: HookEmblem }),
  collector: [Net, "slate"],
});

// ======================================================================================
// LODGE HAPPY HOUR
// ======================================================================================

const DrunkHunter = () => (
  <g>
    <Body m="red" />
    <path d="M18 80h64M18 90h64M30 72v28M50 72v28M70 72v28" stroke="#140c07" strokeWidth="1.8" opacity=".55" />
    <Neck />
    <Head />
    <I d="M26 34c0-14 10-22 24-22s24 8 24 22z" m="red" />
    <I d="M22 32c-4 8-4 18 0 26l8-4V34zM78 32c4 8 4 18 0 26l-8-4V34z" m="red" w={1.6} />
    <path d="M24 36h52" stroke="#140c07" strokeWidth="2" opacity=".5" />
    <Eyes y={44} kind="narrow" />
    <path d="M32 50c2 2 6 2 8 0M60 50c2 2 6 2 8 0" stroke="#e85a5a" strokeWidth="2" opacity=".6" />
    <I d={circ(50, 54, 6)} m="red" r w={1.6} />
    <Mouth y={64} kind="grin" w={10} />
    <Stubble y={58} />
  </g>
);

const Moose = () => (
  <g>
    <I d="M30 30c-8-4-16-14-14-24 4 6 6 8 10 8 0-4 0-8 4-10 2 6 2 10 6 12 2-6 4-8 8-8-2 8-4 14-8 22zM70 30c8-4 16-14 14-24-4 6-6 8-10 8 0-4 0-8-4-10-2 6-2 10-6 12-2-6-4-8-8-8 2 8 4 14 8 22z" m="bone" />
    <I d={sym([[50, 24], [38, 26], [30, 36], [30, 54], [34, 70], [38, 84], [50, 90]])} m="brown" r />
    <I d="M24 40l-12 6 14 6zM76 40l12 6-14 6z" m="brown" w={1.6} />
    <I d={sym([[50, 66], [40, 68], [36, 80], [42, 90], [50, 92]])} m="tan" />
    <path d={ell(44, 82, 2.4, 3)} fill={INK} />
    <path d={ell(56, 82, 2.4, 3)} fill={INK} />
    <Eyes y={48} dx={11} kind="dead" />
    <I d="M24 92h52v6H24z" m="darkwood" w={1.6} />
    <I d={box(40, 90, 20, 6, 1)} m="brass" w={1} />
  </g>
);

const Stein = () => (
  <g>
    <I d="M24 30h44v58c0 4-4 6-8 6H32c-4 0-8-2-8-6z" m="glass" o={0.75} />
    <path d="M26 40h40v46c0 3-3 5-6 5H32c-3 0-6-2-6-5z" fill="url(#gkv-yellow)" opacity=".85" />
    <I d="M68 40h8c6 0 10 6 10 14s-4 14-10 14h-8v-6h8c2 0 4-4 4-8s-2-8-4-8h-8z" m="glass" o={0.8} />
    <I d={smooth([[20, 34], [22, 20], [34, 14], [46, 18], [58, 12], [70, 18], [72, 32], [60, 38], [46, 34], [32, 38]])} m="white" r />
    <path d="M30 40c4 10 4 30 0 46" stroke="#fff" strokeWidth="2.4" opacity=".55" fill="none" />
    {[
      [40, 60],
      [52, 70],
      [46, 80],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="1.6" fill="#fff6c0" opacity=".8" />
    ))}
    <path d="M70 34c2 6 2 10 0 14" stroke="#fff" strokeWidth="3" fill="none" />
  </g>
);

const Darts = () => (
  <g>
    {[40, 32, 22, 12].map((r, i) => (
      <I key={r} d={circ(48, 52, r)} m={["black", "red", "green", "red"][i]} w={1.6} />
    ))}
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5;
      return <path key={i} d={`M48 52L${48 + Math.cos(a) * 40} ${52 + Math.sin(a) * 40}`} stroke="#e8dcc0" strokeWidth=".8" opacity=".7" />;
    })}
    <I d={circ(48, 52, 4)} m="red" r w={1.2} />
    {[
      [50, 50, -30],
      [62, 40, -40],
    ].map(([x, y, r], i) => (
      <g key={i} transform={`rotate(${r} ${x} ${y})`}>
        <path d={`M${x} ${y}h30`} stroke={INK} strokeWidth="3.4" />
        <path d={`M${x} ${y}h30`} stroke="url(#gk-steel)" strokeWidth="1.8" />
        <path d={`M${x + 26} ${y}l8-6 2 6-2 6z`} fill="url(#gk-yellow)" stroke={INK} strokeWidth=".8" />
      </g>
    ))}
  </g>
);

const ShotGlass = () => (
  <g>
    <path d="M30 24h40l-6 62H36z" fill="url(#gk-glass)" opacity=".7" stroke={INK} strokeWidth="2.2" />
    <path d="M32 40h36l-4 44H36z" fill="url(#gkv-orange)" opacity=".85" />
    <I d={box(34, 82, 32, 8, 2)} m="glass" w={1.6} />
    <path d="M36 28l4 54" stroke="#fff" strokeWidth="2" opacity=".6" />
    <path d="M70 24c6-2 10-8 8-14" stroke="#c8801a" strokeWidth="3" fill="none" />
  </g>
);

const Pretzel = () => (
  <g>
    <path d="M50 70c-20-10-34-24-28-38 6-12 22-10 28 4 6-14 22-16 28-4 6 14-8 28-28 38zM36 78l14-20 14 20" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M50 70c-20-10-34-24-28-38 6-12 22-10 28 4 6-14 22-16 28-4 6 14-8 28-28 38zM36 78l14-20 14 20" fill="none" stroke="url(#gk-wood)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    {[
      [28, 34],
      [40, 26],
      [62, 26],
      [74, 36],
      [64, 54],
      [36, 54],
      [44, 70],
      [58, 70],
    ].map(([x, y], i) => (
      <rect key={i} x={x - 1} y={y - 1} width="2.4" height="2" fill="#fff" />
    ))}
  </g>
);

const Bottle3 = () => (
  <g transform="rotate(-12 50 50)">
    <Bottle m="brown" label="gold" text="LODGE" />
  </g>
);

const Ashtray = () => (
  <g>
    <I d={ell(50, 70, 38, 14)} m="glass" o={0.75} />
    <path d={ell(50, 66, 30, 9)} fill="#2a2a2a" stroke={INK} strokeWidth="1.4" />
    {[34, 46, 58].map((x, i) => (
      <path key={x} d={`M${x} 66l${4 + i} -2`} stroke="#e8dcc0" strokeWidth="3" />
    ))}
    <g transform="rotate(-24 60 52)">
      <I d="M30 50h44c4 0 6 2 6 4s-2 4-6 4H30z" m="leather" />
      <circle cx="80" cy="54" r="3" fill="#ff6a1a" filter="url(#gk-glow)" />
      <I d={box(40, 49, 8, 10, 1)} m="gold" w={1} />
    </g>
    <path d="M80 44c-4-6 2-12-2-18s2-12-2-18" stroke="#cfd6dc" strokeWidth="2" fill="none" opacity=".55" />
  </g>
);

const DrunkDuck = () => (
  <g>
    <I d={smooth([[22, 86], [24, 62], [40, 52], [62, 54], [78, 66], [80, 86]])} m="green" />
    <path d="M38 56h26" stroke="#fff" strokeWidth="4" />
    <I d={circ(50, 38, 22)} m="green" r />
    <I d="M30 26c0-12 10-18 20-18s20 6 20 18z" m="orange" />
    <I d="M28 26h46l8 6H28z" m="orange" w={1.6} />
    <Eyes y={36} dx={8} kind="narrow" iris="#3a2a0a" />
    <I d="M40 46c0-4 4-6 10-6s14 2 18 6c-4 4-12 6-18 6s-10-2-10-6z" m="yellow" />
    <path d="M44 46h22" stroke={INK} strokeWidth="1.2" />
    <g transform="rotate(20 74 70)">
      <I d={box(66, 56, 16, 26, 3)} m="glass" o={0.8} />
      <path d={box(68, 62, 12, 18)} fill="url(#gkv-yellow)" />
      <path d="M66 58c2-4 14-4 16 0" stroke="#fff" strokeWidth="3" />
    </g>
    <circle cx="84" cy="22" r="4" fill="none" stroke="#bfe8ff" strokeWidth="1.4" />
    <circle cx="90" cy="12" r="2.4" fill="none" stroke="#bfe8ff" strokeWidth="1.2" />
  </g>
);

const HappyClock = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="url(#gk-hot)" opacity=".35" />
    <I d={circ(50, 50, 36)} m="darkwood" r />
    <path d={circ(50, 50, 29)} fill="url(#gk-cream)" stroke={INK} strokeWidth="1.6" />
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return <circle key={i} cx={50 + Math.cos(a) * 24} cy={50 + Math.sin(a) * 24} r="1.6" fill={INK} />;
    })}
    <path d="M50 50V30M50 50l14 8" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
    <g transform="translate(50 50) scale(.32) translate(-50 -52)">
      <Stein />
    </g>
  </g>
);

const lodgehappyhour = machine("lodgehappyhour", {
  tile: BarTop,
  plate: ({ word }) => <BrassPlate word={word} />,
  glow: "#ffcf5a",
  tones: { H1: "brown", H2: "rust", H3: "brown", H4: "rust", L1: "brown", L2: "rust", L3: "brown", L4: "rust", W: "brown", S: "rust" },
  art: { H1: DrunkHunter, H2: Moose, H3: Stein, H4: Darts, L1: ShotGlass, L2: Pretzel, L3: Bottle3, L4: Ashtray, W: DrunkDuck, S: HappyClock },
});

export const GRIT_D = { outlawridge, boomtownmarshal, bayoubounty, marshdecoy, mudcatrun, lodgehappyhour };
