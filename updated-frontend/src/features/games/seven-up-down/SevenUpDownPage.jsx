import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import background from "@assets/games/andar-bahar/background.png";
import betSeven from "@assets/games/seven-up-down/bet-seven.png";
import betSevenDown from "@assets/games/seven-up-down/bet-seven-down.png";
import betSevenUp from "@assets/games/seven-up-down/bet-seven-up.png";
import betsClosedImage from "@assets/games/seven-up-down/bets-closed.png";
import dealerImage from "@assets/games/seven-up-down/dealer.png";
import dice1 from "@assets/games/seven-up-down/dice-1.png";
import dice2 from "@assets/games/seven-up-down/dice-2.png";
import dice3 from "@assets/games/seven-up-down/dice-3.png";
import dice4 from "@assets/games/seven-up-down/dice-4.png";
import dice5 from "@assets/games/seven-up-down/dice-5.png";
import dice6 from "@assets/games/seven-up-down/dice-6.png";
import tableImage from "@assets/games/seven-up-down/table.png";
import { sevenUpDownApi } from "@/api/games";
import { SOCKET_NAMESPACES, publicUrl } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { StakeDialog } from "@/features/games/shared/table/StakeDialog";
import { RoundStatus, TableGameLayout } from "@/features/games/shared/table/TableGameLayout";
import { BetsClosedBanner, CountdownNumber } from "@/features/games/shared/table/TableWidgets";
import { useTableRound } from "@/features/games/shared/table/use-table-round";
import { useTableTimer } from "@/features/games/shared/table/use-table-timer";
import { playSound } from "@/lib/hooks/use-audio";
import { cn } from "@/lib/utils";

const DICE = { 1: dice1, 2: dice2, 3: dice3, 4: dice4, 5: dice5, 6: dice6 };
const SEVEN_DOWN = 1;
const SEVEN_UP = 2;
const SEVEN = 3;
const OPTION_NAMES = { [SEVEN_DOWN]: "Seven Down", [SEVEN_UP]: "Seven Up", [SEVEN]: "Seven" };

// After the clock ends: a 3s pause, a 3.1s dice shake, then 5s of result.
const PAUSE_MS = 3000;
const SHAKE_TICKS = 31;
const SHAKE_EVERY_MS = 100;
const SHOW_MS = 5000;

const randomFace = () => Math.floor(Math.random() * 6) + 1;

