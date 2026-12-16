// Iron Crawler (tank war), Deep Torpedo (submarine), Blast Shaft (dynamite mine), Rum Runners
// (pirate smugglers), Mega Munch (greasy fast food) and Coin Cloudburst (gold storm).
// Our own painted-ink drawings.
import { Bolt, H, I, INK, S, Spark, Splat, Word, box, circ, ell, smooth, sym } from "./kit";
import { Body, Ears, Eyes, Head, Mouth, Neck, Nose, Scar, Stubble, Sweat } from "./people";
import { machine, makeCoin } from "./tiles";
import { Armour, BrassPlate, Checker, Deck, GoldPlate, Hull, NeonPlate, RainGlass, Rock, RopePlate, StencilPlate } from "./tiles-2";

const Fuse = ({ x, y, d }) => (
  <g>
    <path d={d} fill="none" stroke={INK} strokeWidth="3" />
    <path d={d} fill="none" stroke="#c8b07a" strokeWidth="1.6" />
    <circle cx={x} cy={y} r="7" fill="url(#gk-hot)" />
    <Spark x={x} y={y} r={6} c="#fff6c0" />
  </g>
);

// ======================================================================================
// IRON CRAWLER
// ======================================================================================

const Commander = () => (
  <g>
    <Body m="olive" />
    <path d="M30 78h14v8H30z" fill="url(#gk-khaki)" stroke={INK} strokeWidth="1" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d="M24 34c0-14 12-24 26-24s26 10 26 24z" m="olive" />
    <I d="M20 34h60v4H20z" m="olive" w={1.6} />
    {[38, 62].map((x) => (
      <g key={x}>
        <I d={circ(x, 26, 7)} m="leather" w={1.6} />
        <path d={circ(x, 26, 5)} fill="url(#gk-glass)" stroke={INK} strokeWidth="1" />
      </g>
    ))}
    <path d="M31 26h-6M69 26h6M45 26h10" stroke="url(#gk-leather)" strokeWidth="3" />
    <Eyes y={46} kind="angry" />
    <Nose y={54} />
    <Mouth y={62} kind="flat" />
    <I d="M56 60l18 2v4l-18-1z" m="leather" w={1} />
    <circle cx="75" cy="64" r="2" fill="#ff7a2a" />
    <Scar d="M36 50l-4 10" />
    <Stubble />
  </g>
);

const Sergeant = () => (
  <g>
    <Body m="khaki" />
    <path d="M24 80h10l-4 8 8 0" stroke="#3a3a1a" strokeWidth="2" fill="none" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <path d="M28 30c0-12 10-18 22-18s22 6 22 18c-10-4-34-4-44 0z" fill="#2a2016" stroke={INK} strokeWidth="1.2" />
    <I d="M26 30c8-4 40-4 48 0v8c-8-4-40-4-48 0z" m="white" />
    <path d="M60 30c2 4 2 6 0 8" stroke="#a50f0c" strokeWidth="4" />
    <Splat x={62} y={32} s={0.22} seed={111} drips={2} />
    <Eyes y={46} kind="narrow" />
    <Nose y={54} />
    <Mouth y={62} kind="snarl" w={10} />
    <Stubble />
    <path d="M28 52c4 2 6 6 4 10" stroke="#3a2a1a" strokeWidth="2" opacity=".4" />
  </g>
);

const FieldRadio = () => (
  <g>
    <path d="M70 30L82 4" stroke={INK} strokeWidth="3" />
    <path d="M70 30L82 4" stroke="url(#gk-steel)" strokeWidth="1.4" />
    <I d={box(16, 28, 68, 60, 4)} m="olive" />
    <I d={box(22, 34, 34, 20, 2)} m="#1a2010" w={1.4} />
    <path d="M26 46l6-6 4 4 6-8 4 6 6-4" stroke="#8aff5a" strokeWidth="1.4" fill="none" />
    {[66, 76].map((x) => (
      <g key={x}>
        <I d={circ(x, 42, 5)} m="black" r w={1.4} />
        <path d={`M${x} 42l2-4`} stroke="#fff" strokeWidth="1" />
      </g>
    ))}
    <I d={box(22, 60, 56, 22, 2)} m="black" w={1.4} />
    <path d="M26 64h48M26 70h48M26 76h48" stroke="#3a3a3a" strokeWidth="1.4" />
    <path d="M16 40c-8 0-12 8-10 18 2 8 8 10 14 8" stroke={INK} strokeWidth="2.6" fill="none" />
  </g>
);

const DogTags = () => (
  <g>
    <path d="M30 6c4 24 10 36 20 38 10-2 16-14 20-38" fill="none" stroke="#c8ccd0" strokeWidth="1.6" strokeDasharray="1.6 1" />
    <g transform="rotate(-12 42 64)">
      <I d={box(26, 44, 32, 44, 9)} m="steel" />
      <path d="M32 56h20M32 62h16M32 68h20M32 74h12" stroke="#3a4250" strokeWidth="1.6" />
      <circle cx="42" cy="49" r="1.8" fill={INK} />
    </g>
    <g transform="rotate(14 62 60)">
      <I d={box(48, 40, 30, 42, 9)} m="steel" />
      <path d="M54 52h18M54 58h14M54 64h18" stroke="#3a4250" strokeWidth="1.6" />
      <circle cx="63" cy="45" r="1.8" fill={INK} />
    </g>
    <Splat x={70} y={74} s={0.26} seed={113} drips={1} />
  </g>
);

const Grenade = () => (
  <g>
    <I d={box(42, 10, 16, 12, 2)} m="steel" />
    <path d={circ(62, 14, 6) + circ(62, 14, 3.6)} fillRule="evenodd" fill="url(#gk-steel)" stroke={INK} strokeWidth="1.2" />
    <I d="M56 18l16 6v30l-6 2-4-28z" m="steel" w={1.6} />
    <I d={ell(50, 58, 24, 32)} m="olive" r />
    {[38, 50, 62].map((x) => (
      <path key={x} d={`M${x} 28c-2 20-2 40 0 60`} stroke={INK} strokeWidth="1.4" fill="none" opacity=".6" />
    ))}
    {[42, 56, 70].map((y) => (
      <path key={y} d={`M28 ${y}c14 2 30 2 44 0`} stroke={INK} strokeWidth="1.4" fill="none" opacity=".6" />
    ))}
    <path d="M34 40c-2 8-2 16 0 22" stroke="#fff" strokeWidth="2" opacity=".4" fill="none" />
  </g>
);

const AmmoBelt = () => (
  <g>
    <path d="M6 70c20-30 60-50 88-40" fill="none" stroke={INK} strokeWidth="12" />
    <path d="M6 70c20-30 60-50 88-40" fill="none" stroke="url(#gk-olive)" strokeWidth="9" />
    {Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      const x = 8 + t * 82;
      const y = 70 - Math.sin(t * Math.PI * 0.85) * 34 - t * 6;
      return (
        <g key={i} transform={`rotate(${-50 + t * 60} ${x} ${y})`}>
          <I d={box(x - 3, y - 22, 6, 18, 1)} m="brass" w={1} />
          <I d={`M${x - 3} ${y - 22}c0-6 1-8 3-10 2 2 3 4 3 10z`} m="copper" w={0.9} />
        </g>
      );
    })}
  </g>
);

const ShotHelmet = () => (
  <g>
    <I d="M14 64c0-26 16-44 36-44s36 18 36 44z" m="olive" r />
    <I d="M6 64h88c0 6-6 8-10 8H16c-4 0-10-2-10-8z" m="olive" />
    <path d="M24 44c4-10 12-16 22-18" stroke="#fff" strokeWidth="2.4" opacity=".4" fill="none" />
    <path d="M20 50h60" stroke="#3a4a14" strokeWidth="1" strokeDasharray="4 2" />
    <circle cx="62" cy="40" r="4" fill="#140c04" stroke="url(#gk-steel)" strokeWidth="1.4" />
    <path d="M58 36l-4-4M66 44l4 4M66 36l4-4" stroke={INK} strokeWidth="1.2" />
    <path d="M28 72c-2 8 0 14 4 18M72 72c2 8 0 14-4 18" stroke="url(#gk-khaki)" strokeWidth="3" fill="none" />
  </g>
);

