import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { k3Api } from "@/api/games";
import { SOCKET_NAMESPACES } from "@/config/env";
import {applyWallet, refreshProfile } from "@/features/account/profile-query";
import { DifferentBoard, ThreeSameBoard, TotalBoard, TwoSameBoard } from "@/features/games/k3/K3Board";
import { K3_ROOMS, describeK3Bet, diceImages, rollSummary } from "@/features/games/k3/constants";
import { BET_TYPES, betCount, buildBetPayload, emptySelection, isComplete, selectionReducers } from "@/features/games/k3/k3-bets";
import { BetSlip } from "@/features/games/shared/BetSlip";
import { LastCallOverlay, RoundCard } from "@/features/games/shared/Countdown";
import { LotteryLayout } from "@/features/games/shared/LotteryLayout";
import { RECORD_TABS, RecordsPanel, RecordsTable } from "@/features/games/shared/RecordsPanel";
import { ResultDialog } from "@/features/games/shared/ResultDialog";
import { RoomTypeTabs } from "@/features/games/shared/RoomTypeTabs";
import { useLotteryRecords } from "@/features/games/shared/use-lottery-records";
import { useLotteryRound } from "@/features/games/shared/use-lottery-round";
import { WalletStrip } from "@/features/games/shared/WalletStrip";
import { formatAmount } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { TableCell, TableRow } from "@/ui/table";
import { requireOk } from "@/lib/query-ok";

const IDLE_DICE = [2, 3, 4];
const SHUFFLE_TICKS = 30;
const randomFace = () => Math.floor(Math.random() * 6) + 1;

function DiceTray({ faces, rolling }) {
  return (
    <div className="grid grid-cols-3 gap-3 rounded-2xl border bg-gradient-to-b from-emerald-950/60 to-background/60 p-4 shadow-inner">
      {faces.map((face, index) => (
        <div key={index} className="flex aspect-[4/3] items-center justify-center rounded-xl bg-white/5">
          <img src={diceImages[face]} alt={`Dice ${face}`} className={cn("w-1/2 max-w-24", rolling && "animate-bounce")} />
        </div>
      ))}
    </div>
  );
}

function SelectionSummary({ betType, selection }) {
  const chip = "rounded-md px-2.5 py-1 text-xs font-semibold text-white";
  if (betType === 0) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {selection.total.map((option) => (
          <span key={option.id} className={cn(chip, "bg-violet-500 capitalize")}>
            {option.option_value}
          </span>
        ))}
      </div>
    );
  }
  if (betType === 1) {
    return (
      <div className="space-y-2 text-xs">
        {selection.twoSameAny.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">2 matching numbers</span>
            {selection.twoSameAny.map((pair) => (
              <span key={pair} className={cn(chip, "bg-violet-500")}>{pair}</span>
            ))}
          </p>
        )}
        {selection.twoSameMain.length > 0 && selection.twoSameNest.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">Pair + a different number</span>
            {selection.twoSameMain.map((pair) => (
              <span key={pair} className="flex overflow-hidden rounded-md text-xs font-semibold text-white">
                <span className="bg-rose-500 px-2 py-1">{pair}</span>
                {selection.twoSameNest.map((face) => (
                  <span key={face} className="bg-emerald-500 px-2 py-1">{face}</span>
                ))}
              </span>
            ))}
          </p>
        )}
      </div>
    );
  }
  const map = betType === 2 ? selection.threeSame : selection.different;
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(map).flatMap(([optionId, values]) =>
        values.map((value) => (
          <span key={`${optionId}-${value}`} className={cn(chip, "bg-violet-500")}>{value}</span>
        ))
      )}
    </div>
  );
}

