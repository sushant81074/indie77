// Dragon Gate (temple dragon), Bamboo Bank (panda counting house), Beckoning Cats (lucky charms),
// Prosperity Spiral (gods of luck) and Jade Elders (mountain monastery). Our own drawings.
import { H, I, INK, S, Spark, Word, circ, ell, smooth, sym } from "./kit";
import { Ears, Eyes, Head, Mouth, Neck, Nose } from "./people";
import { machine, makeCoin } from "./tiles";
import { StonePlate } from "./tiles-2";
import { BambooSlats, Jade, Lacquer, LacquerPlate, RibbonPlate, Satin, Shoji } from "./tiles-3";

// ---- Shared charms ---------------------------------------------------------------------------

const Ingot = ({ y = 0 }) => (
  <g transform={`translate(0 ${y})`}>
    <S d={ell(52, 80, 36, 6)} o={0.4} />
    <I d="M12 54c10 0 16 6 20 14h36c4-8 10-14 20-14-2 16-14 24-38 24S14 70 12 54z" m="gold" />
    <I d={ell(50, 56, 18, 12)} m="gold" />
    <H d="M36 50c4-6 12-8 18-6" w={2.4} />
    <H d="M18 60c4 6 10 10 18 12" w={1.6} />
  </g>
);

const Coin = ({ x = 50, y = 50, r = 16 }) => (
  <g>
    <I d={circ(x, y, r)} m="gold" w={2} />
    <I d={`M${x - r * 0.3} ${y - r * 0.3}h${r * 0.6}v${r * 0.6}h${-r * 0.6}z`} m="darkwood" w={1.4} />
    <circle cx={x} cy={y} r={r * 0.75} fill="none" stroke={INK} strokeWidth=".8" opacity=".5" />
  </g>
);

const CoinString = () => (
  <g>
    <path d="M50 8v84" stroke="#a3140f" strokeWidth="3" />
    {[22, 40, 58, 76].map((y, i) => (
      <Coin key={y} x={50 + (i % 2 ? 4 : -4)} y={y} r={11} />
    ))}
    <I d="M44 88h12l-2 8h-8z" m="red" w={1.4} />
  </g>
);

const LuckyKnot = () => (
  <g>
    <path d="M50 6v12" stroke={INK} strokeWidth="4" />
    <path d="M50 6v12" stroke="#d61f1f" strokeWidth="2" />
    <I d="M50 18l18 18-18 18-18-18z" m="red" />
    <path d="M40 28l20 20M60 28L40 48M45 23l20 20M55 23L35 43" stroke={INK} strokeWidth="1" opacity=".6" />
    <I d="M42 52h16l-2 6h-12z" m="gold" w={1.4} />
    {[44, 48, 52, 56].map((x) => (
      <path key={x} d={`M${x} 58c0 12-2 22-4 30`} stroke={INK} strokeWidth="3" fill="none" />
    ))}
    {[44, 48, 52, 56].map((x) => (
      <path key={`r${x}`} d={`M${x} 58c0 12-2 22-4 30`} stroke="#e02424" strokeWidth="1.8" fill="none" />
    ))}
  </g>
);

const Firecrackers = () => (
  <g>
    <path d="M50 12c-6-6-2-10 4-8" stroke={INK} strokeWidth="2" fill="none" />
    <Spark x={54} y={6} r={5} c="#ffe27a" />
    {[
      [30, 30],
      [44, 24],
      [58, 26],
      [72, 32],
      [36, 54],
      [52, 50],
      [66, 56],
    ].map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <I d={`M${x - 6} ${y}h12v22h-12z`} m="red" w={1.6} />
        <path d={`M${x - 6} ${y + 4}h12M${x - 6} ${y + 18}h12`} stroke="url(#gk-gold)" strokeWidth="1.6" />
      </g>
    ))}
    <path d="M50 12v12M30 30c4-8 12-14 20-18M72 32c-4-8-12-14-22-20" stroke={INK} strokeWidth="1.4" fill="none" />
    <I d="M26 78h48v8H26z" m="gold" w={1.4} />
  </g>
);

const PaperFan = ({ m = "red" }) => (
  <g>
    <S d={ell(52, 84, 30, 5)} o={0.35} />
    <I d="M50 80L10 40c12-18 26-26 40-26s28 8 40 26z" m={m} />
    {Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI + (i / 8) * Math.PI * 0.5 + Math.PI * 0.25;
      return <path key={i} d={`M50 80L${50 + Math.cos(a) * 50} ${80 + Math.sin(a) * 50}`} stroke={INK} strokeWidth="1.2" opacity=".6" />;
    })}
    <path d="M24 36c8-8 16-12 26-12" stroke="#ffe28a" strokeWidth="2" fill="none" opacity=".8" />
    <I d={circ(50, 80, 5)} m="darkwood" w={1.6} />
  </g>
);