const Mine = () => (
  <g>
    <path d="M4 76c20-6 72-6 92 0v20H4z" fill="url(#gk-mud)" stroke={INK} strokeWidth="1.6" />
    <I d={ell(50, 66, 34, 12)} m="olive" />
    <I d="M16 66v-10c0-6 16-10 34-10s34 4 34 10v10" m="olive" />
    <I d={ell(50, 54, 34, 10)} m="olive" r w={1.8} />
    <I d={ell(50, 50, 10, 5)} m="steel" w={1.4} />
    <I d={box(48, 40, 4, 10)} m="steel" w={1} />
    <path d="M20 58h60" stroke="#3a4a14" strokeWidth="1" />
    <Word y={64} text="MINE" size={8} font="Roboto Condensed" weight="900" fill="#e8e0a0" stroke="none" w={0} />
    <Spark x={50} y={34} r={5} c="#ff6a2a" />
  </g>
);

const Tank = () => (
  <g>
    <I d={box(6, 60, 88, 24, 12)} m="iron" />
    {[18, 34, 50, 66, 82].map((x) => (
      <I key={x} d={circ(x, 72, 7)} m="steel" r w={1.6} />
    ))}
    <path d="M10 60h80" stroke={INK} strokeWidth="1.6" strokeDasharray="4 2" />
    <I d="M12 60l8-14h60l8 14z" m="olive" />
    <I d="M30 46c0-10 8-16 20-16s20 6 20 16z" m="olive" r />
    <I d={box(66, 34, 32, 7, 2)} m="olive" w={1.8} />
    <I d={box(94, 32, 6, 11, 1)} m="iron" w={1.4} />
    <I d={box(44, 22, 12, 9, 2)} m="olive" w={1.4} />
    <path d="M38 52l3 4h5l-4 3 1 5-5-3-5 3 1-5-4-3h5z" fill="#f2efe0" opacity=".85" />
    <path d="M100 36c6-2 10-6 10-10" stroke="#ff8a2a" strokeWidth="3" opacity=".7" />
    <H d="M34 40c4-4 10-6 16-6" o={0.4} />
  </g>
);

const AmmoCrate = () => (
  <g>
    <I d={box(12, 26, 76, 56, 3)} m="olive" />
    <path d="M12 40h76M12 68h76" stroke={INK} strokeWidth="1.6" />
    <I d={box(20, 22, 14, 8, 1)} m="iron" w={1.2} />
    <I d={box(66, 22, 14, 8, 1)} m="iron" w={1.2} />
    <Word y={64} text="?" size={26} font="Lilita One" fill="#f2e6a0" w={3} />
    <text x="50" y="36" textAnchor="middle" fontFamily="Roboto Condensed" fontWeight="900" fontSize="7" fill="#f2e6a0" opacity=".85">
      AMMO
    </text>
  </g>
);

const Valour = () => (
  <g>
    <circle cx="50" cy="58" r="34" fill="url(#gk-hot)" opacity=".35" />
    <I d="M34 6h32l-6 34H40z" m="red" />
    <path d="M42 6l-2 34M50 6v34M58 6l2 34" stroke="#fff" strokeWidth="2.4" />
    <I d="M50 34l9 18 20 2-15 13 5 20-19-11-19 11 5-20-15-13 20-2z" m="gold" r />
    <I d={circ(50, 62, 8)} m="gold" r w={1.6} />
    <path d="M50 56l2 4h4l-3 3 1 4-4-2-4 2 1-4-3-3h4z" fill="#8a5806" />
  </g>
);

const ironcrawler = machine("ironcrawler", {
  tile: Armour,
  plate: ({ word }) => <StencilPlate word={word} band="#c8b46a" />,
  glow: "#d8e07a",
  tones: { H1: "olive", H2: "sand", H3: "olive", H4: "sand", L1: "olive", L2: "sand", L3: "olive", L4: "sand", W: "olive", M: "sand", S: "olive" },
  art: { H1: Commander, H2: Sergeant, H3: FieldRadio, H4: DogTags, L1: Grenade, L2: AmmoBelt, L3: ShotHelmet, L4: Mine, W: Tank, M: AmmoCrate, S: Valour },
});

// ======================================================================================
// DEEP TORPEDO
// ======================================================================================

const SubCaptain = () => (
  <g>
    <Body m="navy" />
    <path d="M36 72l14 10 14-10" stroke="url(#gk-gold)" strokeWidth="2" fill="none" />
    <Neck />
    <Ears />
    <Head />
    <I d={sym([[50, 46], [36, 48], [28, 58], [32, 72], [42, 82], [50, 84]])} m="cloth" />
    <I d="M24 30c0-12 12-20 26-20s26 8 26 20z" m="white" />
    <I d="M22 30h56l-4 8H26z" m="black" w={1.8} />
    <I d={circ(50, 22, 5)} m="gold" r w={1.2} />
    <Eyes y={42} kind="narrow" />
    <Nose y={50} />
    <Mouth y={60} kind="flat" w={8} />
    <I d="M58 60c4 0 6 2 10 8l6-2c2 4 0 8-4 8s-6-2-6-6z" m="wood" w={1.2} />
    <path d="M72 62c2-6-2-10 2-16" stroke="#cfd6dc" strokeWidth="1.4" fill="none" opacity=".6" />
  </g>
);

const SonarMan = () => (
  <g>
    <Body m="cloth" />
    <Neck />
    <Ears />
    <Head />
    <path d="M28 32c0-14 10-20 22-20s22 6 22 20c-10-4-34-4-44 0z" fill="#3a2a1a" stroke={INK} strokeWidth="1.2" />
    <path d="M24 42c0-20 10-30 26-30s26 10 26 30" fill="none" stroke={INK} strokeWidth="5" />
    <path d="M24 42c0-20 10-30 26-30s26 10 26 30" fill="none" stroke="url(#gk-iron)" strokeWidth="3" />
    <I d={ell(24, 44, 7, 10)} m="black" r />
    <I d={ell(76, 44, 7, 10)} m="black" r />
    <Eyes y={42} kind="mad" />
    <Nose y={52} />
    <Mouth y={60} kind="frown" w={8} />
    <Sweat x={64} y={30} />
    <rect width="100" height="100" fill="#ff2a10" opacity=".08" />
  </g>
);

const Torpedo = () => (
  <g transform="rotate(-20 50 50)">
    <I d="M18 40h56c10 0 18 4 22 10-4 6-12 10-22 10H18z" m="steel" />
    <I d="M18 40l-8-10v40l8-10z" m="iron" />
    <I d="M10 34l-6-6v44l6-6z" m="iron" w={1.4} />
    <path d="M34 40v20M60 40v20" stroke={INK} strokeWidth="1.4" />
    <I d="M74 40c10 0 18 4 22 10-4 6-12 10-22 10z" m="red" />
    <path d="M22 44h48" stroke="#fff" strokeWidth="2" opacity=".55" />
    <path d="M0 50c-4-4-8 0-12-4M0 56c-6 2-10-2-14 2" stroke="#bfe8ff" strokeWidth="1.4" fill="none" opacity=".6" />
  </g>
);

