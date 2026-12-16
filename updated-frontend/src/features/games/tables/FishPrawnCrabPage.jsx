import { useFlash } from "@/features/games/art/kit";
import { voice } from "@/features/games/art/voice";
import { CupStage, useCupPhase } from "@/features/games/tables/cup-kit";
import { useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { BetSpot, RoundShell } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const SYMBOLS = ["fish", "prawn", "crab", "rooster", "gourd", "tiger"];
const NAMES = { fish: "Fish", prawn: "Prawn", crab: "Crab", rooster: "Rooster", gourd: "Gourd", tiger: "Tiger" };
const PAIRS = SYMBOLS.flatMap((a, i) => SYMBOLS.slice(i + 1).map((b) => [a, b]));
const TONES = {
  fish: "from-sky-400 to-sky-700",
  prawn: "from-orange-300 to-orange-600",
  crab: "from-rose-400 to-red-700",
  rooster: "from-amber-300 to-amber-600",
  gourd: "from-lime-400 to-green-700",
  tiger: "from-yellow-400 to-orange-700",
};

/** The six symbols, drawn in a -20..20 box. */
export function Icon({ kind }) {
  switch (kind) {
    case "fish":
      return (
        <g>
          <path d="M-15 0 Q-4 -12 10 -2 L17 -9 L15 0 L17 9 L10 2 Q-4 12 -15 0 Z" fill="#38bdf8" stroke="#075985" strokeWidth="1.5" />
          <circle cx="-8" cy="-2" r="2" fill="#0f172a" />
          <path d="M-2 -6 Q1 0 -2 6" stroke="#075985" fill="none" />
        </g>
      );
    case "prawn":
      return (
        <g>
          <path d="M12 -10 Q-12 -14 -14 4 Q-12 14 2 12 Q-6 8 -6 2 Q-4 -6 12 -4 Z" fill="#fb923c" stroke="#9a3412" strokeWidth="1.5" />
          {[-8, -3, 2].map((x) => (
            <path key={x} d={`M${x} -8 Q${x + 2} 0 ${x - 1} 8`} stroke="#9a3412" fill="none" />
          ))}
          <path d="M12 -8 L18 -16 M12 -6 L19 -11" stroke="#9a3412" />
          <circle cx="9" cy="-7" r="1.5" fill="#111827" />
        </g>
      );
    case "crab":
      return (
        <g>
          <ellipse cx="0" cy="3" rx="11" ry="8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
          <path d="M-11 -2 Q-18 -8 -14 -14 L-10 -9 M11 -2 Q18 -8 14 -14 L10 -9" stroke="#7f1d1d" strokeWidth="2.5" fill="none" />
          <circle cx="-14" cy="-14" r="3.5" fill="#ef4444" stroke="#7f1d1d" />
          <circle cx="14" cy="-14" r="3.5" fill="#ef4444" stroke="#7f1d1d" />
          {[-1, 1].map((s) => (
            <path key={s} d={`M${s * 9} 6 L${s * 16} 10 M${s * 8} 9 L${s * 14} 14`} stroke="#7f1d1d" strokeWidth="1.8" />
          ))}
          <circle cx="-3" cy="-3" r="1.6" fill="#111827" />
          <circle cx="3" cy="-3" r="1.6" fill="#111827" />
        </g>
      );
    case "rooster":
      return (
        <g>
          <path d="M-4 14 L-6 18 M4 14 L6 18" stroke="#b45309" strokeWidth="2" />
          <path d="M-12 -2 Q-18 -14 -8 -10 Q-2 -12 2 -4 Q12 -6 12 4 Q10 14 -2 14 Q-14 12 -12 -2 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.5" />
          <path d="M-12 -4 Q-20 -2 -16 8" stroke="#16a34a" strokeWidth="3" fill="none" />
          <path d="M2 -6 Q4 -14 8 -10 Q10 -16 12 -9 Z" fill="#dc2626" />
          <path d="M8 -2 L14 0 L8 2 Z" fill="#f59e0b" />
          <circle cx="5" cy="-3" r="1.4" fill="#111827" />
        </g>
      );
    case "gourd":
      return (
        <g>
          <circle cx="0" cy="7" r="10" fill="#84cc16" stroke="#3f6212" strokeWidth="1.5" />
          <circle cx="0" cy="-6" r="6.5" fill="#a3e635" stroke="#3f6212" strokeWidth="1.5" />
          <path d="M0 -12 L0 -17 M0 -15 Q6 -18 7 -13" stroke="#3f6212" strokeWidth="2" fill="none" />
          <path d="M-5 4 Q-4 10 0 14" stroke="#ecfccb" strokeOpacity=".6" strokeWidth="2" fill="none" />
        </g>
      );
    default:
      return (
        <g>
          <circle r="14" fill="#f59e0b" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="-10" cy="-11" r="4" fill="#f59e0b" stroke="#78350f" />
          <circle cx="10" cy="-11" r="4" fill="#f59e0b" stroke="#78350f" />
          {[-1, 1].map((s) => (
            <path key={s} d={`M${s * 14} -3 L${s * 7} -1 M${s * 14} 3 L${s * 7} 3 M${s * 4} -13 L${s * 3} -7`} stroke="#111827" strokeWidth="2" />
          ))}
          <ellipse cx="0" cy="6" rx="6" ry="4.5" fill="#fef3c7" />
          <path d="M-2 3 L2 3 L0 5 Z" fill="#111827" />
          <circle cx="-5" cy="-3" r="1.8" fill="#111827" />
          <circle cx="5" cy="-3" r="1.8" fill="#111827" />
        </g>
      );
  }
}

function SymbolDie({ kind, className, style }) {
  return (
    <svg viewBox="-24 -24 48 48" className={className} style={style} aria-hidden="true">
      <rect x="-22" y="-22" width="44" height="44" rx="10" fill="#fffbeb" stroke="#a8a29e" strokeWidth="2" />
      <rect x="-19" y="-20" width="38" height="8" rx="4" fill="#fff" opacity=".7" />
      <Icon kind={kind} />
    </svg>
  );
}

// Fish Prawn Crab: three symbol dice under the lid each round. Back one
// symbol (pays more the more dice show it) or two (both must show).
export default function FishPrawnCrabPage() {
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("fishprawncrab", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const bets = useChipBets(v, CHIPS);
  const cup = useCupPhase(v, { onShow: (r) => voice.call(r.dice.map((d) => NAMES[d]).join(", ")) });
  const shown = cup.shown;
  const count = (s) => (shown ? shown.dice.filter((d) => d === s).length : 0);
  const single = v.odds["s-fish"] ?? 0;
  const status = v.open ? "Place your bets" : cup.phase === "shake" ? "Shaking…" : shown ? shown.dice.map((d) => NAMES[d]).join(" · ") : "Next round soon";

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(110%_80%_at_50%_10%,#0e7490_0%,#164e63_50%,#082f49_100%)]"
      title={
        <span className="font-['Lilita_One'] text-[clamp(17px,4vw,28px)] leading-none text-white [text-shadow:0_2px_0_#082f49]">
          FISH <span className="text-orange-300">PRAWN</span> <span className="text-rose-300">CRAB</span>
        </span>
      }
      history={v.t.history.slice(0, 10).map((h, i) => (
        <span key={h.round_no} className={cn("flex shrink-0 gap-0.5 rounded-md bg-black/30 px-1 py-0.5", i === 0 && "ring-2 ring-white")}>
          {(h.winner ?? "").split("-").map((d, k) => (
            <svg key={k} viewBox="-20 -20 40 40" className="size-4" aria-hidden="true">
              <Icon kind={d} />
            </svg>
          ))}
        </span>
      ))}
      stage={
        <div className="py-3">
          <CupStage phase={cup.phase} lid={["#fda4af", "#be123c", "#881337"]} plate="#fef3c7">
            {cup.res?.dice.map((d, i) => (
              <SymbolDie key={i} kind={d} className={cn("size-[clamp(48px,11vw,70px)] drop-shadow-[0_8px_8px_rgba(0,0,0,.5)]", cup.phase === "show" && "ga-drop-in")} style={{ transform: `rotate(${(i - 1) * 12}deg)`, animationDelay: `${i * 90}ms` }} />
            ))}
          </CupStage>
        </div>
      }
      rules={
        <p>
          Three dice with six symbols (fish, prawn, crab, rooster, gourd, tiger) are shaken under the lid. Back a symbol: it wins when any die shows it, paying x
          {single.toFixed(2)} for one die, x{(single * 1.5).toFixed(2)} for two and x{(single * 2).toFixed(2)} for all three. Or back two symbols: both must show (x
          {(v.odds["p-fish-prawn"] ?? 0).toFixed(2)}). Bet on as many areas as you like before the countdown ends.
        </p>
      }
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {SYMBOLS.map((s) => {
          const k = `s-${s}`;
          return (
            <BetSpot key={k} label={NAMES[s]} odds={single} tone={TONES[s]} mine={v.myOn(k)} stake={v.t.stakes[k]} disabled={!v.open || !v.t.config?.enabled} won={count(s) > 0} dim={shown && !count(s)} onClick={() => bets.place(k)}>
              <svg viewBox="-20 -20 40 40" className="size-9" aria-hidden="true">
                <Icon kind={s} />
              </svg>
              {count(s) > 1 && <span className="absolute left-1 top-1 rounded-full bg-white px-1.5 text-[10px] font-black text-slate-900">x{count(s)}</span>}
            </BetSpot>
          );
        })}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {PAIRS.map(([a, b]) => {
          const k = `p-${a}-${b}`;
          const hit = shown && count(a) > 0 && count(b) > 0;
          return (
            <BetSpot key={k} small label="" odds={v.odds[k]} tone="from-white/15 to-black/30" mine={v.myOn(k)} stake={v.t.stakes[k]} disabled={!v.open || !v.t.config?.enabled} won={hit} dim={shown && !hit} onClick={() => bets.place(k)}>
              <span className="flex" aria-label={`${NAMES[a]} and ${NAMES[b]}`}>
                {[a, b].map((s) => (
                  <svg key={s} viewBox="-20 -20 40 40" className="size-6" aria-hidden="true">
                    <Icon kind={s} />
                  </svg>
                ))}
              </span>
            </BetSpot>
          );
        })}
      </div>
    </RoundShell>
  );
}
