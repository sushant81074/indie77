import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import cardBack from "@assets/games/table/card-back.png";
import dealerImage from "@assets/games/table/dealer.png";
import background from "@assets/games/dragon-tiger/background.png";
import cardDragon from "@assets/games/dragon-tiger/card-dragon.png";
import cardTie from "@assets/games/dragon-tiger/card-tie.png";
import cardTiger from "@assets/games/dragon-tiger/card-tiger.png";
import dragonImage from "@assets/games/dragon-tiger/dragon.png";
import tableImage from "@assets/games/dragon-tiger/table.png";
import tableTop from "@assets/games/dragon-tiger/table-top.png";
import tigerImage from "@assets/games/dragon-tiger/tiger.png";
import tigerScratch from "@assets/games/dragon-tiger/tiger-scratch.png";
import winnerLight from "@assets/games/dragon-tiger/winner-light.png";
import { dragonTigerApi } from "@/api/games";
import { SOCKET_NAMESPACES, assetUrl } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { StakeDialog } from "@/features/games/shared/table/StakeDialog";
import { RoundStatus, TableGameLayout } from "@/features/games/shared/table/TableGameLayout";
import { TableResultDialog } from "@/features/games/shared/table/TableResultDialog";
import { BetsClosedBanner, CountdownNumber, PlayerSeat, ResultStrip } from "@/features/games/shared/table/TableWidgets";
import { useTableRound } from "@/features/games/shared/table/use-table-round";
import { useTableTimer } from "@/features/games/shared/table/use-table-timer";
import { cn } from "@/lib/utils";

const DRAGON = 1;
const TIGER = 2;
const TIE = 3;
const WINNER_NAMES = { [DRAGON]: "Dragon", [TIGER]: "Tiger", [TIE]: "Tie" };
const STRIP_LABELS = { [DRAGON]: "D", [TIGER]: "Ti", [TIE]: "T" };
const RESULT_HOLD_MS = 3000;

// Each dealt card says which side it belongs to (`option_id`). Older rounds
// without it: the higher card goes to the winner, and a tie shows both
// (same-rank) cards one per side.
const revealedCards = (result) => {
  const cards = result?.winner_cards ?? [];
  const bySide = (side) => cards.find((card) => card.option_id === side);
  if (bySide(DRAGON) && bySide(TIGER)) return { dragon: bySide(DRAGON), tiger: bySide(TIGER) };

  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  if (result?.winner_option === TIGER) return { dragon: sorted[1], tiger: sorted[0] };
  return { dragon: sorted[0], tiger: sorted[1] };
};

const resultTitle = (result) =>
  result?.is_play ? (result?.totalWinningAmount === 0 ? "You Lost" : "You Win") : "Winner Is";

const highlight = "border-2 border-yellow-400 shadow-2xl shadow-yellow-400 animate-flash";