const DiveHelmet = () => (
  <g>
    <I d={box(20, 74, 60, 16, 3)} m="brass" />
    <I d={circ(50, 46, 32)} m="copper" r />
    <I d={circ(50, 48, 16)} m="brass" r w={1.8} />
    <path d={circ(50, 48, 11)} fill="url(#gk-glass)" stroke={INK} strokeWidth="1.4" />
    <path d="M42 42c2-4 6-6 10-6" stroke="#fff" strokeWidth="2" fill="none" />
    <path d="M44 48h12M50 40v16" stroke={INK} strokeWidth="1.4" />
    {[
      [22, 42],
      [78, 42],
    ].map(([x, y]) => (
      <g key={x}>
        <I d={circ(x, y, 8)} m="brass" r w={1.6} />
        <path d={circ(x, y, 5)} fill="url(#gk-glass)" stroke={INK} strokeWidth="1" />
      </g>
    ))}
    {[24, 36, 50, 64, 76].map((x) => (
      <circle key={x} cx={x} cy="82" r="1.8" fill="url(#gkr-steel)" stroke={INK} strokeWidth=".5" />
    ))}
    <path d="M30 20c6-6 14-8 20-8" stroke="#fff" strokeWidth="2" opacity=".45" fill="none" />
  </g>
);

const Gauge = () => (
  <g>
    <I d={box(44, 74, 12, 20, 2)} m="brass" />
    <I d={circ(50, 46, 34)} m="brass" r />
    <path d={circ(50, 46, 27)} fill="url(#gk-cream)" stroke={INK} strokeWidth="1.6" />
    <path d="M30 60a24 24 0 0 1 40 0" stroke="#c8122a" strokeWidth="4" fill="none" transform="rotate(180 50 46)" />
    {Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI * (0.8 + i * 0.175);
      return <path key={i} d={`M${50 + Math.cos(a) * 20} ${46 + Math.sin(a) * 20}L${50 + Math.cos(a) * 25} ${46 + Math.sin(a) * 25}`} stroke={INK} strokeWidth="1.6" />;
    })}
    <path d="M50 46L68 32" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="50" cy="46" r="3" fill="url(#gkr-brass)" stroke={INK} strokeWidth="1" />
    <path d="M30 26l-6-6M36 20l4-6" stroke={INK} strokeWidth="1" />
  </g>
);

const LifeRing = () => (
  <g>
    <path d={circ(50, 50, 38) + circ(50, 50, 18)} fillRule="evenodd" fill="url(#gkr-white)" stroke={INK} strokeWidth="2.2" />
    {[0, 1, 2, 3].map((i) => (
      <path key={i} d="M50 12a38 38 0 0 1 26.9 11.1L62.7 37.3A18 18 0 0 0 50 32z" fill="url(#gk-red)" stroke={INK} strokeWidth="1.4" transform={`rotate(${i * 90 + 22} 50 50)`} />
    ))}
    <path d="M14 50c0 20 16 36 36 36s36-16 36-36" fill="none" stroke="#e8dcc0" strokeWidth="2.4" strokeDasharray="6 10" />
    <path d="M24 30c6-10 16-16 26-16" stroke="#fff" strokeWidth="2.6" opacity=".6" fill="none" />
  </g>
);

const Wrench = () => (
  <g transform="rotate(-40 50 50)">
    <I d="M44 30h12v60c0 4-2 6-6 6s-6-2-6-6z" m="steel" />
    <I d="M36 8c-4 6-4 14 2 20 4 4 8 4 8 4h8s4 0 8-4c6-6 6-14 2-20l-6 10h-16z" m="steel" />
    <H d="M47 34v54" o={0.6} />
    <path d="M42 50h16" stroke={INK} strokeWidth="1" opacity=".5" />
  </g>
);

const ShipBell = () => (
  <g>
    <I d="M30 10h40v6H30z" m="darkwood" w={1.6} />
    <path d="M50 16v6" stroke={INK} strokeWidth="3" />
    <I d={smooth([[50, 22], [38, 26], [32, 40], [30, 62], [22, 76, 1], [78, 76, 1], [70, 62], [68, 40], [62, 26]])} m="brass" r />
    <I d={box(18, 74, 64, 8, 3)} m="brass" w={1.8} />
    <path d="M34 52h32" stroke={INK} strokeWidth="1.2" opacity=".5" />
    <I d={circ(50, 88, 5)} m="iron" r w={1.4} />
    <path d="M40 30c-4 10-6 22-6 34" stroke="#fff" strokeWidth="2.4" opacity=".6" fill="none" />
  </g>
);

const Submarine = () => (
  <g>
    <path d="M4 82c10-4 20 4 30 0s20-4 30 0 20 4 32 0" stroke="#7fd8ff" strokeWidth="2" fill="none" opacity=".6" />
    <I d="M6 62c0-10 16-18 44-18s42 6 46 18c-4 12-18 18-46 18S6 72 6 62z" m="iron" r />
    <I d="M36 44l4-18h22l6 18z" m="iron" />
    <path d="M46 26V12h10" stroke={INK} strokeWidth="4.4" fill="none" />
    <path d="M46 26V12h10" stroke="url(#gk-steel)" strokeWidth="2.4" fill="none" />
    {[24, 40, 56, 72].map((x) => (
      <g key={x}>
        <circle cx={x} cy="60" r="4" fill="url(#gk-hot)" stroke={INK} strokeWidth="1.2" />
      </g>
    ))}
    <I d="M92 56l8-8v28l-8-8z" m="iron" w={1.6} />
    <path d="M14 56c10-6 24-8 34-8" stroke="#fff" strokeWidth="2" opacity=".35" fill="none" />
    <text x="46" y="40" textAnchor="middle" fontFamily="Roboto Condensed" fontWeight="900" fontSize="7" fill="#e8e0c8" opacity=".7">
      U-77
    </text>
  </g>
);

const Sonar = () => (
  <g>
    <I d={circ(50, 50, 40)} m="black" r />
    <path d={circ(50, 50, 34)} fill="#06281a" stroke={INK} strokeWidth="1.4" />
    {[26, 18, 10].map((r) => (
      <path key={r} d={circ(50, 50, r)} fill="none" stroke="#3aff8a" strokeWidth=".8" opacity=".5" />
    ))}
    <path d="M50 16v68M16 50h68" stroke="#3aff8a" strokeWidth=".6" opacity=".4" />
    <path d="M50 50L76 26A34 34 0 0 1 84 50z" fill="#3aff8a" opacity=".3" />
    <path d="M50 50L76 26" stroke="#c8ffd8" strokeWidth="1.6" />
    {[
      [66, 34],
      [34, 64],
      [70, 62],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="2.4" fill="#c8ffd8" filter="url(#gk-glow)" />
    ))}
  </g>
);

const deeptorpedo = machine("deeptorpedo", {
  tile: Hull,
  plate: ({ word }) => <BrassPlate word={word} />,
  glow: "#ff5a3a",
  tones: { H1: "slate", H2: "navy", H3: "slate", H4: "navy", L1: "slate", L2: "navy", L3: "slate", L4: "navy", W: "navy", S: "slate" },
  art: { H1: SubCaptain, H2: SonarMan, H3: Torpedo, H4: DiveHelmet, L1: Gauge, L2: LifeRing, L3: Wrench, L4: ShipBell, W: Submarine, S: Sonar },
});

// ======================================================================================
// BLAST SHAFT
// ======================================================================================

const Foreman = () => (
  <g>
    <Body m="#4a5a8a" />
    <path d="M34 72v28M66 72v28" stroke="url(#gk-orange)" strokeWidth="5" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <path d="M30 44c4 6 4 14 2 20M70 44c-4 6-4 14-2 20M40 60c4 4 16 4 20 0" stroke="#1a1410" strokeWidth="4" opacity=".35" fill="none" />
    <I d="M24 32c0-14 12-22 26-22s26 8 26 22z" m="yellow" />
    <I d="M20 32h60v5H20z" m="yellow" w={1.6} />
    <I d={box(42, 16, 16, 12, 3)} m="steel" w={1.4} />
    <circle cx="50" cy="22" r="4" fill="#fff6c0" filter="url(#gk-glow)" />
    <Eyes y={44} kind="angry" />
    <Nose y={52} />
    <Mouth y={60} kind="snarl" w={10} />
  </g>
);

