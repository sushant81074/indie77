import { useEffect, useMemo, useRef } from "react";

import { useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { BetSpot, RoundShell } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const BALL = {
  blue: "radial-gradient(circle at 35% 30%, #bfdbfe, #2563eb 55%, #1e3a8a)",
  yellow: "radial-gradient(circle at 35% 30%, #fef9c3, #facc15 55%, #a16207)",
  green: "radial-gradient(circle at 35% 30%, #bbf7d0, #22c55e 55%, #14532d)",
  red: "radial-gradient(circle at 35% 30%, #fecaca, #ef4444 55%, #7f1d1d)",
};
const BANDS = {
  low: { name: "LOW", range: "15-106", tone: "from-sky-400 to-blue-700" },
  mid: { name: "MIDDLE", range: "107-109", tone: "from-fuchsia-400 to-purple-700" },
  high: { name: "HIGH", range: "110-201", tone: "from-rose-400 to-red-700" },
};
const FIRST_MS = 900;
const EVERY_MS = 1250;
const colourOf = (n) => (n === 0 ? "blue" : ["red", "yellow", "green"][n % 3]);

function Ball({ n, size = 44, className, style }) {
  const c = colourOf(n);
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-full font-display font-black shadow-[0_4px_8px_rgba(0,0,0,.45)]", c === "yellow" ? "text-amber-950" : "text-white", className)}
      style={{ width: size, height: size, background: BALL[c], fontSize: size * 0.42, ...style }}
    >
      <span className="flex size-[62%] items-center justify-center rounded-full bg-white/90 text-slate-900">{n}</span>
    </span>
  );
}

