// The kept wild-lands machines, redrawn in the painted-ink style: Canyon Stampede, Bison Coin Rush,
// Velvet Bull, Sunfire Pharaoh, Golden Mane, Savanna Coins, Winter Howl and Star Vault. The old
// card ranks and suits are replaced with objects from each machine's world. Our own drawings.
import { Bolt, H, I, INK, S, Spark, Word, circ, ell, smooth, sym } from "./kit";
import { machine, makeCoin } from "./tiles";
import { BrassPlate, GoldPlate, WoodSign } from "./tiles-2";
import { Felt, GrassWeave, IcePlate, IceBark, Papyrus, Starfield, Strata } from "./tiles-3";
import { Candle, Gem, Owl, Raven } from "./set-h";
import { Glow, Star, WolfHead } from "./set-i";

// ======================================================================================
// Animals of the plains and the savanna (front-facing heads)
// ======================================================================================

const Body = ({ m }) => <I d="M10 100c2-18 16-28 40-30 24 2 38 12 40 30z" m={m} />;

const Bison = ({ m = "brown", gold }) => (
  <g>
    <I d="M22 34c-14 0-18-14-12-22 0 8 6 12 14 12zM78 34c14 0 18-14 12-22 0 8-6 12-14 12z" m={gold ? "gold" : "bone"} />
    <I d={smooth([[50, 12], [74, 18], [86, 36], [80, 54], [66, 60], [62, 86], [50, 94, 1], [38, 86], [34, 60], [20, 54], [14, 36], [26, 18]])} m={gold ? "gold" : "darkwood"} />
    <I d="M30 26c4-10 36-10 40 0-4 6-10 8-20 8s-16-2-20-8z" m={gold ? "brass" : m} w={1.4} />
    <I d="M38 64c0 12 4 24 12 28 8-4 12-16 12-28-4 4-8 6-12 6s-8-2-12-6z" m={gold ? "brass" : m} w={1.4} />
    <I d={ell(50, 80, 10, 6)} m="black" w={1.2} />
    <circle cx="45" cy="80" r="1.8" fill="#fff" opacity=".4" />
    <circle cx="55" cy="80" r="1.8" fill="#fff" opacity=".4" />
    <circle cx="38" cy="46" r="3.4" fill={INK} />
    <circle cx="62" cy="46" r="3.4" fill={INK} />
    <path d="M32 42l10 2M68 42l-10 2" stroke={INK} strokeWidth="2.4" />
    <circle cx="39" cy="45" r="1" fill="#fff" />
    <circle cx="63" cy="45" r="1" fill="#fff" />
  </g>
);

const Mustang = () => (
  <g>
    <I d="M30 26L26 6l14 12zM70 26l4-20-14 12z" m="rust" w={1.6} />
    <I d={sym([[50, 14], [34, 20], [28, 40], [34, 66], [40, 84], [50, 92, 1]])} m="rust" />
    <I d="M44 14c-6-6-4-12 2-14 2 6 6 8 4 14zM50 12c0-8 6-12 10-10-2 6-2 10-6 14z" m="black" w={1.2} />
    <I d="M42 16l8 54 8-54c-4-4-12-4-16 0z" m="white" w={1.2} />
    <I d={ell(50, 84, 11, 7)} m="tan" w={1.4} />
    <circle cx="45" cy="84" r="2" fill={INK} />
    <circle cx="55" cy="84" r="2" fill={INK} />
    <I d={ell(36, 44, 4, 5)} m="black" w={1} />
    <I d={ell(64, 44, 4, 5)} m="black" w={1} />
    <circle cx="35" cy="42" r="1.2" fill="#fff" />
    <circle cx="63" cy="42" r="1.2" fill="#fff" />
  </g>
);

const Cougar = () => (
  <g>
    <I d="M24 34l-4-20 16 10zM76 34l4-20-16 10z" m="khaki" w={1.6} />
    <I d={smooth([[50, 18], [72, 22], [84, 42], [78, 66], [62, 82], [50, 88], [38, 82], [22, 66], [16, 42], [28, 22]])} m="khaki" />
    <I d="M36 60c0 10 6 22 14 24 8-2 14-14 14-24-4-4-10-6-14-6s-10 2-14 6z" m="cream" w={1.2} />
    <I d="M44 58h12l-6 7z" m="pink" w={1.2} />
    <path d="M50 65v6M42 72c4 4 12 4 16 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <path d="M44 72l2 6 2-6M52 72l2 6 2-6" stroke="#fff" strokeWidth="1.2" />
    <I d={ell(38, 44, 6, 4)} m="green" w={1.4} />
    <I d={ell(62, 44, 6, 4)} m="green" w={1.4} />
    <path d="M38 41v6M62 41v6" stroke={INK} strokeWidth="2" />
    <path d="M28 40l12 0M72 40l-12 0M30 62l-12 2M30 66l-12 6M70 62l12 2M70 66l12 6" stroke={INK} strokeWidth="1.2" />
  </g>
);

const Eagle = () => (
  <g>
    <Body m="brown" />
    <I d={smooth([[50, 14], [70, 20], [78, 38], [72, 58], [56, 68], [42, 68], [28, 58], [22, 38], [30, 20]])} m="white" />
    <I d="M54 40c10-2 22 2 26 10-4 10-12 14-20 12l-6-8z" m="yellow" />
    <path d="M60 56c6 0 12-2 16-6" stroke={INK} strokeWidth="1.4" fill="none" />
    <I d={ell(52, 36, 5, 4)} m="yellow" w={1.4} />
    <circle cx="53" cy="36" r="2" fill={INK} />
    <path d="M42 30l14 3" stroke={INK} strokeWidth="3" />
  </g>
);

const Elephant = () => (
  <g>
    <I d="M30 28C8 18 2 36 6 56c4 14 16 18 26 12zM70 28c22-10 28 8 24 28-4 14-16 18-26 12z" m="slate" />
    <path d="M28 34c-12-4-16 8-14 20 2 6 8 8 14 6M72 34c12-4 16 8 14 20-2 6-8 8-14 6" stroke="#e7b6a0" strokeWidth="2" opacity=".5" fill="none" />
    <I d={smooth([[50, 14], [70, 20], [74, 40], [66, 58], [58, 62], [58, 90, 1], [50, 96], [42, 90, 1], [42, 62], [34, 58], [26, 40], [30, 20]])} m="slate" />
    <I d="M40 62c-8 4-12 12-8 18 4-4 8-6 12-6zM60 62c8 4 12 12 8 18-4-4-8-6-12-6z" m="cream" w={1.4} />
    {[70, 78, 86].map((y) => (
      <path key={y} d={`M43 ${y}c4 2 10 2 14 0`} stroke={INK} strokeWidth="1.2" opacity=".6" fill="none" />
    ))}
    <circle cx="38" cy="42" r="3" fill={INK} />
    <circle cx="62" cy="42" r="3" fill={INK} />
    <path d="M32 36l10 2M68 36l-10 2" stroke={INK} strokeWidth="2" />
  </g>
);

