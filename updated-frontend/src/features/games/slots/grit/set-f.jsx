// Flare Sevens (furnace fruit), Clover Pyre (burning clover grove), Frostfire Sevens (ice and fire),
// Triple Blaze (hot-rod chrome sevens) and Thunderclap Sevens (storm sevens). Our own drawings.
import { Bolt, H, I, INK, S, Spark, circ, ell } from "./kit";
import { Bar, Bell, Cherry, Flames, Frost, Grapes, Lemon, Orange, Plum, Seven, Sevens, Watermelon, WildBurst, Zap } from "./fruit";
import { machine, makeCoin } from "./tiles";
import { GoldPlate, NeonPlate } from "./tiles-2";
import { Charred, FrostGlass, Furnace, HotRod, IcePlate, RunePlate, Thunderhead } from "./tiles-3";

const Clover = ({ m = "green", x = 50, y = 50, k = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${k}) translate(-50 -50)`}>
    <path d="M50 54c4 14 2 26-6 36" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M50 54c4 14 2 26-6 36" stroke="#2f6a12" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    {[0, 90, 180, 270].map((a) => (
      <g key={a} transform={`rotate(${a + 45} 50 50)`}>
        <I d="M50 50c-14-4-22-18-12-26 6-4 12 0 12 6 0-6 6-10 12-6 10 8 2 22-12 26z" m={m} w={2} />
        <H d="M42 30c-3 2-4 6-2 9" w={1.4} />
      </g>
    ))}
    <circle cx="50" cy="50" r="3.4" fill={INK} />
  </g>
);

const Chest = ({ m = "darkwood", band = "iron", glow = "#ffb02e" }) => (
  <g>
    <S d={ell(52, 88, 36, 5)} o={0.45} />
    <ellipse cx="50" cy="44" rx="30" ry="12" fill={glow} opacity=".7" filter="url(#gk-blur)" />
    <I d="M16 52h68v32H16z" m={m} />
    <I d="M16 52c0-18 14-28 34-28s34 10 34 28z" m={m} />
    <I d="M16 50h68v6H16zM16 74h68v6H16z" m={band} w={1.6} />
    <I d="M44 54h12v14H44z" m="gold" w={1.6} />
    <circle cx="50" cy="61" r="2" fill={INK} />
    {[24, 76].map((x) => (
      <I key={x} d={`M${x - 3} 30v50h6V30z`} m={band} w={1.4} />
    ))}
    <H d="M22 40c8-8 20-12 30-12" w={2} />
  </g>
);

const Snowstar = () => (
  <g>
    <circle cx="50" cy="50" r="40" fill="#bfe8ff" opacity=".3" filter="url(#gk-blur)" />
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a} 50 50)`}>
        <I d="M47 10h6v80h-6z" m="ice" w={1.6} />
        <path d="M50 22l-8-8M50 22l8-8M50 78l-8 8M50 78l8 8M50 34l-10-6M50 34l10-6M50 66l-10 6M50 66l10 6" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />
        <path d="M50 22l-8-8M50 22l8-8M50 78l-8 8M50 78l8 8M50 34l-10-6M50 34l10-6M50 66l-10 6M50 66l10 6" stroke="#e8f7ff" strokeWidth="2" strokeLinecap="round" />
      </g>
    ))}
    <I d={circ(50, 50, 10)} m="gold" w={2} />
    <Spark x={50} y={50} r={5} />
  </g>
);

const StormBolt = () => (
  <g>
    <circle cx="50" cy="48" r="38" fill="#a78bfa" opacity=".35" filter="url(#gk-blur)" />
    <I d="M24 30c-10-14 6-26 18-18 6-12 26-10 28 4 14-2 18 16 8 20H28c-6 0-8-2-4-6z" m="slate" w={2} />
    <I d="M56 34L38 60h12L40 90l26-34H54l10-22z" m="yellow" w={2.4} />
    <H d="M52 40l-8 14" w={2} />
    <Bolt x1={20} y1={60} x2={34} y2={80} seed={3} c="#e9e3ff" w={1.6} />
  </g>
);

const FlameBall = () => (
  <g>
    <Flames y={88} k={1.05} />
    <circle cx="50" cy="62" r="18" fill="url(#gkr-yellow)" stroke={INK} strokeWidth="2" />
    <Seven m="red" rim="white" k={0.36} y={62} tilt={0} />
  </g>
);

// ======================================================================================
// FLARE SEVENS
// ======================================================================================

const BurningSeven = () => (
  <g>
    <Flames y={86} k={1} o={0.9} />
    <Seven m="red" rim="gold" k={0.92} y={52} />
  </g>
);

