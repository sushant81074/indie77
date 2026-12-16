import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eraser, Repeat2 } from "lucide-react";
import { Navigate, useParams } from "react-router-dom";

import { CHIP_VALUES, Chip, StakeMarker } from "@/features/games/tables/Chips";
import { TABLES } from "@/features/games/tables/Felts";
import { BaccaratRoads } from "@/features/games/tables/BaccaratRoads";
import BattleCricketPage from "@/features/games/tables/BattleCricketPage";
import BozoPage from "@/features/games/tables/BozoPage";
import LuckyBallPage from "@/features/games/tables/LuckyBallPage";
import MagicDicePage from "@/features/games/tables/MagicDicePage";
import NonStopMatchPage from "@/features/games/tables/NonStopMatchPage";
import RockPaperScissorsPage from "@/features/games/tables/RockPaperScissorsPage";
import DoubleRollPage from "@/features/games/tables/DoubleRollPage";
import FindTheStonePage from "@/features/games/tables/FindTheStonePage";
import GoalPenaltyPage from "@/features/games/tables/GoalPenaltyPage";
import SpinStrikePage from "@/features/games/tables/SpinStrikePage";
import TimedLotteryPage, { familyOf } from "@/features/games/tables/TimedLotteryPage";
import ColorSpinPage from "@/features/games/tables/ColorSpinPage";
import CricketWheelPage from "@/features/games/tables/CricketWheelPage";
import PokerKingPage from "@/features/games/tables/PokerKingPage";
import DreamWheelPage from "@/features/games/tables/DreamWheelPage";
import BigSmallPage from "@/features/games/tables/BigSmallPage";
import FishPrawnCrabPage from "@/features/games/tables/FishPrawnCrabPage";
import SpeedLotoPage from "@/features/games/tables/SpeedLotoPage";
import SevenUpDownPage from "@/features/games/tables/SevenUpDownPage";
import { sfx } from "@/features/games/art/sfx";
import { useRoundCalls } from "@/features/games/art/use-round-calls";
import { voice } from "@/features/games/art/voice";
import { useServerClock, useTableGame } from "@/features/games/tables/use-table-game";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/ui/button";

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const GROUP_TITLES = {
  main: null,
  side: "Side bets",
  cards: "Cards dealt before the match",
  joker: "Joker colour",
  dragon: "Dragon card",
  tiger: "Tiger card",
  lion: "Lion card",
  parity: "Odd or even",
  colour: "Colour",
  lines: "Lines (a 7 loses every line)",
  suit: "Suit",
  type: "Picture or number",
};
const RULES = {
  dragontiger: "One card each to Dragon and Tiger; the higher card wins (Ace low, King high). Equal cards are a tie: Dragon and Tiger bets get half back.",
  dtl: "One card each to Dragon, Tiger and Lion; the highest card wins (Ace low). Equal top cards go to the higher suit: spades, hearts, clubs, diamonds.",
  andarbahar: "A joker card is turned up, then cards go to Andar and Bahar in turn (Andar first) until one matches the joker's rank; that side wins.",
  teenpatti:
    "Player A and Player B get three cards each. Trail > pure sequence > sequence > colour > pair > high card (A-K-Q, then A-2-3, top the sequences). A tie returns A and B bets.",
  baccarat:
    "Player and Banker get two or three cards by the standard third-card rules; nearest to 9 wins (pictures and 10s count 0). A tie returns Player and Banker bets.",
  baccaratlive:
    "Punto banco from a real 8-deck shoe that everyone at the table watches go down: the first card is turned and that many burned, and the coup the cut card comes out in is the shoe's last. Player and Banker get two or three cards by the standard third-card rules; nearest to 9 wins. Fixed payouts: Player 1:1, Banker 1:1 less 5% (0.95:1), Tie 8:1 (Player and Banker bets come back), Player Pair and Banker Pair 11:1. The roads show every coup of the shoe so far.",
  blackjack:
    "Player and Dealer both draw to 17 and stand on 17 or more. Blackjack (two-card 21) beats any other 21; a busted Player loses. Equal totals push and return Player and Dealer bets.",
  lucky7:
    "One card from a fresh deck. Low wins on A to 6, High on 8 to K, and Lucky 7 only on the 7 (a 7 loses Low, High and every line). Odd is A, 3, 5, 7, 9, J, K.",
  updown7:
    "One card from a fresh deck. 7 Down wins on A to 6, 7 Up on 8 to K, and Exactly 7 only on a 7. Side bets on the card's colour, suit, and picture (J, Q, K) or number (A to 10).",
  aaa: "One card from a fresh deck. Amar wins on A to 6, Akbar on 7 to 10, Anthony on J, Q or K. Side bets on odd (A, 3, 5, 7, 9, J, K) or even, colour and suit.",
  redblack:
    "Three cards from a fresh deck. Red wins with two or three red cards, Black with two or three black ones. Side bets: all three red, all three black, any pair, and all three of one suit.",
  muflis:
    "Teen Patti with the rankings turned upside down: the lowest hand wins. High card beats pair, pair beats colour, and a trail is the worst hand (5-3-2 of mixed suits is the best). A tie returns A and B bets.",
};