const Prospector = () => (
  <g>
    <Body m="#8a3a1a" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d={sym([[50, 48], [34, 50], [28, 62], [32, 80], [42, 92], [50, 96]])} m="white" />
    <path d="M40 62c2 10 2 20 4 28M50 64v28M60 62c-2 10-2 20-4 28" stroke="#9a9a9a" strokeWidth="1" fill="none" />
    <I d="M30 30c0-12 8-18 20-18s20 6 20 18z" m="leather" />
    <I d="M16 30c10-4 58-4 68 0-2 4-8 6-12 5H28c-4 1-10-1-12-5z" m="leather" w={1.6} />
    <Eyes y={42} kind="mad" />
    <Nose y={50} />
    <path d="M44 54q6 4 12 0" stroke={INK} strokeWidth="1.8" fill="none" />
    <path d="M47 55h3v3h-3z" fill="url(#gk-gold)" />
  </g>
);

const GoldCart = () => (
  <g>
    {[
      [30, 34],
      [44, 26],
      [58, 30],
      [70, 36],
      [38, 40],
      [62, 40],
    ].map(([x, y], i) => (
      <I key={i} d={smooth([[x - 8, y], [x - 4, y - 6], [x + 4, y - 7], [x + 8, y - 1], [x + 4, y + 5], [x - 4, y + 5]])} m="gold" r w={1.4} />
    ))}
    <I d="M14 42h72l-6 32H20z" m="rust" />
    <path d="M14 42h72M18 56h64" stroke={INK} strokeWidth="1.6" />
    {[24, 76].map((x) => (
      <g key={x}>
        <I d={circ(x, 80, 9)} m="iron" r />
        <circle cx={x} cy="80" r="3" fill={INK} />
      </g>
    ))}
    <path d="M4 92h92" stroke="url(#gk-iron)" strokeWidth="4" />
    <Spark x={52} y={18} r={5} />
  </g>
);

const Pickaxe = () => (
  <g transform="rotate(-30 50 50)">
    <I d={box(46, 22, 8, 74, 3)} m="wood" />
    <I d="M6 30c10-14 30-20 44-20s34 6 44 20l-4 4c-10-8-26-12-40-12S20 26 10 34z" m="iron" />
    <I d={box(42, 14, 16, 14, 2)} m="iron" w={1.6} />
    <H d="M14 28c10-8 22-12 36-12" o={0.5} />
    <Splat x={86} y={30} s={0.22} seed={121} drips={1} />
  </g>
);

const NuggetB = () => (
  <g>
    <I d={smooth([[22, 62], [26, 42], [44, 30], [64, 32], [80, 46], [78, 66], [60, 78], [36, 76]])} m="iron" r />
    <path d="M30 50l14-6 10 8 12-4M34 64l16-2 14 6" stroke="url(#gk-gold)" strokeWidth="4" fill="none" />
    <path d="M30 50l14-6 10 8 12-4M34 64l16-2 14 6" stroke={INK} strokeWidth="1" fill="none" opacity=".5" />
    <Spark x={44} y={44} r={4} />
    <Spark x={64} y={66} r={3} />
  </g>
);

const Canary = () => (
  <g>
    <path d="M50 4v8" stroke={INK} strokeWidth="2.4" />
    <path d={circ(50, 10, 4)} fill="none" stroke="url(#gk-brass)" strokeWidth="2" />
    <path d="M22 86V40c0-16 12-26 28-26s28 10 28 26v46" fill="none" stroke={INK} strokeWidth="2.6" />
    {[26, 34, 42, 50, 58, 66, 74].map((x) => (
      <path key={x} d={`M${x} 86V${x === 50 ? 14 : 28 + Math.abs(50 - x) * 0.5}`} stroke="url(#gk-brass)" strokeWidth="1.6" />
    ))}
    <I d={box(18, 84, 64, 8, 2)} m="brass" w={1.6} />
    <path d="M30 64h40" stroke="url(#gk-darkwood)" strokeWidth="3" />
    <g>
      <I d={smooth([[36, 58], [42, 48], [54, 46], [62, 52], [58, 62], [44, 64]])} m="yellow" r w={1.6} />
      <I d={circ(58, 46, 6)} m="yellow" r w={1.4} />
      <path d="M63 46l5 1-5 2z" fill="url(#gk-orange)" stroke={INK} strokeWidth=".7" />
      <circle cx="59" cy="45" r="1.2" fill={INK} />
    </g>
  </g>
);

const MineLantern = () => (
  <g>
    <circle cx="50" cy="54" r="34" fill="url(#gk-hot)" opacity=".4" />
    <path d="M36 16c0-10 28-10 28 0" fill="none" stroke={INK} strokeWidth="3" />
    <I d="M32 22h36v8H32z" m="iron" w={1.6} />
    <path d="M34 30h32l4 44H30z" fill="url(#gk-glass)" opacity=".5" stroke={INK} strokeWidth="2" />
    <path d="M50 42c6 6 8 14 4 18s-10 2-10-4 2-10 6-14z" fill="url(#gk-hot)" />
    <path d="M32 30l-2 44M68 30l2 44" stroke="url(#gk-iron)" strokeWidth="3" />
    <I d={box(26, 74, 48, 14, 3)} m="red" />
  </g>
);

const Coal = () => (
  <g>
    {[
      [36, 62, 18],
      [62, 58, 20],
      [50, 40, 16],
    ].map(([x, y, s], i) => (
      <g key={i}>
        <I d={`M${x - s} ${y}l${s * 0.4} ${-s * 0.8} ${s * 0.9} ${-s * 0.2} ${s * 0.7} ${s * 0.6} ${-s * 0.1} ${s * 0.9} ${-s * 0.9} ${s * 0.4}z`} m="black" />
        <path d={`M${x - s * 0.5} ${y - s * 0.6}l${s * 0.6} ${-s * 0.1}`} stroke="#9aa3b5" strokeWidth="1.4" />
      </g>
    ))}
    <circle cx="50" cy="80" r="14" fill="url(#gk-hot)" opacity=".5" />
  </g>
);

const TNT = () => (
  <g>
    {[30, 44, 58].map((x) => (
      <g key={x}>
        <I d={box(x, 34, 14, 56, 2)} m="red" />
        <H d={`M${x + 3} 38v48`} o={0.4} />
      </g>
    ))}
    <path d="M28 52h46M28 72h46" stroke="url(#gk-khaki)" strokeWidth="5" />
    <path d="M28 52h46M28 72h46" stroke={INK} strokeWidth="1" fill="none" opacity=".5" />
    <Word y={66} text="TNT" size={10} font="Lilita One" fill="#fff" w={2.2} />
    <Fuse x={70} y={12} d="M51 34c0-10 6-14 10-14s8-4 9-8" />
  </g>
);

const Detonator = () => (
  <g>
    <I d={box(46, 6, 8, 34, 2)} m="steel" />
    <I d={box(30, 4, 40, 8, 3)} m="black" />
    <I d={box(18, 38, 64, 48, 3)} m="red" />
    <path d="M18 50h64" stroke={INK} strokeWidth="1.4" />
    <Word y={74} text="DANGER" size={9} font="Roboto Condensed" weight="900" fill="#fff" w={2} />
    {[26, 74].map((x) => (
      <g key={x}>
        <I d={circ(x, 44, 3)} m="brass" r w={1} />
        <path d={`M${x} 44c${x < 50 ? -10 : 10} 4 ${x < 50 ? -12 : 12} 20 ${x < 50 ? -8 : 8} 40`} stroke={INK} strokeWidth="1.6" fill="none" />
      </g>
    ))}
  </g>
);