const Rhino = () => (
  <g>
    <I d="M26 30L18 12l14 10zM74 30l8-18-14 10z" m="slate" w={1.6} />
    <I d={smooth([[50, 18], [72, 24], [80, 44], [74, 70], [62, 88], [50, 92], [38, 88], [26, 70], [20, 44], [28, 24]])} m="slate" />
    <I d="M42 62c0-14 4-32 8-48 4 16 8 34 8 48z" m="bone" />
    <I d="M44 40c0-6 2-12 6-18 4 6 6 12 6 18z" m="bone" w={1.4} transform="translate(0 -20) scale(1 .9)" />
    <path d="M30 56c6 4 8 10 6 16M70 56c-6 4-8 10-6 16M36 80c8 6 20 6 28 0" stroke={INK} strokeWidth="1.4" opacity=".6" fill="none" />
    <circle cx="36" cy="48" r="2.6" fill={INK} />
    <circle cx="64" cy="48" r="2.6" fill={INK} />
    <I d={ell(44, 80, 3, 2)} m="black" w={0.8} />
    <I d={ell(56, 80, 3, 2)} m="black" w={0.8} />
  </g>
);

const Zebra = () => (
  <g>
    <I d="M32 26l-6-18 12 10zM68 26l6-18-12 10z" m="white" w={1.6} />
    <I d={sym([[50, 14], [34, 20], [28, 40], [34, 66], [40, 84], [50, 92, 1]])} m="white" />
    <g>
      {[22, 30, 38, 48, 58].map((y, i) => (
        <path key={y} d={`M28 ${y}c8 ${4 + i} 14 ${4 + i} 22 0M72 ${y}c-8 ${4 + i} -14 ${4 + i} -22 0`} stroke={INK} strokeWidth="3.4" fill="none" />
      ))}
    </g>
    <path d="M44 12v-8M50 12V2M56 12V4" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    <I d={ell(50, 82, 11, 8)} m="black" w={1.4} />
    <circle cx="45" cy="82" r="1.8" fill="#fff" opacity=".4" />
    <circle cx="55" cy="82" r="1.8" fill="#fff" opacity=".4" />
    <I d={ell(36, 46, 4, 5)} m="black" w={1} />
    <I d={ell(64, 46, 4, 5)} m="black" w={1} />
    <circle cx="35" cy="44" r="1.2" fill="#fff" />
    <circle cx="63" cy="44" r="1.2" fill="#fff" />
  </g>
);

const Giraffe = () => (
  <g>
    <I d="M40 18v-12M60 18v-12" m="khaki" w={4} />
    <I d={circ(40, 6, 4)} m="brown" w={1.2} />
    <I d={circ(60, 6, 4)} m="brown" w={1.2} />
    <I d="M30 28l-12-4 10 12zM70 28l12-4-10 12z" m="khaki" w={1.4} />
    <I d={sym([[50, 14], [36, 18], [30, 36], [36, 62], [42, 84], [50, 90, 1]])} m="yellow" />
    {[[40, 26, 4], [58, 24, 4], [50, 38, 5], [38, 56, 4], [62, 56, 4], [50, 66, 3]].map(([x, y, r]) => (
      <path key={x + y} d={`M${x - r} ${y}l${r} ${-r}l${r} ${r}l${-r} ${r}z`} fill="url(#gk-brown)" stroke={INK} strokeWidth=".8" />
    ))}
    <I d={ell(50, 82, 9, 6)} m="tan" w={1.2} />
    <circle cx="46" cy="82" r="1.4" fill={INK} />
    <circle cx="54" cy="82" r="1.4" fill={INK} />
    <I d={ell(36, 44, 4, 5)} m="black" w={1} />
    <I d={ell(64, 44, 4, 5)} m="black" w={1} />
    <path d="M30 40l4-2M70 40l-4-2" stroke={INK} strokeWidth="1.4" />
  </g>
);

const Lion = ({ gold }) => (
  <g>
    <I d={smooth([[50, 4], [70, 8], [86, 20], [94, 40], [92, 62], [84, 80], [66, 94], [50, 98], [34, 94], [16, 80], [8, 62], [6, 40], [14, 20], [30, 8]])} m={gold ? "gold" : "rust"} />
    {Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return <path key={i} d={`M${50 + Math.cos(a) * 30} ${52 + Math.sin(a) * 30}L${50 + Math.cos(a) * 42} ${52 + Math.sin(a) * 42}`} stroke={INK} strokeWidth="1.2" opacity=".5" />;
    })}
    <I d="M30 26l-4-8 10 4zM70 26l4-8-10 4z" m={gold ? "brass" : "khaki"} w={1.4} />
    <I d={smooth([[50, 22], [68, 28], [74, 48], [68, 70], [50, 80], [32, 70], [26, 48], [32, 28]])} m={gold ? "brass" : "khaki"} />
    <I d="M38 60c0 10 6 18 12 18s12-8 12-18c-4-2-8-4-12-4s-8 2-12 4z" m="cream" w={1.2} />
    <I d="M43 56h14l-7 8z" m="black" w={1.2} />
    <path d="M50 64v6M42 72c4 3 12 3 16 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <I d={ell(40, 44, 5, 4)} m="yellow" w={1.2} />
    <I d={ell(60, 44, 5, 4)} m="yellow" w={1.2} />
    <circle cx="40" cy="44" r="2" fill={INK} />
    <circle cx="60" cy="44" r="2" fill={INK} />
    <path d="M32 38l12 2M68 38l-12 2" stroke={INK} strokeWidth="2.4" />
  </g>
);

// ======================================================================================
// CANYON STAMPEDE / BISON COIN RUSH
// ======================================================================================

const SkullLonghorn = () => (
  <g>
    <S d={ell(50, 88, 30, 4)} o={0.4} />
    <I d="M30 34C14 34 4 24 2 12c8 8 18 10 30 10zM70 34c16 0 26-10 28-22-8 8-18 10-30 10z" m="bone" />
    <I d={sym([[50, 20], [34, 24], [28, 40], [36, 62], [40, 82], [50, 88, 1]])} m="bone" />
    <I d={ell(40, 44, 6, 7)} m="black" w={1.2} />
    <I d={ell(60, 44, 6, 7)} m="black" w={1.2} />
    <I d="M46 68l4-6 4 6-4 6z" m="black" w={1} />
    <path d="M44 28l4 8-2 6M58 52l-4 8" stroke={INK} strokeWidth="1.2" opacity=".6" fill="none" />
    <I d="M30 40c-4 4-4 10 0 14l4-2c-2-4-2-8 0-10z" m="red" w={1} />
  </g>
);