/** Where the round is: taking bets, dealing (cards revealed one by one), or showing the result. */
function usePhase(round, serverNow, sequenceLength) {
  const takingBets = round?.status === "betting";
  const settledAt = round?.settled_at ? new Date(round.settled_at).getTime() : 0;
  const revealEnd = settledAt + (round?.reveal_ms ?? 0);
  const live = Boolean(round) && (takingBets || serverNow() < revealEnd + 500);
  const now = useServerClock(live, serverNow);
  if (!round || round.status === "closed") return { phase: "waiting", shown: 0, countdown: 0 };
  if (takingBets) {
    const left = Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000);
    return { phase: left > 0 ? "betting" : "closing", shown: 0, countdown: left };
  }
  const interval = Math.max(220, ((round.reveal_ms ?? 2000) - 1300) / Math.max(1, sequenceLength));
  const shown = Math.max(0, Math.min(sequenceLength, Math.floor((now - settledAt - 400) / interval) + 1));
  const done = shown >= sequenceLength && now >= revealEnd - 300;
  const nextIn = round.next_at ? Math.max(0, (new Date(round.next_at).getTime() - now) / 1000) : 0;
  return { phase: done ? "result" : "dealing", shown, countdown: nextIn };
}

function BetSpot({ bet, stake, mine, onClick, disabled, won, main, accent }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative flex flex-col items-center justify-center rounded-xl border-2 px-2 text-white transition-all enabled:hover:-translate-y-0.5 enabled:hover:border-white/60 disabled:cursor-not-allowed",
        main ? "min-h-[86px] bg-black/30" : "min-h-[58px] bg-black/20",
        won ? "border-amber-300 bg-amber-300/20 shadow-[0_0_24px_rgba(252,211,77,0.45)]" : "border-white/15",
      )}
      style={won ? undefined : { boxShadow: mine ? `inset 0 0 0 1px ${accent}` : undefined }}
    >
      <span className={cn("font-display font-black uppercase tracking-wide", main ? "text-base" : "text-[11px]")}>{bet.label}</span>
      <span className={cn("font-semibold tabular-nums text-amber-200", main ? "text-sm" : "text-[11px]")}>{floor2(bet.odds).toFixed(2)}x</span>
      {stake?.amount > 0 && (
        <span className="text-[10px] text-white/60">
          ₹{stake.amount.toLocaleString("en-IN")} · {stake.players}
        </span>
      )}
      <StakeMarker amount={mine} />
    </button>
  );
}

