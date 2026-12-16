// Boltworks Castle (mad lab on Halloween), Crimson Court (tyrant's throne room), Ruby Throne (crown
// jewels), Iron Vow (blood-soaked battlefield) and Hex & Hat (sorcerer's tower). Our own drawings.
import { Bolt, H, I, INK, S, Spark, Splat, circ, ell, rand, smooth, sym } from "./kit";
import { Body, Ears, Eyes, Head, Mouth, Neck, Nose, Scar } from "./people";
import { machine, makeCoin } from "./tiles";
import { BloodPlate } from "./tiles-2";
import { LabStone, Mail, RibbonPlate, RunePlate, StarChart, Velvet } from "./tiles-3";

// ---- Shared ------------------------------------------------------------------------------------

const Crown = ({ m = "gold", gem = "red", y = 0, k = 1 }) => (
  <g transform={`translate(50 ${50 + y}) scale(${k}) translate(-50 -50)`}>
    <S d={ell(52, 80, 34, 5)} o={0.4} />
    <I d="M16 70L12 30l18 18 20-30 20 30 18-18-4 40z" m={m} />
    <I d="M16 66h68v12H16z" m={m} w={2} />
    {[30, 50, 70].map((x) => (
      <I key={x} d={ell(x, 72, 4, 3.4)} m={gem} w={1.2} />
    ))}
    {[12, 50, 88].map((x, i) => (
      <I key={x} d={circ(x, i === 1 ? 16 : 28, 4)} m="white" w={1.2} />
    ))}
    <I d="M44 46l6-8 6 8-6 8z" m={gem} w={1.4} />
    <H d="M22 40l8 8M58 28l8 12" w={1.8} />
  </g>
);

const Gem = ({ m = "red", cut = "round" }) => (
  <g>
    <circle cx="50" cy="52" r="34" fill={`url(#gk-${m})`} opacity=".35" filter="url(#gk-blur)" />
    <S d={ell(52, 86, 28, 4)} o={0.35} />
    {cut === "round" && (
      <g>
        <I d="M50 14l30 22-30 50-30-50z" m={m} />
        <path d="M20 36h60M36 36l14-22 14 22M36 36l14 50 14-50" stroke={INK} strokeWidth="1.4" fill="none" />
        <path d="M36 36l14-22" stroke="#fff" strokeWidth="1.6" opacity=".6" />
      </g>
    )}
    {cut === "emerald" && (
      <g>
        <I d="M30 16h40l12 14v40L70 84H30L18 70V30z" m={m} />
        <path d="M30 26h40v48H30zM30 16v10M70 16v10M30 74v10M70 74v10M18 30h12M70 30h12M18 70h12M70 70h12" stroke={INK} strokeWidth="1.2" fill="none" />
        <path d="M34 30l10 0" stroke="#fff" strokeWidth="2" opacity=".6" />
      </g>
    )}
    {cut === "heart" && (
      <g>
        <I d="M50 86C26 68 14 52 16 36c2-12 12-20 22-18 6 1 10 6 12 10 2-4 6-9 12-10 10-2 20 6 22 18 2 16-10 32-34 50z" m={m} />
        <path d="M50 28v58M24 40l26 10 26-10" stroke={INK} strokeWidth="1.2" fill="none" opacity=".6" />
        <path d="M28 30c4-4 8-6 12-4" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
      </g>
    )}
    {cut === "pear" && (
      <g>
        <I d="M50 10c14 18 28 34 28 50a28 28 0 0 1-56 0c0-16 14-32 28-50z" m={m} />
        <path d="M50 10v78M26 54l24 6 24-6M34 34l16 26 16-26" stroke={INK} strokeWidth="1.2" fill="none" opacity=".6" />
        <path d="M42 28c-6 8-10 14-12 22" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
      </g>
    )}
    {cut === "oval" && (
      <g>
        <I d={ell(50, 50, 26, 36)} m={m} />
        <path d="M50 14v72M24 50h52M32 24l36 52M68 24L32 76" stroke={INK} strokeWidth="1.1" opacity=".5" />
        <path d="M36 30c4-6 8-10 12-12" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
      </g>
    )}
    <Spark x={68} y={24} r={5} />
  </g>
);

const Goblet = ({ m = "gold", blood }) => (
  <g>
    <S d={ell(50, 90, 24, 4)} o={0.4} />
    <I d="M24 16h52c0 26-10 40-26 40S24 42 24 16z" m={m} />
    {blood ? <path d="M26 18h48c-2 4-8 6-24 6s-22-2-24-6z" fill="url(#gk-blood)" stroke={INK} strokeWidth="1" /> : null}
    <I d="M46 56h8v22h-8z" m={m} w={1.6} />
    <I d="M30 80c4-6 36-6 40 0v6H30z" m={m} w={1.8} />
    {[36, 50, 64].map((x) => (
      <I key={x} d={circ(x, 34, 3.2)} m="red" w={1} />
    ))}
    <H d="M30 22c0 10 4 20 10 26" w={2.2} />
    {blood ? <Splat x={60} y={44} s={0.25} seed={9} drips={2} /> : null}
  </g>
);