const Koi = ({ m = "gold" }) => (
  <g>
    <S d={ell(50, 86, 30, 4)} o={0.3} />
    <I d={smooth([[16, 50], [30, 34], [56, 30], [74, 40], [84, 30, 1], [92, 46], [84, 62, 1], [74, 54], [56, 66], [30, 64]])} m={m} />
    <I d="M44 34c4-10 12-14 18-12-2 6-6 10-12 14z" m="red" w={1.4} />
    <I d="M40 62c2 8 8 12 14 12-2-6-6-10-12-12z" m="red" w={1.4} />
    <path d="M38 40c4 8 4 14 0 20M50 36c4 10 4 18 0 26M62 40c3 8 3 12 0 18" stroke={INK} strokeWidth="1" opacity=".5" fill="none" />
    <circle cx="25" cy="46" r="3" fill="#fff" stroke={INK} />
    <circle cx="25" cy="46" r="1.4" fill={INK} />
    <path d="M16 52c-4 2-6 6-6 10M18 54c-2 4-2 8 0 10" stroke={INK} strokeWidth="1.2" fill="none" />
    <H d="M32 38c8-4 18-6 26-4" w={2} />
  </g>
);

const Teapot = ({ m = "teal" }) => (
  <g>
    <S d={ell(50, 86, 34, 5)} o={0.4} />
    <I d="M76 50c10-6 16-16 14-26l-6 2c0 8-4 14-12 18z" m={m} w={1.8} />
    <I d="M22 50c-10-4-14 4-10 12 4 8 12 8 14 4" m={m} w={1.8} fill="none" />
    <I d={smooth([[20, 52], [26, 38], [50, 32], [74, 38], [80, 52], [76, 72], [50, 82], [24, 72]])} m={m} />
    <I d="M34 34c4-8 28-8 32 0z" m={m} w={1.6} />
    <I d={circ(50, 26, 4)} m="gold" w={1.4} />
    <path d="M28 56c14 6 30 6 44 0" stroke="url(#gk-gold)" strokeWidth="2.4" fill="none" />
    <H d="M30 44c6-4 14-6 22-6" w={2} />
  </g>
);

const Lotus = ({ m = "pink" }) => (
  <g>
    <I d="M12 72c20 10 56 10 76 0-10 10-26 16-38 16S22 82 12 72z" m="green" />
    {[-50, -25, 25, 50].map((a) => (
      <g key={a} transform={`rotate(${a} 50 72)`}>
        <I d="M50 72c-8-12-8-30 0-42 8 12 8 30 0 42z" m={m} w={1.6} />
      </g>
    ))}
    <I d="M50 72c-10-14-10-36 0-50 10 14 10 36 0 50z" m={m} />
    <H d="M48 34c-2 8-2 18 0 26" w={1.6} />
    <circle cx="50" cy="66" r="4" fill="url(#gkr-yellow)" stroke={INK} strokeWidth="1" />
  </g>
);

const Peach = () => (
  <g>
    <S d={ell(52, 86, 28, 5)} o={0.35} />
    <I d="M50 30c-24-6-36 18-30 36 6 18 22 22 30 22s24-4 30-22c6-18-6-42-30-36z" m="pink" />
    <path d="M50 30c-6 18-6 38 0 58" stroke={INK} strokeWidth="1.4" opacity=".5" fill="none" />
    <I d="M50 30c-6-10-18-14-26-10 8 6 16 10 26 10z" m="green" w={1.6} />
    <I d="M52 28c6-10 18-12 24-6-8 4-16 6-24 6z" m="green" w={1.6} />
    <H d="M30 44c2-6 6-10 12-12" w={2.4} />
  </g>
);

const TempleBell = () => (
  <g>
    <I d="M30 10h40v6H30z" m="darkwood" w={1.6} />
    <path d="M50 16v6" stroke={INK} strokeWidth="3" />
    <I d={smooth([[50, 20], [64, 24], [68, 40], [70, 70], [80, 80, 1], [20, 80, 1], [30, 70], [32, 40], [36, 24]])} m="brass" />
    {[36, 48, 60].map((y) => (
      <path key={y} d={`M31 ${y}h38`} stroke={INK} strokeWidth="1.2" opacity=".5" />
    ))}
    <I d={circ(50, 58, 6)} m="copper" w={1.4} />
    <I d="M44 82h12l-2 10h-8z" m="red" w={1.4} />
    <H d="M38 28c-3 14-4 30-4 44" w={2.2} />
  </g>
);

const Scroll = ({ word }) => (
  <g>
    <S d={ell(52, 86, 34, 5)} o={0.35} />
    <I d="M22 20h56v60H22z" m="paper" />
    <I d="M16 14h68v10H16zM16 76h68v10H16z" m="darkwood" w={1.8} />
    <I d={circ(16, 19, 5)} m="gold" w={1.4} />
    <I d={circ(84, 19, 5)} m="gold" w={1.4} />
    <I d={circ(16, 81, 5)} m="gold" w={1.4} />
    <I d={circ(84, 81, 5)} m="gold" w={1.4} />
    {word ? (
      <Word y={58} text={word} size={26} font="Cinzel" weight="900" fill="#a3140f" w={0} />
    ) : (
      [34, 44, 54, 64].map((y) => <path key={y} d={`M32 ${y}h${30 + (y % 3) * 4}`} stroke="#3a2008" strokeWidth="2.4" opacity=".7" />)
    )}
    <circle cx="66" cy="66" r="6" fill="#c81e1e" opacity=".9" />
  </g>
);

// ---- Heads ------------------------------------------------------------------------------------