export const FLARE = {
  flaresevens: machine("flaresevens", {
    tile: Furnace,
    plate: GoldPlate,
    glow: "#ffb02e",
    tones: { gem: "red", hat: "black", lamp: "plum", cart: "orange", pick: "gold", tnt: "blood", W: "orange" },
    art: {
      gem: BurningSeven,
      hat: () => <Bar n={1} m="black" ink="gold" />,
      lamp: Plum,
      cart: Orange,
      pick: Lemon,
      tnt: Cherry,
      W: () => <WildBurst m="red" ray="orange" />,
    },
    coin: makeCoin({ metal: "gold", emblem: FlameBall }),
    collector: [() => <Chest glow="#ff6a1a" />, "red"],
  }),

  // ======================================================================================
  // CLOVER PYRE
  // ======================================================================================

  cloverpyre: machine("cloverpyre", {
    tile: Charred,
    plate: RunePlate,
    glow: "#ff8a1e",
    tones: { dia: "gold", bl: "green", ml: "violet", gr: "plum", lm: "orange", ch: "blood", W: "violet" },
    art: {
      dia: () => <Bar n={1} m="gold" ink="black" />,
      bl: Watermelon,
      ml: Grapes,
      gr: Plum,
      lm: Orange,
      ch: Cherry,
      W: () => (
        <g>
          <Flames y={92} k={1.05} />
          <Clover m="green" y={44} k={0.9} />
        </g>
      ),
    },
    coin: makeCoin({ metal: "gold", emblem: () => <Clover m="green" /> }),
    collector: [
      () => (
        <g>
          <Flames y={92} k={1} />
          <Clover m="violet" y={44} k={0.9} />
        </g>
      ),
      "violet",
    ],
  }),

  // ======================================================================================
  // FROSTFIRE SEVENS
  // ======================================================================================

  frostfiresevens: machine("frostfiresevens", {
    tile: FrostGlass,
    plate: IcePlate,
    glow: "#7dd3fc",
    tones: { s3: "red", s2: "navy", s1: "sky", bar: "slate", bl: "gold", pl: "plum", lm: "piss", ch: "blood", W: "cyan", S: "sky" },
    art: {
      s3: () => (
        <g>
          <Sevens n={3} m="red" rim="ice" />
          <Frost y={20} w={64} />
        </g>
      ),
      s2: () => (
        <g>
          <Flames y={92} k={0.9} o={0.85} />
          <Sevens n={2} m="blue" rim="ice" />
        </g>
      ),
      s1: () => (
        <g>
          <Seven m="ice" rim="red" k={0.9} />
          <Frost y={22} w={50} />
        </g>
      ),
      bar: () => <Bar n={2} m="ice" ink="navy" />,
      bl: () => (
        <g>
          <Bell m="gold" />
          <Frost y={22} w={40} />
        </g>
      ),
      pl: () => (
        <g>
          <Plum />
          <Frost y={30} w={50} />
        </g>
      ),
      lm: Lemon,
      ch: Cherry,
      W: () => <WildBurst m="red" ray="ice" />,
      S: Snowstar,
    },
    coin: makeCoin({ metal: "steel", emblem: Snowstar, ink: "#0b3a66" }),
  }),

  // ======================================================================================
  // TRIPLE BLAZE
  // ======================================================================================

  tripleblaze: machine("tripleblaze", {
    tile: HotRod,
    plate: ({ word }) => <NeonPlate word={word} c="#ff7a1a" />,
    glow: "#ff7a1a",
    tones: { drag: "red", koi: "orange", lotus: "gold", fan: "black", knot: "gold", crk: "blood", W: "orange" },
    art: {
      drag: () => (
        <g>
          <Flames y={94} k={1.05} o={0.8} />
          <Sevens n={3} m="red" rim="steel" />
        </g>
      ),
      koi: () => <Sevens n={2} m="orange" rim="steel" />,
      lotus: () => <Seven m="yellow" rim="steel" k={0.92} />,
      fan: () => <Bar n={3} m="steel" ink="red" />,
      knot: () => <Bell m="steel" />,
      crk: Cherry,
      W: () => (
        <g>
          <Flames y={94} k={1.1} />
          <WildBurst m="red" ray="steel" />
        </g>
      ),
    },
    coin: makeCoin({ metal: "steel", emblem: FlameBall, ink: "#3a1204" }),
  }),

  // ======================================================================================
  // THUNDERCLAP SEVENS
  // ======================================================================================

  thunderclap: machine("thunderclap", {
    tile: Thunderhead,
    plate: ({ word }) => <NeonPlate word={word} c="#a78bfa" />,
    glow: "#c4b5fd",
    tones: { r7: "red", b7: "navy", bar: "violet", bl: "gold", ml: "green", pl: "plum", lm: "piss", ch: "blood", W: "violet", S: "navy" },
    art: {
      r7: () => (
        <g>
          <Zap seed={2} />
          <Seven m="red" rim="yellow" k={0.92} />
        </g>
      ),
      b7: () => (
        <g>
          <Zap seed={5} c="#fff6a8" />
          <Seven m="blue" rim="yellow" k={0.92} />
        </g>
      ),
      bar: () => <Bar n={2} m="navy" ink="yellow" />,
      bl: Bell,
      ml: Watermelon,
      pl: Plum,
      lm: Lemon,
      ch: Cherry,
      W: () => (
        <g>
          <WildBurst m="blue" ray="yellow" />
          <Zap seed={9} />
        </g>
      ),
      S: StormBolt,
    },
  }),
};

export { Clover, Chest, Snowstar };
