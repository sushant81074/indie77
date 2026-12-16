import { useArcade } from "@/features/games/arcade/shared";
import { ElementWheelGame } from "@/features/games/arcade/ElementWheel";
import { GamePage } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";

// ---- Symbols (vector orbs) ----
const ORB = {
  water: ["#7dd3fc", "#0284c7", "#0c4a6e"],
  earth: ["#86efac", "#16a34a", "#14532d"],
  fire: ["#fde68a", "#ea580c", "#7f1d1d"],
  wind: ["#e7e5e4", "#78716c", "#292524"],
  skull: ["#9ca3af", "#374151", "#0b0f19"],
};

export function Orb({ kind, size = 80 }) {
  const fills = ORB[kind] ?? ORB.wind;
  const id = `vx-orb-${kind}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={fills[0]} />
          <stop offset="0.55" stopColor={fills[1]} />
          <stop offset="1" stopColor={fills[2]} />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#${id})`} stroke="rgba(255,255,255,.55)" strokeWidth="3" />
      <ellipse cx="38" cy="26" rx="16" ry="8" fill="#fff" opacity=".28" transform="rotate(-25 38 26)" />
      {kind === "water" && (
        <>
          <path d="M18 62 C26 36 46 26 64 30 C54 34 50 42 56 50 C62 58 74 56 80 48 C82 66 66 80 48 80 C34 80 22 72 18 62 Z" fill="#e0f2fe" opacity=".92" />
          <circle cx="66" cy="62" r="5" fill="#e0f2fe" />
        </>
      )}
      {kind === "earth" && [0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx="50" cy="32" rx="9" ry="17" fill="#bbf7d0" opacity=".9" transform={`rotate(${a} 50 50)`} />)}
      {kind === "earth" && <circle cx="50" cy="50" r="8" fill="#15803d" />}
      {kind === "fire" && (
        <>
          <path d="M50 14 C60 30 72 38 72 56 C72 70 62 80 50 80 C38 80 28 70 28 56 C28 44 36 38 40 28 C42 36 46 40 50 40 C46 32 46 24 50 14 Z" fill="#fef3c7" />
          <path d="M50 46 C56 54 60 58 60 66 C60 72 56 76 50 76 C44 76 40 72 40 66 C40 60 44 56 50 46 Z" fill="#f97316" />
        </>
      )}
      {kind === "wind" && <path d="M20 40 H60 a10 10 0 1 0 -10 -10 M20 54 H72 a10 10 0 1 1 -10 10 M28 68 H50" stroke="#f5f5f4" strokeWidth="6" strokeLinecap="round" fill="none" />}
      {kind === "skull" && (
        <>
          <path d="M50 18 C32 18 22 30 22 46 C22 56 28 62 34 64 V76 H66 V64 C72 62 78 56 78 46 C78 30 68 18 50 18 Z" fill="#e5e7eb" />
          <circle cx="39" cy="46" r="8" fill="#111827" />
          <circle cx="61" cy="46" r="8" fill="#111827" />
          <path d="M46 60 L50 54 L54 60 Z" fill="#111827" />
          <path d="M40 76 V70 M50 76 V70 M60 76 V70" stroke="#111827" strokeWidth="3" />
        </>
      )}
    </svg>
  );
}