const Lasso = () => (
  <g>
    <S d={ell(50, 88, 32, 4)} o={0.35} />
    {[0, 1, 2].map((i) => (
      <path key={i} d={ell(50 + i * 2, 50 + i * 3, 34 - i * 4, 26 - i * 3)} stroke={INK} strokeWidth="7" fill="none" />
    ))}
    {[0, 1, 2].map((i) => (
      <path key={i} d={ell(50 + i * 2, 50 + i * 3, 34 - i * 4, 26 - i * 3)} stroke="url(#gk-khaki)" strokeWidth="4" fill="none" strokeDasharray="5 2" />
    ))}
    <path d="M78 64c8 10 10 20 6 30" stroke={INK} strokeWidth="7" fill="none" />
    <path d="M78 64c8 10 10 20 6 30" stroke="url(#gk-khaki)" strokeWidth="4" fill="none" strokeDasharray="5 2" />
    <I d="M72 56h12v10H72z" m="leather" w={1.2} />
  </g>
);

const Boot = () => (
  <g>
    <S d={ell(50, 92, 36, 4)} o={0.4} />
    <I d="M30 8h30l2 54c0 4 6 8 14 10 12 4 18 8 18 16v4H18l2-16z" m="leather" />
    <I d="M26 8h38v8H26z" m="darkwood" w={1.4} />
    <path d="M36 24c4 8 4 20 0 28M48 22c4 10 4 22 0 32" stroke="url(#gk-gold)" strokeWidth="2.4" fill="none" />
    <I d="M18 88h24v6H18z" m="darkwood" w={1.2} />
    <path d="M10 82l8 0M6 78l12 2" stroke="url(#gk-steel)" strokeWidth="3" />
    <I d={circ(8, 80, 5)} m="steel" w={1} />
    <H d="M32 14v58" w={2} />
  </g>
);

const Canteen = () => (
  <g>
    <S d={ell(52, 90, 30, 4)} o={0.4} />
    <path d="M30 20c-10 20-12 40-6 56M70 20c10 20 12 40 6 56" stroke="url(#gk-leather)" strokeWidth="4" fill="none" />
    <I d="M44 8h12v12H44z" m="brass" w={1.4} />
    <I d={circ(50, 54, 32)} m="canvas" />
    <I d={circ(50, 54, 24)} m="steel" w={1.6} />
    <path d="M18 54h64" stroke="url(#gk-leather)" strokeWidth="5" />
    <Word y={60} text="H₂O" size={11} fill="#2a1a08" stroke="#e9dcb8" w={0.8} />
    <H d="M30 42c4-8 10-12 18-12" w={2.4} />
  </g>
);

const Stampede = () => (
  <g>
    <Glow c="#ff8a3a" r={40} o={0.4} />
    <path d="M4 86c20-6 40-6 92 0" stroke="#c96a2a" strokeWidth="10" opacity=".55" />
    {[[18, 82], [42, 78], [68, 84], [86, 76]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="8" fill="#e8b27a" opacity=".35" filter="url(#gk-blur)" />
    ))}
    <g transform="translate(50 46) scale(.86) translate(-50 -50)">
      <Bison m="rust" />
    </g>
  </g>
);

const SunDrum = () => (
  <g>
    <Glow c="#ffb03a" r={42} o={0.5} />
    {Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return <path key={i} d={`M${50 + Math.cos(a) * 30} ${44 + Math.sin(a) * 30}L${50 + Math.cos(a) * 44} ${44 + Math.sin(a) * 44}`} stroke="url(#gk-orange)" strokeWidth="4" strokeLinecap="round" />;
    })}
    <I d="M22 44v30c0 8 12 14 28 14s28-6 28-14V44z" m="leather" />
    {[28, 40, 50, 60, 72].map((x) => (
      <path key={x} d={`M${x} 52l${x < 50 ? 4 : -4} 32`} stroke="#5a2a10" strokeWidth="1.6" />
    ))}
    <I d={ell(50, 44, 28, 12)} m="cream" />
    <I d={circ(50, 44, 7)} m="orange" w={1.2} />
  </g>
);

// ======================================================================================
// VELVET BULL
// ======================================================================================

const GoldBull = () => (
  <g>
    <Glow c="#ffd75e" r={42} o={0.45} />
    <Bison gold />
  </g>
);

const Briefcase = () => (
  <g>
    <S d={ell(50, 90, 36, 4)} o={0.4} />
    <I d="M38 16h24v10h-6v-4H44v4h-6z" m="black" w={1.4} />
    <I d="M8 28h84v58H8z" m="leather" />
    <I d="M8 28h84v20H8z" m="darkwood" w={1.4} />
    {[[18, 44], [34, 42], [56, 44], [72, 42]].map(([x, y]) => (
      <I key={x} d={`M${x} ${y}h14v10H${x}z`} m="green" w={1.2} />
    ))}
    {[22, 78].map((x) => (
      <I key={x} d={`M${x - 4} 50h8v8h-8z`} m="gold" w={1.2} />
    ))}
    <path d="M14 34h72" stroke="#fff" strokeWidth="1.4" opacity=".3" />
  </g>
);

const Champagne = () => (
  <g>
    <S d={ell(50, 92, 26, 4)} o={0.4} />
    <I d="M44 6h12v6H44z" m="gold" w={1.2} />
    <I d="M42 12h16v18c10 6 14 14 14 24v32c0 4-4 6-8 6H36c-4 0-8-2-8-6V54c0-10 4-18 14-24z" m="green" />
    <I d="M42 10h16v24c-2 4-14 4-16 0z" m="gold" w={1.2} />
    <I d="M30 52h40v24H30z" m="cream" w={1.4} />
    <Word y={68} text="VB" size={14} font="Cinzel" fill="#7a1a0a" stroke="#f3e6c4" w={1} />
    <H d="M34 40c-2 8-2 18 0 26" w={2.4} />
    {[[30, 6], [66, 4], [74, 14]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="2.2" fill="#fff6c8" opacity=".8" />
    ))}
  </g>
);

const DiamondRing = () => (
  <g>
    <S d={ell(50, 90, 26, 4)} o={0.35} />
    <path d={circ(50, 62, 24)} fill="none" stroke={INK} strokeWidth="10" />
    <path d={circ(50, 62, 24)} fill="none" stroke="url(#gk-gold)" strokeWidth="6" />
    <g transform="translate(50 26) scale(.45) translate(-50 -50)">
      <Gem m="ice" cut="round" />
    </g>
    <H d="M30 70c2 6 6 10 12 12" w={2} />
  </g>
);

const GoldBars = () => (
  <g>
    <S d={ell(50, 88, 40, 5)} o={0.4} />
    {[[14, 62], [50, 62], [32, 40]].map(([x, y]) => (
      <g key={x + y}>
        <I d={`M${x} ${y + 22}l6-22h24l6 22z`} m="gold" />
        <path d={`M${x + 6} ${y}l4 8h16l4-8`} stroke={INK} strokeWidth="1" fill="none" opacity=".6" />
        <Word x={x + 18} y={y + 16} text="999" size={7} fill="#7a4a0a" stroke="none" w={0} />
      </g>
    ))}
    <Spark x={74} y={36} r={5} />
  </g>
);

