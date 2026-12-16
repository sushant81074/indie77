import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import cardBack from "@assets/games/table/card-back.png";
import dealerImage from "@assets/games/table/dealer.png";
import background from "@assets/games/andar-bahar/background.png";
import tableImage from "@assets/games/andar-bahar/table.png";
import { andarBaharApi } from "@/api/games";
import { SOCKET_NAMESPACES, assetUrl } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { StakeDialog } from "@/features/games/shared/table/StakeDialog";
import { RoundStatus, TableGameLayout } from "@/features/games/shared/table/TableGameLayout";
import { TableResultDialog } from "@/features/games/shared/table/TableResultDialog";
import { BetsClosedBanner, CountdownNumber, PlayerSeat, ResultStrip } from "@/features/games/shared/table/TableWidgets";
import { useTableRound } from "@/features/games/shared/table/use-table-round";
import { useTableTimer } from "@/features/games/shared/table/use-table-timer";
import { cn } from "@/lib/utils";

const ANDAR = 1;
const BAHAR = 2;
const DEAL_EVERY_MS = 1000;
const RESULT_HOLD_MS = 3000;

const openCards = (result) => ({
  andar: result?.winner_detail?.andar_open_cards ?? [],
  bahar: result?.winner_detail?.bahar_open_cards ?? [],
});

// Cards are dealt one per second until the winning side's last card.
const dealCount = (result) => {
  const { andar, bahar } = openCards(result);
  return result?.winner_option === ANDAR ? andar.length : bahar.length;
};

const resultTitle = (result) => (result?.is_play ? (result?.is_win ? "You Win" : "You Lost") : "Winner Is");

function DealtCard({ card }) {
  return (
    <img
      src={card?.suit_image ? assetUrl(card.suit_image) : cardBack}
      crossOrigin="anonymous"
      alt=""
      className="absolute right-[35%] top-[38%] w-[22%] rounded-md shadow-lg"
    />
  );
}

export default function AndarBaharPage() {
  const queryClient = useQueryClient();
  const timer = useTableTimer(SOCKET_NAMESPACES.andarBahar);
  const [betOption, setBetOption] = useState(null);
  const [dealIndex, setDealIndex] = useState(null);
  const [showDialog, setShowDialog] = useState(false);
  const dealTimer = useRef();

  const { data: roomRes } = useQuery({
    queryKey: ["andar-bahar", "room"],
    queryFn: () => andarBaharApi.getRoom(),
    select: (res) => (res?.status ? { room: res.data, dealCard: res.openCardImg } : null),
  });
  const room = roomRes?.room;
  const { data: recent = [] } = useQuery({
    queryKey: ["andar-bahar", "winning-history"],
    queryFn: () => andarBaharApi.getWinningHistory(),
    select: (res) => (res?.data ?? []).map((row) => row.winner_option),
  });

  useEffect(() => () => clearInterval(dealTimer.current), []);

  const round = useTableRound({
    timer,
    fetchResult: async () => {
      const res = await andarBaharApi.getRoundResult({ roomId: room?.room_id });
      return res?.status ? res.data : null;
    },
    isReady: (result) => openCards(result).andar.length > 0,
    holdMs: (result) => dealCount(result) * DEAL_EVERY_MS + RESULT_HOLD_MS,
    onReveal: (result) => {
      setBetOption(null);
      refreshProfile();
      const total = dealCount(result);
      let index = 0;
      clearInterval(dealTimer.current);
      dealTimer.current = setInterval(() => {
        setDealIndex(index);
        index += 1;
        if (index >= total) {
          clearInterval(dealTimer.current);
          setShowDialog(true);
        }
      }, DEAL_EVERY_MS);
    },
    onReset: () => {
      clearInterval(dealTimer.current);
      setDealIndex(null);
      setShowDialog(false);
      queryClient.invalidateQueries({ queryKey: ["andar-bahar"] });
    },
  });

  const revealing = round.phase === "revealing";
  const { andar, bahar } = openCards(round.result);

  const choose = (option) => {
    if (round.betOpen) setBetOption(option);
  };

  const side = (option, label, cards) => (
    <button
      type="button"
      onClick={() => choose(option)}
      className={cn(
        "absolute h-full w-[33%] bg-black/30 transition-colors hover:bg-black/40",
        option === ANDAR ? "left-0" : "right-0",
        revealing && round.result?.winner_option === option && "bg-yellow-400/20"
      )}
    >
      <span className="text-gold-gradient absolute inset-x-0 top-[6%] font-display text-[2cqw] font-bold">{label}</span>
      {dealIndex != null && cards[dealIndex] && <DealtCard card={cards[dealIndex]} />}
      {round.betOpen && (
        <span className="text-gold-gradient absolute inset-x-0 bottom-[8%] animate-pulse font-display text-[1.6cqw] font-semibold">
          Place Bet
        </span>
      )}
    </button>
  );

  return (
    <>
      <TableGameLayout
        roomId={room?.room_id}
        background={background}
        status={<RoundStatus betOpen={round.betOpen} seconds={timer.seconds} />}
      >
        <div className="absolute bottom-[4%] left-1/2 w-[68%] -translate-x-1/2">
          <img src={tableImage} alt="" className="w-full" />
          <img src={dealerImage} alt="Dealer" className="absolute left-1/2 top-[-29%] w-[13%] -translate-x-1/2" />

          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative h-[70%] w-[84%] overflow-hidden rounded-full">
              {side(ANDAR, "Andar", andar)}
              <div className="absolute left-1/2 top-[10%] flex -translate-x-1/2 flex-col items-center">
                {roomRes?.dealCard ? (
                  <img src={assetUrl(roomRes.dealCard)} crossOrigin="anonymous" alt="Deal card" className="w-[7cqw] rounded-md" />
                ) : (
                  <span className="block h-[10cqw] w-[7cqw] bg-black/30" />
                )}
                <p className="text-gold-gradient mt-2 font-display text-[1.6cqw] font-bold">Deal Card</p>
                {!revealing && <CountdownNumber value={timer.seconds} className="mt-[1cqw] text-[5cqw]" />}
              </div>
              {side(BAHAR, "Bahar", bahar)}
            </div>
          </div>

          <ResultStrip
            items={recent.map((value) => (value === ANDAR ? "A" : "B"))}
            className="absolute left-1/2 top-[102%] w-3/4 -translate-x-1/2"
          />

          <PlayerSeat className="bottom-[-2%] left-1/2 -translate-x-1/2" />
          <PlayerSeat className="bottom-0 right-[18%]" />
          <PlayerSeat className="bottom-0 left-[18%]" />
          <PlayerSeat className="right-[18%] top-0" />
          <PlayerSeat className="left-[18%] top-0" />
        </div>

        {!timer.betOpen && !revealing && (timer.seconds ?? 0) > 2 && <BetsClosedBanner />}
      </TableGameLayout>

      <StakeDialog
        open={betOption != null && round.betOpen}
        onOpenChange={(open) => !open && setBetOption(null)}
        title="Andar Bahar"
        subtitle={`Bet on ${betOption === ANDAR ? "Andar" : "Bahar"}`}
        onPlace={(amount) => andarBaharApi.placeBet({ amount, option: betOption, room: room?.room_id })}
      />
      <TableResultDialog
        open={showDialog}
        onOpenChange={setShowDialog}
        title={resultTitle(round.result)}
        winner={round.result?.winner_option === ANDAR ? "Andar" : "Bahar"}
      />
    </>
  );
}
