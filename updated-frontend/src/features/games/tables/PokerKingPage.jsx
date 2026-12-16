import { useMemo } from "react";

import { useFlash } from "@/features/games/art/kit";
import { voice } from "@/features/games/art/voice";
import { useChipBets } from "@/features/games/tables/round-kit";
import { useRoundView } from "@/features/games/tables/use-round-view";
import { BetSpot, RoundShell, SegmentWheel, useWheelSpin } from "@/features/games/tables/wheel-kit";
import { cn, formatINR } from "@/lib/utils";

const CHIPS = [10, 50, 100, 500, 1000];
const SUITS = { s: { sym: "♠", name: "Spades" }, h: { sym: "♥", name: "Hearts" }, c: { sym: "♣", name: "Clubs" }, d: { sym: "♦", name: "Diamonds" } };
const RANKS = { J: "Jack", Q: "Queen", K: "King" };
const red = (suit) => suit === "h" || suit === "d";

function Crown({ className }) {
  return (
    <svg viewBox="0 0 40 30" className={className} aria-hidden="true">
      <path d="M3 26 L6 8 L14 16 L20 3 L26 16 L34 8 L37 26 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
      <circle cx="20" cy="3" r="2.5" fill="#ef4444" />
    </svg>
  );
}

// Poker King: a shared round on a wheel of the twelve court cards. Bet on
// a card, a rank, a suit or a team (RED: hearts and diamonds, BLUE: spades
// and clubs).
export default function PokerKingPage() {
  const [result, showResult] = useFlash(2600);
  const v = useRoundView("pokerking", {
    onSettled: ({ paid, stake }) => stake > 0 && showResult({ win: paid > stake ? paid : 0, multiplier: paid / stake, label: paid > 0 ? `${formatINR(paid)} back` : "Not this time" }),
  });
  const bets = useChipBets(v, CHIPS);
  const order = useMemo(() => v.t.config?.info?.order ?? [], [v.t.config]);
  const spin = useWheelSpin(v, { count: Math.max(1, order.length), indexOf: (r) => r.segment, onLand: (r) => voice.call(`${RANKS[r.rank]} of ${SUITS[r.suit].name}`) });
  const segments = useMemo(
    () =>
      order.map((card) => ({
        fill: red(card[1]) ? ["#f87171", "#7f1d1d"] : ["#60a5fa", "#1e3a8a"],
        content: (
          <g>
            <rect x="-22" y="-30" width="44" height="60" rx="7" fill="#fffaf0" stroke="#0b1222" strokeWidth="2" />
            <text y="-2" textAnchor="middle" fontSize="26" fontWeight="900" fill={red(card[1]) ? "#dc2626" : "#111827"} fontFamily="Georgia, serif">
              {card[0]}
            </text>
            <text y="24" textAnchor="middle" fontSize="22" fill={red(card[1]) ? "#dc2626" : "#111827"}>
              {SUITS[card[1]].sym}
            </text>
          </g>
        ),
      })),
    [order],
  );
  const res = spin.landed ? v.round?.result : null;
  const won = (k) => {
    if (!res) return false;
    if (k === "red" || k === "blue") return res.team === k;
    const [kind, x] = k.split("-");
    return kind === "r" ? res.rank === x : kind === "s" ? res.suit === x : res.card === x;
  };
  const spot = (k, label, tone, extra = {}) => (
    <BetSpot key={k} label={label} odds={v.odds[k]} tone={tone} mine={v.myOn(k)} stake={v.t.stakes[k]} disabled={!v.open || !v.t.config?.enabled} won={won(k)} dim={res && !won(k)} onClick={() => bets.place(k)} {...extra} />
  );
  const status = v.open ? "Place your bets" : spin.spinning ? "No more bets" : res ? `${RANKS[res.rank]} of ${SUITS[res.suit].name}` : "Next round soon";

  return (
    <RoundShell
      v={v}
      bets={bets}
      chips={CHIPS}
      result={result}
      status={status}
      theme="bg-[radial-gradient(110%_80%_at_50%_10%,#5b1530_0%,#2a0a1a_55%,#0f040a_100%)]"
      title={
        <span className="flex items-center gap-1 font-['Cinzel',serif] text-[clamp(18px,4vw,28px)] font-black leading-none tracking-wider text-amber-300 [text-shadow:0_2px_0_#3b0a0a]">
          <Crown className="h-6 w-8" /> POKER KING
        </span>
      }
      history={v.t.history.slice(0, 20).map((h, i) => (
        <span key={h.round_no} className={cn("flex h-6 min-w-8 shrink-0 items-center justify-center rounded-md bg-white px-1 font-['Georgia'] text-[11px] font-black", red(h.winner?.[1]) ? "text-red-600" : "text-slate-900", i === 0 && "ring-2 ring-amber-300")}>
          {h.winner?.[0]}
          {SUITS[h.winner?.[1]]?.sym}
        </span>
      ))}
      stage={
        <div className="mx-auto w-[min(88%,420px,44dvh)] py-4">
          {segments.length > 0 && <SegmentWheel id="pk" segments={segments} pos={spin.pos} speed={spin.speed} highlight={spin.landed ? spin.index : null} labelRadius={0.74} hub={<Crown className="w-[70%]" />} />}
        </div>
      }
      rules={
        <p>
          The wheel holds the twelve court cards: Jack, Queen and King of each suit. Bet before the countdown ends on the RED team (hearts, diamonds) or BLUE team
          (spades, clubs) at x{(v.odds.red ?? 0).toFixed(2)}, a rank at x{(v.odds["r-K"] ?? 0).toFixed(2)}, a suit at x{(v.odds["s-s"] ?? 0).toFixed(2)}, or one exact card
          at x{(v.odds["c-Ks"] ?? 0).toFixed(2)}. You can back several at once.
        </p>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {spot("red", "RED TEAM", "from-rose-500 to-red-800")}
        {spot("blue", "BLUE TEAM", "from-sky-500 to-blue-800")}
      </div>
      <div className="grid grid-cols-3 gap-2">{Object.entries(RANKS).map(([r, name]) => spot(`r-${r}`, name, "from-amber-500 to-amber-800", { small: true }))}</div>
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(SUITS).map(([s, { sym, name }]) => spot(`s-${s}`, `${sym} ${name}`, red(s) ? "from-rose-400/90 to-rose-800" : "from-slate-500 to-slate-800", { small: true }))}
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {order.map((card) =>
          spot(`c-${card}`, `${card[0]}${SUITS[card[1]].sym}`, "from-[#fffaf0] to-[#e7dcc8]", {
            small: true,
            oddsClass: "text-amber-700",
            className: cn("!text-slate-900 [&>span:first-of-type]:[text-shadow:none]", red(card[1]) && "!text-red-600"),
          }),
        )}
      </div>
    </RoundShell>
  );
}