const Dice = () => (
  <g>
    <S d={ell(50, 88, 36, 4)} o={0.4} />
    <g transform="rotate(-14 34 58)">
      <I d="M14 38h40v40H14z" m="red" />
      {[[24, 48], [44, 68], [34, 58]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="4" fill="#fff" stroke={INK} />
      ))}
    </g>
    <g transform="rotate(12 68 44)">
      <I d="M48 24h40v40H48z" m="white" />
      {[[58, 34], [78, 34], [58, 54], [78, 54]].map(([x, y]) => (
        <circle key={x + y} cx={x} cy={y} r="4" fill="#b81414" stroke={INK} />
      ))}
    </g>
  </g>
);

const ChipStack = () => (
  <g>
    <S d={ell(50, 90, 34, 5)} o={0.4} />
    {[78, 68, 58, 48, 38].map((y, i) => (
      <g key={y}>
        <I d={`M18 ${y}v6c0 6 14 10 32 10s32-4 32-10v-6z`} m={["red", "black", "green", "red", "black"][i]} w={1.4} />
        <I d={ell(50, y, 32, 10)} m={["red", "black", "green", "red", "black"][i]} w={1.4} />
        {[24, 40, 60, 76].map((x) => (
          <path key={x} d={`M${x} ${y + 6}v6`} stroke="#fff" strokeWidth="3" opacity=".8" />
        ))}
      </g>
    ))}
    <I d={ell(50, 38, 18, 5)} m="cream" w={1} />
    <Word y={42} text="1K" size={9} fill="#3a1f02" stroke="none" w={0} />
  </g>
);

const Martini = () => (
  <g>
    <S d={ell(50, 92, 22, 4)} o={0.4} />
    <I d="M14 16h72L50 54z" m="glass" />
    <path d="M22 22h56L50 48z" fill="url(#gk-ice)" opacity=".8" stroke={INK} strokeWidth="1" />
    <I d="M48 54h4v28h-4zM32 84c4-4 32-4 36 0v4H32z" m="glass" w={1.4} />
    <path d="M70 4L44 36" stroke="url(#gk-steel)" strokeWidth="2" />
    <I d={circ(52, 28, 6)} m="green" w={1.2} />
    <circle cx="54" cy="28" r="2" fill="#c81e1e" />
  </g>
);

const CarKeys = () => (
  <g>
    <S d={ell(50, 88, 30, 4)} o={0.35} />
    <path d={circ(30, 30, 16)} stroke={INK} strokeWidth="6" fill="none" />
    <path d={circ(30, 30, 16)} stroke="url(#gk-steel)" strokeWidth="3" fill="none" />
    <I d="M38 40l16 4-4 20-16-4z" m="black" />
    <I d={circ(44, 52, 5)} m="gold" w={1.2} />
    <I d="M50 60l30 24-4 6-6-4-4 4-4-4-16-14z" m="steel" />
    <I d="M14 44c-6 12-6 26 2 36l10-6c-4-8-4-18 0-26z" m="red" w={1.4} />
  </g>
);

const KeyCard = () => (
  <g>
    <Glow c="#ffd75e" r={40} o={0.4} />
    <g transform="rotate(-12 50 50)">
      <I d="M12 24h76c4 0 6 2 6 6v40c0 4-2 6-6 6H12c-4 0-6-2-6-6V30c0-4 2-6 6-6z" m="black" />
      <I d="M18 34h18v14H18z" m="gold" w={1.2} />
      <path d="M18 41h18M27 34v14" stroke={INK} strokeWidth="1" />
      <Word x={62} y={46} text="VIP" size={18} font="Cinzel" fill="#ffd75e" stroke={INK} w={1.4} />
      <path d="M14 62h72" stroke="url(#gk-gold)" strokeWidth="4" />
    </g>
  </g>
);

// ======================================================================================
// SUNFIRE PHARAOH
// ======================================================================================

const Ankh = () => (
  <g>
    <Glow c="#ffd75e" o={0.35} />
    <path d="M50 44c-12 0-18-10-18-20s8-18 18-18 18 8 18 18-6 20-18 20z" stroke={INK} strokeWidth="14" fill="none" />
    <path d="M50 44c-12 0-18-10-18-20s8-18 18-18 18 8 18 18-6 20-18 20z" stroke="url(#gk-gold)" strokeWidth="9" fill="none" />
    <I d="M16 42h68v10H16z" m="gold" />
    <I d="M45 50h10v44H45z" m="gold" />
    {[30, 70].map((x) => (
      <I key={x} d={circ(x, 47, 3)} m="blue" w={1} />
    ))}
    <H d="M47 56v32" w={1.6} />
  </g>
);

const SacredEye = () => (
  <g>
    <S d={ell(52, 86, 34, 5)} o={0.35} />
    <path d="M6 44c12-16 28-22 44-22s32 6 44 22" stroke={INK} strokeWidth="6" fill="none" />
    <I d="M8 50c14-14 28-20 42-20s28 6 42 20c-14 12-28 18-42 18S22 62 8 50z" m="white" />
    <I d={circ(50, 49, 13)} m="blue" />
    <circle cx="50" cy="49" r="6" fill={INK} />
    <circle cx="46" cy="45" r="2.4" fill="#fff" />
    <path d="M8 50c14-14 28-20 42-20s28 6 42 20" stroke={INK} strokeWidth="4" fill="none" />
    <path d="M40 66c-2 10-8 18-16 20M56 66c2 8 8 14 16 14 6 0 8-6 4-8" stroke={INK} strokeWidth="4.4" fill="none" strokeLinecap="round" />
    <path d="M20 22c10-6 22-8 30-8" stroke="url(#gk-gold)" strokeWidth="4" fill="none" />
  </g>
);

const Scarab = () => (
  <g>
    <Glow c="#38d39f" o={0.3} />
    <path d="M28 40l-16-6M28 56l-18 2M30 72l-14 10M72 40l16-6M72 56l18 2M70 72l14 10" stroke={INK} strokeWidth="3" />
    <I d="M8 18c14 4 26 12 34 22M92 18c-14 4-26 12-34 22" m="gold" w={2} fill="none" />
    <I d="M38 18c0-8 24-8 24 0v10H38z" m="green" />
    <I d={ell(50, 58, 24, 30)} m="teal" />
    <path d="M50 30v58M28 46c8 4 36 4 44 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <I d={circ(50, 12, 8)} m="orange" w={1.4} />
    <H d="M34 46c0 12 4 24 10 30" w={2.4} />
  </g>
);

