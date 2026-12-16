import { useFlash } from "@/features/games/art/kit";
import { voice } from "@/features/games/art/voice";
import { CupStage, useCupPhase } from "@/features/games/tables/cup-kit";
import { Die, useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { BetSpot, RoundShell } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];

// Big Small: three dice under the lid each round. Small wins on 3-10, Big
// on 11-18.
export default function BigSmallPage() {
  const [result, showResult] = useFlash(2400);
  const v = useRoundView("bigsmall", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const bets = useChipBets(v, CHIPS);
  const cup = useCupPhase(v, { onShow: (r) => voice.call(`${r.total}, ${r.winner === "big" ? "Big" : "Small"}`) });
  const shown = cup.shown;
  const status = v.open ? "Place your bets" : cup.phase === "shake" ? "Shaking…" : shown ? `Total ${shown.total} · ${shown.winner === "big" ? "BIG" : "SMALL"}` : "Next round soon";

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(110%_80%_at_50%_10%,#7f1d1d_0%,#3f0a0a_55%,#140303_100%)]"
      title={
        <span className="font-['Lilita_One'] text-[clamp(22px,4.6vw,32px)] leading-none [text-shadow:0_2px_0_#000]">
          <span className="text-amber-300">BIG</span> <span className="text-white/70">·</span> <span className="text-sky-300">SMALL</span>
        </span>
      }
      history={v.t.history.slice(0, 24).map((h, i) => (
        <span key={h.round_no} className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black", h.winner === "big" ? "bg-amber-400 text-amber-950" : "bg-sky-400 text-sky-950", i === 0 && "ring-2 ring-white")}>
          {h.winner === "big" ? "B" : "S"}
        </span>
      ))}
      stage={
        <div className="relative py-3">
          <CupStage phase={cup.phase} lid={["#fcd34d", "#b45309", "#78350f"]}>
            {cup.res?.dice.map((d, i) => (
              <Die key={i} value={d} className={cn("size-[clamp(44px,10vw,64px)] drop-shadow-[0_8px_8px_rgba(0,0,0,.5)]", cup.phase === "show" && "ga-drop-in")} style={{ transform: `rotate(${(i - 1) * 14}deg)`, animationDelay: `${i * 90}ms` }} />
            ))}
          </CupStage>
          {shown && (
            <span className={cn("ga-pop-in absolute right-3 top-3 rounded-2xl px-3 py-1 font-['Lilita_One'] text-2xl", shown.winner === "big" ? "bg-amber-400 text-amber-950" : "bg-sky-400 text-sky-950")}>
              {shown.total}
            </span>
          )}
        </div>
      }
      rules={
        <p>
          Three dice are shaken under the lid each round. Bet before the countdown ends: SMALL wins when the total is 3 to 10, BIG when it is 11 to 18. Each pays x
          {(v.odds.big ?? 0).toFixed(2)}. You can bet on both, and as many times as you like while the timer runs.
        </p>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {[
          ["small", "SMALL 3-10", "from-sky-400 to-blue-700"],
          ["big", "BIG 11-18", "from-amber-300 to-orange-600"],
        ].map(([k, label, tone]) => (
          <BetSpot key={k} label={label} odds={v.odds[k]} tone={cn(tone, "min-h-[84px] text-lg")} mine={v.myOn(k)} stake={v.t.stakes[k]} disabled={!v.open || !v.t.config?.enabled} won={shown?.winner === k} dim={shown && shown.winner !== k} onClick={() => bets.place(k)} />
        ))}
      </div>
    </RoundShell>
  );
}