const Dagger = ({ blade = "steel", hilt = "gold" }) => (
  <g transform="rotate(35 50 50)">
    <I d="M46 8l4-4 4 4v56h-8z" m={blade} />
    <path d="M50 8v54" stroke={INK} strokeWidth="1" opacity=".5" />
    <I d="M32 62h36v6H32z" m={hilt} w={1.8} />
    <I d="M45 68h10v20h-10z" m="leather" w={1.6} />
    <I d={circ(50, 92, 5)} m="red" w={1.4} />
    <H d="M48 12v44" w={1.4} />
  </g>
);

// ======================================================================================
// BOLTWORKS CASTLE
// ======================================================================================

const Brute = () => (
  <g>
    <Body m="black" />
    <I d="M38 70l12 16 12-16" m="cloth" w={1.4} />
    <Neck m="rot" y={56} w={20} />
    {[28, 72].map((x) => (
      <I key={x} d={`M${x - 5} 60h10v6h-10z`} m="steel" w={1.4} />
    ))}
    <I d="M24 24h52v34c0 6-10 14-26 14s-26-8-26-14z" m="rot" />
    <I d="M22 22c4-8 52-8 56 0v8H22z" m="black" w={1.8} />
    <path d="M30 34h40" stroke={INK} strokeWidth="1.4" />
    {[34, 42, 50, 58, 66].map((x) => (
      <path key={x} d={`M${x} 30v8`} stroke={INK} strokeWidth="1.4" />
    ))}
    <Eyes y={44} kind="dead" />
    <Nose y={52} />
    <Mouth y={60} kind="flat" w={14} />
    <Scar d="M28 50l10 4" />
    <Bolt x1={10} y1={60} x2={24} y2={62} seed={2} c="#d9f99d" w={1.4} />
    <Bolt x1={90} y1={60} x2={76} y2={62} seed={4} c="#d9f99d" w={1.4} />
  </g>
);

const MadDoctor = () => (
  <g>
    <Body m="white" />
    <path d="M44 72l6 14 6-14" stroke="#a50f0c" strokeWidth="2" fill="none" />
    <Splat x={36} y={86} s={0.3} seed={22} drips={2} />
    <Neck m="pale" />
    <Ears m="pale" y={44} />
    <Head m="pale" y0={18} y1={66} hw={21} />
    <I d="M24 30c-6-14 6-22 12-16 2-8 12-8 14 0 4-8 14-6 14 2 8-4 14 4 10 14z" m="white" w={1.6} />
    {[40, 60].map((x) => (
      <I key={x} d={circ(x, 42, 7)} m="glass" w={1.6} />
    ))}
    <path d="M47 42h6" stroke={INK} strokeWidth="1.6" />
    <Eyes y={42} kind="mad" />
    <Nose y={52} />
    <Mouth y={58} kind="grin" />
  </g>
);

const Raven = () => (
  <g>
    <S d={ell(50, 90, 28, 4)} o={0.4} />
    <path d="M40 76l-4 14M52 76l2 14" stroke={INK} strokeWidth="3" />
    <I d={smooth([[22, 34], [36, 22], [56, 26], [70, 44], [86, 70, 1], [62, 66], [44, 78], [30, 66], [26, 50]])} m="black" />
    <I d="M22 34l-14 6 16 4z" m="iron" w={1.4} />
    <circle cx="32" cy="34" r="3.4" fill="#ff3a2a" />
    <path d="M44 46c8 6 14 14 18 22" stroke="#fff" strokeWidth="1.2" opacity=".3" fill="none" />
  </g>
);

const Grimoire = () => (
  <g>
    <S d={ell(52, 86, 34, 5)} o={0.4} />
    <I d="M16 20h62l6 6v60H22l-6-6z" m="leather" />
    <I d="M22 26h62v60H22z" m="darkwood" w={1.6} />
    <I d={sym([[53, 38], [43, 40], [38, 48], [40, 58], [46, 62], [53, 64, 1]])} m="bone" w={1.6} transform="translate(-3 0)" />
    <circle cx="44" cy="50" r="3.4" fill={INK} />
    <circle cx="56" cy="50" r="3.4" fill={INK} />
    <path d="M44 66h12M47 66v-4M50 66v-4M53 66v-4" stroke={INK} strokeWidth="1.2" />
    {[22, 84].map((x) => (
      <I key={x} d={`M${x - 3} 34h6v6h-6zM${x - 3} 70h6v6h-6z`} m="brass" w={1} />
    ))}
  </g>
);

const Serum = ({ m = "slime" }) => (
  <g transform="rotate(-30 50 50)">
    <I d="M44 6h12v8H44z" m="rubber" w={1.4} />
    <I d="M42 14h16v12l12 14v40c0 6-8 10-20 10s-20-4-20-10V40l12-14z" m="glass" />
    <path d={`M31 52h38v28c0 5-7 8-19 8s-19-3-19-8z`} fill={`url(#gk-${m})`} stroke={INK} strokeWidth="1" />
    {[[40, 62], [56, 70], [46, 76]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="2.4" fill="#fff" opacity=".5" />
    ))}
    <H d="M36 44v32" w={2.2} />
  </g>
);