// Speed Loto: six of 37 balls (0 blue; 1-36 yellow, green, red) each round.
// Bet on their sum: Low 15-106, Middle 107-109, High 110-201.
export default function SpeedLotoPage() {
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("speedloto", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const since = v.sinceSettle ?? Infinity;
  const drawn = res ? Math.max(0, Math.min(6, Math.floor((since - FIRST_MS) / EVERY_MS) + 1)) : 0;
  const balls = res ? res.balls.slice(0, drawn) : [];
  const sum = balls.reduce((s, b) => s + b, 0);
  const done = res && drawn === 6 && since >= FIRST_MS + 6 * EVERY_MS;
  const spinning = Boolean(res) && !done;
  const said = useRef(null);
  useEffect(() => {
    const no = v.round?.round_no;
    if (!res || since > FIRST_MS + 6 * EVERY_MS + 2500) return;
    const key = `${no}-${drawn}-${done}`;
    if (said.current === key) return;
    said.current = key;
    // Calls queue (never cut each other off): each ball, then the total.
    if (done) voice.call(`Total ${res.sum}. ${BANDS[res.band].name.toLowerCase()}`, { interrupt: false, rate: 1.1 });
    else if (drawn > 0) {
      sfx.ball();
      voice.call(String(res.balls[drawn - 1]), { interrupt: false, rate: 1.15 });
    }
  }, [res, drawn, done, since, v.round?.round_no]);
  // The drum's balls, scattered once.
  // The drum's balls, scattered once inside a circle (radius 38% of the drum), resting at the bottom when still.
  const drum = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const a = (i * 137.5 * Math.PI) / 180;
        const r = 34 * Math.sqrt((i + 0.5) / 24);
        return { n: (i * 7) % 37, x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a), rest: 62 + (i % 4) * 6, d: 0.6 + ((i * 13) % 9) / 10, delay: -((i * 29) % 17) / 10 };
      }),
    [],
  );
  const status = v.open ? "Place your bets" : !res ? "No more bets" : done ? `Total ${res.sum} · ${BANDS[res.band].name}` : `Drawing ball ${Math.min(6, drawn + 1)}…`;

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(110%_80%_at_50%_0%,#134e4a_0%,#0f2f2e_50%,#061514_100%)]"
      title={<span className="font-['Lilita_One'] text-[clamp(20px,4.4vw,30px)] italic leading-none text-white [text-shadow:0_2px_0_#000]">SPEED <span className="text-emerald-300">LOTO</span></span>}
      history={v.t.history.slice(0, 20).map((h, i) => (
        <span key={h.round_no} className={cn("flex h-6 shrink-0 items-center rounded-full bg-gradient-to-b px-2 text-[10px] font-black text-white", BANDS[h.winner]?.tone, i === 0 && "ring-2 ring-white")}>
          {BANDS[h.winner]?.name[0]}
        </span>
      ))}
      stage={
        <div className="grid items-center gap-3 px-3 py-4 sm:grid-cols-[auto_1fr]">
          {/* The drum */}
          <div className="relative mx-auto size-[clamp(140px,34vw,190px)]">
            {/* The glass drum: everything inside is clipped to it */}
            <div className="absolute inset-0 overflow-hidden rounded-full border-[6px] border-slate-300/70 bg-[radial-gradient(circle_at_40%_35%,rgba(255,255,255,.22),rgba(255,255,255,.04)_60%)] shadow-[inset_0_0_30px_rgba(255,255,255,.15),0_10px_30px_rgba(0,0,0,.5)] [clip-path:circle(50%)]">
              {drum.map((b, i) => (
                <span key={i} className={cn("absolute -translate-x-1/2 -translate-y-1/2", spinning ? "sl-tumble" : "sl-rest")} style={{ left: `${b.x}%`, top: `${spinning ? b.y : b.rest}%`, animationDuration: `${b.d}s`, animationDelay: `${b.delay}s` }}>
                  <Ball n={b.n} size={18} />
                </span>
              ))}
              <div className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,.35),transparent_35%)]" />
            </div>
            <div className="absolute -bottom-4 left-1/2 h-5 w-8 -translate-x-1/2 rounded-b-lg bg-slate-400/70" />
          </div>
          {/* The tray */}
          <div className="space-y-3">
            <div className="flex min-h-[54px] flex-wrap items-center justify-center gap-2 rounded-2xl bg-black/30 p-2">
              {Array.from({ length: 6 }, (_, i) => (balls[i] != null ? <Ball key={i} n={balls[i]} size={40} className="ga-drop-in" /> : <span key={i} className="size-10 rounded-full border-2 border-dashed border-white/20" />))}
            </div>
            <div className="flex items-center justify-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-white/60">Sum</span>
              <span className={cn("rounded-xl px-4 py-1 font-display text-3xl font-black tabular-nums", done ? "bg-gradient-to-b text-white " + BANDS[res.band].tone : "bg-black/30 text-white")}>{res ? sum : "–"}</span>
            </div>
          </div>
        </div>
      }
      rules={
        <p>
          37 balls go in the drum: 0 is blue, and 1-36 are 12 yellow, 12 green and 12 red. Six are drawn every round. Bet on their sum before the countdown ends: LOW
          (15-106) pays x{(v.odds.low ?? 0).toFixed(2)}, MIDDLE (107, 108 or 109) pays x{(v.odds.mid ?? 0).toFixed(2)}, HIGH (110-201) pays x{(v.odds.high ?? 0).toFixed(2)}.
        </p>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(BANDS).map(([k, b]) => (
          <BetSpot key={k} label={b.name} odds={v.odds[k]} tone={b.tone} mine={v.myOn(k)} stake={v.t.stakes[k]} disabled={!v.open || !v.t.config?.enabled} won={done && res.band === k} dim={done && res.band !== k} onClick={() => bets.place(k)}>
            <span className="text-[10px] font-bold text-white/80">{b.range}</span>
          </BetSpot>
        ))}
      </div>
      <style>{`
        @keyframes sl-tumble-kf { 0% { translate: 0 0 } 25% { translate: 9px -11px } 50% { translate: -8px -14px } 75% { translate: -10px 5px } 100% { translate: 0 0 } }
        .sl-tumble { animation: sl-tumble-kf .8s ease-in-out infinite; }
        .sl-rest { transition: top .6s ease-in; }
      `}</style>
    </RoundShell>
  );
}