const Beard = ({ m = "white", long = 1 }) => <I d={`M30 58c2 ${16 * long} 10 ${26 * long} 20 ${30 * long} 10-${4 * long} 18-${14 * long} 20-${30 * long}-8 6-30 6-40 0z`} m={m} w={1.8} />;

const DragonHead = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="#5ef08a" opacity=".2" filter="url(#gk-blur)" />
    <I d="M30 22c-10-10-6-18 2-20 0 8 4 12 10 14zM70 22c10-10 6-18-2-20 0 8-4 12-10 14z" m="gold" w={1.6} />
    <I d={sym([[50, 14], [34, 18], [22, 32], [18, 50], [24, 66], [20, 80], [32, 90, 1]])} m="green" />
    <I d="M30 66c6 10 14 16 20 16s14-6 20-16c-6 4-14 6-20 6s-14-2-20-6z" m="red" w={1.6} />
    <path d="M34 70l4 6 4-5 4 6 4-6 4 6 4-5 4 6 4-6" stroke="#fff" strokeWidth="1.6" fill="none" />
    <I d="M26 40c6-6 14-6 18 0-6 4-12 4-18 0zM74 40c-6-6-14-6-18 0 6 4 12 4 18 0z" m="yellow" w={1.4} />
    <circle cx="35" cy="40" r="2" fill={INK} />
    <circle cx="65" cy="40" r="2" fill={INK} />
    <path d="M30 56c-12 0-22 6-26 16M70 56c12 0 22 6 26 16" stroke={INK} strokeWidth="2.6" fill="none" />
    <path d="M30 56c-12 0-22 6-26 16M70 56c12 0 22 6 26 16" stroke="#ffd75e" strokeWidth="1.2" fill="none" />
    <path d="M42 54c2-2 4-2 4 0M58 54c-2-2-4-2-4 0" stroke={INK} strokeWidth="1.6" fill="none" />
    {[30, 40, 50, 60, 70].map((x) => (
      <path key={x} d={`M${x - 4} 24l4-6 4 6`} fill="url(#gk-red)" stroke={INK} strokeWidth="1" />
    ))}
    <H d="M34 28c6-4 12-6 16-6" w={2} />
  </g>
);

const LionDance = () => (
  <g>
    <I d={sym([[50, 10], [30, 14], [16, 28], [12, 50], [18, 72], [34, 86], [50, 88, 1]])} m="red" />
    <I d={sym([[50, 22], [36, 26], [28, 36], [50, 40, 1]])} m="gold" w={1.6} />
    <I d="M28 24c-8-6-16-4-18 4 6 0 12 2 16 6zM72 24c8-6 16-4 18 4-6 0-12 2-16 6z" m="white" w={1.6} />
    {[34, 66].map((x) => (
      <g key={x}>
        <I d={circ(x, 46, 10)} m="white" w={1.8} />
        <circle cx={x} cy="47" r="5" fill={INK} />
        <circle cx={x - 2} cy="45" r="1.6" fill="#fff" />
      </g>
    ))}
    <I d={circ(50, 60, 6)} m="pink" w={1.6} />
    <I d="M26 70c8 10 16 14 24 14s16-4 24-14c-8 4-16 6-24 6s-16-2-24-6z" m="white" w={1.6} />
    <path d="M30 74l4 4 4-3 4 4 4-3 4 4 4-3 4 4 4-3 4 4" stroke={INK} strokeWidth="1" fill="none" />
    <I d={circ(50, 22, 5)} m="glass" w={1.4} />
    <path d="M12 50c-4-6-6-14-2-20M88 50c4-6 6-14 2-20" stroke="#fff" strokeWidth="3" opacity=".7" fill="none" />
  </g>
);

const Panda = ({ banker }) => (
  <g>
    <I d={circ(28, 24, 10)} m="black" w={1.8} />
    <I d={circ(72, 24, 10)} m="black" w={1.8} />
    <I d={sym([[50, 16], [30, 22], [18, 40], [20, 62], [34, 76], [50, 80, 1]])} m="white" />
    <I d="M30 40c4-8 14-8 16 2 0 8-6 12-12 10-4-2-6-6-4-12zM70 40c-4-8-14-8-16 2 0 8 6 12 12 10 4-2 6-6 4-12z" m="black" w={1.4} />
    <circle cx="38" cy="44" r="3" fill="#fff" />
    <circle cx="62" cy="44" r="3" fill="#fff" />
    <circle cx="38" cy="44" r="1.4" fill={INK} />
    <circle cx="62" cy="44" r="1.4" fill={INK} />
    <I d={ell(50, 58, 5, 3.4)} m="black" w={1.2} />
    <path d="M44 64c4 4 8 4 12 0" stroke={INK} strokeWidth="1.6" fill="none" />
    {banker ? (
      <g>
        <I d="M24 26c10-8 42-8 52 0l-4 6c-10-4-34-4-44 0z" m="green" w={1.6} />
        <I d="M30 82h40v12H30z" m="darkwood" w={1.6} />
        {[36, 44, 52, 60, 66].map((x) => (
          <circle key={x} cx={x} cy={88} r="2.4" fill="url(#gkr-gold)" stroke={INK} strokeWidth=".6" />
        ))}
      </g>
    ) : null}
    <H d="M28 34c4-6 10-10 16-12" w={2} />
  </g>
);

