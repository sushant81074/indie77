import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { carRouletteApi } from "@/api/games";
import { SOCKET_NAMESPACES, publicUrl } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { CarArt } from "@/features/games/car-roulette/CarArt";
import {
  BET_LAYOUT,
  CARS,
  TALL,
  TRACK,
  WIDE,
} from "@/features/games/car-roulette/track";
import { StakeDialog } from "@/features/games/shared/table/StakeDialog";
import {
  RoundStatus,
  TableGameLayout,
} from "@/features/games/shared/table/TableGameLayout";
import { TableResultDialog } from "@/features/games/shared/table/TableResultDialog";
import {
  StakeChip,
  TrackBoard,
} from "@/features/games/shared/table/TrackBoard";
import { useTableRound } from "@/features/games/shared/table/use-table-round";
import { useTableTimer } from "@/features/games/shared/table/use-table-timer";
import { useTrackSpin } from "@/features/games/shared/table/use-track-spin";
import { useAudio } from "@/lib/hooks/use-audio";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

const RESULT_HOLD_MS = 11000;
const round2 = (value) => Math.round(value * 100) / 100;
const winningCar = (result) => result?.optionDetails?.[0];

// One slot of the track: a car on a dark tile that lights up as the
// marker runs past.
function TrackSlot({ car, lit }) {
  return (
    <div
      className={cn(
        "flex size-full items-center justify-center rounded-[0.7cqw] border transition-[background,box-shadow] duration-75",
        lit
          ? "z-10 border-yellow-200 bg-yellow-300 shadow-[0_0_1.6cqw_0.4cqw_rgba(250,204,21,.75)]"
          : "border-white/10 bg-[#141a26]"
      )}
    >
      <CarArt
        tint={CARS[car].tint}
        style={CARS[car].style}
        className="w-[86%]"
      />
    </div>
  );
}