const Bat = () => (
  <g>
    <I d="M50 40c-8-12-26-16-42-8 8 2 10 10 8 18 6-4 12-2 14 4 4-6 10-6 14-2 2-6 4-10 6-12zM50 40c8-12 26-16 42-8-8 2-10 10-8 18-6-4-12-2-14 4-4-6-10-6-14-2-2-6-4-10-6-12z" m="black" />
    <I d={ell(50, 46, 9, 12)} m="black" />
    <I d="M44 36l-2-8 6 4zM56 36l2-8-6 4z" m="black" w={1.2} />
    <circle cx="46" cy="44" r="2" fill="#ff3a2a" />
    <circle cx="54" cy="44" r="2" fill="#ff3a2a" />
    <path d="M47 52l1 3 1-3M51 52l1 3 1-3" stroke="#fff" strokeWidth="1" />
  </g>
);

const JackOLantern = ({ glow = "#ffd23a" }) => (
  <g>
    <circle cx="50" cy="56" r="38" fill={glow} opacity=".3" filter="url(#gk-blur)" />
    <I d="M48 22c-2-8 2-14 8-16" m="green" w={2} />
    <I d={smooth([[50, 22], [74, 20], [90, 40], [88, 66], [72, 84], [50, 86], [28, 84], [12, 66], [10, 40], [26, 20]])} m="orange" />
    {[34, 50, 66].map((x) => (
      <path key={x} d={`M${x} 22c${(x - 50) * 0.5} 20 ${(x - 50) * 0.5} 44 0 62`} stroke={INK} strokeWidth="1.2" opacity=".5" fill="none" />
    ))}
    <path d="M26 46l12-10 4 14zM74 46l-12-10-4 14zM44 54l6-8 6 8z" fill={glow} stroke={INK} strokeWidth="1.4" />
    <path d="M24 62c14 14 38 14 52 0l-6 10-6-4-6 8-8-6-8 6-6-8-6 4z" fill={glow} stroke={INK} strokeWidth="1.4" />
  </g>
);

const ShockJar = () => (
  <g>
    <I d="M30 10h40v10H30z" m="brass" w={1.8} />
    <I d="M26 20h48v62c0 6-10 10-24 10s-24-4-24-10z" m="glass" />
    <rect x="30" y="24" width="40" height="62" rx="6" fill="#9be22a" opacity=".25" />
    <Bolt x1={50} y1={22} x2={44} y2={80} seed={6} c="#ecffb4" w={2} />
    <Bolt x1={50} y1={22} x2={60} y2={70} seed={8} c="#ecffb4" w={1.6} />
    <I d="M26 82h48v8H26z" m="brass" w={1.6} />
    <H d="M32 28v48" w={2} />
  </g>
);

// ======================================================================================
// CRIMSON COURT
// ======================================================================================

const King = () => (
  <g>
    <Body m="red" />
    <I d="M18 82c10-8 20-10 32-10s22 2 32 10l2 18H16z" m="white" w={1.6} />
    {[24, 34, 66, 76].map((x) => (
      <circle key={x} cx={x} cy={86} r="1.6" fill={INK} />
    ))}
    <Neck m="flesh" />
    <Ears m="flesh" y={46} />
    <Head m="flesh" y0={24} y1={68} hw={21} />
    <I d="M28 50c0 14 8 22 22 22s22-8 22-22c-4 8-12 12-22 12s-18-4-22-12z" m="brown" w={1.6} />
    <Eyes y={46} kind="angry" />
    <Nose y={54} />
    <Mouth y={60} kind="snarl" w={10} />
    <Crown k={0.5} y={-30} gem="red" />
    <Scar d="M62 40l6 12" />
  </g>
);

const Queen = () => (
  <g>
    <I d="M14 100c2-22 14-30 36-32 22 2 34 10 36 32z" m="purple" />
    <I d="M34 66l16 14 16-14" m="gold" w={1.4} fill="none" />
    <Neck m="pale" />
    <I d="M24 32c-6 16-6 34 0 48h52c6-14 6-32 0-48z" m="black" w={1.6} />
    <Ears m="pale" y={46} />
    <Head m="pale" y0={24} y1={68} hw={20} />
    <Eyes y={46} kind="narrow" iris="#2a6a2a" />
    <Nose y={54} />
    <Mouth y={60} kind="smirk" />
    <path d="M44 60c3 2 9 2 12 0" stroke="#a50f0c" strokeWidth="2" />
    <Crown k={0.42} y={-32} gem="green" m="gold" />
  </g>
);

const ExecKnight = () => (
  <g>
    <Body m="iron" />
    <I d="M24 20c0-10 12-16 26-16s26 6 26 16v42c0 6-12 12-26 12S24 68 24 62z" m="iron" />
    <I d="M30 34h40v8H30z" m="black" w={1.4} />
    {[34, 42, 50, 58, 66].map((x) => (
      <circle key={x} cx={x} cy={52} r="1.4" fill={INK} />
    ))}
    <path d="M50 6v26" stroke={INK} strokeWidth="1.6" />
    <circle cx="40" cy="38" r="2" fill="#ff3a2a" />
    <circle cx="60" cy="38" r="2" fill="#ff3a2a" />
    <Splat x={64} y={60} s={0.35} seed={31} drips={3} />
    <Splat x={30} y={86} s={0.3} seed={32} drips={2} />
  </g>
);

