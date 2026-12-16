import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { zooRouletteApi } from "@/api/games";
import { SOCKET_NAMESPACES } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { StakeDialog } from "@/features/games/shared/table/StakeDialog";
import { RoundStatus, TableGameLayout } from "@/features/games/shared/table/TableGameLayout";
import { TableResultDialog } from "@/features/games/shared/table/TableResultDialog";
import { StakeChip, TrackBoard } from "@/features/games/shared/table/TrackBoard";
import { useTableRound } from "@/features/games/shared/table/use-table-round";
import { useTableTimer } from "@/features/games/shared/table/use-table-timer";
import { useTrackSpin } from "@/features/games/shared/table/use-track-spin";
import { AnimalArt } from "@/features/games/zoo-roulette/AnimalArt";
import { ANIMALS, BEASTS, BIRDS, GROUP_BETS, TALL, TRACK, WIDE, animalByOption } from "@/features/games/zoo-roulette/board";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";

const RESULT_HOLD_MS = 11000;
const round2 = (value) => Math.round(value * 100) / 100;
const resultTitle = (result) =>
  result?.is_play ? (result?.totalWinningAmount !== 0 ? "You Win" : "You Lost") : "Winner Is";

// Where each tile sits in the middle of the board (grid areas), wide and tall.
const WIDE_AREAS = {
  cols: 6,
  rows: 3,
  at: {
    monkey: "1 / 1", rabbit: "1 / 2", display: "1 / 3 / 2 / 5", peacock: "1 / 5", pegeon: "1 / 6",
    tiger: "2 / 1", panda: "2 / 2", shark: "2 / 3 / 3 / 5", parrot: "2 / 5", eagle: "2 / 6",
    beast: "3 / 1 / 4 / 4", bird: "3 / 4 / 4 / 7",
  },
};
const TALL_AREAS = {
  cols: 4,
  rows: 5,
  at: {
    display: "1 / 1 / 2 / 5",
    monkey: "2 / 1", rabbit: "2 / 2", peacock: "2 / 3", pegeon: "2 / 4",
    tiger: "3 / 1", panda: "3 / 2", parrot: "3 / 3", eagle: "3 / 4",
    shark: "4 / 1 / 5 / 5",
    beast: "5 / 1 / 6 / 3", bird: "5 / 3 / 6 / 5",
  },
};

// The tile colours: birds teal, beasts green, the shark ocean, groups gold.
const toneOf = (animal) =>
  BIRDS.includes(animal)
    ? "from-teal-700/70 via-teal-950 to-[#08131a]"
    : BEASTS.includes(animal)
      ? "from-emerald-700/70 via-emerald-950 to-[#07140d]"
      : animal === "shark"
        ? "from-sky-600/70 via-sky-950 to-[#06101c]"
        : "from-amber-500/60 via-amber-950 to-[#1a1206]";

function TrackSlot({ animal, lit }) {
  return (
    <div
      className={cn(
        "flex size-full items-center justify-center rounded-[0.9cqw] border transition-[background,box-shadow] duration-75",
        lit ? "z-10 border-yellow-200 bg-yellow-300 shadow-[0_0_1.8cqw_0.5cqw_rgba(250,204,21,.75)]" : "border-white/10 bg-[#122016]",
      )}
    >
      <AnimalArt animal={animal} className="size-[78%]" />
    </div>
  );
}