export default function CarRoulettePage() {
  const queryClient = useQueryClient();
  const timer = useTableTimer(SOCKET_NAMESPACES.carRoulette);
  const [betCar, setBetCar] = useState(null);
  const [myBets, setMyBets] = useState({});
  const [showDialog, setShowDialog] = useState(false);
  const board = useMediaQuery("(min-width: 768px)") ? WIDE : TALL;
  const wide = board === WIDE;
  const paidTotal = round2(
    Object.values(myBets).reduce((sum, amount) => sum + amount, 0)
  );

  useAudio(publicUrl("/sounds/car-roulette.mp3"), { loop: true, music: true });

  const { data: room } = useQuery({
    queryKey: ["car-roulette", "room"],
    queryFn: () => carRouletteApi.getRoom(),
    select: (res) => (res?.status ? res.data : null),
  });

  // Fair multipliers (rtp x the car's odds) as the server pays them.
  const { data: oddsByOption } = useQuery({
    queryKey: ["car-roulette", "options"],
    queryFn: () => carRouletteApi.getOptions(),
    select: (res) =>
      Object.fromEntries(
        (res?.data ?? []).map((option) => [option.id, option.times])
      ),
    staleTime: 60_000,
  });
  const multiplierOf = (car) => {
    const times = oddsByOption?.[CARS[car].option];
    return times ? `x${times}` : "";
  };

  const round = useTableRound({
    timer,
    fetchResult: async () => {
      const res = await carRouletteApi.getRoundResult({ room: room?.room_id });
      return res?.success
        ? { ...res.message?.[0], totalWinning: res.total_winning_amount }
        : null;
    },
    isReady: (result) => Boolean(winningCar(result)?.option_value),
    holdMs: () => RESULT_HOLD_MS,
    onReveal: () => {
      setBetCar(null);
      refreshProfile();
    },
    onReset: () => {
      setShowDialog(false);
      setMyBets({});
      queryClient.invalidateQueries({ queryKey: ["car-roulette"] });
    },
  });

  const lastSecond = timer.seconds != null && timer.seconds <= 1;
  const canBet = round.betOpen && !lastSecond;
  const revealing = round.phase === "revealing";
  const winner = winningCar(round.result)?.option_value;
  const target = revealing
    ? TRACK.find((slot) => slot.car === winner)?.id
    : null;
  const spinning = round.phase === "closed" && lastSecond;

  const { activeId } = useTrackSpin({
    length: TRACK.length,
    running: revealing || spinning,
    targetId: target,
    onArrive: () => setShowDialog(true),
  });
  // A short trail of lights while the marker runs.
  const lit = (id) =>
    spinning || (revealing && !showDialog)
      ? [0, 1, 2].some((k) => ((activeId - 1 + k) % TRACK.length) + 1 === id)
      : id === activeId;
  const arrived = revealing && showDialog;

  return (
    <>
      <TableGameLayout
        roomId={room?.room_id}
        aspect={`${board.cols}/${board.rows}`}
        stageClassName="bg-[radial-gradient(ellipse_at_center,#1e293b_0%,#0b1020_60%,#05070d_100%)]"
        status={
          <div className="flex items-center gap-2">
            <span className="rounded-full border bg-card/70 px-3 py-1.5 text-xs font-semibold">
              Your bets{" "}
              <span className="text-gold-gradient font-display font-bold">
                ₹{paidTotal}
              </span>
            </span>
            <RoundStatus betOpen={canBet} seconds={timer.seconds} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
              aria-label="Reload the table"
            >
              <RotateCcw />
            </Button>
          </div>
        }
      >
        <TrackBoard
          cols={board.cols}
          rows={board.rows}
          slots={TRACK}
          renderSlot={(slot) => <TrackSlot car={slot.car} lit={lit(slot.id)} />}
          centerClassName="relative"
        >
          <div className="absolute inset-0 flex flex-col gap-[0.9cqw] p-[0.8cqw]">
            {/* The race strip: countdown, "stop bet", then the winner. */}
            <div
              className={cn(
                "relative flex items-center justify-center overflow-hidden rounded-[1.2cqw] border border-white/10 bg-[repeating-linear-gradient(90deg,#1f2937_0_2.2cqw,#111827_2.2cqw_4.4cqw)]",
                wide ? "basis-[24%]" : "basis-[15%]"
              )}
            >
              <span className="absolute inset-y-0 left-[3%] w-[1.2cqw] bg-[repeating-linear-gradient(180deg,#fff_0_0.6cqw,#000_0.6cqw_1.2cqw)] opacity-80" />
              {arrived && winner ? (
                <div className="flex animate-pop-in items-center gap-[1.5cqw]">
                  <CarArt
                    tint={CARS[winner]?.tint ?? "#fff"}
                    style={CARS[winner]?.style}
                    className="h-[9cqw]"
                  />
                  <div className="leading-tight">
                    <p className="text-[max(10px,1.6cqw)] font-semibold uppercase tracking-[0.2em] text-yellow-200">
                      Winner
                    </p>
                    <p className="font-display text-[max(14px,3.4cqw)] font-black text-white">
                      {CARS[winner]?.label ?? winner}
                    </p>
                  </div>
                </div>
              ) : canBet ? (
                <div className="flex items-baseline gap-[1.2cqw]">
                  <span className="text-[max(10px,1.6cqw)] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                    Place your bets
                  </span>
                  <span className="font-display text-[max(22px,6cqw)] font-black tabular-nums text-white">
                    {timer.seconds ?? ""}
                  </span>
                </div>
              ) : (
                <span className="animate-pulse rounded-full bg-gradient-to-br from-red-500 to-red-700 px-[2.4cqw] py-[0.6cqw] font-display text-[max(12px,2.4cqw)] font-black uppercase tracking-widest text-white shadow-lg">
                  {revealing || spinning ? "Racing…" : "Stop bet"}
                </span>
              )}
            </div>

            <div
              className={cn(
                "grid min-h-0 flex-1 gap-[0.9cqw]",
                wide ? "grid-cols-4 grid-rows-2" : "grid-cols-2 grid-rows-4"
              )}
            >
              {BET_LAYOUT.map((car) => {
                const won = arrived && winner === car;
                return (
                  <button
                    key={car}
                    type="button"
                    disabled={!canBet}
                    onClick={() => setBetCar(car)}
                    aria-label={`Bet on ${CARS[car].label} ${multiplierOf(
                      car
                    )}`}
                    className={cn(
                      "group relative flex min-h-0 flex-col items-center justify-center gap-[0.3cqw] overflow-hidden rounded-[1.2cqw] border-2 p-[0.6cqw] transition-all",
                      "enabled:hover:-translate-y-[0.2cqw] enabled:hover:brightness-125 enabled:active:scale-[0.97] disabled:cursor-not-allowed",
                      won
                        ? "animate-pulse border-yellow-300 shadow-[0_0_2.4cqw_rgba(250,204,21,.7)]"
                        : "border-white/10",
                      !canBet && !won && "opacity-75"
                    )}
                    style={{
                      background: `linear-gradient(160deg, ${CARS[car].tint}33 0%, #0f1522 55%, #0b0f19 100%)`,
                    }}
                  >
                    <CarArt
                      tint={CARS[car].tint}
                      style={CARS[car].style}
                      className="w-[78%] max-w-full shrink"
                    />
                    <span className="font-display text-[max(13px,2.6cqw)] font-black leading-none text-yellow-300 drop-shadow">
                      {multiplierOf(car)}
                    </span>
                    <span className="w-full truncate text-center text-[max(9px,1.3cqw)] font-semibold text-white/80">
                      {CARS[car].label}
                    </span>
                    <StakeChip amount={myBets[car]} />
                  </button>
                );
              })}
            </div>
          </div>
        </TrackBoard>
      </TableGameLayout>

      <StakeDialog
        open={betCar != null && canBet}
        onOpenChange={(open) => !open && setBetCar(null)}
        title="Car Roulette"
        subtitle={
          betCar
            ? `Bet on ${CARS[betCar].label} ${multiplierOf(betCar)}`
            : undefined
        }
        onPlace={(amount) =>
          carRouletteApi.placeBet({
            amount,
            option: CARS[betCar].option,
            room: room?.room_id,
          })
        }
        // What the player paid on this car (stake plus the table fee).
        onPlaced={(res) => {
          const car = betCar;
          const paid =
            Number(res?.data?.bet_amount ?? 0) +
            Number(res?.data?.platform_service_amt ?? 0);
          setMyBets((bets) => ({
            ...bets,
            [car]: round2((bets[car] ?? 0) + paid),
          }));
        }}
      />
      <TableResultDialog
        open={showDialog}
        onOpenChange={setShowDialog}
        // Only a player with a bet on the round is told they won or lost.
        title={
          round.result?.is_play ?? paidTotal > 0
            ? Number(
                round.result?.totalWinningAmount ??
                  round.result?.totalWinning ??
                  0
              ) > 0
              ? "You Win"
              : "You Lost"
            : "Winner Is"
        }
        winner={winningCar(round.result)?.option_name}
      />
    </>
  );
}