const CanopicJar = () => (
  <g>
    <S d={ell(50, 92, 26, 4)} o={0.4} />
    <I d="M30 40c-4 20-2 40 6 50h28c8-10 10-30 6-50z" m="cream" />
    {[50, 62, 74].map((y) => (
      <path key={y} d={`M30 ${y}h40`} stroke="url(#gk-blue)" strokeWidth="2.4" />
    ))}
    <path d="M46 56l4-4 4 4-4 4zM40 68h20" stroke={INK} strokeWidth="1.2" fill="none" />
    <I d="M28 36c0-20 10-30 22-30s22 10 22 30c-6 4-38 4-44 0z" m="gold" />
    <I d="M28 20c-6 4-8 14-4 22l6-4zM72 20c6 4 8 14 4 22l-6-4z" m="blue" w={1.2} />
    <circle cx="42" cy="22" r="2.4" fill={INK} />
    <circle cx="58" cy="22" r="2.4" fill={INK} />
    <path d="M44 30c4 2 8 2 12 0" stroke={INK} strokeWidth="1.4" fill="none" />
  </g>
);

const PapyrusScroll = () => (
  <g>
    <S d={ell(50, 88, 40, 5)} o={0.4} />
    <I d="M16 22h68v56H16z" m="paper" />
    {[[24, 34], [38, 34], [52, 34], [66, 34], [24, 52], [38, 52], [52, 52], [66, 52]].map(([x, y], i) => (
      <path key={i} d={["M0 0h8v8H0z", "M4 0v10M0 4h8", "M0 8c2-8 6-8 8 0", "M0 0l8 8M8 0L0 8"][i % 4]} transform={`translate(${x} ${y})`} stroke="#5a3a14" strokeWidth="1.4" fill="none" />
    ))}
    {[10, 90].map((x) => (
      <g key={x}>
        <I d={`M${x - 6} 16h12v68H${x - 6}z`} m="wood" />
        <I d={`M${x - 8} 12h16v6H${x - 8}zM${x - 8} 82h16v6H${x - 8}z`} m="gold" w={1.2} />
      </g>
    ))}
  </g>
);

const Lotus = () => (
  <g>
    <S d={ell(50, 86, 34, 5)} o={0.35} />
    <I d="M10 80c10-8 70-8 80 0-10 6-70 6-80 0z" m="teal" />
    <I d="M50 22c10 14 12 34 0 54-12-20-10-40 0-54z" m="pink" />
    <I d="M50 76c-16-4-28-18-30-38 14 6 24 18 30 38zM50 76c16-4 28-18 30-38-14 6-24 18-30 38z" m="pink" />
    <I d="M50 78c-20 2-34-6-40-20 16 0 30 8 40 20zM50 78c20 2 34-6 40-20-16 0-30 8-40 20z" m="violet" w={1.4} />
    <path d="M50 30v40" stroke="#fff" strokeWidth="1.4" opacity=".5" />
  </g>
);

const CrookFlail = () => (
  <g>
    <g transform="rotate(-20 50 50)">
      <I d="M44 30h6v66h-6z" m="gold" />
      {[44, 56, 68, 80].map((y) => (
        <path key={y} d={`M44 ${y}h6`} stroke="url(#gk-blue)" strokeWidth="4" />
      ))}
      <path d="M47 30V20c0-10 8-16 16-14 8 2 8 12 2 14" stroke={INK} strokeWidth="9" fill="none" />
      <path d="M47 30V20c0-10 8-16 16-14 8 2 8 12 2 14" stroke="url(#gk-gold)" strokeWidth="5" fill="none" />
    </g>
    <g transform="rotate(25 50 50)">
      <I d="M52 30h6v66h-6z" m="gold" />
      {[46, 60, 74].map((y) => (
        <path key={y} d={`M52 ${y}h6`} stroke="url(#gk-red)" strokeWidth="4" />
      ))}
      {[-10, 0, 10].map((o) => (
        <path key={o} d={`M55 30l${o} -24`} stroke="url(#gk-blue)" strokeWidth="4" strokeDasharray="4 2" />
      ))}
    </g>
  </g>
);

const CatStatue = () => (
  <g>
    <S d={ell(50, 92, 26, 4)} o={0.4} />
    <I d="M24 84h52v8H24z" m="gold" w={1.4} />
    <I d={smooth([[36, 84, 1], [32, 60], [40, 40], [60, 40], [68, 60], [64, 84, 1]])} m="black" />
    <I d="M38 28l-2-20 10 12zM62 28l2-20-10 12z" m="black" w={1.4} />
    <I d={smooth([[50, 14], [64, 20], [66, 34], [58, 44], [50, 46], [42, 44], [34, 34], [36, 20]])} m="black" />
    <I d="M42 48c4 4 12 4 16 0v6c-4 4-12 4-16 0z" m="gold" w={1} />
    <circle cx="50" cy="56" r="3" fill="url(#gkr-blue)" stroke={INK} />
    <path d="M42 30l4 1M58 30l-4 1" stroke="url(#gk-gold)" strokeWidth="2.4" />
    <circle cx="66" cy="16" r="3" fill="url(#gkr-gold)" stroke={INK} />
  </g>
);

const PharaohMask = () => (
  <g>
    <Glow c="#ffd75e" r={42} o={0.4} />
    <I d="M14 92c0-40 8-70 36-78 28 8 36 38 36 78z" m="gold" />
    {[22, 30, 70, 78].map((x) => (
      <path key={x} d={`M${x} 40v52`} stroke="url(#gk-blue)" strokeWidth="4" />
    ))}
    <I d={sym([[50, 26], [36, 30], [32, 48], [38, 68], [50, 76, 1]])} m="gold" />
    <I d="M44 76h12l2 18H42z" m="blue" w={1.4} />
    <I d={ell(42, 46, 5, 3)} m="white" w={1.2} />
    <I d={ell(58, 46, 5, 3)} m="white" w={1.2} />
    <circle cx="42" cy="46" r="2" fill={INK} />
    <circle cx="58" cy="46" r="2" fill={INK} />
    <path d="M34 42l14-2M66 42l-14-2M36 47h-6M64 47h6" stroke={INK} strokeWidth="2.4" />
    <path d="M44 64c4 2 8 2 12 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <I d="M46 12c0-6 8-6 8 0l-2 12h-4z" m="gold" w={1.2} />
  </g>
);

const SunDisc = () => (
  <g>
    <Glow c="#ff8a1a" r={44} o={0.55} />
    <I d="M8 46c12-4 22 0 26 8M92 46c-12-4-22 0-26 8" m="gold" w={2.4} fill="none" />
    {[[12, 40], [18, 50], [82, 40], [88, 50]].map(([x, y]) => (
      <path key={x + y} d={`M${x} ${y}l${x < 50 ? 10 : -10} 2`} stroke="url(#gk-gold)" strokeWidth="5" strokeLinecap="round" />
    ))}
    <I d={circ(50, 48, 24)} m="red" />
    <I d={circ(50, 48, 16)} m="orange" w={1.4} />
    <path d="M34 82c6-8 26-8 32 0" stroke="url(#gk-gold)" strokeWidth="5" fill="none" />
    <path d="M38 36c4-6 10-8 14-8" stroke="#fff" strokeWidth="2.4" opacity=".6" fill="none" />
  </g>
);

