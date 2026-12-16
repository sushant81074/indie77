import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";

import background from "@assets/games/number-roulette/background.png";
import chip10 from "@assets/games/number-roulette/chip-10.png";
import chip50 from "@assets/games/number-roulette/chip-50.png";
import chip200 from "@assets/games/number-roulette/chip-200.png";
import chip1000 from "@assets/games/number-roulette/chip-1000.png";
import chip5000 from "@assets/games/number-roulette/chip-5000.png";
import { numberRouletteApi } from "@/api/games";
import { SOCKET_NAMESPACES, publicUrl } from "@/config/env";
import {applyWallet, refreshProfile } from "@/features/account/profile-query";
import { RouletteBoard } from "@/features/games/number-roulette/RouletteBoard";
import { RouletteWheel } from "@/features/games/number-roulette/RouletteWheel";
import { RoundStatus, TableGameLayout } from "@/features/games/shared/table/TableGameLayout";
import { TableResultDialog } from "@/features/games/shared/table/TableResultDialog";
import { useTableRound } from "@/features/games/shared/table/use-table-round";
import { useTableTimer } from "@/features/games/shared/table/use-table-timer";
import { formatDate } from "@/lib/format";
import { useAudio, playSound } from "@/lib/hooks/use-audio";
import { notifyError } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/ui/empty-state";

const CHIPS = [
  { value: 10, image: chip10 },
  { value: 50, image: chip50 },
  { value: 200, image: chip200 },
  { value: 1000, image: chip1000 },
  { value: 5000, image: chip5000 },
];
const RESULT_HOLD_MS = 7000;
const POPUP_DELAY_MS = 1200;

// "00" is sent to the backend as option 37.
const toOption = (numbers) => (numbers[0] === "00" ? [37] : numbers);

export default function NumberRoulettePage() {
  const queryClient = useQueryClient();
  const timer = useTableTimer(SOCKET_NAMESPACES.roulette);
  const [chipIndex, setChipIndex] = useState(0);
  const [placed, setPlaced] = useState({});
  const [betTotal, setBetTotal] = useState(0);
  const [popup, setPopup] = useState(false);
  const popupTimer = useRef();

  useAudio(publicUrl("/sounds/roulette-game.mp3"), { loop: true, music: true });

  const { data: room } = useQuery({
    queryKey: ["number-roulette", "room"],
    queryFn: () => numberRouletteApi.getRoom(),
    select: (res) => (res?.status ? res.data : null),
  });
  const { data: recent = [] } = useQuery({
    queryKey: ["number-roulette", "winning-history"],
    queryFn: () => numberRouletteApi.getWinningHistory(),
    select: (res) => (res?.data ?? []).map((row) => row.winner_option),
  });
  const { data: myGames = [] } = useQuery({
    queryKey: ["number-roulette", "my-games"],
    queryFn: () => numberRouletteApi.getMyBets(),
    select: (res) => (res?.status ? res.data?.data ?? [] : []),
  });

  const round = useTableRound({
    timer,
    revealAt: 0,
    fetchResult: async () => {
      const res = await numberRouletteApi.getRoundResult({ roomId: room?.room_id });
      // 0 is a real pocket, so wait for the round to be declared.
      return res?.status && res.data?.is_declared ? res.data : null;
    },
    holdMs: () => RESULT_HOLD_MS,
    onReveal: (result) => {
      refreshProfile();
      if (result?.is_play) popupTimer.current = setTimeout(() => setPopup(true), POPUP_DELAY_MS);
    },
    onReset: () => {
      clearTimeout(popupTimer.current);
      setPopup(false);
      setPlaced({});
      setBetTotal(0);
      queryClient.invalidateQueries({ queryKey: ["number-roulette"] });
    },
  });

  const revealing = round.phase === "revealing";
  const wheelSpinning = !timer.betOpen || revealing;

  const placeBet = async (spotId, numbers) => {
    if (!round.betOpen) {
      notifyError("Bet is closed");
      return;
    }
    const chip = CHIPS[chipIndex];
    try {
      const res = await numberRouletteApi.placeBet({
        betdetail: [{ corner: { amount: chip.value, option: toOption(numbers), room: room?.room_id } }],
      });
      if (res.status) {
        setPlaced((current) => ({ ...current, [spotId]: chipIndex }));
        setBetTotal((total) => total + chip.value);
        playSound(publicUrl("/sounds/beep.wav"));
        applyWallet(res);
      }
    } catch {
      // Surfaced by the API client.
    }
  };

  const won = Number(round.result?.totalWinningAmount) > 0;

  return (
    <>
      <TableGameLayout
        roomId={room?.room_id}
        background={background}
        aspect="5/2"
        status={<RoundStatus betOpen={round.betOpen} seconds={timer.seconds} />}
        footer={
          <div className="surface-panel flex flex-wrap items-center gap-4 px-5 py-3">
            <div className="flex items-center gap-2">
              {CHIPS.map((chip, index) => (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => setChipIndex(index)}
                  className={cn("rounded-xl border border-transparent p-1 transition-transform hover:scale-105", chipIndex === index && "border-dashed border-success")}
                  aria-label={`Chip ${chip.value}`}
                >
                  <img src={chip.image} alt="" className="size-11" />
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-6 text-sm">
              <span>
                <span className="text-muted-foreground">Bets </span>
                <span className="text-gold-gradient font-display font-bold">₹ {betTotal}</span>
              </span>
              <span className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
                <Clock className="size-4 text-primary" /> {timer.seconds ?? 0} s
              </span>
            </div>
          </div>
        }
        rail={
          <>
            <section className="surface-panel space-y-3 p-4">
              <h2 className="text-sm font-semibold">Last results</h2>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((value, index) => (
                  <span key={index} className="flex h-7 min-w-8 items-center justify-center rounded-md bg-green-800 px-1.5 text-xs font-semibold text-white">
                    {value}
                  </span>
                ))}
              </div>
            </section>
            <section className="surface-panel p-4">
              <h2 className="mb-3 text-sm font-semibold">Game History</h2>
              {myGames.length === 0 ? (
                <EmptyState />
              ) : (
                <div className="max-h-[50vh] space-y-2 overflow-y-auto scrollbar-thin">
                  {myGames.map((game, index) => (
                    <div key={game._id ?? index} className="grid grid-cols-[auto_1fr_1fr] gap-x-3 gap-y-1 rounded-lg border bg-background/40 p-3 text-xs">
                      <span className="text-muted-foreground">{formatDate(game.createdAt)}</span>
                      <span>Bet {game.bet_amount}</span>
                      <span>Won {game.winning_amt}</span>
                      <span className="col-span-3 break-all text-muted-foreground">On: {game.choose_option_id?.join(", ")}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        }
      >
        <div className="absolute inset-y-[6%] left-[2%] flex w-[30%] items-center">
          <RouletteWheel spinning={wheelSpinning} winningNumber={revealing ? round.result?.winner_option : null} />
        </div>
        <div className={cn("absolute right-[2%] top-1/2 w-[64%] -translate-y-1/2 transition-opacity", wheelSpinning && "opacity-40")}>
          <RouletteBoard onBet={placeBet} disabled={!round.betOpen} chipFor={(spotId) => CHIPS[placed[spotId]]?.image} />
        </div>
      </TableGameLayout>

      <TableResultDialog
        open={popup}
        onOpenChange={setPopup}
        title={won ? "You Win" : "You Lose"}
        winner={Math.round(Number(round.result?.totalWinningAmount ?? 0))}
      />
    </>
  );
}
