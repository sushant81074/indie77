import { useMemo } from "react";

import { useFlash } from "@/features/games/art/kit";
import { voice } from "@/features/games/art/voice";
import { useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { BetSpot, RoundShell, SegmentWheel, useWheelSpin } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const COLOURS = {
  blue: { name: "Blue", fill: ["#60a5fa", "#1e3a8a"], tone: "from-sky-400 to-blue-700", dot: "bg-blue-500" },
  red: { name: "Red", fill: ["#f87171", "#7f1d1d"], tone: "from-rose-400 to-red-700", dot: "bg-red-500" },
  green: { name: "Green", fill: ["#4ade80", "#14532d"], tone: "from-emerald-400 to-green-700", dot: "bg-green-500" },
  yellow: { name: "Yellow", fill: ["#fde047", "#a16207"], tone: "from-amber-200 to-amber-500 !text-amber-950", dot: "bg-yellow-400" },
};

// Color Spin: a shared round on a wheel of 54 segments (26 blue, 17 red,
// 10 green, 1 yellow). Bet on a colour before the countdown ends.
export default function ColorSpinPage() {
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("colorspin", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const bets = useChipBets(v, CHIPS);
  const order = useMemo(() => v.t.config?.info?.order ?? [], [v.t.config]);
  const spin = useWheelSpin(v, { count: Math.max(1, order.length), indexOf: (r) => r.segment, onLand: (r) => voice.call(`${COLOURS[r.colour].name}!`) });
  const segments = useMemo(
    () =>
      order.map((c) => ({
        fill: COLOURS[c].fill,
        content: c === "yellow" ? <path d="M0 -14 L4 -4 L15 -4 L6 3 L9 14 L0 7 L-9 14 L-6 3 L-15 -4 L-4 -4 Z" fill="#fff7d6" stroke="#a16207" /> : <circle r="4" fill="#fff" opacity=".7" />,
      })),
    [order],
  );
  const landed = spin.landed ? v.round?.result?.colour : null;
  const status = v.open ? "Place your bets" : spin.spinning ? "No more bets" : landed ? `${COLOURS[landed].name} wins` : "Next round soon";

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(110%_80%_at_50%_10%,#3b1d6e_0%,#1e0f3d_55%,#0b0618_100%)]"
      title={<span className="font-['Lilita_One'] text-[clamp(20px,4.4vw,30px)] leading-none text-white [text-shadow:0_2px_0_#000]">COLOR <span className="bg-gradient-to-r from-sky-400 via-rose-400 to-amber-300 bg-clip-text text-transparent">SPIN</span></span>}
      history={v.t.history.slice(0, 24).map((h, i) => <span key={h.round_no} className={cn("size-5 shrink-0 rounded-full border border-white/40", COLOURS[h.winner]?.dot, i === 0 && "ring-2 ring-white")} />)}
      stage={
        <div className="mx-auto w-[min(88%,420px,46dvh)] py-4">
          {segments.length > 0 && <SegmentWheel id="cs" segments={segments} pos={spin.pos} speed={spin.speed} highlight={spin.landed ? spin.index : null} labelRadius={0.86} hub={<span className="font-['Lilita_One'] text-sm text-amber-950">SPIN</span>} />}
        </div>
      }
      rules={
        <p>
          Pick a colour and bet before the countdown ends. The wheel has 54 segments: 26 blue, 17 red, 10 green and 1 yellow, and stops on one at random. Each colour
          pays by how rare it is (shown on its button): blue x{(v.odds.blue ?? 0).toFixed(2)}, red x{(v.odds.red ?? 0).toFixed(2)}, green x{(v.odds.green ?? 0).toFixed(2)}, yellow x
          {(v.odds.yellow ?? 0).toFixed(2)}.
        </p>
      }
    >
      <div className="grid grid-cols-4 gap-2">
        {["blue", "red", "green", "yellow"].map((c) => (
          <BetSpot key={c} label={COLOURS[c].name} odds={v.odds[c]} tone={COLOURS[c].tone} mine={v.myOn(c)} stake={v.t.stakes[c]} disabled={!v.open || !v.t.config?.enabled} won={landed === c} dim={landed && landed !== c} onClick={() => bets.place(c)} />
        ))}
      </div>
    </RoundShell>
  );
}