const Jester = () => (
  <g>
    <Body m="purple" />
    <path d="M50 70v30" stroke="url(#gk-yellow)" strokeWidth="18" opacity=".6" />
    <Neck m="pale" />
    <Ears m="pale" y={46} />
    <Head m="pale" y0={28} y1={68} hw={20} />
    <I d="M26 34c-10-10-22-10-26 0 8-2 14 2 16 8zM74 34c10-10 22-10 26 0-8-2-14 2-16 8zM40 30c-2-14 6-24 10-26 4 2 12 12 10 26z" m="red" w={1.6} />
    <I d="M30 32h40v6H30z" m="yellow" w={1.4} />
    {[[0, 34], [100, 34], [50, 4]].map(([x, y]) => (
      <I key={x} d={circ(x, y, 4)} m="gold" w={1.2} />
    ))}
    <Eyes y={46} kind="mad" />
    <path d="M40 48l-2 8M60 48l2 8" stroke={INK} strokeWidth="1.4" />
    <Nose y={54} />
    <Mouth y={60} kind="grin" w={14} />
  </g>
);

const Scepter = ({ m = "gold", gem = "red" }) => (
  <g transform="rotate(30 50 50)">
    <I d="M46 30h8v62h-8z" m={m} />
    {[44, 62, 80].map((y) => (
      <I key={y} d={`M44 ${y}h12v4H44z`} m={m} w={1.2} />
    ))}
    <I d={circ(50, 20, 12)} m={gem} />
    <I d="M42 30h16v4H42z" m={m} w={1.4} />
    <I d="M47 4h6v6h-6z" m={m} w={1.2} />
    <H d="M44 14c2-3 4-4 6-4" w={2} />
  </g>
);

const SignetRing = () => (
  <g>
    <S d={ell(52, 86, 28, 4)} o={0.35} />
    <path d={circ(50, 56, 26)} fill="none" stroke={INK} strokeWidth="11" />
    <path d={circ(50, 56, 26)} fill="none" stroke="url(#gk-gold)" strokeWidth="7" />
    <I d={ell(50, 30, 18, 13)} m="gold" />
    <I d={ell(50, 30, 13, 9)} m="red" w={1.4} />
    <path d="M44 30l6-6 6 6-6 6z" stroke="#ffd75e" strokeWidth="1.4" fill="none" />
    <H d="M32 60c2 8 8 14 16 16" w={2} />
  </g>
);

const RoyalSeal = () => (
  <g>
    <I d="M18 16h64v58H18z" m="paper" />
    {[28, 36, 44].map((y) => (
      <path key={y} d={`M26 ${y}h48`} stroke="#5a3a14" strokeWidth="1.6" opacity=".5" />
    ))}
    <I d="M30 78l-4 16 10-6 6 8 2-18zM70 78l4 16-10-6-6 8-2-18z" m="red" w={1.4} />
    <I d="M50 44c16 0 24 10 22 22-2 12-12 18-22 18s-20-6-22-18c-2-12 6-22 22-22z" m="red" />
    <Crown k={0.32} y={14} m="gold" gem="gold" />
    <path d="M30 60c4-8 8-12 14-14" stroke="#fff" strokeWidth="1.6" opacity=".4" fill="none" />
  </g>
);

// ======================================================================================
// RUBY THRONE
// ======================================================================================

const Orb = ({ m = "gold", gem = "red" }) => (
  <g>
    <S d={ell(52, 88, 28, 4)} o={0.4} />
    <I d={circ(50, 58, 28)} m={m} />
    <path d="M22 58h56M50 30v56" stroke={INK} strokeWidth="1.6" />
    <path d="M22 58h56" stroke="url(#gk-red)" strokeWidth="4" />
    <I d="M46 14h8v16h-8zM40 20h20v6H40z" m={m} w={1.4} />
    {[36, 64].map((x) => (
      <I key={x} d={circ(x, 58, 3.4)} m={gem} w={1} />
    ))}
    <H d="M32 44c4-6 10-10 16-10" w={2.4} />
  </g>
);