const TNTCrate = () => (
  <g>
    <I d={box(12, 22, 76, 64, 3)} m="wood" />
    <path d="M12 22l76 64M88 22L12 86" stroke="url(#gk-darkwood)" strokeWidth="6" />
    <path d="M12 22l76 64M88 22L12 86" stroke={INK} strokeWidth="1" opacity=".5" />
    <I d={box(26, 40, 48, 28, 2)} m="paper" w={1.6} />
    <Word y={62} text="?" size={22} font="Lilita One" fill="#c01010" w={2.4} />
    <text x="50" y="38" textAnchor="middle" fontFamily="Roboto Condensed" fontWeight="900" fontSize="8" fill="#3a1a04">
      TNT
    </text>
  </g>
);

const blastshaft = machine("blastshaft", {
  tile: Rock,
  plate: ({ word }) => <StencilPlate word={word} band="#f2c614" />,
  glow: "#ffb02a",
  tones: { H1: "slate", H2: "brown", H3: "slate", H4: "brown", L1: "slate", L2: "brown", L3: "slate", L4: "brown", W: "brown", M: "slate", S: "brown" },
  art: { H1: Foreman, H2: Prospector, H3: GoldCart, H4: Pickaxe, L1: NuggetB, L2: Canary, L3: MineLantern, L4: Coal, W: TNT, M: TNTCrate, S: Detonator },
});

// ======================================================================================
// RUM RUNNERS
// ======================================================================================

const Captain = () => (
  <g>
    <Body m="red" />
    <path d="M34 72v28M66 72v28" stroke="url(#gk-gold)" strokeWidth="3" />
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <path d="M28 44c-6 10-4 24 2 30M72 44c6 10 4 24-2 30" stroke="#140c07" strokeWidth="6" fill="none" />
    <I d={sym([[50, 50], [38, 52], [32, 62], [36, 78], [44, 88], [50, 90]])} m="black" />
    <I d="M14 28c10-14 26-20 36-20s26 6 36 20c-12-4-24 2-36 2s-24-6-36-2z" m="black" />
    <path d="M18 26c10-2 22 2 32 2s22-4 32-2" stroke="url(#gk-gold)" strokeWidth="2" fill="none" />
    <g transform="translate(50 18) scale(.16) translate(-50 -45)">
      <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m="bone" r />
    </g>
    <path d="M30 38l40 10" stroke={INK} strokeWidth="1.6" />
    <I d={ell(60, 44, 7, 6)} m="black" w={1.4} />
    <Eyes y={44} dx={10} kind="angry" />
    <I d={ell(60, 44, 7, 6)} m="black" w={1.4} />
    <Nose y={52} />
    <Mouth y={58} kind="gold" w={9} />
    <Scar d="M36 30l-4 14" />
  </g>
);

const FirstMate = () => (
  <g>
    <Body m="white" />
    <clipPath id="rr-shirt">
      <path d={sym([[50, 70], [34, 72], [18, 80], [11, 92], [10, 100, 1]])} />
    </clipPath>
    <g clipPath="url(#rr-shirt)" fill="#1a3a7a">
      {[76, 84, 92].map((y) => (
        <rect key={y} x="0" y={y} width="100" height="3.6" />
      ))}
    </g>
    <Neck m="tan" />
    <Ears m="tan" />
    <Head m="tan" />
    <I d="M26 34c0-14 10-22 24-22s24 8 24 22c-10-4-38-4-48 0z" m="red" />
    <path d="M24 32l-8 8 6 2" fill="url(#gk-red)" stroke={INK} strokeWidth="1.2" />
    {[32, 46, 60].map((x) => (
      <circle key={x} cx={x} cy="22" r="1.6" fill="#fff" />
    ))}
    <Eyes y={44} kind="narrow" />
    <Nose y={52} />
    <Mouth y={60} kind="snarl" w={10} />
    <path d={circ(26, 50, 3)} fill="none" stroke="url(#gk-gold)" strokeWidth="1.6" />
    <Stubble />
  </g>
);

const RumBarrel = () => (
  <g>
    <I d="M24 14h52c6 12 8 24 8 36s-2 24-8 36H24c-6-12-8-24-8-36s2-24 8-36z" m="wood" r />
    {[30, 42, 58, 70].map((x) => (
      <path key={x} d={`M${x} 14c${x < 50 ? -3 : 3} 12 ${x < 50 ? -3 : 3} 60 0 72`} stroke="#3a1a04" strokeWidth="1" fill="none" opacity=".6" />
    ))}
    {[24, 76].map((y) => (
      <path key={y} d={`M${y === 24 ? 18 : 18} ${y}c20-3 44-3 64 0`} stroke={INK} strokeWidth="6" fill="none" />
    ))}
    {[24, 76].map((y) => (
      <path key={`b${y}`} d={`M18 ${y}c20-3 44-3 64 0`} stroke="url(#gk-iron)" strokeWidth="4" fill="none" />
    ))}
    <I d={box(36, 40, 28, 18, 2)} m="paper" w={1.4} />
    <Word y={54} text="RUM" size={11} font="Cinzel" weight="900" fill="#5a0606" stroke="none" w={0} />
    <I d={box(46, 62, 8, 10, 1)} m="darkwood" w={1.2} />
    <path d="M50 72c-1 6 0 10 1 14" stroke="#c8801a" strokeWidth="3" />
  </g>
);

