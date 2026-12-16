import { useEffect, useMemo, useState } from "react";
import { Eraser, Repeat2, Undo2 } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { GamePage, ResultPlate, floor2, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { voice } from "@/features/games/art/voice";
import { Chip } from "@/features/games/tables/Chips";
import { PlayingCard } from "@/features/games/tables/PlayingCard";
import { Stake } from "@/features/games/tables/round-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000, 5000];
const SPOTS = {
  player: { name: "PLAYER", tone: "from-sky-500/80 to-blue-900/80", ring: "ring-sky-300", text: "text-sky-200" },
  tie: { name: "TIE", tone: "from-emerald-500/80 to-emerald-900/80", ring: "ring-emerald-300", text: "text-emerald-200" },
  banker: { name: "BANKER", tone: "from-rose-500/80 to-red-900/80", ring: "ring-rose-300", text: "text-rose-200" },
};
const value = (card) => (card.rank >= 10 ? 0 : card.rank);
const totalOf = (cards) => cards.reduce((s, c) => s + value(c), 0) % 10;

// Baccarat Royale: chips on Player, Banker and/or Tie, then Deal. Cards
// are dealt by the standard third-card rules; a tie loses Player and Banker.
export default function BaccaratRoyalePage() {
  const game = useArcade("baccaratroyale");
  const instant = useInstant(game);
  const [chip, setChip] = useState(100);
  const [stakes, setStakes] = useState({});
  const [moves, setMoves] = useState([]);
  const [last, setLast] = useState(null);
  const [dealing, setDealing] = useState(false);
  const [hands, setHands] = useState({ player: [], banker: [] });
  const [winner, setWinner] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2600);
  const choices = useMemo(() => game.config?.choices ?? [], [game.config]);
  const odds = Object.fromEntries(choices.map((c) => [c.key, c.odds]));
  const total = Object.values(stakes).reduce((s, v) => s + v, 0);
  const max = game.config?.max_bet ?? 20000;

  useEffect(() => {
    if (game.config) setChip((c) => Math.max(c, game.config.min_bet));
  }, [game.config]);

  const place = (k) => {
    if (dealing) return;
    sfx.chip();
    if (winner) {
      setWinner(null);
      setHands({ player: [], banker: [] });
    }
    setStakes((s) => ({ ...s, [k]: Math.min(max, (s[k] ?? 0) + chip) }));
    setMoves((m) => [...m, [k, chip]]);
  };
  const undo = () => {
    const lastMove = moves.at(-1);
    if (!lastMove || dealing) return;
    setMoves((m) => m.slice(0, -1));
    setStakes((s) => {
      const next = { ...s, [lastMove[0]]: s[lastMove[0]] - lastMove[1] };
      if (next[lastMove[0]] <= 0) delete next[lastMove[0]];
      return next;
    });
  };

  const deal = async () => {
    if (dealing || instant.busy || !total) return;
    const bets = Object.entries(stakes).map(([choice, amount]) => ({ choice, amount }));
    const data = await instant.play({ bets });
    if (!data) return;
    setLast({ stakes, moves });
    setDealing(true);
    setWinner(null);
    setHands({ player: [], banker: [] });
    voice.call("No more bets");
    const { player, banker } = data.draw.cards;
    // Player, Banker, Player, Banker, then any third cards.
    const order = [
      ["player", player[0]],
      ["banker", banker[0]],
      ["player", player[1]],
      ["banker", banker[1]],
      ...(player[2] ? [["player", player[2]]] : []),
      ...(banker[2] ? [["banker", banker[2]]] : []),
    ];
    for (const [i, [side, card]] of order.entries()) {
      await sleep(i === 0 ? 350 : i >= 4 ? 900 : 650);
      sfx.flip();
      setHands((h) => ({ ...h, [side]: [...h[side], card] }));
    }
    await sleep(700);
    const w = data.draw.winner;
    setWinner(w);
    voice.call(w === "tie" ? "Tie" : `${w === "player" ? "Player" : "Banker"} wins`);
    const m = data.payout / data.stake;
    showResult({ win: m > 1 ? data.payout : 0, multiplier: m, label: data.payout > 0 ? `${formatINR(data.payout)} back` : w === "tie" ? "Tie" : `${SPOTS[w].name} wins` });
    setHistory((h) => [w, ...h].slice(0, 24));
    instant.shown();
    setStakes({});
    setMoves([]);
    setDealing(false);
  };

  const repeat = () => {
    if (!last || dealing) return;
    sfx.chip();
    setWinner(null);
    setHands({ player: [], banker: [] });
    setStakes(last.stakes);
    setMoves(last.moves);
  };

  const hand = (side) => (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2">
        <span className={cn("font-['Lilita_One'] text-lg tracking-wider", SPOTS[side].text)}>{SPOTS[side].name}</span>
        <span className={cn("flex size-8 items-center justify-center rounded-full bg-black/50 font-display text-lg font-black text-white", winner === side && "bg-amber-400 text-amber-950")}>
          {hands[side].length ? totalOf(hands[side]) : "–"}
        </span>
      </div>
      <div className="flex h-[92px] items-start gap-1.5 sm:h-[118px]">
        {[0, 1, 2].map((i) =>
          hands[side][i] ? (
            <div key={i} className={cn("ga-drop-in", i === 2 && "rotate-90 sm:ml-3")}>
              <PlayingCard card={hands[side][i]} size="md" highlight={winner === side} />
            </div>
          ) : (
            i < 2 && <PlayingCard key={i} placeholder size="md" />
          ),
        )}
      </div>
    </div>
  );

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border-[6px] border-[#6b3f12] bg-[radial-gradient(110%_80%_at_50%_20%,#1f7a4a_0%,#0f5132_55%,#062a19_100%)] p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.85),inset_0_0_0_2px_#c9952b] sm:p-5">
      <div className="flex items-center justify-between">
        <h1 className="font-['Cinzel',serif] text-xl font-black tracking-[.2em] text-amber-200 [text-shadow:0_2px_0_#3b2408] sm:text-2xl">BACCARAT ROYALE</h1>
        <div className="flex gap-1">
          {history.slice(0, 12).map((h, i) => (
            <span key={i} className={cn("flex size-5 items-center justify-center rounded-full text-[10px] font-black text-white", h === "player" ? "bg-sky-600" : h === "banker" ? "bg-rose-600" : "bg-emerald-600")}>
              {h[0].toUpperCase()}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-1 text-center text-[11px] font-semibold tracking-wider text-amber-100/60">BANKER DRAWS BY THE RULES · TIE LOSES PLAYER AND BANKER BETS</p>
      <div className="relative mt-3 grid grid-cols-2 gap-2 rounded-3xl border border-amber-200/20 bg-black/15 px-2 py-3">
        {hand("player")}
        {hand("banker")}
        <ResultPlate result={result} />
      </div>
      {/* Bet spots on the felt */}
      <div className="mt-3 grid grid-cols-[1fr_.8fr_1fr] gap-2">
        {["player", "tie", "banker"].map((k) => (
          <button
            key={k}
            type="button"
            disabled={dealing || !game.config?.enabled}
            onClick={() => place(k)}
            className={cn(
              "relative flex min-h-[86px] flex-col items-center justify-center rounded-2xl border-2 border-amber-200/40 bg-gradient-to-b text-white transition disabled:cursor-default",
              SPOTS[k].tone,
              winner === k && `ring-4 ${SPOTS[k].ring} shadow-[0_0_26px_rgba(255,255,255,.35)]`,
            )}
          >
            <span className="font-['Lilita_One'] text-lg tracking-wider sm:text-xl">{SPOTS[k].name}</span>
            <span className="text-sm font-black text-amber-200">x{floor2(odds[k] ?? 0).toFixed(2)}</span>
            <Stake amount={stakes[k]} />
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5 overflow-x-auto py-1">
        {CHIPS.map((c) => (
          <Chip key={c} value={c} size={42} selected={chip === c} disabled={dealing} onClick={() => (sfx.chip(), setChip(c))} />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[auto_auto_auto_1fr] items-center gap-2">
        {[
          [Undo2, undo, "Undo", !moves.length],
          [Eraser, () => (setStakes({}), setMoves([])), "Clear", !moves.length],
          [Repeat2, repeat, "Repeat last bets", !last || moves.length > 0],
        ].map(([Icon, onClick, label, off]) => (
          <button key={label} type="button" onClick={onClick} disabled={dealing || off} aria-label={label} className="flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/35 text-white disabled:opacity-40">
            <Icon className="size-4" />
          </button>
        ))}
        <button
          type="button"
          onClick={deal}
          disabled={dealing || instant.busy || !total || !game.config?.enabled}
          className="ga-btn-3d h-12 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 font-display text-lg font-black text-amber-950 disabled:opacity-60"
        >
          DEAL {total > 0 && `· ${formatINR(total)}`}
        </button>
      </div>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Choose a chip and tap Player, Banker or Tie (any mix), then Deal. Player and Banker get two cards each and may draw a third by the standard baccarat rules;
          the hand nearest 9 wins (tens and pictures count 0, only the last digit of a total counts). Player pays x{floor2(odds.player ?? 0).toFixed(2)}, Banker x
          {floor2(odds.banker ?? 0).toFixed(2)} and Tie x{floor2(odds.tie ?? 0).toFixed(2)}; on a tie, Player and Banker bets lose.
        </p>
      }
      describe={(row) => `${row.result?.draw?.winner ?? "?"} ${row.result?.draw?.totals ? `${row.result.draw.totals.player}-${row.result.draw.totals.banker}` : ""}`}
    />
  );
}
