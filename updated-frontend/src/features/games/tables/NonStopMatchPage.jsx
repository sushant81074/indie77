import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

import { ResultPlate, floor2, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { PlayingCard } from "@/features/games/tables/PlayingCard";
import { BetTools, ChipRail, RoundTimer, Stake, useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const SIDES = {
  home: { name: "HOME", tone: "from-sky-500 to-blue-800", ring: "ring-sky-300", text: "text-sky-300", dot: "bg-sky-500" },
  draw: { name: "DRAW", tone: "from-amber-300 to-amber-600", ring: "ring-amber-200", text: "text-amber-300", dot: "bg-amber-400" },
  away: { name: "AWAY", tone: "from-rose-500 to-red-800", ring: "ring-rose-300", text: "text-rose-300", dot: "bg-rose-500" },
};

// Non Stop Match: Home and Away get one card each from an 8-deck shoe; the
// higher card wins. Bet on Home, Away (half back on a draw) or Draw.
export default function NonStopMatchPage() {
  const { data: profile } = useBalancePolling();
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("nonstopmatch", {
    onSettled: ({ paid, stake }) => {
      if (stake > 0) showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" });
    },
  });
  const { t, open, left, sinceSettle } = v;
  const bets = useChipBets(v, CHIPS);
  const res = v.round?.status === "settled" ? v.round.result : null;
  const homeUp = res && sinceSettle >= 900;
  const awayUp = res && sinceSettle >= 1900;
  const done = res && sinceSettle >= 2400;
  const called = useRef(null);
  const odds = (k) => floor2(v.odds[k] ?? 0);
  const totalStaked = ["home", "draw", "away"].reduce((s, k) => s + (t.stakes[k]?.amount ?? 0), 0);

  useEffect(() => {
    const no = v.round?.round_no;
    if (!res || sinceSettle > 5000) return;
    if (homeUp && called.current !== `h${no}` && !awayUp) {
      called.current = `h${no}`;
      sfx.flip();
    }
    if (awayUp && called.current !== `a${no}` && called.current !== `d${no}`) {
      called.current = `a${no}`;
      sfx.flip();
    }
    if (done && called.current !== `d${no}`) {
      called.current = `d${no}`;
      voice.call(res.winner === "draw" ? "Draw!" : `${res.winner === "home" ? "Home" : "Away"} wins`);
    }
  }, [res, homeUp, awayUp, done, sinceSettle, v.round?.round_no]);

  const status = open ? "Place your bets" : !res ? "Dealing…" : done ? (res.winner === "draw" ? "Draw" : `${SIDES[res.winner].name} wins`) : "Revealing…";

  const spot = (key) => {
    const s = SIDES[key];
    const share = totalStaked ? Math.round(((t.stakes[key]?.amount ?? 0) / totalStaked) * 100) : 0;
    const win = done && res.winner === key;
    return (
      <button
        key={key}
        type="button"
        disabled={!open || !t.config?.enabled}
        onClick={() => bets.place(key)}
        className={cn(
          "ga-btn-3d relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b px-1 py-2 text-white transition disabled:cursor-default",
          s.tone,
          win && `ring-4 ${s.ring} shadow-[0_0_24px_rgba(255,255,255,.35)]`,
          done && !win && "opacity-60",
        )}
      >
        <span className="font-display text-xl font-black leading-none">x{odds(key).toFixed(2)}</span>
        <span className="font-['Lilita_One'] text-sm tracking-wider">{s.name}</span>
        <span className="mt-1 flex w-full items-center justify-between px-1.5 text-[10px] font-bold opacity-90">
          <span className="flex items-center gap-0.5">
            <Users className="size-3" /> {t.stakes[key]?.players ?? 0}
          </span>
          <span>{share}%</span>
        </span>
        <Stake amount={v.myOn(key)} />
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="relative mx-auto w-full max-w-[860px] overflow-hidden rounded-[24px] border border-white/10 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
        {/* A floodlit pitch */}
        <div className="absolute inset-0 bg-[radial-gradient(90%_60%_at_50%_0%,#2b5d36_0%,#173b22_50%,#0a1d11_100%)]" />
        <div className="absolute inset-x-0 top-0 h-[55%] bg-[repeating-linear-gradient(90deg,rgba(255,255,255,.035)_0_40px,transparent_40px_80px)]" />
        <div className="relative">
          <header className="flex items-center justify-between px-3 pt-2.5">
            <span className="rounded-full bg-black/40 px-3 py-1 font-display text-sm font-black tabular-nums text-emerald-100">{formatINR(profile?.user?.wallet_balance)}</span>
            <h1 className="select-none font-['Lilita_One'] text-[clamp(18px,4.2vw,28px)] leading-none text-white [text-shadow:0_2px_0_#052e16]">
              NON STOP <span className="text-amber-300">MATCH</span>
            </h1>
            <span className="flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-xs font-bold text-emerald-100">
              <Users className="size-3.5" /> {v.players}
            </span>
          </header>
          {/* Past results */}
          <div className="mx-3 mt-2 flex h-8 items-center gap-1 overflow-hidden rounded-xl bg-black/30 px-2">
            {t.history.slice(0, 20).map((h, i) => (
              <span key={h.round_no} className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white", SIDES[h.winner]?.dot, i === 0 && "ring-2 ring-white")}>
                {h.winner?.[0]?.toUpperCase()}
              </span>
            ))}
          </div>
          {/* The two cards */}
          <div className="relative mx-auto flex h-[clamp(190px,32dvh,280px)] max-w-[600px] items-center justify-center gap-[8%]">
            <div className="absolute left-1/2 top-1/2 h-[70%] w-px -translate-x-1/2 -translate-y-1/2 bg-white/20" />
            <div className="absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
            {[
              ["home", homeUp ? res.home : null],
              ["away", awayUp ? res.away : null],
            ].map(([side, card]) => (
              <div key={side} className="relative z-10 flex flex-col items-center gap-2">
                <span className={cn("rounded-full bg-black/45 px-3 py-0.5 font-['Lilita_One'] text-sm tracking-wider", SIDES[side].text)}>{SIDES[side].name}</span>
                <div className={cn("transition-transform duration-300", card && "ga-drop-in")}>
                  <PlayingCard card={res ? card : null} size="xl" highlight={done && res.winner === side} dim={done && res.winner !== side && res.winner !== "draw"} />
                </div>
              </div>
            ))}
            <span className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/70 px-3 py-1 font-display text-sm font-black text-white">VS</span>
            <ResultPlate result={result} />
          </div>
          <div className="space-y-2 bg-black/25 p-3 sm:p-4">
            <RoundTimer open={open} next={v.next} left={left} total={t.config?.betting_seconds ?? 12} status={status} />
            <div className="grid grid-cols-3 gap-2">{["home", "draw", "away"].map(spot)}</div>
            <ChipRail chips={CHIPS} chip={bets.chip} setChip={bets.setChip} />
            <BetTools bets={bets} open={open} />
            <p className="text-center text-xs font-bold text-emerald-100/70">
              Total bet <span className="text-amber-300">{formatINR(v.staked)}</span>
            </p>
          </div>
        </div>
      </section>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Each round one card goes to Home and one to Away from 8 decks of 52 cards (2 is lowest, Ace highest; suits don&apos;t count). Bet before the countdown ends:
          Home or Away pays x{odds("home").toFixed(2)} when its card is higher and returns half the bet on a draw; Draw pays x{odds("draw").toFixed(2)} when both cards
          have the same value.
        </p>
      </aside>
    </div>
  );
}