const LuckyCat = ({ m = "white", collar = "red" }) => (
  <g>
    <S d={ell(52, 92, 30, 4)} o={0.4} />
    <I d="M62 40l14-26c4 2 6 10 4 20zM38 40L24 14c-4 2-6 10-4 20z" m={m} w={1.8} />
    <I d="M66 30l6-10M34 30l-6-10" m="pink" w={1} />
    <I d={smooth([[50, 22], [70, 28], [78, 44], [72, 60], [50, 66], [28, 60], [22, 44], [30, 28]])} m={m} />
    <I d={smooth([[28, 62], [72, 62], [78, 92, 1], [22, 92, 1]])} m={m} />
    <I d="M72 62c8-6 10-22 6-36 6 0 10 6 10 14 0 12-6 20-14 26z" m={m} w={1.8} />
    <path d="M36 44c4-4 8-4 10 0M54 44c2-4 6-4 10 0" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M46 52l4 3 4-3M50 55v3" stroke={INK} strokeWidth="1.4" fill="none" />
    <path d="M26 50h12M26 54l12-2M62 50h12M62 52l12 2" stroke={INK} strokeWidth=".9" />
    <I d="M28 62h44v6H28z" m={collar} w={1.4} />
    <I d={circ(50, 70, 5)} m="gold" w={1.4} />
    <I d={ell(50, 82, 12, 8)} m="gold" w={1.6} />
    <Word y={85} text="福" size={10} fill="#a3140f" w={0} />
  </g>
);