const Wheel = () => (
  <g>
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 45} 50 50)`}>
        <I d={box(47, 4, 6, 18, 2.4)} m="wood" w={1.4} />
      </g>
    ))}
    <path d={circ(50, 50, 30) + circ(50, 50, 22)} fillRule="evenodd" fill="url(#gkr-wood)" stroke={INK} strokeWidth="2" />
    {Array.from({ length: 8 }, (_, i) => (
      <path key={i} d="M50 28v-6" stroke={INK} strokeWidth="1" transform={`rotate(${i * 45} 50 50)`} />
    ))}
    {Array.from({ length: 4 }, (_, i) => (
      <path key={i} d="M50 28v44" stroke="url(#gk-wood)" strokeWidth="4" transform={`rotate(${i * 45} 50 50)`} />
    ))}
    <I d={circ(50, 50, 8)} m="brass" r w={1.6} />
  </g>
);

const RumBottle = () => (
  <g transform="rotate(14 50 50)">
    <I d={box(45, 6, 10, 8, 1)} m="darkwood" w={1.4} />
    <I d="M44 14h12v16c10 4 14 12 14 22v34c0 4-3 6-6 6H36c-3 0-6-2-6-6V52c0-10 4-18 14-22z" m="brown" o={0.95} />
    <I d={box(34, 54, 32, 22, 2)} m="paper" w={1.2} />
    <g transform="translate(50 64) scale(.14) translate(-50 -45)">
      <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m="bone" r w={6} />
    </g>
    <H d="M36 48v36" o={0.55} w={2} />
  </g>
);

const Cutlass = () => (
  <g transform="rotate(-30 50 50)">
    <I d="M48 64V24c0-10 6-18 14-22-2 10-4 18-4 26v36z" m="steel" />
    <H d="M52 24c0-8 2-14 6-18" o={0.7} />
    <I d="M36 64c0 8 6 12 14 12s14-4 14-12z" m="brass" />
    <I d={box(46, 74, 8, 20, 2)} m="leather" />
    <path d="M46 78l8 3M46 84l8 3M46 90l8 3" stroke={INK} strokeWidth=".9" />
    <path d="M48 40c0-6 2-12 4-16" stroke="#9c0b08" strokeWidth="3" />
  </g>
);

const Compass = () => (
  <g>
    <I d={circ(50, 50, 38)} m="brass" r />
    <path d={circ(50, 50, 30)} fill="url(#gk-cream)" stroke={INK} strokeWidth="1.6" />
    <I d="M50 20l7 30-7 30-7-30z" m="none" w={1.4} />
    <path d="M50 20l7 30H43z" fill="url(#gk-red)" stroke={INK} strokeWidth="1.2" />
    <path d="M50 80l7-30H43z" fill="url(#gk-white)" stroke={INK} strokeWidth="1.2" />
    <path d="M20 50h8M72 50h8" stroke={INK} strokeWidth="1.6" />
    <text x="50" y="18" textAnchor="middle" fontFamily="Cinzel" fontWeight="900" fontSize="7" fill="#3a1a04">
      N
    </text>
    <I d={circ(50, 50, 3)} m="brass" r w={1} />
    <path d="M26 30a30 30 0 0 1 16-10" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
  </g>
);

const Doubloons = () => (
  <g>
    {[
      [30, 76, 0],
      [52, 80, 0],
      [72, 74, 0],
      [40, 62, 1],
      [62, 60, 1],
      [50, 46, 2],
    ].map(([x, y], k) => (
      <g key={k}>
        <I d={ell(x, y, 16, 7)} m="gold" r />
        <path d={ell(x, y, 10, 4)} fill="none" stroke="#8a5806" strokeWidth="1.2" />
      </g>
    ))}
    <g transform="rotate(-20 64 30)">
      <I d={circ(64, 30, 14)} m="gold" r />
      <path d="M58 30h12M64 24v12" stroke="#8a5806" strokeWidth="2.4" />
    </g>
    <Spark x={26} y={40} r={5} />
  </g>
);

const Jolly = () => (
  <g>
    <path d="M10 6v90" stroke={INK} strokeWidth="5" />
    <path d="M10 6v90" stroke="url(#gk-darkwood)" strokeWidth="3" />
    <I d="M12 10c20-4 40 6 60 2s20-2 24 0v52c-6-2-14-4-24 0s-40-6-60-2z" m="black" />
    <g transform="translate(54 36) scale(.46) translate(-50 -45)">
      <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m="bone" r w={3} />
      <path d={ell(39, 44, 7, 7.5)} fill="#160e06" />
      <path d={ell(61, 44, 7, 7.5)} fill="#160e06" />
      <path d="M46 60l4-8 4 8z" fill="#160e06" />
    </g>
    {[40, -40].map((r) => (
      <g key={r} transform={`rotate(${r} 54 40)`}>
        <path d="M54 12v56" stroke={INK} strokeWidth="5" />
        <path d="M54 12v56" stroke="url(#gk-steel)" strokeWidth="3" />
        <path d="M48 62h12" stroke="url(#gk-brass)" strokeWidth="4" />
      </g>
    ))}
    <g transform="translate(54 36) scale(.46) translate(-50 -45)">
      <I d={sym([[50, 14], [36, 16], [26, 28], [24, 44], [30, 58], [36, 62], [37, 74], [50, 76]])} m="bone" r w={3} />
      <path d={ell(39, 44, 7, 7.5)} fill="#160e06" />
      <path d={ell(61, 44, 7, 7.5)} fill="#160e06" />
      <path d="M46 60l4-8 4 8z" fill="#160e06" />
    </g>
    <Splat x={80} y={58} s={0.28} seed={131} drips={2} />
  </g>
);

const Map = () => (
  <g transform="rotate(-8 50 50)">
    <g filter="url(#gk-rough)">
      <path d="M8 18h84v64H8z" fill="url(#gk-paper)" stroke={INK} strokeWidth="1.8" />
    </g>
    <path d="M20 66c6-10 14-12 20-8s10-2 14-10 14-10 20-4" stroke="#8a1a08" strokeWidth="2" fill="none" strokeDasharray="3 2" />
    <path d="M70 40l8 8M78 40l-8 8" stroke="#c01010" strokeWidth="3" />
    <path d="M18 30c8-4 14 2 20 0s8-6 14-4" stroke="#3a6aa8" strokeWidth="1.4" fill="none" />
    <path d="M26 74c4-6 10-6 14 0" fill="url(#gk-green)" stroke={INK} strokeWidth="1" />
    <g transform="translate(22 30)">
      <circle r="6" fill="none" stroke="#3a1a04" strokeWidth="1" />
      <path d="M0-8v16M-8 0h16" stroke="#3a1a04" strokeWidth="1" />
    </g>
  </g>
);

const rumrunners = machine("rumrunners", {
  tile: Deck,
  plate: ({ word }) => <RopePlate word={word} />,
  glow: "#ffcf5a",
  tones: { H1: "brown", H2: "rust", H3: "brown", H4: "rust", L1: "brown", L2: "rust", L3: "brown", L4: "rust", W: "brown", S: "rust" },
  art: { H1: Captain, H2: FirstMate, H3: RumBarrel, H4: Wheel, L1: RumBottle, L2: Cutlass, L3: Compass, L4: Doubloons, W: Jolly, S: Map },
});

// ======================================================================================
// MEGA MUNCH
// ======================================================================================

const Cook = () => (
  <g>
    <Body m="white" wide={1.12} />
    <path d="M24 80c8-2 14 4 18 10M66 84c4-4 10-4 14 0" fill="none" stroke="#c8a040" strokeWidth="4" opacity=".6" />
    <Splat x={60} y={86} s={0.3} seed={141} drips={1} c="#c8301a" />
    <Neck w={22} />
    <Ears />
    <Head hw={27} jaw={1.2} />
    <I d={smooth([[28, 26], [24, 12], [36, 4], [50, 8], [64, 4], [76, 12], [72, 26]])} m="white" />
    <I d={box(28, 22, 44, 10, 2)} m="white" w={1.6} />
    <Eyes y={44} kind="narrow" />
    <path d="M34 54c2 2 6 2 8 0M58 54c2 2 6 2 8 0" stroke="#e85a5a" strokeWidth="2" opacity=".6" />
    <Nose y={54} />
    <Mouth y={64} kind="grin" w={10} />
    <Sweat x={28} y={38} />
    <Sweat x={74} y={44} />
    <path d="M40 76c4 4 8 4 10 4s6 0 10-4" stroke={INK} strokeWidth="1.6" fill="none" />
  </g>
);

const Glutton = () => (
  <g>
    <Body m="#3a8ad8" wide={1.15} />
    <Neck w={24} />
    <Head hw={28} jaw={1.25} />
    <path d="M28 32c0-14 10-20 22-20s22 6 22 20c-6-6-14-8-22-8s-16 2-22 8z" fill="#3a2a1a" stroke={INK} strokeWidth="1.2" />
    <Eyes y={40} kind="mad" />
    <Nose y={50} />
    <path d={ell(50, 62, 14, 10)} fill="#3a0606" stroke={INK} strokeWidth="1.8" />
    <g transform="translate(50 62) scale(.36) translate(-50 -50)">
      <I d="M16 44c0-16 16-26 34-26s34 10 34 26z" m="tan" />
      <I d={box(14, 44, 72, 10, 4)} m="brown" />
      <I d="M14 54h72v6c0 6-6 10-14 10H28c-8 0-14-4-14-10z" m="tan" />
    </g>
    <path d="M36 72c-2 6-2 10 0 14M64 72c2 6 0 10-2 14" stroke="#c8a040" strokeWidth="2.4" fill="none" opacity=".8" />
    <Sweat x={24} y={30} />
  </g>
);

const Shake = () => (
  <g>
    <path d="M58 4l-6 30" stroke={INK} strokeWidth="6" />
    <path d="M58 4l-6 30" stroke="url(#gk-red)" strokeWidth="3.4" />
    <I d={smooth([[26, 34], [30, 20], [42, 14], [50, 18], [60, 12], [72, 20], [74, 34]])} m="white" r />
    <I d={circ(62, 14, 5)} m="red" r w={1.4} />
    <path d="M24 34h52l-8 58H32z" fill="url(#gk-glass)" opacity=".6" stroke={INK} strokeWidth="2" />
    <path d="M26 38h48l-7 52H33z" fill="url(#gk-pink)" opacity=".9" />
    <path d="M30 42l4 46" stroke="#fff" strokeWidth="2.4" opacity=".55" />
    <path d="M26 34c2 6 0 10 0 14M72 34c-2 4 0 8-2 12" stroke="#fff" strokeWidth="3" fill="none" />
  </g>
);

const HotDog = () => (
  <g transform="rotate(-18 50 50)">
    <I d="M10 52c0-10 6-14 12-14h56c6 0 12 4 12 14s-6 14-12 14H22c-6 0-12-4-12-14z" m="tan" />
    <I d="M4 48c0-6 4-8 8-8h76c4 0 8 2 8 8s-4 8-8 8H12c-4 0-8-2-8-8z" m="red" />
    <path d="M14 44c8 6 14-6 22 0s14-6 22 0 14-6 22 0" stroke="url(#gk-yellow)" strokeWidth="4" fill="none" />
    <path d="M14 44c8 6 14-6 22 0s14-6 22 0 14-6 22 0" stroke={INK} strokeWidth=".8" fill="none" opacity=".5" />
    <path d="M30 66c0 6-2 10-2 14M60 66c1 4 0 8 0 12" stroke="#c8a040" strokeWidth="3" opacity=".7" />
  </g>
);

const Fries = () => (
  <g>
    {[30, 38, 46, 54, 62, 70].map((x, i) => (
      <I key={x} d={box(x - 3, 10 + (i % 3) * 6, 7, 40, 1)} m="yellow" w={1.4} transform={`rotate(${(i - 2.5) * 5} ${x} 50)`} />
    ))}
    <I d="M22 40h56l-6 52H28z" m="red" />
    <path d="M22 40c8 8 20 10 28 10s20-2 28-10" fill="url(#gk-red)" stroke={INK} strokeWidth="1.8" />
    <path d="M42 64c2-6 14-6 16 0-2 6-14 6-16 0z" fill="url(#gk-yellow)" stroke={INK} strokeWidth="1.4" />
    <ellipse cx="66" cy="80" rx="6" ry="4" fill="#c8a040" opacity=".6" />
  </g>
);

const Soda = () => (
  <g>
    <path d="M56 4l-4 22" stroke={INK} strokeWidth="5" />
    <path d="M56 4l-4 22" stroke="url(#gk-white)" strokeWidth="3" />
    <I d={ell(50, 26, 26, 6)} m="white" w={1.8} />
    <I d="M24 26h52l-8 66H32z" m="red" />
    <path d="M28 40h44l-2 14H30z" fill="url(#gk-white)" stroke={INK} strokeWidth="1.2" />
    <Word y={51} text="FIZZ" size={8} font="Lilita One" fill="#c01010" stroke="none" w={0} />
    {[
      [32, 66],
      [64, 72],
      [44, 84],
    ].map(([x, y], i) => (
      <path key={i} d={`M${x} ${y}c2 3 2 5 0 6-2-1-2-3 0-6z`} fill="#bfe8ff" stroke={INK} strokeWidth=".7" />
    ))}
  </g>
);

const Donut = () => (
  <g>
    <path d={circ(50, 52, 36) + circ(50, 52, 12)} fillRule="evenodd" fill="url(#gkr-tan)" stroke={INK} strokeWidth="2.2" />
    <path d="M18 46c4-16 18-26 32-26s28 10 32 26c-4 4-6 0-10 6s-6-2-10 4-8-2-12 2-8-2-12 0-6-4-10-2-6-4-12-10z" fill="url(#gk-pink)" stroke={INK} strokeWidth="1.6" />
    <path d={circ(50, 52, 12)} fill="none" stroke={INK} strokeWidth="2" />
    {[
      [30, 36, 30],
      [44, 28, -20],
      [62, 30, 60],
      [72, 42, 10],
      [36, 46, -60],
      [66, 50, 40],
    ].map(([x, y, r], i) => (
      <rect key={i} x={x - 3} y={y - 1} width="6" height="2" rx="1" fill={["#fff", "#3ad8ff", "#ffd23a"][i % 3]} transform={`rotate(${r} ${x} ${y})`} />
    ))}
  </g>
);

const Pizza = () => (
  <g transform="rotate(-10 50 50)">
    <I d="M14 22c24-10 48-10 72 0L50 94z" m="yellow" />
    <I d="M12 22c24-12 52-12 76 0l-2 8c-24-10-48-10-72 0z" m="tan" />
    {[
      [34, 38],
      [62, 36],
      [48, 56],
      [52, 74],
    ].map(([x, y], i) => (
      <I key={i} d={circ(x, y, 6)} m="red" r w={1.4} />
    ))}
    <path d="M40 66c-2 8-2 14 0 20M60 50c2 8 2 16 0 22" stroke="url(#gk-yellow)" strokeWidth="4" fill="none" />
  </g>
);

const MonsterBurger = () => (
  <g>
    <I d="M12 36c0-18 18-30 38-30s38 12 38 30z" m="tan" r />
    {[
      [30, 18],
      [44, 14],
      [58, 16],
      [70, 22],
      [38, 26],
      [62, 26],
    ].map(([x, y], i) => (
      <ellipse key={i} cx={x} cy={y} rx="2.4" ry="1.4" fill="#fff6d8" />
    ))}
    <path d="M10 36c8 6 14-4 22 2s14-4 20 2 14-4 20 2 12-4 18 0l-2 4H12z" fill="url(#gk-green)" stroke={INK} strokeWidth="1.4" />
    <I d={box(8, 40, 84, 10, 5)} m="brown" />
    <path d="M8 50l10 10 6-8 10 10 8-10 10 10 8-10 10 10 8-10 10 8v-10z" fill="url(#gk-yellow)" stroke={INK} strokeWidth="1.4" />
    <I d={box(8, 56, 84, 10, 5)} m="brown" />
    <path d="M10 66h80c0 4-4 6-8 6H18c-4 0-8-2-8-6z" fill="url(#gk-red)" stroke={INK} strokeWidth="1.4" />
    <I d="M10 72h80v6c0 8-10 12-24 12H34c-14 0-24-4-24-12z" m="tan" />
    <path d="M20 66c0 8-2 14-2 22M76 66c2 6 2 12 0 18" stroke="#c8a040" strokeWidth="3" opacity=".8" />
  </g>
);

const Bucket = () => (
  <g>
    {[
      [32, 24, -20],
      [50, 18, 0],
      [68, 24, 20],
    ].map(([x, y, r], i) => (
      <g key={i} transform={`rotate(${r} ${x} ${y})`}>
        <I d={smooth([[x - 10, y + 6], [x - 8, y - 6], [x, y - 10], [x + 8, y - 6], [x + 10, y + 6], [x + 3, y + 14], [x - 3, y + 14]])} m="tan" r w={1.6} />
        <I d={box(x - 2, y + 12, 4, 10, 1)} m="bone" w={1} />
      </g>
    ))}
    <I d="M18 36h64l-8 56H26z" m="white" />
    <clipPath id="mm-bucket">
      <path d="M18 36h64l-8 56H26z" />
    </clipPath>
    <g clipPath="url(#mm-bucket)" fill="url(#gk-red)">
      {[16, 32, 48, 64, 80].map((x) => (
        <path key={x} d={`M${x} 36h8l-1 60h-8z`} />
      ))}
    </g>
    <path d="M18 36h64l-8 56H26z" fill="none" stroke={INK} strokeWidth="2.2" />
    <I d={circ(50, 64, 12)} m="white" w={1.6} />
    <Word y={68} text="XL" size={11} font="Lilita One" fill="#c01010" stroke="none" w={0} />
  </g>
);

const megamunch = machine("megamunch", {
  tile: Checker,
  plate: ({ word }) => <NeonPlate word={word} />,
  glow: "#ff3a3a",
  tones: { H1: "red", H2: "navy", H3: "red", H4: "navy", L1: "red", L2: "navy", L3: "red", L4: "navy", W: "red", S: "navy" },
  art: { H1: Cook, H2: Glutton, H3: Shake, H4: HotDog, L1: Fries, L2: Soda, L3: Donut, L4: Pizza, W: MonsterBurger, S: Bucket },
});

// ======================================================================================
// COIN CLOUDBURST
// ======================================================================================

const GoldUmbrella = () => (
  <g transform="rotate(-12 50 50)">
    <path d="M50 46v40c0 6-8 6-8 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    <path d="M50 46v40c0 6-8 6-8 0" fill="none" stroke="url(#gk-darkwood)" strokeWidth="3" strokeLinecap="round" />
    <I d="M8 48C10 24 28 10 50 10s40 14 42 38c-6-4-10-4-14 0-6-4-12-4-14 0-4-4-10-4-14 0-4-4-10-4-14 0-6-4-10-4-14 0z" m="gold" r />
    <path d="M50 10c-8 10-12 24-14 38M50 10c8 10 12 24 14 38M50 10v38" stroke="#8a5806" strokeWidth="1.2" fill="none" />
    <path d="M18 34c6-12 16-18 26-20" stroke="#fff" strokeWidth="2.4" opacity=".6" fill="none" />
  </g>
);

const Boots = () => (
  <g>
    {[
      [30, -6],
      [64, 6],
    ].map(([x, r], i) => (
      <g key={i} transform={`rotate(${r} ${x} 60)`}>
        <I d={`M${x - 12} 16h22v52c8 2 16 6 16 14v6H${x - 12}z`} m="yellow" />
        <I d={box(x - 14, 84, 42, 8, 3)} m="rubber" w={1.6} />
        <H d={`M${x - 8} 20v50`} o={0.5} w={2} />
      </g>
    ))}
    {[
      [14, 20],
      [88, 30],
      [50, 10],
    ].map(([x, y], i) => (
      <path key={i} d={`M${x} ${y}c2 3 2 5 0 6-2-1-2-3 0-6z`} fill="#bfe8ff" stroke={INK} strokeWidth=".7" />
    ))}
  </g>
);

const Rainbow = () => (
  <g>
    {["red", "orange", "yellow", "green", "blue", "purple"].map((c, i) => (
      <path key={c} d={`M${8 + i * 5} 70a${42 - i * 5} ${42 - i * 5} 0 0 1 ${84 - i * 10} 0`} fill="none" stroke={`url(#gk-${c})`} strokeWidth="5" />
    ))}
    <path d="M8 70a42 42 0 0 1 84 0" fill="none" stroke={INK} strokeWidth="1.4" />
    <I d="M30 70h40l-4 22H34z" m="black" />
    <I d={ell(50, 70, 22, 6)} m="black" w={1.6} />
    {[
      [40, 66],
      [50, 62],
      [60, 66],
      [46, 68],
      [56, 68],
    ].map(([x, y], i) => (
      <I key={i} d={ell(x, y, 6, 3)} m="gold" w={1} />
    ))}
  </g>
);