const Vault = ({ id, tone, seed }) => {
  const r = rand(seed * 71 + 9);
  return (
    <g clipPath="url(#gk-tile)">
      <defs>
        <linearGradient id={`${id}-v`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone[0]} />
          <stop offset=".55" stopColor={tone[1]} />
          <stop offset="1" stopColor={tone[2]} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id}-v)`} />
      <circle cx="50" cy="50" r="44" fill="none" stroke="#000" strokeWidth="3" opacity=".35" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={50 + Math.cos(a) * 44} cy={50 + Math.sin(a) * 44} r="2" fill="url(#gkr-steel)" stroke={INK} strokeWidth=".6" />;
      })}
      {Array.from({ length: 6 }, (_, i) => (
        <circle key={i} cx={r() * 100} cy={r() * 100} r="1.2" fill="#fff" opacity=".6" />
      ))}
      <rect width="100" height="100" fill="url(#gk-vig)" />
      <rect x="1.5" y="1.5" width="97" height="97" rx="6" fill="none" stroke="#0b0b08" strokeWidth="3" />
    </g>
  );
};

// ======================================================================================
// IRON VOW
// ======================================================================================

const Warlord = () => (
  <g>
    <Body m="fur" wide={1.15} />
    <I d="M20 76l-6-10 14 2zM80 76l6-10-14 2z" m="iron" w={1.4} />
    <Neck m="tan" />
    <Ears m="tan" y={44} />
    <Head m="tan" y0={20} y1={68} hw={22} />
    <I d="M26 28c0-14 48-14 48 0v6H26z" m="iron" />
    <I d="M24 28c-10-6-14-16-10-24 4 6 10 10 14 14zM76 28c10-6 14-16 10-24-4 6-10 10-14 14z" m="bone" w={1.6} />
    <Eyes y={44} kind="angry" />
    <Nose y={52} />
    <I d="M30 56c0 14 8 20 20 20s20-6 20-20c-6 6-12 8-20 8s-14-2-20-8z" m="red" w={1.4} />
    <Mouth y={60} kind="scream" w={10} />
    <Scar d="M36 36l8 16" />
    <Splat x={64} y={40} s={0.28} seed={41} drips={2} />
  </g>
);

const Knight = () => (
  <g>
    <Body m="steel" />
    <I d="M44 70h12v30H44z" m="red" w={1.2} />
    <I d={sym([[50, 8], [34, 14], [26, 30], [26, 64], [36, 72], [50, 74, 1]])} m="steel" />
    <I d="M30 38h40v6H30z" m="black" w={1.2} />
    <path d="M50 44v26" stroke={INK} strokeWidth="1.4" />
    {[34, 42, 58, 66].map((x) => (
      <path key={x} d={`M${x} 50v10`} stroke={INK} strokeWidth="2" />
    ))}
    <I d="M48 8c0-6 10-8 14-4-2 4-8 6-14 6z" m="red" w={1.2} />
    <circle cx="40" cy="41" r="1.6" fill="#ffe27a" />
    <circle cx="60" cy="41" r="1.6" fill="#ffe27a" />
    <H d="M32 22c4-6 10-10 16-10" w={2.4} />
    <Splat x={36} y={62} s={0.25} seed={43} drips={2} />
  </g>
);

const WarHorse = () => (
  <g>
    <I d="M30 100c0-20 4-34 12-44l-10-18c4-14 14-24 28-26 10-2 18 4 22 12l6 20c2 6-2 10-8 8l-10-4c-4 10-4 26 2 52z" m="darkwood" />
    <I d="M42 14l4-10 6 8zM56 10l6-8 2 10z" m="darkwood" w={1.4} />
    <I d="M44 12c-10 10-14 24-12 40l8-6c-2-10 0-22 6-30z" m="black" w={1.4} />
    <I d="M58 20h26l-2 16H60z" m="steel" w={1.6} />
    <path d="M64 26h14" stroke={INK} strokeWidth="1.4" />
    <circle cx="66" cy="28" r="2" fill={INK} />
    <I d="M30 70h40v8H30z" m="red" w={1.4} />
    <path d="M86 44c2 4 0 8-4 8" stroke={INK} strokeWidth="1.6" fill="none" />
  </g>
);

const GreatHelm = () => (
  <g>
    <S d={ell(52, 90, 30, 4)} o={0.4} />
    <I d="M22 26c0-12 12-18 28-18s28 6 28 18v54c0 4-12 8-28 8s-28-4-28-8z" m="iron" />
    <I d="M22 42h56v6H22z" m="black" w={1.4} />
    <path d="M50 48v34" stroke={INK} strokeWidth="2" />
    {[30, 38, 62, 70].map((x) => (
      <circle key={x} cx={x} cy={62} r="1.6" fill={INK} />
    ))}
    <I d="M22 26h56v4H22z" m="brass" w={1.2} />
    <H d="M28 30c0 14 0 30 2 44" w={2.2} />
    <path d="M62 14l10 20" stroke="#fff" strokeWidth="1.6" opacity=".4" />
    <Splat x={68} y={74} s={0.3} seed={47} drips={3} />
  </g>
);

const Sword = () => (
  <g transform="rotate(-35 50 50)">
    <I d="M46 4h8v62h-8z" m="steel" />
    <path d="M50 6v58" stroke={INK} strokeWidth="1" opacity=".5" />
    <I d="M28 64h44v7H28z" m="brass" w={1.8} />
    <I d="M45 71h10v18H45z" m="leather" w={1.6} />
    <I d={circ(50, 93, 5)} m="brass" w={1.4} />
    <path d="M46 30h8v20h-8z" fill="url(#gk-blood)" opacity=".85" />
    <path d="M48 50v8M52 50v12" stroke="#7a0605" strokeWidth="1.6" />
  </g>
);

const Axe = () => (
  <g transform="rotate(25 50 50)">
    <I d="M46 10h8v84h-8z" m="darkwood" />
    <I d="M54 14c20 0 30 10 32 28-10-6-20-6-32-2z" m="steel" />
    <I d="M46 14c-20 0-30 10-32 28 10-6 20-6 32-2z" m="steel" />
    <path d="M84 40c-6-4-12-4-18-2" stroke="#a50f0c" strokeWidth="3" fill="none" />
    <I d="M44 54h12v6H44z" m="leather" w={1.2} />
  </g>
);

const Shield = ({ field = "red", charge = "gold" }) => (
  <g>
    <S d={ell(52, 90, 28, 4)} o={0.4} />
    <I d="M50 10l32 8v28c0 22-14 36-32 44C32 82 18 68 18 46V18z" m="steel" />
    <I d="M50 16l26 6v24c0 18-12 30-26 36C36 76 24 64 24 46V22z" m={field} w={1.6} />
    <path d="M50 18v62M26 46h48" stroke={`url(#gk-${charge})`} strokeWidth="5" />
    <H d="M30 26c0 10 0 18 2 26" w={2} />
    <path d="M62 22l-6 12 8 4-4 10" stroke={INK} strokeWidth="1.2" fill="none" opacity=".7" />
  </g>
);