const Daruma = () => (
  <g>
    <S d={ell(52, 90, 30, 4)} o={0.4} />
    <I d={smooth([[50, 12], [74, 20], [82, 46], [76, 74], [50, 88], [24, 74], [18, 46], [26, 20]])} m="red" />
    <I d={ell(50, 44, 20, 18)} m="flesh" w={1.8} />
    <circle cx="42" cy="42" r="5" fill="#fff" stroke={INK} strokeWidth="1.4" />
    <circle cx="42" cy="42" r="3" fill={INK} />
    <circle cx="58" cy="42" r="5" fill="#fff" stroke={INK} strokeWidth="1.4" />
    <path d="M36 34c4-4 8-4 12-2M52 32c4-2 8-2 12 2" stroke={INK} strokeWidth="2.4" fill="none" />
    <path d="M40 54c6 4 14 4 20 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <path d="M36 58c-6 4-10 10-10 16M64 58c6 4 10 10 10 16" stroke="url(#gk-gold)" strokeWidth="3" fill="none" />
    <Word y={78} text="福" size={14} fill="#ffd75e" w={0} />
    <H d="M30 24c6-6 14-8 20-8" w={2.4} />
  </g>
);

const LuckyMallet = () => (
  <g>
    <I d="M44 46l10-4 22 44-10 4z" m="darkwood" w={1.8} />
    <I d="M14 26c0-10 30-18 40-8 4 4 6 18 2 24-6 8-36 14-42 2-2-4-2-12 0-18z" m="gold" />
    <path d="M18 24c8-6 26-10 34-6M16 44c10 2 28-2 38-8" stroke={INK} strokeWidth="1.2" opacity=".6" fill="none" />
    <I d="M22 30c8-4 18-6 26-4v8c-8-2-18 0-26 4z" m="red" w={1.4} />
    <Spark x={78} y={22} r={6} c="#ffe27a" />
    <Spark x={84} y={44} r={4} c="#ffe27a" />
  </g>
);

const SakeSet = () => (
  <g>
    <S d={ell(50, 88, 38, 5)} o={0.4} />
    <I d={smooth([[40, 14, 1], [52, 14, 1], [54, 26], [66, 46], [64, 78], [46, 86], [28, 78], [26, 46], [38, 26]])} m="white" />
    <path d="M30 56c10 4 24 4 34 0" stroke="#3172d6" strokeWidth="3" fill="none" />
    <path d="M36 66l6-6 6 6 6-6 6 6" stroke="#3172d6" strokeWidth="1.6" fill="none" />
    {[72, 84].map((x, i) => (
      <I key={x} d={`M${x - 8} ${72 - i * 4}h16l-3 12h-10z`} m="white" w={1.6} />
    ))}
    <H d="M34 34c-2 10-2 20 0 30" w={2} />
  </g>
);

const Omamori = () => (
  <g>
    <path d="M50 6c-8 0-10 8-6 12M50 6c8 0 10 8 6 12" stroke={INK} strokeWidth="3" fill="none" />
    <path d="M50 6c-8 0-10 8-6 12M50 6c8 0 10 8 6 12" stroke="#e02424" strokeWidth="1.6" fill="none" />
    <I d="M30 22h40v60c-6 6-14 8-20 8s-14-2-20-8z" m="pink" />
    <I d="M30 22h40l-20 12z" m="gold" w={1.4} />
    <rect x="40" y="40" width="20" height="34" rx="2" fill="#fff8e4" stroke={INK} />
    <path d="M45 46h10M45 52h10M45 58h10M45 64h6" stroke="#a3140f" strokeWidth="2" />
  </g>
);

const Sushi = () => (
  <g>
    <S d={ell(50, 84, 38, 5)} o={0.4} />
    <I d="M10 74h80l-6 10H16z" m="darkwood" w={1.8} />
    {[30, 70].map((x) => (
      <g key={x}>
        <I d={`M${x - 16} 72c0-10 4-14 16-14s16 4 16 14z`} m="white" w={1.8} />
        <I d={`M${x - 18} 62c2-10 8-14 18-14s16 4 18 14c-6-2-12-2-18-2s-12 0-18 2z`} m="orange" w={1.8} />
        <path d={`M${x - 10} 56l6 4M${x} 54l6 4M${x + 8} 56l4 3`} stroke="#fff" strokeWidth="1.6" opacity=".8" />
        <I d={`M${x - 4} 58h8v14h-8z`} m="black" w={1.2} />
      </g>
    ))}
  </g>
);

const Bamboo = () => (
  <g>
    {[38, 58].map((x, i) => (
      <g key={x}>
        <I d={`M${x - 6} ${88 - i * 6}V${18 + i * 8}h12v${70 - i * 14}z`} m="green" w={1.8} />
        {[40, 62].map((y) => (
          <path key={y} d={`M${x - 7} ${y + i * 6}h14`} stroke={INK} strokeWidth="2" />
        ))}
        <H d={`M${x - 3} ${24 + i * 8}v58`} w={1.4} />
      </g>
    ))}
    <I d="M64 30c10-6 22-6 28 0-10 4-20 4-28 0zM32 46c-10-6-20-6-26 0 8 4 18 4 26 0z" m="green" w={1.4} />
  </g>
);

const Abacus = () => (
  <g>
    <I d="M14 18h72v64H14z" m="darkwood" />
    <I d="M20 24h60v52H20z" m="cream" w={1.4} />
    <path d="M20 40h60" stroke={INK} strokeWidth="2.4" />
    {[28, 40, 52, 64, 74].map((x, i) => (
      <g key={x}>
        <path d={`M${x} 24v52`} stroke="#5a3818" strokeWidth="1.6" />
        <I d={ell(x, i % 2 ? 30 : 36, 5, 3.2)} m="red" w={1.2} />
        {[52, 60, 68].map((y, k) => (
          <I key={y} d={ell(x, k === i % 3 ? y - 6 : y, 5, 3.2)} m="red" w={1.2} />
        ))}
      </g>
    ))}
  </g>
);

const Chopsticks = () => (
  <g>
    <S d={ell(50, 84, 34, 5)} o={0.35} />
    <I d="M18 74c12-6 52-6 64 0-4 10-20 14-32 14s-28-4-32-14z" m="white" />
    <path d="M24 74c10-4 42-4 52 0" stroke="#3172d6" strokeWidth="2" />
    <I d="M30 12l4-2 26 64-4 2z" m="red" w={1.4} />
    <I d="M66 10l4 2-16 64-4-2z" m="red" w={1.4} />
    <path d="M30 12l4-2 4 10-4 2zM66 10l4 2-3 10-4-2z" fill="url(#gk-gold)" />
    <I d={ell(50, 66, 8, 6)} m="cream" w={1.4} />
  </g>
);

const GoldenToad = () => (
  <g>
    <S d={ell(52, 88, 34, 5)} o={0.4} />
    <I d={smooth([[16, 70], [22, 46], [36, 34], [64, 34], [78, 46], [84, 70], [70, 84], [30, 84]])} m="gold" />
    {[36, 64].map((x) => (
      <g key={x}>
        <I d={circ(x, 34, 9)} m="gold" w={1.8} />
        <circle cx={x} cy="34" r="4.6" fill="#a3140f" stroke={INK} />
        <circle cx={x - 1.4} cy="32.6" r="1.2" fill="#fff" />
      </g>
    ))}
    <path d="M30 58c10 8 30 8 40 0" stroke={INK} strokeWidth="2" fill="none" />
    <Coin x={50} y={64} r={9} />
    {[[26, 70], [74, 72], [40, 48], [60, 48]].map(([x, y]) => (
      <circle key={x + y} cx={x} cy={y} r="2.4" fill="#a86c06" stroke={INK} strokeWidth=".6" />
    ))}
  </g>
);

const Buns = () => (
  <g>
    <S d={ell(50, 86, 38, 5)} o={0.4} />
    <I d="M10 66h80l-4 18H14z" m="wood" />
    {Array.from({ length: 6 }, (_, i) => (
      <path key={i} d={`M${16 + i * 13} 68v14`} stroke={INK} strokeWidth="1" opacity=".5" />
    ))}
    {[
      [32, 54],
      [68, 54],
      [50, 42],
    ].map(([x, y]) => (
      <g key={x + y}>
        <I d={`M${x - 16} ${y + 10}c0-14 8-20 16-20s16 6 16 20z`} m="cream" />
        <path d={`M${x} ${y - 8}c-4 4-4 8 0 10M${x} ${y - 8}c4 4 4 8 0 10`} stroke={INK} strokeWidth="1" fill="none" opacity=".6" />
      </g>
    ))}
    <path d="M30 22c-4-6 4-10 0-16M50 18c-4-6 4-10 0-16M70 22c-4-6 4-10 0-16" stroke="#fff" strokeWidth="2" opacity=".5" fill="none" />
  </g>
);

const Lantern = () => (
  <g>
    <path d="M50 4v10" stroke={INK} strokeWidth="3" />
    <I d="M38 14h24v6H38z" m="gold" w={1.6} />
    <I d={smooth([[50, 18], [76, 26], [84, 50], [76, 74], [50, 82], [24, 74], [16, 50], [24, 26]])} m="red" />
    {[30, 40, 60, 70].map((x) => (
      <path key={x} d={`M${x} 22c-6 18-6 38 0 56`} stroke={INK} strokeWidth="1" opacity=".5" fill="none" transform={`translate(${(x - 50) * 0.15} 0)`} />
    ))}
    <I d="M38 80h24v6H38z" m="gold" w={1.6} />
    <path d="M50 86v10M46 86v8M54 86v8" stroke="#e02424" strokeWidth="2" />
    <Word y={56} text="福" size={18} fill="#ffd75e" w={0} />
    <circle cx="50" cy="50" r="26" fill="#ffd75e" opacity=".15" />
  </g>
);

const God = ({ hat = "fortune" }) => (
  <g>
    <I d="M14 100c2-24 14-34 36-36 22 2 34 12 36 36z" m={hat === "fortune" ? "red" : "blue"} />
    <path d="M38 66c4 10 8 14 12 14s8-4 12-14" stroke="url(#gk-gold)" strokeWidth="3" fill="none" />
    <Neck m="flesh" y={52} h={14} />
    <Ears m="flesh" y={42} />
    <Head m="flesh" y0={22} y1={64} hw={21} />
    <Eyes y={42} kind="narrow" />
    <Nose y={50} />
    <Mouth y={56} kind="grin" w={10} />
    <Beard m="white" long={0.9} />
    {hat === "fortune" ? (
      <g>
        <I d="M28 26c4-12 40-12 44 0z" m="black" w={1.8} />
        <I d="M44 14h12v8H44z" m="gold" w={1.4} />
        <I d="M26 26c-8-2-14 0-16 6 6 0 12-2 16-4zM74 26c8-2 14 0 16 6-6 0-12-2-16-4z" m="black" w={1.4} />
      </g>
    ) : (
      <g>
        <I d="M26 28c0-14 48-14 48 0z" m="black" w={1.8} />
        <I d="M24 24h-14v6h14zM76 24h14v6H76z" m="black" w={1.4} />
        <I d={circ(50, 18, 4)} m="gold" w={1.2} />
      </g>
    )}
  </g>
);

const Crane = () => (
  <g>
    <S d={ell(50, 92, 24, 3)} o={0.35} />
    <path d="M44 66l-6 26M54 66l4 26" stroke={INK} strokeWidth="2.6" />
    <I d={smooth([[30, 60], [40, 44], [62, 40], [84, 30, 1], [76, 50], [60, 64], [40, 68]])} m="white" />
    <I d="M64 46c8 2 18 10 22 20-8-2-16-8-22-14z" m="black" w={1.4} />
    <path d="M34 50c-6-10-6-24 0-34" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M34 50c-6-10-6-24 0-34" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
    <I d={circ(34, 14, 5)} m="white" w={1.6} />
    <circle cx="34" cy="10" r="3" fill="#d61f1f" />
    <I d="M30 14l-14 4 14 1z" m="yellow" w={1.2} />
    <circle cx="35" cy="14" r="1" fill={INK} />
  </g>
);

const Tortoise = () => (
  <g>
    <S d={ell(50, 84, 38, 5)} o={0.4} />
    <I d="M12 70c-4-6 0-12 6-10M88 70c4-6 0-12-6-10M30 80l-4 6M70 80l4 6" m="gold" w={1.6} />
    <I d={ell(88, 58, 9, 7)} m="gold" w={1.6} />
    <circle cx="91" cy="56" r="1.4" fill={INK} />
    <I d="M16 72c0-26 16-40 34-40s34 14 34 40z" m="gold" />
    <path d="M50 34v38M30 44l40 24M70 44L30 68M24 58h52" stroke={INK} strokeWidth="1.4" opacity=".6" />
    <path d="M40 44h20l6 12-6 12H40l-6-12z" fill="none" stroke={INK} strokeWidth="1.4" />
    <I d="M14 72h72v5H14z" m="brass" w={1.4} />
    <H d="M28 46c6-8 14-12 22-12" w={2.4} />
  </g>
);

const Gourd = () => (
  <g>
    <circle cx="50" cy="52" r="40" fill="#ffd75e" opacity=".25" filter="url(#gk-blur)" />
    <I d="M50 8c-4 0-6 4-6 8" m="darkwood" w={1.6} />
    <I d={smooth([[50, 14], [62, 22], [60, 38], [76, 52], [78, 74], [64, 90], [50, 92], [36, 90], [22, 74], [24, 52], [40, 38], [38, 22]])} m="gold" />
    <I d="M38 38h24v5H38z" m="red" w={1.4} />
    <path d="M50 43c-6 8-8 14-6 20" stroke="#e02424" strokeWidth="2" fill="none" />
    <Word y={74} text="福" size={18} fill="#a3140f" w={0} />
    <H d="M30 58c2-6 6-10 10-12" w={2.4} />
  </g>
);

const Spiral = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="url(#gkr-gold)" stroke={INK} strokeWidth="2.6" />
    <path d="M50 50m0-2a2 2 0 1 1-2 2a6 6 0 0 1 6-6a10 10 0 0 1 10 10a14 14 0 0 1-14 14a18 18 0 0 1-18-18a22 22 0 0 1 22-22a26 26 0 0 1 26 26" stroke="#a3140f" strokeWidth="4" fill="none" strokeLinecap="round" />
    <Spark x={78} y={24} r={5} />
  </g>
);