function TableGame({ gameKey }) {
  const table = TABLES[gameKey];
  const game = useTableGame(gameKey);
  const { data: profile } = useBalancePolling();
  const [chip, setChip] = useState(100);
  const [busy, setBusy] = useState(false);
  const result = game.round?.result ?? null;
  const sequence = useMemo(() => table.sequence(result), [table, result]);
  const { phase, shown, countdown } = usePhase(game.round, game.serverNow, sequence.length);
  const roundNo = game.round?.round_no;
  const closed = Boolean(game.config && !game.config.enabled);
  const betting = phase === "betting" && !closed;
  useRoundCalls({ open: betting, left: countdown });
  // A card sound as each card turns, and the winner called out.
  const dealt = useRef(0);
  useEffect(() => {
    if (phase === "dealing" && shown > dealt.current) sfx.flip();
    dealt.current = phase === "dealing" || phase === "result" ? shown : 0;
  }, [phase, shown]);
  const called = useRef(null);
  useEffect(() => {
    if (phase !== "result" || called.current === roundNo) return;
    called.current = roundNo;
    const label = table.winnerLabel[result?.winner];
    if (label) voice.call(label);
  }, [phase, roundNo, result, table]);

  const myOn = (roundNumber) => game.mine.filter((b) => b.round_no === roundNumber);
  const current = myOn(roundNo);
  const myStake = (key) => current.filter((b) => b.key === key).reduce((s, b) => s + b.amount, 0);
  const staked = current.reduce((s, b) => s + b.amount, 0);
  const previous = myOn(roundNo - 1);

  // Once the cards are out, say what this round paid the player (once).
  const announced = useRef(null);
  useEffect(() => {
    if (phase !== "result" || announced.current === roundNo || current.length === 0) return;
    if (current.some((b) => b.status === "active")) return;
    announced.current = roundNo;
    const paid = current.reduce((s, b) => s + (b.payout ?? 0), 0);
    const stakedThisRound = current.reduce((s, b) => s + b.amount, 0);
    // A refund (push or half back) isn't a win.
    if (paid > stakedThisRound) {
      sfx.win();
      setTimeout(() => voice.result({ win: paid, multiplier: paid / stakedThisRound }), 1200);
      notifySuccess(`You won ${formatINR(paid)} this round`);
    }
    else if (paid > 0) notifySuccess(`${formatINR(paid)} back this round`);
  }, [phase, roundNo, current]);

  const place = async (key, amount = chip) => {
    setBusy(true);
    try {
      await game.placeBet(key, amount);
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(false);
    }
  };
  const repeat = async () => {
    for (const b of previous) await place(b.key, b.amount);
  };
  const clear = async () => {
    setBusy(true);
    try {
      await game.clearBets();
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(false);
    }
  };

  const groups = useMemo(() => {
    const byGroup = new Map();
    for (const bet of game.config?.bets ?? []) byGroup.set(bet.group, [...(byGroup.get(bet.group) ?? []), bet]);
    return [...byGroup.entries()];
  }, [game.config]);
  const winnerKey = phase === "result" ? result?.winner : null;
  const Felt = table.Felt;
  const status = closed
    ? "Closed"
    : phase === "betting"
      ? "Place your bets"
      : phase === "closing"
        ? "Betting closed"
        : phase === "dealing"
          ? "Dealing…"
          : phase === "result"
            ? table.winnerLabel[result?.winner]
            : "Waiting";

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
            {game.history.map((h, i) => {
              const [text, colour] = table.bead[h.winner] ?? ["?", "#64748b"];
              return (
                <span
                  key={h.round_no}
                  title={`Round ${h.round_no}`}
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white",
                    i === 0 && "ring-2 ring-white/70",
                  )}
                  style={{ background: colour }}
                >
                  {text}
                </span>
              );
            })}
          </div>
          {/* The header shows the balance on phones. */}
          <p className="text-gold-gradient hidden shrink-0 font-display text-lg font-bold sm:block">{formatINR(profile?.user?.wallet_balance)}</p>
        </div>

        <section
          className="relative overflow-hidden rounded-3xl border-4 border-[#5b3a1a] p-3 shadow-[inset_0_0_80px_rgba(0,0,0,0.55),0_12px_40px_rgba(0,0,0,0.5)] sm:p-5"
          style={{ background: table.felt }}
        >
          <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4">
            <div>
              <p className="font-display text-xl font-black tracking-tight text-white drop-shadow sm:text-2xl">{table.name}</p>
              <p className="text-xs text-white/60">Round {roundNo ?? "—"}</p>
            </div>
            <div className="text-right">
              <p className={cn("text-sm font-bold uppercase tracking-widest", phase === "result" ? "text-amber-300" : "text-white/85")}>{status}</p>
              {(phase === "betting" || phase === "result") && (
                <p className="font-display text-3xl font-black tabular-nums text-white">
                  {Math.ceil(countdown)}
                  <span className="text-base">s</span>
                </p>
              )}
            </div>
          </div>
          {phase === "betting" && (
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.min(100, (countdown / (game.config?.betting_seconds ?? 15)) * 100)}%`, background: table.accent }}
              />
            </div>
          )}
          <Felt result={phase === "dealing" || phase === "result" ? result : null} shown={shown} done={phase === "result"} />
          {closed && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/70 p-6 text-center backdrop-blur-sm">
              <p className="rounded-full bg-rose-600 px-4 py-1 text-xs font-black uppercase tracking-[0.3em] text-white">Table closed</p>
              <p className="font-display text-xl font-bold text-white">{table.name} is closed right now</p>
              <p className="max-w-sm text-sm text-white/70">Any bet on the open round has been refunded to your wallet. The table reopens soon.</p>
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border bg-gradient-to-b from-[#1a1625] to-[#0f0c17] p-3 sm:p-4">
          {groups.map(([group, bets]) => (
            <div key={group} className="space-y-1.5">
              {GROUP_TITLES[group] && <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{GROUP_TITLES[group]}</p>}
              <div
                className={cn(
                  "grid gap-2",
                  group === "main"
                    ? bets.length === 2
                      ? "grid-cols-2"
                      : "grid-cols-3"
                    : bets.length === 2
                      ? "grid-cols-2"
                      : bets.length > 4
                        ? "grid-cols-4"
                        : "grid-cols-2 sm:grid-cols-4",
                )}
              >
                {bets.map((bet) => (
                  <BetSpot
                    key={bet.key}
                    bet={bet}
                    main={group === "main"}
                    accent={table.accent}
                    stake={game.stakes[bet.key]}
                    mine={myStake(bet.key)}
                    disabled={!betting || busy || !game.config?.enabled}
                    won={phase === "result" && (winnerKey === bet.key || current.some((b) => b.key === bet.key && b.status === "won"))}
                    onClick={() => place(bet.key)}
                  />
                ))}
              </div>
            </div>
          ))}
          {/* The chips stay on screen while the board is: pinned to the bottom as it scrolls. */}
          <div className="sticky bottom-0 z-20 -mx-3 -mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-b-2xl border-t bg-[#0f0c17]/95 px-3 py-2.5 backdrop-blur sm:-mx-4 sm:-mb-4 sm:px-4">
            <div className="flex items-center gap-1.5">
              {CHIP_VALUES.map((value) => (
                <Chip key={value} value={value} size={40} selected={chip === value} onClick={() => setChip(value)} />
              ))}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                On the table <span className="font-semibold text-foreground">{formatINR(staked)}</span>
              </span>
              <Button variant="outline" size="sm" disabled={!betting || busy || previous.length === 0 || current.length > 0} onClick={repeat}>
                <Repeat2 /> Repeat
              </Button>
              <Button variant="outline" size="sm" disabled={!betting || busy || current.length === 0} onClick={clear}>
                <Eraser /> Clear
              </Button>
            </div>
          </div>
        </section>
        {table.roads && <ShoeRoads game={game} phase={phase} result={result} />}
      </div>

      <aside className="space-y-4">
        <section className="surface-panel space-y-2 p-5 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">How it plays</p>
          <p>{RULES[gameKey]}</p>
          {game.config && !table.roads && (
            <p>
              Every bet returns {Math.round(game.config.rtp * 100)}% on average; the odds on each spot are what a win pays, stake included. Bets ₹
              {game.config.min_bet} to ₹{game.config.max_bet.toLocaleString("en-IN")} per spot.
            </p>
          )}
        </section>
        <MyBets game={game} table={table} />
      </aside>
    </div>
  );
}

/** A shoe table's roads: as loaded, then updated once each coup's result is shown. */
function ShoeRoads({ game, phase, result }) {
  const { setShoe } = game;
  useEffect(() => {
    if (phase === "result" && result?.road) setShoe({ ...result.shoe, road: result.road });
  }, [phase, result, setShoe]);
  return <BaccaratRoads shoe={game.shoe} road={game.shoe?.road} />;
}

function MyBets({ game, table }) {
  const { data: rows = [] } = useQuery({
    queryKey: ["tables", game.game, "my-bets"],
    queryFn: () => game.api.getMyBets({ limit: 25 }),
    select: (res) => res?.data ?? [],
  });
  const label = (key) => game.config?.bets.find((b) => b.key === key)?.label ?? key;
  return (
    <section className="surface-panel p-5">
      <p className="mb-3 text-sm font-semibold">My bets</p>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground">No settled bets yet.</p>
      ) : (
        <div className="space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row._id} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-2 rounded-md bg-secondary/40 px-2.5 py-1.5">
              <span className="text-muted-foreground">#{row.round_no}</span>
              <span className="truncate">
                {label(row.key)} <span className="text-muted-foreground">· {table.winnerLabel[row.winner] ?? ""}</span>
              </span>
              <span className="tabular-nums">{formatINR(row.amount)}</span>
              <span
                className={cn(
                  "w-20 text-right font-semibold tabular-nums",
                  row.payout > row.amount ? "text-success" : row.payout > 0 ? "text-amber-300" : "text-muted-foreground",
                )}
              >
                {row.payout > 0 ? formatINR(row.payout) : "Lost"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function TablePage() {
  const { game } = useParams();
  if (game === "findthestone") return <FindTheStonePage />;
  if (game === "goalpenalty") return <GoalPenaltyPage />;
  if (game === "battlecricket") return <BattleCricketPage />;
  if (game === "spinstrike") return <SpinStrikePage />;
  if (game === "doubleroll") return <DoubleRollPage />;
  if (game === "bozo") return <BozoPage />;
  if (game === "magicdice") return <MagicDicePage />;
  if (game === "rps") return <RockPaperScissorsPage />;
  if (game === "luckyball") return <LuckyBallPage />;
  if (game === "nonstopmatch") return <NonStopMatchPage />;
  if (game === "colorspin") return <ColorSpinPage />;
  if (game === "cricketwheel") return <CricketWheelPage />;
  if (game === "pokerking") return <PokerKingPage />;
  if (game === "dreamwheel") return <DreamWheelPage />;
  if (game === "bigsmall") return <BigSmallPage />;
  if (game === "fishprawncrab") return <FishPrawnCrabPage />;
  if (game === "speedloto") return <SpeedLotoPage />;
  if (game === "sevenupdown") return <SevenUpDownPage />;
  if (game === "striker") return <Navigate to="/arcade/striker" replace />;
  if (familyOf(game)) return <TimedLotteryPage key={familyOf(game)} game={game} />;
  if (!TABLES[game]) return <Navigate to="/" replace />;
  return <TableGame key={game} gameKey={game} />;
}