const Lightning = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="url(#gk-glowb)" opacity=".6" />
    <I d="M58 4L24 54h22l-10 42 40-56H52z" m="yellow" />
    <path d="M54 12L32 50" stroke="#fff" strokeWidth="2" opacity=".7" />
    <Bolt x1={20} y1={20} x2={10} y2={46} seed={5} w={1.4} />
    <Bolt x1={80} y1={60} x2={92} y2={86} seed={9} w={1.4} />
  </g>
);

const Drop = () => (
  <g>
    <I d="M50 8c14 22 26 36 26 52 0 16-12 28-26 28S24 76 24 60c0-16 12-30 26-52z" m="blue" r />
    <path d="M36 58c0-10 4-18 10-26" stroke="#fff" strokeWidth="3" opacity=".7" fill="none" strokeLinecap="round" />
    <circle cx="38" cy="70" r="3" fill="#fff" opacity=".6" />
  </g>
);

const PaperBoat = () => (
  <g>
    <path d="M4 78c10-4 20 4 30 0s20-4 30 0 20 4 32 0v18H4z" fill="url(#gk-blue)" opacity=".7" />
    <I d="M14 62h72l-12 18H26z" m="white" />
    <I d="M50 16l22 46H28z" m="white" />
    <path d="M50 16v46" stroke={INK} strokeWidth="1.2" />
    <path d="M50 16l-22 46" stroke="#c8c8c8" strokeWidth="1" />
    <S d="M50 16l22 46H50z" o={0.12} />
    <path d="M30 72h40" stroke="#a8c8e8" strokeWidth="1.4" />
  </g>
);