export default function DragonTigerPage() {
  const queryClient = useQueryClient();
  const timer = useTableTimer(SOCKET_NAMESPACES.dragonTiger);
  const [betOption, setBetOption] = useState(null);
  const [showDialog, setShowDialog] = useState(false);

  const { data: room } = useQuery({
    queryKey: ["dragon-tiger", "room"],
    queryFn: () => dragonTigerApi.getRoom(),
    select: (res) => (res?.status ? res.data : null),
  });
  const { data: recent = [] } = useQuery({
    queryKey: ["dragon-tiger", "winning-history"],
    queryFn: () => dragonTigerApi.getWinningHistory(),
    select: (res) => (res?.data ?? []).map((row) => row.winner_option),
  });

  const round = useTableRound({
    timer,
    fetchResult: async () => {
      const res = await dragonTigerApi.getRoundResult({ roomId: room?.room_id });
      return res?.status ? res.data : null;
    },
    holdMs: () => RESULT_HOLD_MS,
    onReveal: () => {
      setBetOption(null);
      setShowDialog(true);
      refreshProfile();
    },
    onReset: () => {
      setShowDialog(false);
      queryClient.invalidateQueries({ queryKey: ["dragon-tiger"] });
    },
  });

  const revealing = round.phase === "revealing";
  const winner = revealing ? round.result?.winner_option : null;
  const cards = revealing ? revealedCards(round.result) : null;

  const choose = (option) => {
    if (round.betOpen) setBetOption(option);
  };

  return (
    <>
      <TableGameLayout
        roomId={room?.room_id}
        background={background}
        status={<RoundStatus betOpen={round.betOpen} seconds={timer.seconds} />}
      >
        <div className="absolute bottom-[3%] left-1/2 w-[62%] -translate-x-1/2">
          <img src={tableImage} alt="" className="w-full" />
          <img src={tableTop} alt="" className="absolute left-1/2 top-0 w-3/4 -translate-x-1/2" />

          {/* Dealer row: dragon, dealt cards, dealer, tiger */}
          <div className="absolute inset-x-0 top-[-49%] grid grid-cols-3 items-end">
            <img src={dragonImage} alt="Dragon" className="w-full" />
            <div className="flex items-end justify-center">
              <img
                src={cards?.dragon?.card_image ? assetUrl(cards.dragon.card_image) : cardBack}
                crossOrigin="anonymous"
                alt="Dragon card"
                className={cn("mb-[12%] w-[20%] rounded-md", (winner === DRAGON || winner === TIE) && "animate-pulse border-2 border-yellow-500 shadow-xl shadow-yellow-500")}
              />
              <img src={dealerImage} alt="Dealer" className="w-[60%]" />
              <img
                src={cards?.tiger?.card_image ? assetUrl(cards.tiger.card_image) : cardBack}
                crossOrigin="anonymous"
                alt="Tiger card"
                className={cn("mb-[12%] w-[20%] rounded-md", (winner === TIGER || winner === TIE) && "animate-pulse border-2 border-yellow-500 shadow-xl shadow-yellow-500")}
              />
            </div>
            <img src={tigerImage} alt="Tiger" className="w-full" />
          </div>

          <ResultStrip items={recent.map((value) => STRIP_LABELS[value] ?? "T")} className="absolute left-1/2 top-[12%] w-3/4 -translate-x-1/2" />

          <div
            className="absolute bottom-[8%] left-1/2 flex h-[62%] w-[85%] -translate-x-1/2 items-center justify-center gap-[2%]"
            style={{ transform: "translateX(-50%) perspective(1180px) rotateX(21deg)" }}
          >
            <button
              type="button"
              onClick={() => choose(DRAGON)}
              className={cn("relative flex h-[90%] w-[90%] items-center justify-center rounded-2xl bg-[#334888] p-2 transition-transform hover:scale-[1.02]", winner === DRAGON && highlight)}
            >
              <img src={cardDragon} alt="Bet on Dragon" className="h-full w-[70%] object-contain" />
              {winner === DRAGON && <img src={winnerLight} alt="" className="absolute bottom-4 h-1/2 animate-flash" />}
            </button>
            <button
              type="button"
              onClick={() => choose(TIE)}
              className={cn("relative flex h-[90%] w-[90%] items-center justify-center rounded-2xl bg-[#266a6a] p-2 transition-transform hover:scale-[1.02]", winner === TIE && highlight)}
            >
              <img src={cardTie} alt="Bet on Tie" className="h-full w-[90%] object-contain opacity-30" />
              {!revealing && <CountdownNumber value={timer.seconds} className="absolute text-[7cqw]" />}
            </button>
            <button
              type="button"
              onClick={() => choose(TIGER)}
              className={cn("relative flex h-[90%] w-[90%] items-center justify-center rounded-2xl bg-[#a86c4d] p-2 transition-transform hover:scale-[1.02]", winner === TIGER && highlight)}
            >
              <img src={cardTiger} alt="Bet on Tiger" className="h-full w-[70%] object-contain" />
              {winner === TIGER && <img src={tigerScratch} alt="" className="absolute h-3/4 animate-pop-in" />}
            </button>
          </div>

          <PlayerSeat className="bottom-[-8%] left-1/2 -translate-x-1/2" />
          <PlayerSeat className="bottom-0 right-[-1%]" />
          <PlayerSeat className="bottom-0 left-[-1%]" />
          <PlayerSeat className="right-[1%] top-4" />
          <PlayerSeat className="left-[1%] top-4" />
        </div>

        {!timer.betOpen && !revealing && <BetsClosedBanner />}
      </TableGameLayout>

      <StakeDialog
        open={betOption != null && round.betOpen}
        onOpenChange={(open) => !open && setBetOption(null)}
        title="Dragon Tiger"
        subtitle={`Bet on ${WINNER_NAMES[betOption] ?? ""}`}
        onPlace={(amount) => dragonTigerApi.placeBet({ amount, option: betOption, room: room?.room_id })}
      />
      <TableResultDialog
        open={showDialog}
        onOpenChange={setShowDialog}
        title={resultTitle(round.result)}
        winner={WINNER_NAMES[round.result?.winner_option] ?? "Tiger"}
      />
    </>
  );
}