const Sage = () => (
  <g>
    <I d="M12 100c2-24 16-34 38-36 22 2 36 12 38 36z" m="olive" />
    <Neck m="tan" y={54} h={12} />
    <Ears m="tan" y={42} />
    <Head m="tan" y0={18} y1={64} hw={21} />
    <I d="M30 30c4-14 36-14 40 0-6-4-14-6-20-6s-14 2-20 6z" m="white" w={1.4} />
    <Eyes y={42} kind="narrow" />
    <path d="M34 36c4-2 8-2 12 0M54 36c4-2 8-2 12 0" stroke="#fff" strokeWidth="3" />
    <Nose y={50} />
    <Beard m="white" long={1.2} />
    <I d="M80 100V26" m="darkwood" w={3} />
    <I d="M74 22c0-6 12-6 12 0s-12 6-12 0z" m="darkwood" w={1.6} />
  </g>
);

const Tiger = () => (
  <g>
    <I d="M26 28l-8-12 14 4zM74 28l8-12-14 4z" m="orange" w={1.6} />
    <I d={sym([[50, 16], [30, 20], [18, 36], [16, 54], [26, 72], [50, 84, 1]])} m="orange" />
    <I d={sym([[50, 56], [36, 58], [32, 70], [50, 80, 1]])} m="white" w={1.6} />
    {[
      "M28 30l10 8",
      "M72 30l-10 8",
      "M20 46l12 4",
      "M80 46l-12 4",
      "M44 22l2 8M56 22l-2 8M50 20v10",
      "M22 60l10-2M78 60l-10-2",
    ].map((d) => (
      <path key={d} d={d} stroke={INK} strokeWidth="3" strokeLinecap="round" />
    ))}
    <Eyes y={44} kind="glow" glow="#ffe14a" />
    <I d="M44 58h12l-6 6z" m="pink" w={1.2} />
    <path d="M50 64v4M44 70c3 3 9 3 12 0" stroke={INK} strokeWidth="1.6" fill="none" />
    <path d="M40 70l2 8 3-6M60 70l-2 8-3-6" fill="#fff" stroke={INK} strokeWidth=".8" />
  </g>
);