export default function ZooRoulettePage() {
  const queryClient = useQueryClient();
  const timer = useTableTimer(SOCKET_NAMESPACES.zooRoulette);
  const [betAnimal, setBetAnimal] = useState(null);
  const [myBets, setMyBets] = useState({});
  const [showDialog, setShowDialog] = useState(false);
  const wide = useMediaQuery("(min-width: 768px)");
  const board = wide ? WIDE : TALL;
  const areas = wide ? WIDE_AREAS : TALL_AREAS;
  const paidTotal = round2(Object.values(myBets).reduce((sum, amount) => sum + amount, 0));

  const { data: room } = useQuery({
    queryKey: ["zoo-roulette", "room"],
    queryFn: () => zooRouletteApi.getRoom(),
    select: (res) => (res?.status ? res.data : null),
  });
  // What each option pays, as the server has it.
  const { data: timesByOption } = useQuery({
    queryKey: ["zoo-roulette", "options"],
    queryFn: () => zooRouletteApi.getOptions(),
    select: (res) => Object.fromEntries((res?.data ?? []).map((option) => [option.id, option.times])),
    staleTime: 60_000,
  });
  const multiplierOf = (animal) => {
    const times = timesByOption?.[ANIMALS[animal].option];
    return times ? `x${times}` : "";
  };
  // Recent winners, excluding the bird/beast group results.
  const { data: recent = [] } = useQuery({
    queryKey: ["zoo-roulette", "winning-history"],
    queryFn: () => zooRouletteApi.getWinningHistory(),
    select: (res) =>
      res?.status
        ? (res.data ?? [])
            .map((row) => row.winner_option)
            .filter((option) => option && option !== 10 && option !== 11)
            .map(animalByOption)
            .filter(Boolean)
        : [],
  });

  const round = useTableRound({
    timer,
    fetchResult: async () => {
      const res = await zooRouletteApi.getRoundResult({ roomId: room?.room_id });
      return res?.status ? res.data : null;
    },
    isReady: (result) => Boolean(result?.winner_option_details?.option_value),
    holdMs: () => RESULT_HOLD_MS,
    onReveal: (result) => {
      setBetAnimal(null);
      refreshProfile();
      if (GROUP_BETS.includes(result.winner_option_details.option_value)) setShowDialog(true);
    },
    onReset: () => {
      setShowDialog(false);
      setMyBets({});
      queryClient.invalidateQueries({ queryKey: ["zoo-roulette"] });
    },
  });

  const lastSecond = timer.seconds != null && timer.seconds <= 1;
  const canBet = round.betOpen && !lastSecond;
  const revealing = round.phase === "revealing";
  const winnerValue = revealing ? round.result?.winner_option_details?.option_value : null;
  const groupWin = GROUP_BETS.includes(winnerValue);
  const target = winnerValue && !groupWin ? TRACK.find((slot) => slot.animal === winnerValue)?.id : null;
  const spinning = round.phase === "closed" && lastSecond;

  const { activeId } = useTrackSpin({
    length: TRACK.length,
    running: (revealing && !groupWin) || spinning,
    targetId: target,
    onArrive: () => setShowDialog(true),
  });
  const arrived = revealing && showDialog;
  const lit = (id) => {
    if (!(spinning || (revealing && !arrived))) return id === activeId;
    // A short trail of lights while the marker runs.
    return [0, 1, 2].some((offset) => ((activeId - 1 + offset) % TRACK.length) + 1 === id);
  };
  // The winning tiles: the animal and the group it belongs to.
  const wins = (animal) =>
    arrived &&
    winnerValue &&
    (animal === winnerValue ||
      (animal === "bird" && BIRDS.includes(winnerValue)) ||
      (animal === "beast" && (BEASTS.includes(winnerValue) || winnerValue === "shark")));

  const tile = (animal) => {
    const group = GROUP_BETS.includes(animal);
    return (
      <button
        key={animal}
        type="button"
        disabled={!canBet}
        onClick={() => setBetAnimal(animal)}
        aria-label={`Bet on ${ANIMALS[animal].label} ${multiplierOf(animal)}`}
        className={cn(
          "relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-[1.2cqw] border-2 bg-gradient-to-br p-[0.5cqw] transition-all",
          "enabled:hover:brightness-125 enabled:active:scale-[0.97] disabled:cursor-not-allowed",
          group || animal === "shark" ? "flex-row gap-[1cqw]" : "flex-col gap-[0.2cqw]",
          toneOf(animal),
          wins(animal) ? "animate-pulse border-yellow-300 shadow-[0_0_2.4cqw_rgba(250,204,21,.7)]" : "border-white/10",
          !canBet && !wins(animal) && "opacity-75",
        )}
        style={{ gridArea: areas.at[animal] }}
      >
        <AnimalArt animal={animal} className={cn("min-h-0 shrink", group || animal === "shark" ? "h-[80%] max-w-[45%]" : "h-[58%] max-w-full")} />
        <span className={cn("flex min-w-0 leading-none", group || animal === "shark" ? "flex-col items-start gap-[0.4cqw]" : "flex-col items-center gap-[0.2cqw]")}>
          <span className="font-display text-[max(12px,2.3cqw)] font-black text-yellow-300 drop-shadow">{multiplierOf(animal)}</span>
          <span className="truncate text-[max(9px,1.3cqw)] font-bold uppercase tracking-wider text-white/85">{ANIMALS[animal].label}</span>
        </span>
        <StakeChip amount={myBets[animal]} />
      </button>
    );
  };

  return (
    <>
      <TableGameLayout
        roomId={room?.room_id}
        aspect={`${board.cols}/${board.rows}`}
        stageClassName="bg-[radial-gradient(ellipse_at_center,#14532d_0%,#0a2414_55%,#040c07_100%)]"
        status={
          <div className="flex items-center gap-2">
            <span className="rounded-full border bg-card/70 px-3 py-1.5 text-xs font-semibold">
              Your bets <span className="text-gold-gradient font-display font-bold">₹{paidTotal}</span>
            </span>
            <RoundStatus betOpen={canBet} seconds={timer.seconds} />
          </div>
        }
        rail={
          <section className="surface-panel space-y-3 p-4">
            <h2 className="text-sm font-semibold">Recent winners</h2>
            <div className="grid grid-cols-6 gap-2 2xl:grid-cols-4">
              {recent.slice(0, 12).map((animal, index) => (
                <span key={index} className="flex aspect-square items-center justify-center rounded-lg border bg-background/50 p-1.5" title={ANIMALS[animal]?.label}>
                  <AnimalArt animal={animal} className="size-full" />
                </span>
              ))}
            </div>
          </section>
        }
      >
        <TrackBoard
          cols={board.cols}
          rows={board.rows}
          slots={TRACK}
          renderSlot={(slot) => <TrackSlot animal={slot.animal} lit={lit(slot.id)} />}
          centerClassName="relative"
        >
          <div
            className="absolute inset-0 grid gap-[0.8cqw] p-[0.8cqw]"
            style={{ gridTemplateColumns: `repeat(${areas.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${areas.rows}, minmax(0, 1fr))` }}
          >
            {/* Countdown, "stop bet", then the winner. */}
            <div
              className="relative flex min-h-0 items-center justify-center overflow-hidden rounded-[1.2cqw] border-2 border-yellow-500/40 bg-[radial-gradient(circle_at_50%_40%,#3f3a12,#151405)]"
              style={{ gridArea: areas.at.display }}
            >
              {arrived && winnerValue ? (
                <div className="flex h-full animate-pop-in items-center gap-[1cqw] p-[0.6cqw]">
                  <AnimalArt animal={winnerValue} className="h-[86%]" />
                  <span className="font-display text-[max(12px,2.6cqw)] font-black uppercase text-yellow-200">{ANIMALS[winnerValue]?.label}</span>
                </div>
              ) : canBet ? (
                <div className="flex flex-col items-center leading-none">
                  <span className="font-display text-[max(22px,6cqw)] font-black tabular-nums text-yellow-200">{timer.seconds ?? ""}</span>
                  <span className="text-[max(9px,1.3cqw)] font-semibold uppercase tracking-[0.2em] text-yellow-100/80">Place your bets</span>
                </div>
              ) : (
                <span className="animate-pulse rounded-full bg-gradient-to-br from-red-500 to-red-700 px-[2cqw] py-[0.5cqw] font-display text-[max(11px,2.1cqw)] font-black uppercase tracking-widest text-white shadow-lg">
                  {revealing || spinning ? "Spinning…" : "Stop bet"}
                </span>
              )}
            </div>
            {[...BEASTS, ...BIRDS, "shark", "beast", "bird"].map(tile)}
          </div>
        </TrackBoard>
      </TableGameLayout>

      <StakeDialog
        open={betAnimal != null && canBet}
        onOpenChange={(open) => !open && setBetAnimal(null)}
        title="Zoo Roulette"
        subtitle={betAnimal ? `Bet on ${ANIMALS[betAnimal].label} ${multiplierOf(betAnimal)}` : undefined}
        onPlace={(amount) => zooRouletteApi.placeBet({ amount, option: ANIMALS[betAnimal].option, room: room?.room_id })}
        // What the player paid on this tile (stake plus the table fee).
        onPlaced={(res) => {
          const animal = betAnimal;
          const paid = Number(res?.data?.bet_amount ?? 0) + Number(res?.data?.platform_service_amt ?? 0);
          setMyBets((bets) => ({ ...bets, [animal]: round2((bets[animal] ?? 0) + paid) }));
        }}
      />
      <TableResultDialog
        open={showDialog}
        onOpenChange={setShowDialog}
        title={resultTitle(round.result)}
        winner={ANIMALS[round.result?.winner_option_details?.option_value]?.label ?? round.result?.winner_option_details?.option_name}
      />
    </>
  );
}
