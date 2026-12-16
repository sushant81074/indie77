import { useEffect, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { Card } from "@/features/games/art/Card";
import { ActionButton, BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { cn, formatINR } from "@/lib/utils";

const TOTALS = [16, 17, 18, 19, 20, 21];
const valueOf = (c) => Math.min(c.rank, 10);
const totalOf = (cards) => {
  const hard = cards.reduce((s, c) => s + valueOf(c), 0);
  return cards.some((c) => c.rank === 1) && hard + 10 <= 21 ? hard + 10 : hard;
};

// Twenty-One: choose how many cards to play with (2 to 7), bet, and the
// cards are dealt and added up. A total of 16 to 21 wins from the table.
export default function TwentyOnePage() {
  const game = useArcade("twentyone");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(20);
  const [count, setCount] = useState(2);
  const [dealt, setDealt] = useState([]);
  const [shown, setShown] = useState(0);
  const [dealing, setDealing] = useState(false);
  const [final, setFinal] = useState(null);
  const [result, showResult] = useFlash(2600);
  const table = game.config?.info?.paytables?.[count] ?? {};
  const running = totalOf(dealt.slice(0, shown));

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const deal = async () => {
    if (dealing || instant.busy) return;
    setFinal(null);
    setDealt([]);
    setShown(0);
    const data = await instant.play({ amount, cards: count });
    if (!data) return;
    setDealing(true);
    setDealt(data.cards);
    for (let i = 1; i <= data.cards.length; i += 1) {
      await sleep(i === 1 ? 250 : 420);
      sfx.deal();
      setShown(i);
      await sleep(140);
      sfx.flip();
    }
    await sleep(500);
    setFinal(data.total);
    showResult({ win: data.payout, multiplier: data.payout / data.stake, label: data.total > 21 ? `Bust · ${data.total}` : `${data.total} · no prize` });
    instant.shown();
    setDealing(false);
  };

  const cabinet = (
    <Cabinet theme="felt">
      <TopStrip />
      <div className="px-3 pb-4 pt-2 sm:px-6 sm:pb-6">
        <Logo className="text-[clamp(24px,min(6.5vw,5.5vh),56px)]">Twenty-One</Logo>

        <div className="relative mx-auto mt-3 grid max-w-[900px] grid-cols-1 gap-3 md:grid-cols-[1fr_210px]">
          {/* The felt with the cards. */}
          <div className="relative overflow-hidden rounded-[22px] border-4 border-[#5a3a1a] bg-[radial-gradient(90%_90%_at_50%_30%,#22955a_0%,#126b3c_55%,#0a4426_100%)] p-3 shadow-[inset_0_0_40px_rgba(0,0,0,.6)] sm:p-5">
            <div className="ga-noise pointer-events-none absolute inset-0" />
            <svg viewBox="0 0 400 60" className="pointer-events-none absolute inset-x-0 top-2 mx-auto w-[80%] opacity-40" aria-hidden="true">
              <path id="arc21" d="M20 55 Q200 0 380 55" fill="none" />
              <text fill="#e8d9a0" style={{ font: "700 15px Cinzel, serif", letterSpacing: 4 }}>
                <textPath href="#arc21" startOffset="50%" textAnchor="middle">
                  SIXTEEN TO TWENTY-ONE WINS
                </textPath>
              </text>
            </svg>
            <div className="relative flex min-h-[clamp(130px,min(30vw,24vh),230px)] flex-wrap items-center justify-center gap-1.5 pt-8 sm:gap-2.5">
              {(dealt.length ? dealt : Array.from({ length: count }, () => null)).map((card, i) => (
                <div key={`${dealt.length}-${i}`} className={cn(dealt.length && "ga-drop-in")} style={{ animationDelay: `${i * 0.08}s`, opacity: dealt.length && i >= shown ? 0.95 : 1 }}>
                  <Card card={i < shown ? card : null} back="emerald" width={`clamp(46px, ${count > 5 ? 11 : 14}vw, ${count > 5 ? 96 : 120}px)`} state={final != null ? (TOTALS.includes(final) ? "win" : "lose") : null} />
                </div>
              ))}
            </div>
            <div className="relative mt-3 flex justify-center">
              <div className={cn("ga-plate min-w-[120px] rounded-full px-5 py-1.5 text-center", running > 21 && "ga-shake")}>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/70">Total </span>
                <span key={running} className={cn("ga-count inline-block font-display text-2xl font-black tabular-nums", running > 21 ? "text-rose-300" : TOTALS.includes(running) ? "text-emerald-300" : "text-amber-50")}>
                  {shown ? running : "—"}
                </span>
              </div>
            </div>
            <ResultPlate result={result} />
          </div>

          {/* The payout table for this many cards. */}
          <div className="ga-plate rounded-2xl p-2.5">
            <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/70">Pays with {count} cards</p>
            <div className="grid grid-cols-3 gap-1.5 md:grid-cols-1">
              {[...TOTALS].reverse().map((t) => (
                <div
                  key={t}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-2.5 py-1.5 transition-colors",
                    final === t ? "bg-gradient-to-r from-amber-300 to-amber-500 text-amber-950" : running === t && dealing ? "bg-white/15" : "bg-black/30",
                  )}
                >
                  <span className="font-display text-lg font-black">{t}</span>
                  <span className={cn("font-display text-sm font-black tabular-nums", final === t ? "" : "text-amber-200")}>{table[t] != null ? fx(table[t]) : "—"}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mx-auto mt-4 flex max-w-[900px] flex-col items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-100/70">Cards</span>
            {[2, 3, 4, 5, 6, 7].map((n) => (
              <button
                key={n}
                type="button"
                disabled={dealing}
                onClick={() => {
                  sfx.click();
                  setCount(n);
                  setDealt([]);
                  setShown(0);
                  setFinal(null);
                }}
                className={cn(
                  "ga-btn-3d size-10 rounded-full font-display text-lg font-black sm:size-11",
                  count === n ? "bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950" : "bg-gradient-to-b from-emerald-700 to-emerald-950 text-emerald-100",
                )}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="grid w-full grid-cols-1 items-center gap-3 md:grid-cols-[1fr_220px]">
            <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={dealing || instant.busy} />
            <ActionButton tone="green" onClick={deal} disabled={dealing || !game.config?.enabled} loading={instant.busy}>
              Bet · {formatINR(amount)}
            </ActionButton>
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Choose to play with 2 to 7 cards, then press Bet. The cards are dealt from one shuffled deck and added up: 2-10 count their number, J, Q and K count 10,
          an ace 1 or 11, whichever is better. A total of 16 to 21 wins the multiplier in the table. More cards make 21 harder to hit and pay far more (up to
          x1500 with seven cards).
        </p>
      }
      describe={(row) => `${row.params?.cards ?? "?"} cards · total ${row.result?.total ?? "?"}`}
    />
  );
}