const Bonsai = () => (
  <g>
    <I d="M18 74h64l-6 16H24z" m="blue" />
    <path d="M24 80h52" stroke="#fff" strokeWidth="1.4" opacity=".5" />
    <path d="M50 74c-4-10 4-16 0-26s8-14 14-18M50 50c-8-4-16-2-22 4" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M50 74c-4-10 4-16 0-26s8-14 14-18M50 50c-8-4-16-2-22 4" stroke="url(#gk-brown)" strokeWidth="3.6" fill="none" strokeLinecap="round" />
    {[
      [64, 26, 16],
      [26, 52, 12],
      [46, 34, 12],
    ].map(([x, y, r]) => (
      <I key={x} d={ell(x, y, r, r * 0.55)} m="green" w={1.8} />
    ))}
  </g>
);

const Incense = () => (
  <g>
    <S d={ell(50, 88, 30, 4)} o={0.4} />
    {[40, 50, 60].map((x, i) => (
      <path key={x} d={`M${x} 44c-6-8 6-14 0-22s4-14 0-18`} stroke="#fff" strokeWidth="1.6" opacity={0.4 + i * 0.1} fill="none" />
    ))}
    {[42, 50, 58].map((x) => (
      <path key={x} d={`M${x} 60v-18`} stroke="#a3140f" strokeWidth="1.6" />
    ))}
    <I d="M22 58h56c0 16-12 26-28 26S22 74 22 58z" m="brass" />
    <I d="M18 54h64v6H18z" m="brass" w={1.6} />
    <I d="M30 82l-4 8M70 82l4 8" m="brass" w={1.4} />
    <path d="M30 66c8 6 32 6 40 0" stroke={INK} strokeWidth="1.2" opacity=".5" fill="none" />
  </g>
);

const Beads = () => (
  <g>
    {Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return <I key={i} d={circ(50 + Math.cos(a) * 30, 44 + Math.sin(a) * 26, 5)} m={i % 6 === 0 ? "green" : "brown"} w={1.2} />;
    })}
    <I d="M46 70h8l2 20h-12z" m="red" w={1.4} />
    <I d={circ(50, 70, 6)} m="green" w={1.4} />
  </g>
);