// ======================================================================================
// GOLDEN MANE / SAVANNA COINS
// ======================================================================================

const Acacia = () => (
  <g>
    <Glow c="#ff8a1a" y={70} r={30} o={0.4} />
    <path d="M4 88h92" stroke="url(#gk-khaki)" strokeWidth="6" />
    <I d="M46 88l2-40-14-10 4-2 12 8 10-12 4 2-10 14-2 40z" m="darkwood" />
    <I d="M6 34c6-12 26-16 44-14 18-2 38 2 44 14-10 6-28 8-44 6-16 2-34 0-44-6z" m="olive" />
    <path d="M14 32c12 2 24 2 36 0s24-2 36 0" stroke={INK} strokeWidth="1" opacity=".4" fill="none" />
  </g>
);

const SafariHat = () => (
  <g>
    <S d={ell(50, 84, 40, 5)} o={0.4} />
    <I d="M4 66c10 12 82 12 92 0-8-8-84-8-92 0z" m="khaki" />
    <I d="M24 64c0-26 10-40 26-40s26 14 26 40c-8 4-44 4-52 0z" m="khaki" />
    <I d="M24 52c8 4 44 4 52 0v8c-8 4-44 4-52 0z" m="leather" w={1.4} />
    <path d="M50 24v40" stroke={INK} strokeWidth="1" opacity=".4" />
    <H d="M32 56c0-14 4-24 12-28" w={2.2} />
  </g>
);

const Binoculars = () => (
  <g>
    <S d={ell(50, 88, 34, 4)} o={0.4} />
    {[30, 70].map((x) => (
      <g key={x}>
        <I d={`M${x - 14} 34h28v40c0 6-6 12-14 12s-14-6-14-12z`} m="black" />
        <I d={ell(x, 80, 12, 6)} m="glass" w={1.4} />
        <I d={`M${x - 10} 18h20v16H${x - 10}z`} m="black" w={1.4} />
        <path d={`M${x - 10} 46h20M${x - 10} 54h20`} stroke="url(#gk-leather)" strokeWidth="3" />
      </g>
    ))}
    <I d="M44 30h12v14H44z" m="steel" w={1.2} />
    <path d="M6 30C6 10 94 10 94 30" stroke="url(#gk-leather)" strokeWidth="3" fill="none" />
    <path d="M24 82c2-2 6-4 10-2" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
  </g>
);

const Compass = () => (
  <g>
    <S d={ell(52, 88, 30, 4)} o={0.4} />
    <I d="M46 6h8v10h-8z" m="brass" w={1.2} />
    <I d={circ(50, 52, 36)} m="brass" />
    <I d={circ(50, 52, 28)} m="cream" w={1.6} />
    {[0, 90, 180, 270].map((a) => (
      <path key={a} d="M50 26v6" stroke={INK} strokeWidth="2" transform={`rotate(${a} 50 52)`} />
    ))}
    <I d="M50 28l6 24-6 24-6-24z" m="red" w={1.2} />
    <path d="M50 52l6 0-6 24-6-24z" fill="url(#gk-white)" stroke={INK} strokeWidth="1" />
    <circle cx="50" cy="52" r="3" fill="url(#gkr-brass)" stroke={INK} />
    <path d="M28 40c4-8 12-14 22-14" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
  </g>
);

const SavannaDrum = () => (
  <g>
    <Glow c="#ff8a1a" r={42} o={0.45} />
    <S d={ell(52, 92, 26, 4)} o={0.4} />
    <I d="M22 22c0 18 14 26 14 40 0 12-6 18-6 30h40c0-12-6-18-6-30 0-14 14-22 14-40z" m="darkwood" />
    {[[30, 40], [50, 46], [70, 40]].map(([x, y]) => (
      <path key={x} d={`M${x - 6} ${y}l6-8 6 8-6 8z`} stroke="url(#gk-orange)" strokeWidth="2.4" fill="none" />
    ))}
    <path d="M22 22L36 62M78 22L64 62M36 22l6 40M64 22l-6 40" stroke="url(#gk-cream)" strokeWidth="1.6" />
    <I d={ell(50, 22, 28, 9)} m="cream" />
    <path d="M30 70h40" stroke="url(#gk-red)" strokeWidth="4" />
  </g>
);

// ======================================================================================
// WINTER HOWL
// ======================================================================================

