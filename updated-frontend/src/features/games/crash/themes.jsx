import { AviatorX2Waiting } from "@/features/games/crash/AviatorX2Waiting";

// How each crash game looks: its stage artwork, colours and the words for
// a crash. Every game runs the same engine. Optional: `wordmark`, `multiplierColor` (instead
// of the colour climbing with the multiplier), `multiplierFont`, `engineSound` (a loop in
// sfx.js) and `Waiting` (the theme's own screen between flights).
export const CRASH_THEMES = {
  aviatorx2: {
    name: "Aviator X2.0",
    stage: "space",
    wordmark: (
      <span className="flex items-center gap-1.5 leading-none">
        <svg viewBox="0 0 34 20" className="h-5 w-8 sm:h-6 sm:w-10" aria-hidden="true">
          <path d="M1 18 Q16 17 26 8" fill="none" stroke="#ff2b1c" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M33 6.5 C31 4 27 3.5 24 4.5 L15 5 L12 1.5 L9.5 1.5 L10.5 6 C9 7 9 8.5 10.5 9.5 L24 10 C28 10 31.5 9 33 6.5 Z" fill="#ff2b1c" stroke="#ffd6cf" strokeWidth="0.8" strokeLinejoin="round" />
        </svg>
        <span className="text-lg font-black italic tracking-tight sm:text-2xl">
          <span className="text-white">AVIATOR</span> <span className="text-[#ff2b1c] [text-shadow:0_0_14px_rgba(255,43,28,.6)]">X2.0</span>
        </span>
      </span>
    ),
    crashed: "FLEW AWAY!",
    accent: "#ff2b1c",
    multiplierColor: "#ffffff",
    multiplierFont: "font-sans tracking-tight",
    engineSound: "propeller",
    Waiting: AviatorX2Waiting,
    background: "linear-gradient(180deg, #0b1526 0%, #060b16 55%, #020306 100%)",
  },
  jetx: {
    name: "JetX",
    stage: "jet",
    crashed: "EXPLODED",
    accent: "#facc15",
    background: "radial-gradient(120% 90% at 70% 10%, #1b2a6b 0%, #0b1033 55%, #05071c 100%)",
  },
  footballx: {
    name: "Football X",
    stage: "ball",
    crashed: "OUT OF PLAY",
    accent: "#4ade80",
    background: "linear-gradient(180deg, #0c2a4a 0%, #11406b 45%, #155a2c 46%, #0d3d1d 100%)",
  },
  aviatorx: {
    name: "AviatorX",
    stage: "biplane",
    crashed: "FLEW AWAY",
    accent: "#fb923c",
    background: "linear-gradient(180deg, #f6b26b 0%, #e98b4f 45%, #8c4a2f 72%, #3a2420 100%)",
  },
  blastoff: {
    name: "Blast Off",
    stage: "rocket",
    crashed: "BLASTED",
    accent: "#a78bfa",
    background: "radial-gradient(90% 80% at 50% 100%, #3b1d7a 0%, #1a1145 50%, #0a0820 100%)",
  },
  crashroyale: {
    name: "Crash Royale",
    stage: "curve",
    crashed: "CRASHED",
    accent: "#60a5fa",
    background: "linear-gradient(180deg, #221d3d 0%, #18142e 100%)",
  },
  rider: {
    name: "Rider",
    stage: "bike",
    crashed: "WIPED OUT",
    accent: "#f472b6",
    background: "linear-gradient(180deg, #0b0326 0%, #3b0a5c 50%, #14022b 100%)",
  },
  cricketx: {
    name: "Cricket X",
    stage: "cricket",
    crashed: "CAUGHT!",
    accent: "#fb923c",
    background: "linear-gradient(180deg, #0f1d3d 0%, #3d3f7a 45%, #166534 60%, #22a24a 100%)",
  },
  balloonx: {
    name: "Balloon X",
    stage: "balloon",
    crashed: "POPPED!",
    accent: "#f43f5e",
    background: "linear-gradient(180deg, #38bdf8 0%, #7dd3fc 60%, #e0f2fe 100%)",
  },
  sugardaddy: {
    name: "Sugar Daddy",
    stage: "sugar",
    wordmark: (
      <span className="flex items-center gap-1.5 leading-none">
        <svg viewBox="0 0 24 24" className="size-6 sm:size-7" aria-hidden="true">
          <path d="M5 9 L12 3 L19 9 L12 21 Z" fill="#f9a8d4" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M5 9 H19 M9 9 L12 21 L15 9 M9 9 L12 3 L15 9" stroke="#fff" strokeOpacity=".7" strokeWidth=".9" fill="none" />
        </svg>
        <span className="font-['Lilita_One'] text-xl tracking-wide sm:text-3xl">
          <span className="bg-gradient-to-b from-[#ffe3f1] via-[#ff7ac0] to-[#d61f7d] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#4a0526)]">SUGAR</span>{" "}
          <span className="bg-gradient-to-b from-[#fff6c2] via-[#fbbf24] to-[#b45309] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#4a2605)]">DADDY</span>
        </span>
      </span>
    ),
    crashed: "BUSTED",
    accent: "#f472b6",
    background: "linear-gradient(180deg, #1a0633 0%, #6b1a6e 45%, #ef5f8f 75%, #2a0b3f 100%)",
  },
  crimeempire: {
    name: "Crime Empire",
    stage: "crime",
    wordmark: (
      <span className="font-['Lilita_One'] text-xl leading-none tracking-wide sm:text-3xl">
        <span className="bg-gradient-to-b from-white to-slate-400 bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#000)]">CRIME</span>{" "}
        <span className="bg-gradient-to-b from-[#fde68a] to-[#ca8a04] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#422006)]">EMPIRE</span>
      </span>
    ),
    crashed: "ESCAPED!",
    accent: "#ef4444",
    background: "linear-gradient(180deg, #05060f 0%, #14112e 60%, #241640 100%)",
  },
  astronaut: {
    name: "Astronaut",
    stage: "astro",
    wordmark: <span className="bg-gradient-to-b from-white to-cyan-300 bg-clip-text font-['Orbitron'] text-lg font-black leading-none tracking-[0.18em] text-transparent sm:text-2xl">ASTRONAUT</span>,
    crashed: "LOST IN SPACE",
    accent: "#67e8f9",
    background: "linear-gradient(180deg, #020617 0%, #0c1445 100%)",
  },
  trainrush: {
    name: "Train Rush",
    stage: "train",
    wordmark: (
      <span className="font-['Lilita_One'] text-xl leading-none tracking-wide sm:text-3xl">
        <span className="text-white [text-shadow:0_2px_0_#7f1d1d]">TRAIN</span> <span className="text-[#fde047] [text-shadow:0_2px_0_#7c2d12]">RUSH</span>
      </span>
    ),
    crashed: "DERAILED",
    accent: "#f97316",
    background: "linear-gradient(180deg, #38bdf8 0%, #bae6fd 60%, #fef3c7 100%)",
  },
  tropicana: {
    name: "Tropicana",
    stage: "tropic",
    wordmark: <span className="bg-gradient-to-b from-[#fef08a] via-[#fb923c] to-[#ec4899] bg-clip-text font-['Lilita_One'] text-xl leading-none tracking-wide text-transparent [filter:drop-shadow(0_2px_0_#155e75)] sm:text-3xl">TROPICANA</span>,
    crashed: "FELL OFF",
    accent: "#22d3ee",
    background: "linear-gradient(180deg, #0ea5e9 0%, #7dd3fc 55%, #0e7490 100%)",
  },
  airjet: {
    name: "Air Jet",
    stage: "airjet",
    wordmark: (
      <span className="font-['Orbitron'] text-lg font-black italic leading-none tracking-wider sm:text-2xl">
        <span className="text-white">AIR</span> <span className="text-sky-300">JET</span>
      </span>
    ),
    crashed: "FLEW AWAY",
    accent: "#60a5fa",
    background: "linear-gradient(180deg, #1e3a8a 0%, #2563eb 45%, #93c5fd 100%)",
  },
  aero: {
    name: "Aero",
    stage: "aero",
    wordmark: <span className="bg-gradient-to-b from-white to-pink-300 bg-clip-text font-['Lilita_One'] text-2xl leading-none tracking-[0.2em] text-transparent [filter:drop-shadow(0_2px_0_#701a75)] sm:text-3xl">AERO</span>,
    crashed: "ROUND IS OVER",
    accent: "#f472b6",
    background: "linear-gradient(180deg, #7c3aed 0%, #db2777 50%, #fb923c 100%)",
  },
  rocketqueen: {
    name: "Rocket Queen",
    stage: "queen",
    wordmark: (
      <span className="flex items-center gap-1 leading-none">
        <svg viewBox="0 0 24 20" className="h-5 w-6 sm:h-6 sm:w-7" aria-hidden="true">
          <path d="M2 18 L3 6 L8 11 L12 2 L16 11 L21 6 L22 18 Z" fill="#fbbf24" stroke="#fff" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="12" cy="13" r="2" fill="#ec4899" />
        </svg>
        <span className="font-['Lilita_One'] text-xl tracking-wide sm:text-3xl">
          <span className="bg-gradient-to-b from-[#ffe3f1] via-[#ff6fb5] to-[#be185d] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#4a0526)]">ROCKET</span>{" "}
          <span className="bg-gradient-to-b from-[#fff6c2] via-[#fbbf24] to-[#b45309] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#4a2605)]">QUEEN</span>
        </span>
      </span>
    ),
    crashed: "FLEW AWAY",
    accent: "#f472b6",
    background: "linear-gradient(180deg, #12021f 0%, #4a0e5c 45%, #be185d 80%, #f97316 100%)",
  },
  planecrash: {
    name: "Plane Crash",
    stage: "planecrash",
    wordmark: (
      <span className="flex items-center gap-1.5 leading-none">
        <svg viewBox="0 0 32 20" className="h-5 w-8 sm:h-6 sm:w-9" aria-hidden="true">
          <path d="M2 18 Q14 17 22 8" fill="none" stroke="#ff9933" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M31 4.5 L21 6 L15 3 L13.5 3.5 L17 7.5 L12 9 L10 7.5 L8.5 8 L10.5 11 L21 9 Z" fill="#ffe2b8" stroke="#ff8a1f" strokeWidth="0.8" strokeLinejoin="round" />
        </svg>
        <span className="font-['Orbitron'] text-lg font-black italic tracking-wider sm:text-2xl">
          <span className="text-white">PLANE</span> <span className="text-[#ff9933] [text-shadow:0_0_14px_rgba(255,153,51,.7)]">CRASH</span>
        </span>
      </span>
    ),
    crashed: "FLEW AWAY",
    accent: "#ff9933",
    background: "linear-gradient(180deg, #050818 0%, #0f1742 55%, #24183e 100%)",
  },
  // Two lines, Back and Lay (MarketRushGame.jsx).
  marketrush: {
    name: "Market Rush",
    stage: "lines",
    wordmark: (
      <span className="flex items-center gap-1.5 leading-none">
        <svg viewBox="0 0 28 20" className="h-5 w-7 sm:h-6 sm:w-8" aria-hidden="true">
          <path d="M2 17 10 10l5 4L25 3" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 2h8v8" fill="none" stroke="#34d399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="font-['Orbitron'] text-lg font-black italic tracking-wider sm:text-2xl">
          <span className="text-white">MARKET</span> <span className="text-emerald-300 [text-shadow:0_0_14px_rgba(52,211,153,.8)]">RUSH</span>
        </span>
      </span>
    ),
    crashed: "MARKET CRASHED",
    accent: "#34d399",
    background: "linear-gradient(180deg, #022c22 0%, #03201c 60%, #010b0a 100%)",
  },
  aviator5x: {
    name: "5X Aviator",
    stage: "plane",
    crashed: "FLEW AWAY",
    accent: "#f43f5e",
    background: "radial-gradient(70% 70% at 50% 45%, #4c1d95 0%, #1e1035 55%, #0b0714 100%)",
  },
};