const RubberDuck = () => (
  <g>
    <path d="M4 82c10-4 20 4 30 0s20-4 30 0 20 4 32 0v14H4z" fill="url(#gk-blue)" opacity=".6" />
    <I d={smooth([[14, 64], [20, 52], [44, 50], [66, 54], [84, 50], [86, 64], [74, 80], [30, 82]])} m="yellow" r />
    <I d={circ(36, 38, 16)} m="yellow" r />
    <I d="M18 42c-6 0-12 2-14 4 4 2 10 4 16 2z" m="orange" w={1.6} />
    <circle cx="32" cy="34" r="3" fill={INK} />
    <circle cx="31" cy="33" r="1" fill="#fff" />
    <path d="M50 64c6 4 14 4 20 0" stroke="#c89a06" strokeWidth="2" fill="none" />
  </g>
);

const Snail = () => (
  <g>
    <I d="M10 80c4-6 16-8 30-8h40c6 0 10 4 10 8s-4 6-10 6H18c-6 0-8-2-8-6z" m="pale" />
    <I d="M78 72c0-10 4-18 10-18" m="none" w={3} />
    <path d="M84 56l2-14M90 58l6-12" stroke={INK} strokeWidth="2" />
    <circle cx="86" cy="42" r="2.4" fill={INK} />
    <circle cx="96" cy="46" r="2.4" fill={INK} />
    <path d={circ(46, 54, 24)} fill="url(#gkr-gold)" stroke={INK} strokeWidth="2.2" />
    <path d="M46 54c0-4 6-6 10-2s2 12-6 14-16-4-14-14 14-16 24-10" fill="none" stroke="#8a5806" strokeWidth="2" />
    <path d="M28 40c6-8 14-10 22-10" stroke="#fff" strokeWidth="2" opacity=".6" fill="none" />
  </g>
);

const StormCloud = () => (
  <g>
    <I d={smooth([[14, 52], [16, 36], [30, 28], [40, 16], [58, 14], [70, 24], [84, 26], [92, 42], [86, 56], [20, 58]])} m="slate" r />
    <path d="M24 44c6-6 14-8 20-6M52 26c6-2 12 0 16 6" stroke="#fff" strokeWidth="2" opacity=".35" fill="none" />
    {[
      [26, 70],
      [42, 80],
      [58, 70],
      [74, 82],
      [34, 92],
      [66, 94],
    ].map(([x, y], i) => (
      <g key={i}>
        <I d={ell(x, y, 6, 6)} m="gold" r w={1.2} />
        <path d={`M${x} ${y - 12}v-4`} stroke="#ffd23a" strokeWidth="1.6" opacity=".6" />
      </g>
    ))}
    <Bolt x1={52} y1={56} x2={48} y2={74} seed={11} w={1.6} c="#fff6c0" />
  </g>
);

const DropEmblem = () => <I d="M50 12c12 20 22 32 22 46 0 14-10 24-22 24S28 72 28 58c0-14 10-26 22-46z" m="gold" r w={2.4} />;

const coincloudburst = machine("coincloudburst", {
  tile: RainGlass,
  plate: ({ word }) => <GoldPlate word={word} />,
  glow: "#ffd23a",
  tones: { H1: "navy", H2: "slate", H3: "navy", H4: "violet", L1: "slate", L2: "navy", L3: "slate", L4: "navy", W: "violet" },
  art: { H1: GoldUmbrella, H2: Boots, H3: Rainbow, H4: Lightning, L1: Drop, L2: PaperBoat, L3: RubberDuck, L4: Snail, W: StormCloud },
  coin: makeCoin({ metal: "gold", emblem: DropEmblem }),
});

export const GRIT_E = { ironcrawler, deeptorpedo, blastshaft, rumrunners, megamunch, coincloudburst };
