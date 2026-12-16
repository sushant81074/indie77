import { useArcade } from "@/features/games/arcade/shared";
import { ElementWheelGame } from "@/features/games/arcade/ElementWheel";
import { GamePage } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";

// ---- Gems: emerald (green circle), topaz (orange), amethyst (purple),
// the onyx dark gem (no win) and the stone (every circle back one). ----
const GEM = {
  water: { light: "#bbf7d0", mid: "#22c55e", dark: "#14532d", cut: "emerald" },
  earth: { light: "#fed7aa", mid: "#f97316", dark: "#7c2d12", cut: "round" },
  fire: { light: "#f5d0fe", mid: "#a855f7", dark: "#3b0764", cut: "diamond" },
  wind: { light: "#6b7280", mid: "#1f2937", dark: "#030712", cut: "diamond" },
};

const ring8 = (r, rot = 0) => Array.from({ length: 8 }, (_, i) => [50 + r * Math.cos(((i * 45 + rot) * Math.PI) / 180), 50 + r * Math.sin(((i * 45 + rot) * Math.PI) / 180)]);
const pts = (list) => list.map((p) => p.join(",")).join(" ");

function Sparkle({ x, y, s = 1 }) {
  return <path d={`M${x} ${y - 7 * s} L${x + 1.6 * s} ${y - 1.6 * s} L${x + 7 * s} ${y} L${x + 1.6 * s} ${y + 1.6 * s} L${x} ${y + 7 * s} L${x - 1.6 * s} ${y + 1.6 * s} L${x - 7 * s} ${y} L${x - 1.6 * s} ${y - 1.6 * s} Z`} fill="#fff" opacity=".95" />;
}

export function Gem({ kind, size = 80 }) {
  if (kind === "skull") {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id="tw-stone" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d6d3d1" />
            <stop offset="0.5" stopColor="#78716c" />
            <stop offset="1" stopColor="#292524" />
          </linearGradient>
        </defs>
        <ellipse cx="50" cy="86" rx="30" ry="6" fill="#000" opacity=".3" />
        <polygon points="16,62 22,36 46,20 72,26 86,48 80,72 56,84 28,80" fill="url(#tw-stone)" stroke="#1c1917" strokeWidth="2" />
        <polygon points="22,36 46,20 52,40 30,50" fill="#fff" opacity=".18" />
        <path d="M46 34 L54 50 L48 62 M54 50 L68 56" stroke="#1c1917" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="66" cy="38" r="3" fill="#44403c" />
        <circle cx="32" cy="66" r="2.5" fill="#44403c" />
      </svg>
    );
  }
  const g = GEM[kind] ?? GEM.wind;
  const id = `tw-${kind}`;
  const shades = [g.light, g.mid, g.dark];
  let body;
  if (g.cut === "emerald") {
    const outer = [
      [30, 8],
      [70, 8],
      [88, 26],
      [88, 74],
      [70, 92],
      [30, 92],
      [12, 74],
      [12, 26],
    ];
    const inner = [
      [38, 24],
      [62, 24],
      [72, 34],
      [72, 66],
      [62, 76],
      [38, 76],
      [28, 66],
      [28, 34],
    ];
    body = (
      <>
        {outer.map((p, i) => (
          <polygon key={i} points={pts([p, outer[(i + 1) % 8], inner[(i + 1) % 8], inner[i]])} fill={shades[[0, 1, 2, 2, 1, 2, 1, 0][i]]} />
        ))}
        <polygon points={pts(inner)} fill={`url(#${id})`} />
        <polygon points={pts(outer)} fill="none" stroke={g.dark} strokeWidth="2.5" />
        <path d="M38 24 L46 76 M54 24 L62 76" stroke="#fff" strokeOpacity=".25" strokeWidth="2" />
      </>
    );
  } else if (g.cut === "round") {
    const outer = ring8(44, 22.5);
    const inner = ring8(24, 22.5);
    body = (
      <>
        <circle cx="50" cy="50" r="45" fill={g.dark} />
        {outer.map((p, i) => (
          <polygon key={i} points={pts([p, outer[(i + 1) % 8], inner[(i + 1) % 8], inner[i]])} fill={shades[[0, 0, 1, 2, 2, 1, 1, 0][i]]} />
        ))}
        <polygon points={pts(inner)} fill={`url(#${id})`} />
        {inner.map((p, i) => (
          <line key={i} x1="50" y1="50" x2={p[0]} y2={p[1]} stroke="#fff" strokeOpacity=".18" strokeWidth="1.2" />
        ))}
        <circle cx="50" cy="50" r="45" fill="none" stroke={g.dark} strokeWidth="2.5" />
      </>
    );
  } else {
    body = (
      <>
        <polygon points="12,36 28,14 72,14 88,36" fill={g.mid} />
        <polygon points="28,14 40,36 12,36" fill={g.light} />
        <polygon points="72,14 88,36 60,36" fill={g.dark} />
        <polygon points="28,14 72,14 60,36 40,36" fill={`url(#${id})`} />
        <polygon points="12,36 40,36 50,92" fill={g.mid} />
        <polygon points="40,36 60,36 50,92" fill={g.light} />
        <polygon points="60,36 88,36 50,92" fill={g.dark} />
        <polygon points="12,36 28,14 72,14 88,36 50,92" fill="none" stroke={g.dark} strokeWidth="2.5" strokeLinejoin="round" />
        <line x1="12" y1="36" x2="88" y2="36" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      </>
    );
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.light} />
          <stop offset="0.6" stopColor={g.mid} />
          <stop offset="1" stopColor={g.dark} />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="94" rx="26" ry="4" fill="#000" opacity=".25" />
      {body}
      {kind !== "wind" && <Sparkle x={34} y={30} s={1.1} />}
      {kind !== "wind" && <Sparkle x={66} y={62} s={0.6} />}
      {kind === "wind" && <Sparkle x={36} y={26} s={0.5} />}
    </svg>
  );
}