export default function SevenUpDownPage() {
  const queryClient = useQueryClient();
  const timer = useTableTimer(SOCKET_NAMESPACES.sevenUpDown);
  const [betOption, setBetOption] = useState(null);
  const [lastBet, setLastBet] = useState({ amount: 0, option: 0 });
  const [dice, setDice] = useState(null);
  const [final, setFinal] = useState(null);
  const timers = useRef([]);

  const { data: room } = useQuery({
    queryKey: ["seven-up-down", "room"],
    queryFn: () => sevenUpDownApi.getRoom(),
    select: (res) => (res?.status ? res.data : null),
  });

  const clearTimers = () => {
    timers.current.forEach((id) => {
      clearTimeout(id);
      clearInterval(id);
    });
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const round = useTableRound({
    timer,
    fetchResult: async () => {
      const res = await sevenUpDownApi.getRoundResult({ roomId: room?.room_id });
      return res?.status ? res.data : null;
    },
    holdMs: () => PAUSE_MS + SHAKE_TICKS * SHAKE_EVERY_MS + SHOW_MS,
    onReveal: (result) => {
      setBetOption(null);
      clearTimers();
      timers.current.push(
        setTimeout(() => {
          const sound = playSound(publicUrl("/sounds/dice-shuffle.mp3"));
          let ticks = 0;
          const shake = setInterval(() => {
            ticks += 1;
            setDice({ first: randomFace(), second: randomFace() });
            if (ticks >= SHAKE_TICKS) {
              clearInterval(shake);
              sound.pause();
              setDice({ first: result?.winner_cards?.[0]?.firstDice, second: result?.winner_cards?.[0]?.secondDice });
              setFinal(result);
              refreshProfile();
            }
          }, SHAKE_EVERY_MS);
          timers.current.push(shake);
        }, PAUSE_MS)
      );
    },
    onReset: () => {
      clearTimers();
      setDice(null);
      setFinal(null);
      setLastBet({ amount: 0, option: 0 });
      queryClient.invalidateQueries({ queryKey: ["seven-up-down"] });
    },
  });

  const revealing = round.phase === "revealing";
  const winner = final?.winner_option;
  const sum = final ? Number(final.winner_cards?.[0]?.firstDice) + Number(final.winner_cards?.[0]?.secondDice) : null;

  const choose = (option) => {
    if (round.betOpen) setBetOption(option);
  };

  const betArea = (option, image, className) => (
    <button
      type="button"
      onClick={() => choose(option)}
      className={cn("absolute z-10 transition-[filter] hover:drop-shadow-[8px_4px_6px_#cec200]", className)}
    >
      <img
        src={image}
        alt={`Bet on ${OPTION_NAMES[option]}`}
        className={cn(
          "w-full",
          winner === option && "animate-flash drop-shadow-[2px_8px_6px_#00570e]",
          lastBet.option === option && "drop-shadow-[2px_8px_6px_#cec200]"
        )}
      />
    </button>
  );

  return (
    <>
      <TableGameLayout
        roomId={room?.room_id}
        background={background}
        status={<RoundStatus betOpen={round.betOpen} seconds={timer.seconds} />}
        footer={
          <div className="surface-panel flex items-center justify-between px-5 py-3">
            <span className="text-sm text-muted-foreground">Total Bet Amount</span>
            <span className="text-gold-gradient font-display text-lg font-bold">₹ {lastBet.amount ?? 0}</span>
          </div>
        }
      >
        <div className="absolute bottom-[6%] left-1/2 w-[66%] -translate-x-1/2">
          <img src={tableImage} alt="" className="w-full" />

          <div className="absolute left-1/2 top-[-30%] flex w-[34%] -translate-x-1/2 items-end justify-center gap-[3%]">
            <img src={DICE[dice?.first] ?? DICE[1]} alt="First dice" className="w-[22%]" />
            <img src={dealerImage} alt="Dealer" className="w-[52%]" />
            <img src={DICE[dice?.second] ?? DICE[6]} alt="Second dice" className="w-[22%]" />
          </div>

          {betArea(SEVEN_DOWN, betSevenDown, "left-[12%] top-[9%] w-[25%]")}
          {betArea(SEVEN, betSeven, "bottom-[41%] right-[33%] w-[33.5%]")}
          {betArea(SEVEN_UP, betSevenUp, "right-[11.5%] top-[7.5%] w-[25%]")}

          <div className="absolute left-1/2 top-[64%] -translate-x-1/2 text-center">
            {!revealing && <CountdownNumber value={timer.seconds} className="text-[5cqw]" />}
            {final && (
              <div className="space-y-1">
                <CountdownNumber value={sum} className="text-[5cqw]" />
                {lastBet.option !== 0 && (
                  <p className="text-gold-gradient font-display text-[2.4cqw] font-extrabold">
                    {lastBet.option === winner ? "You Win" : "You Loss"}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {!timer.betOpen && !revealing && <BetsClosedBanner image={betsClosedImage} />}
      </TableGameLayout>

      <StakeDialog
        open={betOption != null && round.betOpen}
        onOpenChange={(open) => !open && setBetOption(null)}
        title="7 Up and Down"
        subtitle={`Bet on ${OPTION_NAMES[betOption] ?? ""}`}
        onPlace={(amount) => sevenUpDownApi.placeBet({ amount, option: betOption, room: room?.room_id })}
        onPlaced={(res) => setLastBet({ amount: res?.data?.bet_amount, option: res?.data?.choose_option_id })}
      />
    </>
  );
}