const Mace = () => (
  <g transform="rotate(-30 50 50)">
    <I d="M47 40h6v54h-6z" m="darkwood" />
    <I d={circ(50, 26, 16)} m="iron" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const r = (a * Math.PI) / 180;
      return <I key={a} d={`M${50 + Math.cos(r) * 14} ${26 + Math.sin(r) * 14}l${Math.cos(r) * 10} ${Math.sin(r) * 10}l${-Math.sin(r) * 4} ${Math.cos(r) * 4}z`} m="steel" w={1.2} />;
    })}
    <Splat x={60} y={20} s={0.24} seed={49} drips={1} />
  </g>
);

const Banner = () => (
  <g>
    <I d="M18 6h6v90h-6z" m="darkwood" />
    <I d="M16 4h10v6H16z" m="gold" w={1.2} />
    <I d="M24 12h62l-8 18 8 18-10 4 6 14-14-2-6 14-10-10-14 6-6-12-8 2z" m="red" />
    <I d="M40 22l10 8 10-8-4 14 8 8-12 0-2 12-4-12-12 0 8-8z" m="gold" w={1.4} />
    <Splat x={64} y={50} s={0.3} seed={51} drips={3} />
    <path d="M44 66l4 8M60 60l6 6" stroke={INK} strokeWidth="1.4" />
  </g>
);

const WarHorn = () => (
  <g>
    <S d={ell(52, 86, 34, 5)} o={0.4} />
    <I d="M12 70c10-4 24-14 34-30 10-16 18-28 34-30 4 0 8 4 6 10-6-2-12 0-16 4 4 10 4 24-4 34-10 12-28 18-48 20z" m="bone" />
    <path d="M30 66c2-8 6-14 10-18M44 56c2-8 6-14 10-18M58 44c2-6 4-10 8-14" stroke={INK} strokeWidth="1.6" opacity=".6" fill="none" />
    <I d="M30 62l8 8-4 4-8-8zM52 44l8 6-4 4-8-6z" m="brass" w={1.2} />
    <path d="M86 16c6 2 8 8 6 14" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
  </g>
);

// ======================================================================================
// HEX & HAT
// ======================================================================================

const Witch = () => (
  <g>
    <Body m="black" />
    <Neck m="rot" />
    <I d="M22 40c-6 20-4 40 4 56h48c8-16 10-36 4-56z" m="black" w={1.4} />
    <Ears m="rot" y={46} />
    <Head m="rot" y0={26} y1={70} hw={20} jaw={0.9} />
    <Eyes y={46} kind="glow" glow="#a3e635" />
    <I d="M48 50l-6 12h8z" m="rot" w={1.4} />
    <Mouth y={62} kind="grin" w={12} />
    <I d="M10 34h80l-6 6H16z" m="black" w={1.8} />
    <I d="M28 34c4-12 8-22 14-30 8 2 14 10 16 18l14 12z" m="black" />
    <I d="M30 30h40v5H30z" m="purple" w={1.2} />
  </g>
);

const Wizard = () => (
  <g>
    <Body m="navy" />
    <Neck m="flesh" />
    <Ears m="flesh" y={46} />
    <Head m="flesh" y0={26} y1={66} hw={20} />
    <Eyes y={46} kind="narrow" />
    <Nose y={54} />
    <I d="M30 56c2 18 10 30 20 34 10-4 18-16 20-34-8 6-30 6-40 0z" m="white" w={1.6} />
    <I d="M18 34h64l-4 6H22z" m="navy" w={1.8} />
    <I d="M30 34L56 0l14 34z" m="navy" />
    {[[48, 18], [58, 26], [40, 28]].map(([x, y]) => (
      <Spark key={x} x={x} y={y} r={3} c="#ffe27a" />
    ))}
  </g>
);

const BlackCat = () => (
  <g>
    <S d={ell(52, 92, 26, 4)} o={0.4} />
    <I d="M70 88c18 0 22-14 14-24" m="black" w={3} fill="none" />
    <I d={smooth([[34, 92, 1], [30, 64], [38, 50], [62, 50], [70, 64], [66, 92, 1]])} m="black" />
    <I d="M32 40l-4-20 14 10zM68 40l4-20-14 10z" m="black" w={1.6} />
    <I d={smooth([[50, 24], [68, 30], [72, 44], [62, 56], [50, 58], [38, 56], [28, 44], [32, 30]])} m="black" />
    <I d={ell(41, 40, 5, 4)} m="acid" w={1} />
    <I d={ell(59, 40, 5, 4)} m="acid" w={1} />
    <path d="M41 37v6M59 37v6" stroke={INK} strokeWidth="2" />
    <path d="M47 48l3 2 3-2" stroke="#e2378f" strokeWidth="1.6" fill="none" />
  </g>
);