const JadeStaff = () => (
  <g>
    <circle cx="50" cy="40" r="36" fill="#5ef08a" opacity=".25" filter="url(#gk-blur)" />
    <I d="M46 40h8v56h-8z" m="darkwood" w={1.8} />
    <I d="M50 6c14 0 22 10 22 20s-8 18-22 18-22-8-22-18 8-20 22-20z" m="green" />
    <path d="M50 14c-8 6-8 18 0 24 8-6 8-18 0-24z" stroke="#fff" strokeWidth="1.4" opacity=".5" fill="none" />
    {[38, 62].map((x) => (
      <I key={x} d={circ(x, 50, 4)} m="gold" w={1.2} />
    ))}
    <path d="M38 54v10M62 54v10" stroke="#e02424" strokeWidth="2" />
    <H d="M38 16c4-4 8-6 12-6" w={2.4} />
  </g>
);

// ======================================================================================

const lacquerCoin = makeCoin({ metal: "gold", emblem: () => <Coin r={30} />, ink: "#5a1206" });

export const ORIENT = {
  dragongate: machine("dragongate", {
    tile: Lacquer,
    plate: LacquerPlate,
    glow: "#ffd75e",
    tones: { W: "green", pearl: "red", gong: "gold", peach: "orange", crk: "gold", knot: "red", fan: "plum", cash: "blood" },
    art: {
      W: DragonHead,
      pearl: LionDance,
      gong: () => <Koi m="gold" />,
      peach: () => (
        <g>
          <I d="M14 14h72v8H14z" m="darkwood" w={1.6} />
          <path d="M26 22v8M74 22v8" stroke={INK} strokeWidth="2" />
          <I d={circ(50, 56, 30)} m="brass" />
          <circle cx="50" cy="56" r="20" fill="none" stroke={INK} strokeWidth="1.4" opacity=".5" />
          <I d={circ(50, 56, 7)} m="gold" w={1.4} />
          <H d="M30 42c6-8 14-12 22-12" w={2.4} />
        </g>
      ),
      crk: () => <Ingot />,
      knot: Firecrackers,
      fan: LuckyKnot,
      cash: () => <PaperFan m="red" />,
    },
    words: { W: "WILD" },
  }),

  bamboobank: machine("bamboobank", {
    tile: BambooSlats,
    plate: LacquerPlate,
    glow: "#ffd75e",
    tones: { panda: "red", bamboo: "gold", teapot: "teal", bun: "cream", A: "green", K: "brown", Q: "gold", J: "blood", W: "green" },
    art: {
      panda: Lantern,
      bamboo: GoldenToad,
      teapot: () => <Teapot m="teal" />,
      bun: Buns,
      A: Bamboo,
      K: Abacus,
      Q: CoinString,
      J: Chopsticks,
      W: () => (
        <g>
          <circle cx="50" cy="50" r="40" fill="#ffd75e" opacity=".25" filter="url(#gk-blur)" />
          <Panda />
        </g>
      ),
    },
    coin: lacquerCoin,
    collector: [() => <Panda banker />, "green"],
  }),

  beckoningcats: machine("beckoningcats", {
    tile: Shoji,
    plate: RibbonPlate,
    glow: "#ff8fc4",
    tones: { cat: "red", fish: "gold", yarn: "gold", bowl: "navy", A: "pink", K: "brown", Q: "pink", J: "cream", W: "white" },
    art: {
      cat: Daruma,
      fish: () => <Koi m="orange" />,
      yarn: LuckyMallet,
      bowl: SakeSet,
      A: () => <PaperFan m="pink" />,
      K: TempleBell,
      Q: Omamori,
      J: Sushi,
      W: () => <LuckyCat m="white" collar="red" />,
    },
    coin: makeCoin({
      metal: "gold",
      emblem: () => (
        <g>
          <I d={ell(50, 50, 26, 36)} m="gold" />
          {[30, 40, 50, 60, 70].map((y) => (
            <path key={y} d={`M32 ${y}h36`} stroke={INK} strokeWidth="1" opacity=".4" />
          ))}
          <Word y={56} text="福" size={20} fill="#a3140f" w={0} />
        </g>
      ),
    }),
  }),

  prosperityspiral: machine("prosperityspiral", {
    tile: Satin,
    plate: LacquerPlate,
    glow: "#ffd75e",
    tones: { ingot: "red", koi: "navy", lotus: "white", fan: "gold", A: "pink", K: "gold", Q: "red", J: "teal", W: "gold", M: "orange", S: "cream" },
    art: {
      ingot: () => <God hat="fortune" />,
      koi: () => <God hat="rank" />,
      lotus: Crane,
      fan: Tortoise,
      A: Peach,
      K: () => <Ingot />,
      Q: CoinString,
      J: () => <Lotus m="pink" />,
      W: Gourd,
      M: Spiral,
      S: () => <Scroll word="福" />,
    },
  }),

  jadeelders: machine("jadeelders", {
    tile: Jade,
    plate: ({ word }) => <StonePlate word={word} band="#0b3a2a" ink="#d1fae5" />,
    glow: "#5ef08a",
    tones: { ankh: "olive", eye: "orange", scarab: "teal", jar: "brown", sp: "teal", ht: "cream", dm: "brown", cl: "pink", W: "green", S: "gold" },
    art: {
      ankh: Sage,
      eye: Tiger,
      scarab: Bonsai,
      jar: Incense,
      sp: () => <Teapot m="green" />,
      ht: () => <Scroll />,
      dm: Beads,
      cl: () => <Lotus m="white" />,
      W: JadeStaff,
      S: TempleBell,
    },
  }),
};

