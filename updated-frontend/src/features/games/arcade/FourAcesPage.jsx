import { useEffect, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { Card } from "@/features/games/art/Card";
import { BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { SUIT_LIST, SuitIcon, isRedSuit } from "@/features/games/art/suits";
import { useInstant } from "@/features/games/art/use-instant";
import { cn, formatINR } from "@/lib/utils";

const SUIT_NAME = { spades: "Spades", hearts: "Hearts", clubs: "Clubs", diamonds: "Diamonds" };

// Four Aces: mark 1 to 3 suits, then pick one of the four face-down aces;
// the stake is placed as the card turns. Its suit marked: you win.
export default function FourAcesPage() {
  const game = useArcade("fouraces");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(10);
  const [suits, setSuits] = useState(["hearts"]);
  const [faces, setFaces] = useState([null, null, null, null]);
  const [picked, setPicked] = useState(null);
  const [states, setStates] = useState([null, null, null, null]);
  const [phase, setPhase] = useState("ready"); // ready | revealing | shuffling
  const [shift, setShift] = useState([0, 0, 0, 0]);
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2400);
  const pays = game.config?.info?.pays ?? {};
  const multiplier = suits.length ? pays[suits.length] : null;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  const toggleSuit = (suit) => {
    if (phase !== "ready") return;
    sfx.click();
    setSuits((current) => (current.includes(suit) ? current.filter((s) => s !== suit) : current.length >= 3 ? [...current.slice(1), suit] : [...current, suit]));
  };

  // The cards gather in the middle and are dealt back out.
  const shuffle = async () => {
    setPhase("shuffling");
    setFaces([null, null, null, null]);
    setStates([null, null, null, null]);
    setPicked(null);
    await sleep(450);
    sfx.shuffle();
    setShift([1.5, 0.5, -0.5, -1.5]);
    await sleep(380);
    setShift([0.5, -1.5, 1.5, -0.5]);
    await sleep(260);
    setShift([0, 0, 0, 0]);
    await sleep(380);
    setPhase("ready");
  };

  const pick = async (index) => {
    if (phase !== "ready" || instant.busy || !suits.length) return;
    sfx.click();
    setPicked(index);
    const data = await instant.play({ amount, suits, card: index });
    if (!data) {
      setPicked(null);
      return;
    }
    setPhase("revealing");
    const order = data.draw.order;
    sfx.flip();
    setFaces((f) => f.map((v, i) => (i === index ? { rank: 1, suit: order[i] } : v)));
    await sleep(650);
    setStates((s) => s.map((v, i) => (i === index ? (data.won ? "win" : "lose") : v)));
    showResult({ win: data.payout, multiplier: data.won ? data.payout / data.stake : 0 });
    await sleep(500);
    sfx.flip();
    setFaces(order.map((suit) => ({ rank: 1, suit })));
    setStates(order.map((suit, i) => (i === index ? (data.won ? "win" : "lose") : "lose")));
    setHistory((h) => [{ suit: data.suit, won: data.won }, ...h].slice(0, 12));
    instant.shown();
    await sleep(1700);
    await shuffle();
  };

  const cabinet = (
    <Cabinet theme="velvet">
      <TopStrip />
      <div className="px-3 pb-4 pt-2 sm:px-6 sm:pb-6">
        <Logo className="flex items-center justify-center gap-2 text-[clamp(26px,6vw,52px)]">
          Four
          <span className="flex -space-x-1">
            {["spades", "hearts", "clubs", "diamonds"].map((s) => (
              <SuitIcon key={s} suit={s} className="size-[0.5em] drop-shadow" fill={isRedSuit(s) ? "#e11d48" : "#f8fafc"} />
            ))}
          </span>
          Aces
        </Logo>

        {/* The tray of four aces. */}
        <div className="relative mx-auto mt-3 max-w-[760px] rounded-[22px] p-[3px] [background:linear-gradient(135deg,#7a5410,#f6dc8c_25%,#a87520_50%,#fbe7a1_75%,#6b4a10)]">
          <div className="relative overflow-hidden rounded-[19px] bg-[radial-gradient(100%_100%_at_50%_0%,#2a5a4a_0%,#123328_60%,#071a14_100%)] px-2 py-5 sm:px-6 sm:py-8">
            <div className="ga-noise pointer-events-none absolute inset-0" />
            <div className="relative grid grid-cols-4 gap-2 sm:gap-5">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="mb-2 h-1.5 w-8 rounded-full bg-amber-300/70 shadow-[0_0_10px_rgba(252,211,77,.8)] sm:w-10" style={{ opacity: picked === i ? 1 : 0.25 }} />
                  <div className="transition-transform duration-300 ease-out" style={{ transform: `translateX(${shift[i] * 105}%)` }}>
                    <Card
                      card={faces[i]}
                      back="teal"
                      width="clamp(62px, 19vw, 150px)"
                      state={states[i]}
                      lifted={picked === i}
                      onClick={() => pick(i)}
                      disabled={phase !== "ready" || instant.busy || !suits.length}
                      label={`Card ${i + 1}`}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="relative mt-4 text-center text-xs font-semibold text-amber-100/80 sm:text-sm">
              {phase === "shuffling" ? "Shuffling…" : !suits.length ? "Mark at least one suit" : phase === "ready" ? "Pick a card to play" : " "}
            </p>
          </div>
          <ResultPlate result={result} />
        </div>

        {/* Suits and the console. */}
        <div className="mx-auto mt-4 grid max-w-[760px] grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto]">
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={phase !== "ready" || instant.busy} />
          <div className="flex items-center justify-center gap-3">
            <div className="flex gap-1.5">
              {SUIT_LIST.map((suit) => {
                const on = suits.includes(suit);
                return (
                  <button
                    key={suit}
                    type="button"
                    onClick={() => toggleSuit(suit)}
                    aria-pressed={on}
                    aria-label={SUIT_NAME[suit]}
                    className={cn(
                      "ga-btn-3d flex size-11 items-center justify-center rounded-xl border-2 sm:size-12",
                      on ? "border-amber-200 bg-gradient-to-b from-amber-100 to-amber-300" : "border-white/10 bg-gradient-to-b from-zinc-700 to-zinc-900",
                    )}
                  >
                    <SuitIcon suit={suit} className="size-6 sm:size-7" fill={on ? (isRedSuit(suit) ? "#c8102e" : "#111827") : isRedSuit(suit) ? "#f43f5e" : "#e5e7eb"} />
                  </button>
                );
              })}
            </div>
            <div className="ga-plate min-w-[86px] rounded-xl px-3 py-1.5 text-center">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200/70">Multiplier</p>
              <p className="font-display text-xl font-black tabular-nums text-amber-100">{multiplier ? fx(multiplier) : "—"}</p>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-3 flex max-w-[760px] items-center justify-between gap-2 text-[11px] text-amber-100/70">
          <span>
            Win <span className="font-bold text-amber-100">{multiplier ? formatINR(amount * multiplier) : "—"}</span>
          </span>
          <span className="flex min-w-0 items-center gap-1 overflow-hidden">
            {history.map((h, i) => (
              <span key={i} className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", h.won ? "bg-amber-300/90" : "bg-white/10")}>
                <SuitIcon suit={h.suit} className="size-4" fill={h.won ? "#111827" : isRedSuit(h.suit) ? "#fb7185" : "#e5e7eb"} />
              </span>
            ))}
          </span>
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
          Mark one, two or three suits, then pick one of the four face-down aces. The bet is placed as the card turns: if its suit is one you marked, you win.
          One suit pays {pays[1] ? fx(pays[1]) : "x3.72"}, two pay {pays[2] ? fx(pays[2]) : "x1.86"}, three pay {pays[3] ? fx(pays[3]) : "x1.24"}.
        </p>
      }
      describe={(row) => `${row.params?.suits?.length ?? 0} suit${row.params?.suits?.length === 1 ? "" : "s"} · ace of ${row.result?.suit ?? "?"}`}
    />
  );
}