const Owl = ({ m = "brown" }) => (
  <g>
    <path d="M10 86h80" stroke="url(#gk-darkwood)" strokeWidth="6" />
    <I d={smooth([[50, 16], [72, 24], [78, 50], [70, 76], [50, 84], [30, 76], [22, 50], [28, 24]])} m={m} />
    <I d="M28 24l-4-12 12 8zM72 24l4-12-12 8z" m={m} w={1.4} />
    <I d={ell(50, 62, 16, 18)} m="cream" w={1.4} />
    {[38, 62].map((x) => (
      <g key={x}>
        <I d={circ(x, 38, 10)} m="cream" w={1.6} />
        <circle cx={x} cy="38" r="6" fill="url(#gkr-yellow)" stroke={INK} />
        <circle cx={x} cy="38" r="3" fill={INK} />
      </g>
    ))}
    <I d="M46 46l4 8 4-8z" m="yellow" w={1.2} />
    {[56, 64, 72].map((y) => (
      <path key={y} d={`M42 ${y}l4 3 4-3 4 3 4-3`} stroke={INK} strokeWidth="1" opacity=".5" fill="none" />
    ))}
  </g>
);

const Potion = ({ m = "violet" }) => (
  <g>
    <S d={ell(50, 90, 26, 4)} o={0.4} />
    <I d="M44 8h12v8H44z" m="darkwood" w={1.4} />
    <I d="M42 16h16v12c14 6 22 18 22 32 0 18-14 30-30 30S20 78 20 60c0-14 8-26 22-32z" m="glass" />
    <path d="M22 62c6 6 18 8 28 6s20-4 28-6c-2 16-14 26-28 26s-26-10-28-26z" fill={`url(#gk-${m})`} stroke={INK} strokeWidth="1" />
    {[[40, 72], [56, 78], [62, 66]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="2.4" fill="#fff" opacity=".6" />
    ))}
    <H d="M30 50c-2 6-2 12 0 18" w={2.2} />
    <Spark x={66} y={20} r={4} c="#e9d5ff" />
  </g>
);

const Spellbook = () => (
  <g>
    <S d={ell(52, 86, 36, 5)} o={0.4} />
    <I d="M10 30c14-6 28-6 40 2v52c-12-8-26-8-40-2z" m="paper" />
    <I d="M90 30c-14-6-28-6-40 2v52c12-8 26-8 40-2z" m="paper" />
    <path d="M50 32v52" stroke={INK} strokeWidth="2" />
    {[42, 50, 58, 66].map((y) => (
      <path key={y} d={`M16 ${y}c10-3 20-3 28 0M56 ${y}c8-3 18-3 28 0`} stroke="#5a3a14" strokeWidth="1.2" opacity=".6" fill="none" />
    ))}
    <circle cx="70" cy="52" r="8" fill="none" stroke="#9b59e0" strokeWidth="1.6" />
    <path d="M64 52l6-8 6 8-6 8z" stroke="#9b59e0" strokeWidth="1.2" fill="none" />
    <Spark x={50} y={18} r={6} c="#e9d5ff" />
  </g>
);

const Candle = () => (
  <g>
    <S d={ell(50, 90, 24, 4)} o={0.4} />
    <circle cx="50" cy="20" r="14" fill="#ffd23a" opacity=".35" filter="url(#gk-blur)" />
    <I d="M50 6c6 8 6 14 0 18-6-4-6-10 0-18z" m="yellow" w={1.4} />
    <I d="M38 26h24v58H38z" m="wax" />
    <path d="M40 26c0 8 2 12 4 16M58 26c0 6-2 10-2 18" stroke={INK} strokeWidth="1" opacity=".5" fill="none" />
    <I d="M28 82h44v8H28z" m="brass" w={1.6} />
    <H d="M42 32v46" w={1.8} />
  </g>
);

const Wand = () => (
  <g transform="rotate(-35 50 50)">
    <I d="M47 24h6v70h-6z" m="darkwood" />
    <I d="M46 70h8v6h-8z" m="gold" w={1.2} />
    <Spark x={50} y={14} r={12} c="#e9d5ff" />
    <Spark x={36} y={22} r={4} c="#e9d5ff" />
    <Spark x={64} y={8} r={4} c="#e9d5ff" />
  </g>
);

const MagicHat = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="#b88cff" opacity=".3" filter="url(#gk-blur)" />
    <I d="M8 70c8 8 76 8 84 0-6-6-78-6-84 0z" m="purple" />
    <I d="M30 68c0-20 6-40 14-56 8 6 16 10 26 10-4 14-6 30-6 46z" m="purple" />
    <I d="M30 58h34v8H30z" m="gold" w={1.4} />
    {[[46, 30], [56, 44], [40, 46]].map(([x, y]) => (
      <Spark key={x} x={x} y={y} r={3.4} c="#ffe27a" />
    ))}
    <H d="M38 60c0-16 4-30 8-40" w={2} />
  </g>
);