export default function K3Page() {
  const [roomType, setRoomType] = useState(K3_ROOMS[0].type);
  const [betType, setBetType] = useState(0);
  const [selection, setSelection] = useState(emptySelection);
  const [slipKey, setSlipKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [dice, setDice] = useState(IDLE_DICE);
  const [rolling, setRolling] = useState(false);
  const [dialog, setDialog] = useState(null);
  const shuffleTimer = useRef();
  const roomLabel = K3_ROOMS.find((room) => room.type === roomType)?.label;

  const { data: options = [] } = useQuery({
    queryKey: ["k3", "options"],
    // The bet options never change; a failed load is retried (not kept empty).
    queryFn: requireOk(k3Api.getOptions, "The bet options"),
    select: (res) => res.data ?? [],
    staleTime: Infinity,
  });
  const byName = (name) => options.filter((option) => option.option_name === name);
  const totals = byName("total");
  const numericTotals = totals.filter((option) => !Number.isNaN(Number(option.option_value)));
  const otherTotals = totals.filter((option) => Number.isNaN(Number(option.option_value)));

  const records = useLotteryRecords({
    game: "k3",
    api: k3Api,
    roomType,
    selectHistory: (res, page) => ({ rows: res.data, hasNext: page < res.pagination?.totalPages, hasPrev: page > 1 }),
    selectMyBets: (res, page) => ({ rows: res.data, hasNext: res.pagination?.hasNextPage, hasPrev: page > 1 }),
  });
  const roomRef = useRef(records.room);
  roomRef.current = records.room;

  const clearSelection = () => setSelection(emptySelection());

  const roll = (finalFaces) => {
    clearInterval(shuffleTimer.current);
    let ticks = 0;
    setRolling(true);
    shuffleTimer.current = setInterval(() => {
      ticks += 1;
      setDice([randomFace(), randomFace(), randomFace()]);
      if (ticks > SHUFFLE_TICKS) {
        clearInterval(shuffleTimer.current);
        setRolling(false);
        if (finalFaces?.length) setDice(finalFaces);
      }
    }, 100);
  };
  useEffect(() => () => clearInterval(shuffleTimer.current), []);

  const round = useLotteryRound({
    namespace: SOCKET_NAMESPACES.k3,
    roomType,
    fetchResult: async () => {
      const res = await k3Api.getRoundResult({ room_id: roomRef.current?.room_id, room_type: roomType });
      return res?.status ? res.result : null;
    },
    settleDelay: () => 4500,
    onRoundEnd: (result) => {
      clearSelection();
      roll(result?.outcome);
      notifySuccess("Result Declared");
      if (result?.is_play) {
        refreshProfile();
        setDialog({ outcome: result.is_win ? "win" : "loss", result, period: roomRef.current?.room_id });
      }
    },
    onSettled: () => {
      setDialog(null);
      setDice(IDLE_DICE);
      records.refreshAfterRound();
    },
  });

  // An open slip can't be placed once the round stops taking bets.
  useEffect(() => {
    if (round.bettingClosed) setSelection(emptySelection());
  }, [round.bettingClosed]);

  const guard = (update) => (...args) => {
    if (round.bettingClosed) {
      notifyError("Bet Time is Closed");
      return;
    }
    setSelection((current) => update(current, ...args));
  };

  const switchBetType = (index) => {
    setBetType(index);
    clearSelection();
  };

  const changeRoom = (type) => {
    setRoomType(type);
    clearSelection();
  };

  const placeBet = async ({ stake }) => {
    setSubmitting(true);
    try {
      const res = await k3Api.placeBet(
        buildBetPayload({ betType, selection, stake, roomType, roomId: records.room?.room_id })
      );
      if (res.status) {
        notifySuccess(res.message);
        clearSelection();
        setSlipKey((key) => key + 1);
        applyWallet(res);
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setSubmitting(false);
    }
  };

  const slipOpen = isComplete(betType, selection);

  return (
    <>
      <LotteryLayout
        rail={
          <>
            <WalletStrip />
            <RoomTypeTabs gameName="K3 Lotre" rooms={K3_ROOMS} value={roomType} onChange={changeRoom} />
            <RoundCard title={`K3 ${roomLabel}`} period={records.room?.room_id} seconds={round.secondsLeft} bettingClosed={round.bettingClosed} />
          </>
        }
        main={
          <>
            <DiceTray faces={dice} rolling={rolling} />
            <section className="surface-panel relative overflow-hidden">
              <div className="grid grid-cols-4 border-b">
                {BET_TYPES.map((label, index) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => switchBetType(index)}
                    className={cn(
                      "relative h-12 text-sm font-semibold transition-colors",
                      index === betType ? "text-foreground after:absolute after:inset-x-6 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="p-6">
                {betType === 0 && (
                  <TotalBoard numeric={numericTotals} others={otherTotals} selected={selection.total} onToggle={guard(selectionReducers.toggleTotal)} />
                )}
                {betType === 1 && (
                  <TwoSameBoard
                    options={byName("2same")}
                    any={selection.twoSameAny}
                    main={selection.twoSameMain}
                    nest={selection.twoSameNest}
                    onToggleAny={guard(selectionReducers.toggleTwoSameAny)}
                    onToggleMain={guard(selectionReducers.toggleTwoSameMain)}
                    onToggleNest={guard(selectionReducers.toggleTwoSameNest)}
                  />
                )}
                {betType === 2 && (
                  <ThreeSameBoard options={byName("3same")} selected={selection.threeSame} onToggle={guard(selectionReducers.toggleThreeSame)} />
                )}
                {betType === 3 && (
                  <DifferentBoard options={byName("diffrent")} selected={selection.different} onToggle={guard(selectionReducers.toggleDifferent)} />
                )}
              </div>
              <LastCallOverlay seconds={round.settling ? 0 : round.secondsLeft} />
            </section>

            {slipOpen && (
              <BetSlip
                key={slipKey}
                title={`K3 ${roomLabel} · ${BET_TYPES[betType]}`}
                betCount={betCount(betType, selection)}
                onCancel={clearSelection}
                onSubmit={placeBet}
                submitting={submitting}
              >
                <SelectionSummary betType={betType} selection={selection} />
              </BetSlip>
            )}
          </>
        }
        records={
          <RecordsPanel tab={records.tab} onTabChange={records.setTab} pager={records.pager}>
            {records.tab === RECORD_TABS.MINE ? (
              <RecordsTable
                columns={["Period", "Bet", "Amount", "Result", "Won"]}
                rows={records.myBetRows}
                loading={records.tableLoading}
                renderRow={(row, index) => (
                  <TableRow key={row._id ?? index}>
                    <TableCell className="font-mono text-xs">{row.room?.room_id}</TableCell>
                    <TableCell className="font-medium">{describeK3Bet(row.option, row.select_format)}</TableCell>
                    <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
                    <TableCell>
                      <span className="flex gap-1">
                        {row.room?.outcome?.map((face, i) => (
                          <img key={i} src={diceImages[face]} alt={`Dice ${face}`} className="size-5" />
                        ))}
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {row.winning_amt > 0 ? (
                        <span className="font-semibold text-success">+{formatAmount(row.winning_amt)}</span>
                      ) : (
                        <span className="text-muted-foreground">{row.room?.outcome?.length ? "Lost" : "Pending"}</span>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              />
            ) : (
              <RecordsTable
                columns={["Period", "Sum", "Results"]}
                rows={records.historyRows}
                loading={records.tableLoading}
                renderRow={(row, index) => {
                  const summary = rollSummary(row.outcome);
                  return (
                  <TableRow key={row._id ?? index}>
                    <TableCell className="font-mono text-xs">{row.room_id}</TableCell>
                    <TableCell>
                      {summary && (
                        <span className="flex gap-3">
                          <span className="font-semibold tabular-nums">{summary.sum}</span>
                          <span>{summary.size}</span>
                          <span>{summary.parity}</span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="flex gap-1">
                        {row.outcome?.map((face, i) => (
                          <img key={i} src={diceImages[face]} alt={`Dice ${face}`} className="size-6" />
                        ))}
                      </span>
                    </TableCell>
                  </TableRow>
                  );
                }}
              />
            )}
          </RecordsPanel>
        }
      />

      <ResultDialog open={Boolean(dialog)} outcome={dialog?.outcome} roomType={roomType} period={dialog?.period}>
        <span className="flex gap-1.5">
          {dialog?.result?.outcome?.map((face, i) => (
            <img key={i} src={diceImages[face]} alt={`Dice ${face}`} className="size-7" />
          ))}
        </span>
      </ResultDialog>
    </>
  );
}