const Stag = () => (
  <g>
    <path d="M32 28c-8-6-12-16-8-26M26 16l-12-4M28 22l-14 4M68 28c8-6 12-16 8-26M74 16l12-4M72 22l14 4" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M32 28c-8-6-12-16-8-26M26 16l-12-4M28 22l-14 4M68 28c8-6 12-16 8-26M74 16l12-4M72 22l14 4" stroke="url(#gk-ice)" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <I d="M26 38l-12-6 8 14zM74 38l12-6-8 14z" m="brown" w={1.4} />
    <I d={sym([[50, 28], [36, 32], [30, 48], [36, 70], [44, 86], [50, 90, 1]])} m="brown" />
    <I d="M42 80c2 8 14 8 16 0-4 4-12 4-16 0z" m="black" w={1.2} />
    <I d={ell(40, 52, 3.4, 3)} m="black" w={1} />
    <I d={ell(60, 52, 3.4, 3)} m="black" w={1} />
    <path d="M30 96c6-10 34-10 40 0" stroke="url(#gk-white)" strokeWidth="6" fill="none" />
  </g>
);

const SnowOwl = () => (
  <g>
    <Owl m="white" />
  </g>
);

const Bear = () => (
  <g>
    <I d={circ(26, 26, 12)} m="brown" />
    <I d={circ(74, 26, 12)} m="brown" />
    <I d={circ(26, 26, 6)} m="tan" w={1} />
    <I d={circ(74, 26, 6)} m="tan" w={1} />
    <I d={smooth([[50, 18], [74, 26], [84, 50], [76, 76], [50, 90], [24, 76], [16, 50], [26, 26]])} m="brown" />
    <I d={ell(50, 66, 16, 14)} m="tan" w={1.4} />
    <I d={ell(50, 58, 7, 5)} m="black" w={1.2} />
    <path d="M50 63v6M42 72c4 4 12 4 16 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <path d="M44 72l1 4 1-4M54 72l1 4 1-4" stroke="#fff" strokeWidth="1.2" />
    <circle cx="38" cy="44" r="3.4" fill={INK} />
    <circle cx="62" cy="44" r="3.4" fill={INK} />
    <path d="M30 38l12 3M70 38l-12 3" stroke={INK} strokeWidth="2.4" />
    <path d="M26 22c6-8 16-10 24-8" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
  </g>
);

const PineCone = () => (
  <g transform="rotate(-14 50 50)">
    <S d={ell(52, 92, 20, 4)} o={0.4} />
    <I d="M48 4c0 6 2 8 4 10" m="darkwood" w={3} fill="none" />
    <I d={smooth([[50, 12], [66, 24], [70, 48], [62, 74], [50, 92, 1], [38, 74], [30, 48], [34, 24]])} m="brown" />
    {[24, 36, 48, 60, 72].map((y, i) => (
      <path key={y} d={`M${34 + (i % 2) * 2} ${y}q8 6 16 0q8 6 16 0`} stroke={INK} strokeWidth="1.6" fill="none" />
    ))}
    <path d="M30 30c4-6 12-12 20-14" stroke="#fff" strokeWidth="3" opacity=".7" fill="none" />
  </g>
);

const Snowflake = () => (
  <g>
    <Glow c="#bfe8ff" r={38} o={0.45} />
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a} 50 50)`}>
        <path d="M50 8v84M50 22l-10-10M50 22l10-10M50 78l-10 10M50 78l10 10M50 36l-8-6M50 36l8-6M50 64l-8 6M50 64l8 6" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path d="M50 8v84M50 22l-10-10M50 22l10-10M50 78l-10 10M50 78l10 10M50 36l-8-6M50 36l8-6M50 64l-8 6M50 64l8 6" stroke="url(#gk-ice)" strokeWidth="3" strokeLinecap="round" />
      </g>
    ))}
    <Spark x={50} y={50} r={6} />
  </g>
);

const Lantern = () => (
  <g>
    <Glow c="#ffb03a" y={54} r={30} o={0.55} />
    <path d="M40 14c0-10 20-10 20 0" stroke={INK} strokeWidth="4" fill="none" />
    <I d="M32 14h36l4 10H28z" m="iron" />
    <I d="M32 24h36v52H32z" m="glass" />
    <g transform="translate(50 52) scale(.4) translate(-50 -50)">
      <Candle />
    </g>
    {[32, 68].map((x) => (
      <path key={x} d={`M${x} 24v52`} stroke="url(#gk-iron)" strokeWidth="4" />
    ))}
    <I d="M28 76h44l-4 10H32z" m="iron" />
    <path d="M30 10h40" stroke="#fff" strokeWidth="1.2" opacity=".4" />
  </g>
);

const PawPrint = () => (
  <g>
    <S d={ell(50, 90, 26, 4)} o={0.3} />
    <I d="M30 70c0-14 10-24 20-24s20 10 20 24c0 10-10 14-20 10-10 4-20 0-20-10z" m="slate" />
    {[[24, 46, -20], [38, 32, -6], [62, 32, 6], [76, 46, 20]].map(([x, y, r]) => (
      <I key={x} d={ell(x, y, 7, 9)} m="slate" w={1.6} transform={`rotate(${r} ${x} ${y})`} />
    ))}
    <path d="M18 18c10 4 18 4 26 0" stroke="#fff" strokeWidth="2.4" opacity=".7" fill="none" />
    <path d="M50 14c8 4 18 4 28 0" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
  </g>
);

const HowlingMoon = () => (
  <g>
    <Glow c="#bfe8ff" r={42} o={0.5} />
    <I d={circ(50, 40, 30)} m="ice" />
    <circle cx="40" cy="32" r="6" fill="#000" opacity=".1" />
    <circle cx="62" cy="48" r="4" fill="#000" opacity=".1" />
    <I d="M10 96c6-10 14-18 22-20l4-12 4 6 12-20 6 4-2 8 8-10 4 4-6 14c4 8 6 18 4 26z" m="black" />
    <path d="M4 96c20-6 72-6 92 0" stroke="url(#gk-white)" strokeWidth="6" fill="none" />
  </g>
);

// ======================================================================================
// STAR VAULT
// ======================================================================================

const Astronaut = () => (
  <g>
    <I d="M10 100c2-18 16-28 40-30 24 2 38 12 40 30z" m="white" />
    <I d="M38 80h24v12H38z" m="slate" w={1.4} />
    {[42, 50, 58].map((x, i) => (
      <circle key={x} cx={x} cy={86} r="2" fill={["#ff3a3a", "#38d39f", "#ffd23a"][i]} />
    ))}
    <I d={circ(50, 40, 32)} m="white" />
    <I d={ell(50, 42, 24, 20)} m="black" />
    <path d="M30 38c4-10 14-16 24-16" stroke="#7ac6ff" strokeWidth="3" opacity=".7" fill="none" />
    <path d="M58 52c6-2 10-6 12-12" stroke="#ffb03a" strokeWidth="2" opacity=".6" fill="none" />
    <Spark x={40} y={44} r={2.4} />
    <I d="M80 34h8v14h-8z" m="slate" w={1.2} />
  </g>
);

const Rocket = () => (
  <g transform="rotate(35 50 50)">
    <path d="M42 80c-2 8 2 14 8 18 6-4 10-10 8-18z" fill="#ffb03a" stroke={INK} strokeWidth="1.2" />
    <path d="M46 80c0 6 2 10 4 12 2-2 4-6 4-12z" fill="#fff6c8" />
    <I d="M50 4c14 12 18 34 14 76H36C32 38 36 16 50 4z" m="white" />
    <I d="M36 60L22 80h14zM64 60l14 20H64z" m="red" />
    <I d={circ(50, 40, 8)} m="ice" w={1.6} />
    <path d="M40 16h20" stroke="url(#gk-red)" strokeWidth="6" />
    <H d="M42 24v48" w={2} />
  </g>
);

const Planet = () => (
  <g>
    <Glow c="#b88cff" o={0.35} />
    <path d="M8 62c-6-8 30-28 60-32 26-4 34 2 24 12" stroke={INK} strokeWidth="8" fill="none" />
    <I d={circ(50, 50, 28)} m="violet" />
    <path d="M24 42c12 4 40 4 52-4M22 56c14 4 42 4 56-4" stroke="url(#gk-pink)" strokeWidth="4" opacity=".7" fill="none" />
    <path d="M8 62c10 14 64 4 84-20" stroke={INK} strokeWidth="8" fill="none" />
    <path d="M8 62c10 14 64 4 84-20" stroke="url(#gk-gold)" strokeWidth="4" fill="none" />
    <path d="M30 34c4-6 10-10 18-10" stroke="#fff" strokeWidth="2.4" opacity=".6" fill="none" />
  </g>
);

const Comet = () => (
  <g>
    <path d="M76 24L8 92" stroke="#7ac6ff" strokeWidth="18" opacity=".25" strokeLinecap="round" />
    <path d="M76 24L18 82" stroke="#bfe8ff" strokeWidth="10" opacity=".45" strokeLinecap="round" />
    <path d="M76 24L30 70" stroke="#fff" strokeWidth="4" opacity=".7" strokeLinecap="round" />
    <I d={smooth([[76, 10], [90, 18], [92, 32], [82, 40], [68, 38], [62, 26], [66, 14]])} m="ice" />
    <path d="M70 18l6 6M82 28l4-2" stroke={INK} strokeWidth="1.6" />
    <Spark x={86} y={14} r={4} />
  </g>
);

const Satellite = () => (
  <g transform="rotate(-20 50 50)">
    {[8, 72].map((x) => (
      <g key={x}>
        <I d={`M${x} 36h20v28H${x}z`} m="blue" />
        <path d={`M${x + 10} 36v28M${x} 50h20`} stroke="#bfe8ff" strokeWidth="1" opacity=".7" />
      </g>
    ))}
    <path d="M28 50h44" stroke={INK} strokeWidth="3" />
    <I d="M38 36h24v28H38z" m="gold" />
    <I d="M44 20c0-6 12-6 12 0l-4 16h-4z" m="steel" w={1.4} />
    <I d={ell(50, 20, 12, 5)} m="white" w={1.4} />
    <Bolt x1={50} y1={14} x2={50} y2={0} seed={31} c="#bfe8ff" w={1.2} />
  </g>
);

const Moon = () => (
  <g>
    <Glow c="#fff2a8" o={0.4} />
    <I d="M64 10c-22 2-38 20-38 42s16 38 38 40c-28 8-56-12-56-42S36 2 64 10z" m="cream" />
    {[[24, 40, 4], [22, 62, 3], [34, 78, 3]].map(([x, y, r]) => (
      <circle key={x + y} cx={x} cy={y} r={r} fill="#000" opacity=".12" />
    ))}
    <Star x={72} y={40} r={8} m="gold" />
    <Star x={80} y={66} r={5} m="gold" />
  </g>
);

const Saucer = () => (
  <g>
    <path d="M30 60L18 96h64L70 60z" fill="#7cff6a" opacity=".25" />
    <I d={ell(50, 38, 18, 16)} m="glass" />
    <path d="M44 32c0-6 12-6 12 0v8H44z" fill="url(#gk-slime)" stroke={INK} />
    <circle cx="47" cy="34" r="1.6" fill={INK} />
    <circle cx="53" cy="34" r="1.6" fill={INK} />
    <I d={ell(50, 54, 42, 12)} m="steel" />
    {[18, 34, 50, 66, 82].map((x) => (
      <circle key={x} cx={x} cy={56} r="3" fill={x === 50 ? "#ff3a3a" : "#ffd23a"} stroke={INK} />
    ))}
    <path d="M22 48c10-4 22-6 28-6" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
  </g>
);

const StarWild = () => (
  <g>
    <Glow c="#ffd75e" r={44} o={0.5} />
    <Star r={42} m="gold" inner={0.5} />
    <Star r={22} m="white" inner={0.5} />
  </g>
);

// ======================================================================================

const pride = makeCoin({ metal: "gold", emblem: () => <Lion gold />, ink: "#3a1f02" });

export const WILDLANDS = {
  canyonstampede: machine("canyonstampede", {
    tile: Strata,
    plate: WoodSign,
    glow: "#ff8a3a",
    tones: { bison: "brown", horse: "sand", cougar: "rust", eagle: "sky", A: "sand", K: "brown", Q: "rust", J: "olive", W: "orange", S: "red" },
    art: { bison: () => <Bison m="brown" />, horse: Mustang, cougar: Cougar, eagle: Eagle, A: SkullLonghorn, K: Lasso, Q: Boot, J: Canteen, W: Stampede, S: SunDrum },
    coin: makeCoin({ metal: "copper", emblem: () => <Bison m="rust" />, ink: "#3a1606" }),
  }),

  bisoncoinrush: machine("bisoncoinrush", {
    tile: Strata,
    plate: WoodSign,
    glow: "#ff8a3a",
    tones: {},
    art: {},
    coin: makeCoin({ metal: "copper", emblem: () => <Bison m="rust" />, ink: "#3a1606" }),
    collector: [() => <Bison gold />, "green"],
  }),

  velvetbull: machine("velvetbull", {
    tile: Felt,
    plate: GoldPlate,
    glow: "#ffd75e",
    tones: { sp: "black", ht: "green", dm: "plum", cl: "brown", A: "red", K: "green", Q: "navy", J: "black", W: "red", S: "black" },
    words: { S: "BONUS" },
    art: { sp: Briefcase, ht: Champagne, dm: DiamondRing, cl: GoldBars, A: Dice, K: ChipStack, Q: Martini, J: CarKeys, W: GoldBull, S: KeyCard },
  }),

  sunfirepharaoh: machine("sunfirepharaoh", {
    tile: Papyrus,
    plate: BrassPlate,
    glow: "#ffb03a",
    tones: { ankh: "navy", eye: "sand", scarab: "teal", jar: "sand", sp: "cream", ht: "teal", dm: "navy", cl: "orange", W: "navy", S: "red" },
    art: { ankh: Ankh, eye: SacredEye, scarab: Scarab, jar: CanopicJar, sp: PapyrusScroll, ht: Lotus, dm: CrookFlail, cl: CatStatue, W: PharaohMask, S: SunDisc },
  }),

  goldenmane: machine("goldenmane", {
    tile: GrassWeave,
    plate: WoodSign,
    glow: "#ffb03a",
    tones: { elephant: "sand", rhino: "olive", zebra: "orange", giraffe: "green", A: "orange", K: "olive", Q: "brown", J: "sand", W: "gold", S: "red" },
    art: { elephant: Elephant, rhino: Rhino, zebra: Zebra, giraffe: Giraffe, A: Acacia, K: SafariHat, Q: Binoculars, J: Compass, W: () => <Lion />, S: SavannaDrum },
    coin: pride,
  }),

  savannacoins: machine("savannacoins", {
    tile: GrassWeave,
    plate: WoodSign,
    glow: "#ffb03a",
    tones: {},
    art: {},
    coin: pride,
    collector: [() => <Lion gold />, "green"],
  }),

  winterhowl: machine("winterhowl", {
    tile: IceBark,
    plate: IcePlate,
    glow: "#bfe8ff",
    tones: { stag: "slate", owl: "navy", bear: "ash", raven: "sky", A: "brown", K: "navy", Q: "slate", J: "sky", W: "navy", S: "violet" },
    art: { stag: Stag, owl: SnowOwl, bear: Bear, raven: Raven, A: PineCone, K: Snowflake, Q: Lantern, J: PawPrint, W: () => <WolfHead m="slate" howl />, S: HowlingMoon },
  }),

  starvault: machine("starvault", {
    tile: Starfield,
    plate: ({ word }) => <IcePlate word={word} />,
    glow: "#8fb0ff",
    tones: { astro: "navy", rocket: "violet", planet: "navy", comet: "slate", sat: "navy", moon: "violet", ufo: "slate", W: "gold" },
    art: { astro: Astronaut, rocket: Rocket, planet: Planet, comet: Comet, sat: Satellite, moon: Moon, ufo: Saucer, W: StarWild },
    coin: makeCoin({ metal: "gold", emblem: () => <Star r={32} m="white" />, ink: "#14286b" }),
  }),
};