const CrystalBall = () => (
  <g>
    <circle cx="50" cy="44" r="36" fill="#b88cff" opacity=".35" filter="url(#gk-blur)" />
    <I d="M24 74h52l6 16H18z" m="darkwood" />
    <I d={circ(50, 44, 30)} m="violet" />
    <path d="M36 44c4-10 14-14 22-10s8 14 0 18-14-2-10-8" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
    <H d="M30 34c4-8 10-12 18-14" w={3} />
    <Spark x={60} y={56} r={4} c="#fff" />
  </g>
);

// ======================================================================================

export const REALM = {
  boltcastle: machine("boltcastle", {
    tile: LabStone,
    plate: ({ word }) => <RunePlate word={word} c="#a3e635" />,
    glow: "#a3e635",
    tones: { dia: "moss", bl: "pale", ml: "ash", gr: "brown", lm: "acid", ch: "violet", W: "orange" },
    art: { dia: Brute, bl: MadDoctor, ml: Raven, gr: Grimoire, lm: Serum, ch: Bat, W: JackOLantern },
    coin: makeCoin({ metal: "orange", emblem: () => <JackOLantern glow="#ffe27a" />, ink: "#3a1204" }),
    collector: [ShockJar, "moss"],
  }),

  crimsoncourt: machine("crimsoncourt", {
    tile: Velvet,
    plate: RibbonPlate,
    glow: "#ff4d3d",
    tones: { W: "red", crown: "blood", ru: "plum", sa: "black", em: "violet", A: "gold", K: "red", Q: "plum", J: "blood", S: "cream" },
    art: {
      W: () => (
        <g>
          <circle cx="50" cy="50" r="40" fill="#ff4d3d" opacity=".3" filter="url(#gk-blur)" />
          <Crown m="gold" gem="red" />
        </g>
      ),
      crown: King,
      ru: Queen,
      sa: ExecKnight,
      em: Jester,
      A: () => <Goblet blood />,
      K: () => <Scepter gem="red" />,
      Q: SignetRing,
      J: () => (
        <g>
          <Dagger blade="steel" hilt="gold" />
          <Splat x={66} y={62} s={0.32} seed={61} drips={3} />
        </g>
      ),
      S: RoyalSeal,
    },
  }),

  rubythrone: machine("rubythrone", {
    tile: Vault,
    plate: ({ word }) => <RibbonPlate word={word} band="#4c0519" />,
    glow: "#fb7185",
    tones: { dia: "red", crown: "gold", star: "plum", ru: "blood", to: "orange", am: "violet", sa: "navy", em: "green", W: "gold", S: "red" },
    words: { S: "BONUS" },
    art: {
      dia: () => <Crown m="gold" gem="red" />,
      crown: () => <Orb m="gold" gem="red" />,
      star: () => <Scepter gem="blue" />,
      ru: () => <Gem m="red" cut="heart" />,
      to: () => <Gem m="orange" cut="pear" />,
      am: () => <Gem m="purple" cut="oval" />,
      sa: () => <Gem m="blue" cut="round" />,
      em: () => <Gem m="green" cut="emerald" />,
      W: () => (
        <g>
          <circle cx="50" cy="50" r="40" fill="#ffd75e" opacity=".35" filter="url(#gk-blur)" />
          <Gem m="red" cut="round" />
          <Crown k={0.45} y={-34} />
        </g>
      ),
      S: () => (
        <g>
          <circle cx="50" cy="48" r="38" fill="#ff4d3d" opacity=".4" filter="url(#gk-blur)" />
          <I d="M30 72h40l6 14H24z" m="gold" />
          <I d={circ(50, 44, 28)} m="red" />
          <path d="M28 44h44M50 16v56M32 26l36 36M68 26L32 62" stroke="#fff" strokeWidth="1" opacity=".35" />
          <H d="M34 30c4-6 10-10 16-10" w={3} />
        </g>
      ),
    },
  }),

  ironvow: machine("ironvow", {
    tile: Mail,
    plate: BloodPlate,
    glow: "#ff4d3d",
    tones: { elephant: "rust", rhino: "slate", zebra: "brown", giraffe: "ash", A: "blood", K: "brown", Q: "red", J: "black", W: "blood", S: "cream" },
    art: { elephant: Warlord, rhino: Knight, zebra: WarHorse, giraffe: GreatHelm, A: Sword, K: Axe, Q: () => <Shield />, J: Mace, W: Banner, S: WarHorn },
    coin: makeCoin({ metal: "steel", emblem: () => <Shield field="red" charge="gold" />, ink: "#3a0b08" }),
  }),

  hexhat: machine("hexhat", {
    tile: StarChart,
    plate: ({ word }) => <RunePlate word={word} c="#b88cff" />,
    glow: "#b88cff",
    tones: { pump: "moss", egg: "navy", corn: "violet", carrot: "brown", A: "plum", K: "rust", Q: "gold", J: "bruise", W: "violet", S: "navy" },
    art: { pump: Witch, egg: Wizard, corn: BlackCat, carrot: Owl, A: () => <Potion m="violet" />, K: Spellbook, Q: Candle, J: Wand, W: MagicHat, S: CrystalBall },
  }),
};


export { Crown, Gem, Raven, Owl, Candle, JackOLantern };