function TwistLogo() {
  return (
    <div className="flex select-none items-center gap-2">
      <Gem kind="fire" size={30} />
      <span className="font-['Cinzel'] text-[clamp(20px,3.4vw,28px)] font-black leading-none tracking-[0.12em]">
        <span className="bg-gradient-to-b from-[#fff4c4] via-[#f2c55c] to-[#a8741a] bg-clip-text text-transparent [filter:drop-shadow(0_1px_0_#3b2405)]">TWIST</span>
      </span>
    </div>
  );
}

const TWIST_THEME = {
  id: "tw",
  Symbol: Gem,
  Logo: TwistLogo,
  ring: { water: "#22c55e", earth: "#f97316", fire: "#a855f7" },
  cabinet: "border-[#c9a24a]/40 bg-[radial-gradient(90%_85%_at_50%_40%,#3a2468_0%,#211443_50%,#110a26_100%)]",
  backdrop: (
    <div
      className="pointer-events-none absolute inset-0 opacity-[.07]"
      style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #f6d77a 1px, transparent 1.5px)", backgroundSize: "18px 18px" }}
    />
  ),
  rule: "rgba(201,162,74,.25)",
  chipBg: "rgba(10,5,25,.55)",
  chipText: "#e9d9a6",
  muted: "#bfae80",
  band: ["#2c1c55", "#170d30"],
  plate: "#120a28",
  rim: "#c9a24a",
  edge: "#c9a24a",
  tick: "#7c6230",
  label: "#9d8fc7",
  labelOn: "#ffffff",
  core: ["#2e1d5c", "#0d071f"],
  coreStroke: "#d4a94e",
  swirl: "#f2c55c",
  button: "bg-[radial-gradient(circle_at_35%_30%,#fff1b8,#e0a52e_50%,#7a4a0b)] shadow-[0_0_30px_rgba(242,197,92,.5),inset_0_3px_0_rgba(255,255,255,.5)]",
  knob: "bg-[#24173f] text-[#f2d68a] ring-1 ring-[#c9a24a]/50 shadow-[0_6px_12px_rgba(0,0,0,.55)]",
  knobOn: "bg-[#c9a24a] text-[#2a1a05] shadow-[0_0_18px_rgba(242,197,92,.6)]",
  popGood: "bg-[#f2c55c] text-[#2a1a05]",
  skullText: "Stone · back one step",
  windText: "Dark gem · no win",
  gain: () => sfx.gem(),
  bonus: {
    name: "Purple bonus",
    call: "Bonus round!",
    title: "#e9d5ff",
    glow: "#a855f7",
    pointer: "#f2c55c",
    slices: ["#3b0764", "#6b21a8", "#4c1d95", "#7e22ce", "#581c87"],
  },
};

// Twist: Vortex's game in a jewel box. Fill the green, orange and purple
// circles; the dark gem is a miss and the stone steps every circle back.
export default function TwistPage() {
  const game = useArcade("twist");
  return (
    <GamePage
      wide
      game={game}
      cabinet={<ElementWheelGame game={game} theme={TWIST_THEME} />}
      rules={
        <>
          <p>
            Every spin is a bet. A green, orange or purple gem fills the next section of its circle and adds that multiplier to your Payout, paid when you Cash out.
            The dark gem wins nothing, but the gems and your Payout stay as they are; the stone rolls every circle back one step and takes those
            sectors&apos; multipliers off your Payout.
          </p>
          <p>
            Fill all the green sections for x7.5 and all the orange sections for x21, paid at once (the circle then rolls back to its second-last section). Fill all
            the purple sections to start the bonus game: x100, x200, x300, x400 or x500, each equally likely, paid at once; the purple circle then resets to 0.
          </p>
        </>
      }
      describe={(row) => `${row.steps} spins · bank ${(row.result?.bank ?? 0).toFixed(1)}x`}
    />
  );
}
