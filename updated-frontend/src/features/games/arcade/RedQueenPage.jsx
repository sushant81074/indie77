import { useEffect, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { Card } from "@/features/games/art/Card";
import { BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { SuitIcon } from "@/features/games/art/suits";
import { useInstant } from "@/features/games/art/use-instant";
import { cn, formatINR } from "@/lib/utils";

const QUEEN = { rank: 12, suit: "hearts" };
const SHOW = [{ rank: 13, suit: "spades" }, QUEEN, { rank: 13, suit: "clubs" }];
const CARD_W = "clamp(84px, 25vw, 168px)";

// Red Queen (find the lady): three cards, one the Queen of Hearts. The
// cards are shown, turned and shuffled; one click on a card places the bet
// and turns it.
export default function RedQueenPage() {
  const game = useArcade("redqueen");
  const instant = useInstant(game);
  const [amount, setAmount] = useState(10);
  const [faces, setFaces] = useState(SHOW);
  const [slots, setSlots] = useState([0, 1, 2]); // where each card sits
  const [lift, setLift] = useState([0, 0, 0]);
  const [states, setStates] = useState([null, null, null]);
  const [picked, setPicked] = useState(null);
  const [phase, setPhase] = useState("intro");
  const [history, setHistory] = useState([]);
  const [result, showResult] = useFlash(2400);
  const pays = game.config?.info?.pays ?? 2.79;

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  // Show the three cards, turn them and swap them around a few times.
  const shuffle = async () => {
    setPhase("shuffling");
    setStates([null, null, null]);
    setPicked(null);
    setFaces(SHOW);
    setSlots([0, 1, 2]);
    await sleep(900);
    sfx.flip();
    setFaces([null, null, null]);
    await sleep(650);
    let order = [0, 1, 2];
    for (let i = 0; i < 6; i += 1) {
      const a = Math.floor(Math.random() * 3);
      const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      const next = [...order];
      [next[a], next[b]] = [next[b], next[a]];
      // The two moving cards pass over and under each other.
      setLift((l) => l.map((_, k) => (k === order.indexOf(a) ? -1 : k === order.indexOf(b) ? 1 : 0)));
      order = next;
      setSlots(order.map((_, card) => order.indexOf(card)));
      sfx.deal();
      await sleep(260);
      setLift([0, 0, 0]);
      await sleep(70);
    }
    setPhase("ready");
  };

  useEffect(() => {
    const t = setTimeout(shuffle, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // `card` is the card's identity; it sits in slot slots[card], which is what the server is told.
  const pick = async (card) => {
    if (phase !== "ready" || instant.busy) return;
    const slot = slots[card];
    sfx.click();
    setPicked(card);
    const data = await instant.play({ amount, card: slot });
    if (!data) {
      setPicked(null);
      return;
    }
    setPhase("revealing");
    const faceAt = (s) => data.draw.cards[s];
    sfx.flip();
    setFaces((f) => f.map((v, c) => (c === card ? faceAt(slots[c]) : v)));
    await sleep(700);
    setStates((st) => st.map((v, c) => (c === card ? (data.won ? "win" : "lose") : v)));
    showResult({ win: data.payout, multiplier: data.won ? data.payout / data.stake : 0, label: "Not the queen" });
    await sleep(450);
    sfx.flip();
    setFaces([0, 1, 2].map((c) => faceAt(slots[c])));
    setStates([0, 1, 2].map((c) => (c === card ? (data.won ? "win" : "lose") : slots[c] === data.draw.queen ? null : "lose")));
    setHistory((h) => [data.won, ...h].slice(0, 14));
    instant.shown();
    await sleep(1900);
    await shuffle();
  };

  const cabinet = (
    <Cabinet theme="royal">
      <TopStrip />
      <div className="px-3 pb-4 pt-2 sm:px-6 sm:pb-6">
        <Logo className="flex items-center justify-center gap-2 text-[clamp(28px,6.5vw,56px)]">
          Red
          <span className="relative inline-flex">
            <SuitIcon suit="hearts" className="size-[0.8em] drop-shadow-[0_0_12px_rgba(255,60,90,.7)]" fill="#e11d48" />
          </span>
          Queen
        </Logo>

        <div className="relative mx-auto mt-3 max-w-[720px] rounded-[22px] p-[3px] [background:linear-gradient(135deg,#7a5410,#f6dc8c_25%,#a87520_50%,#fbe7a1_75%,#6b4a10)]">
          <div className="relative overflow-hidden rounded-[19px] bg-[radial-gradient(90%_100%_at_50%_10%,#1f3b8a_0%,#11225a_55%,#060c26_100%)] px-3 py-6 sm:px-8 sm:py-9">
            <div className="ga-noise pointer-events-none absolute inset-0" />
            <div className="pointer-events-none absolute inset-x-10 bottom-4 h-10 rounded-[50%] bg-black/40 blur-xl" />
            <div className="relative mx-auto max-w-[560px]">
              {/* Sets the row's height; the cards move over it. */}
              <div className="invisible mx-auto" style={{ width: CARD_W, aspectRatio: "5 / 7" }} />
              {[0, 1, 2].map((card) => (
                <div
                  key={card}
                  className="absolute top-0 transition-[left,transform] duration-[260ms] ease-in-out"
                  style={{
                    left: `${16.667 + slots[card] * 33.333}%`,
                    transform: `translateX(-50%) translateY(${lift[card] * -16}px) scale(${1 + lift[card] * 0.05})`,
                    zIndex: lift[card] > 0 ? 3 : lift[card] < 0 ? 1 : 2,
                  }}
                >
                  <Card
                    card={faces[card]}
                    back="royal"
                    width={CARD_W}
                    state={states[card]}
                    lifted={picked === card}
                    onClick={() => pick(card)}
                    disabled={phase !== "ready" || instant.busy}
                    label={`Card in place ${slots[card] + 1}`}
                  />
                </div>
              ))}
            </div>
            <p className="relative mt-5 text-center text-xs font-semibold text-rose-100/85 sm:text-sm">
              {phase === "ready" ? "Find the Queen of Hearts: pick a card to play" : phase === "shuffling" || phase === "intro" ? "Watch the queen…" : " "}
            </p>
          </div>
          <ResultPlate result={result} />
        </div>

        <div className="mx-auto mt-4 grid max-w-[720px] grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto]">
          <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={phase !== "ready" || instant.busy} />
          <div className="ga-plate mx-auto min-w-[150px] rounded-xl px-3 py-1.5 text-center">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-200/70">Queen pays</p>
            <p className="font-display text-xl font-black tabular-nums text-amber-100">
              {fx(pays)} <span className="text-sm text-amber-200/80">· {formatINR(amount * pays)}</span>
            </p>
          </div>
        </div>
        <div className="mx-auto mt-3 flex max-w-[720px] items-center gap-1 overflow-hidden">
          {history.map((won, i) => (
            <span key={i} className={cn("flex h-6 w-5 shrink-0 items-center justify-center rounded", won ? "bg-rose-500" : "bg-white/10")}>
              <SuitIcon suit="hearts" className="size-3" fill={won ? "#fff" : "#9f1239"} />
            </span>
          ))}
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
          The three cards are shown, turned face down and shuffled. Keep your eye on the Queen of Hearts, then click the card you think she is: the bet is placed as
          the card turns. Find her and win {fx(pays)} your bet.
        </p>
      }
      describe={(row) => (row.result?.won ? "Found the queen" : "Missed the queen")}
    />
  );
}