// The logo: a spinning swirl emblem and a crisp chrome wordmark, set in the header.
function VortexLogo() {
  return (
    <div className="flex select-none items-center gap-2">
      <svg viewBox="0 0 40 40" className="size-8 shrink-0 sm:size-9" aria-hidden="true">
        <defs>
          <linearGradient id="vx-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e9d5ff" />
            <stop offset="0.5" stopColor="#a855f7" />
            <stop offset="1" stopColor="#4c1d95" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="19" fill="#1a1530" stroke="url(#vx-logo)" strokeWidth="2" />
        <g className="ew-swirl" style={{ transformOrigin: "20px 20px", transformBox: "view-box", animationDuration: "6s" }}>
          <path d="M20 20 m0 -3 a3 3 0 1 1 -3 3 a6 6 0 0 1 6 -6 a9 9 0 0 1 9 9 a12 12 0 0 1 -12 12" fill="none" stroke="url(#vx-logo)" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      </svg>
      <span className="font-['Orbitron'] text-[clamp(20px,3.4vw,28px)] font-black italic leading-none tracking-tight">
        <span className="bg-gradient-to-b from-white via-slate-200 to-violet-300 bg-clip-text text-transparent [filter:drop-shadow(0_1px_0_#3b0764)]">VORTEX</span>
      </span>
    </div>
  );
}

export const VORTEX_THEME = {
  id: "vx",
  Symbol: Orb,
  Logo: VortexLogo,
  ring: { water: "#38bdf8", earth: "#4ade80", fire: "#f97316" },
  cabinet: "border-white/10 bg-[radial-gradient(90%_80%_at_50%_45%,#232733_0%,#181b23_55%,#111318_100%)]",
  backdrop: null,
  rule: "rgba(255,255,255,.07)",
  chipBg: "rgba(0,0,0,.4)",
  chipText: "rgba(255,255,255,.75)",
  muted: "rgba(255,255,255,.55)",
  band: ["#262a35", "#14171e"],
  plate: "#14171e",
  rim: "#0b0d12",
  edge: "#0b0d12",
  tick: "#4b5263",
  label: "#6b7385",
  labelOn: "#ffffff",
  core: ["#1d2130", "#0d0f14"],
  coreStroke: "#2a2f3b",
  swirl: "#a855f7",
  button: "bg-[radial-gradient(circle_at_35%_30%,#c084fc,#7e22ce_55%,#3b0764)] shadow-[0_0_30px_rgba(168,85,247,.55),inset_0_3px_0_rgba(255,255,255,.35)]",
  knob: "bg-[#2a2f3b] text-white shadow-[inset_0_2px_0_rgba(255,255,255,.1),0_6px_12px_rgba(0,0,0,.55)]",
  knobOn: "bg-purple-600 text-white shadow-[0_0_18px_rgba(168,85,247,.6)]",
  popGood: "bg-emerald-400 text-emerald-950",
  skullText: "Skull · back one step",
  windText: "Wind · no win",
  gain: () => sfx.coin(),
  bonus: {
    name: "Fire bonus",
    call: "Fire bonus!",
    title: "#fdba74",
    glow: "#f97316",
    pointer: "#fde68a",
    slices: ["#7f1d1d", "#c2410c", "#b91c1c", "#ea580c", "#991b1b"],
  },
};

// Vortex: spin to fill the Water, Earth and Fire circles; every spin is a
// bet. Wins go to the game bank (paid at Cash out); a full circle pays at once.
export default function VortexPage() {
  const game = useArcade("vortex");
  return (
    <GamePage
      wide
      game={game}
      cabinet={<ElementWheelGame game={game} theme={VORTEX_THEME} />}
      rules={
        <>
          <p>
            Fill the sectors of Fire, Earth and Water. Every spin is a bet. Fire, Earth and Water fill the next sector of their circle and add its multiplier to your
            Payout (paid when you Cash out). Wind is neutral: the bet is lost, but the circles and your Payout stay as they are. Skull moves every circle back one step and takes
            those sectors&apos; multipliers off your Payout.
          </p>
          <p>
            Fill all the Water sectors for x7.5 and all the Earth sectors for x21, paid straight to your balance (the circle then steps back one). Fill all the Fire
            sectors to open the bonus: x100, x200, x300, x400 or x500 at once, and Fire resets to 0.
          </p>
        </>
      }
      describe={(row) => `${row.steps} spins · bank ${(row.result?.bank ?? 0).toFixed(1)}x`}
    />
  );
}
