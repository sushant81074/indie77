import { useEffect, useRef, useState } from "react";

import { winGoApi } from "@/api/games";
import {applyWallet, refreshProfile } from "@/features/account/profile-query";
import { BetSlip, MultiplierPicker } from "@/features/games/shared/BetSlip";
import { LastCallOverlay, RoundCard } from "@/features/games/shared/Countdown";
import { LotteryLayout } from "@/features/games/shared/LotteryLayout";
import { RECORD_TABS, RecordsPanel, RecordsTable } from "@/features/games/shared/RecordsPanel";
import { ResultDialog } from "@/features/games/shared/ResultDialog";
import { RoomTypeTabs } from "@/features/games/shared/RoomTypeTabs";
import { useLotteryRecords } from "@/features/games/shared/use-lottery-records";
import { useLotteryRound } from "@/features/games/shared/use-lottery-round";
import { WalletStrip } from "@/features/games/shared/WalletStrip";
import { OPTION, WIN_GO_ROOMS, getWinGoOption, hasColourChip, numberImages } from "@/features/games/win-go/constants";
import { SOCKET_NAMESPACES } from "@/config/env";
import { humanize, formatAmount } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { TableCell, TableRow } from "@/ui/table";

const BETS_CLOSED = "Bet Time is Closed";

const colourButtons = [
  { id: OPTION.GREEN, label: "Green", className: "from-emerald-500 to-emerald-700 rounded-tr-2xl rounded-bl-2xl" },
  { id: OPTION.RED, label: "Red", className: "from-rose-500 to-rose-700" },
  { id: OPTION.VIOLET, label: "Violet", className: "from-violet-500 to-violet-700 rounded-tl-2xl rounded-br-2xl" },
];

function OptionCell({ id }) {
  const option = getWinGoOption(id);
  return hasColourChip(id) && option ? <img src={option.image} alt="" className="size-7 object-contain" /> : "N/A";
}

export default function WinGoPage() {
  const [roomType, setRoomType] = useState(WIN_GO_ROOMS[0].type);
  const [multiplier, setMultiplier] = useState(1);
  const [selection, setSelection] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialog, setDialog] = useState(null);
  const roomLabel = WIN_GO_ROOMS.find((room) => room.type === roomType)?.label;

  const records = useLotteryRecords({
    game: "win-go",
    api: winGoApi,
    roomType,
    selectHistory: (res) => ({ rows: res.gameHistoryDetails, hasNext: res.nextPage, hasPrev: res.prevPage }),
    selectMyBets: (res) => ({ rows: res.data?.data, hasNext: res.data?.nextPage, hasPrev: res.data?.prevPage }),
  });
  const roomRef = useRef(records.room);
  roomRef.current = records.room;

  const round = useLotteryRound({
    namespace: SOCKET_NAMESPACES.color,
    roomType,
    fetchResult: async () => {
      const res = await winGoApi.getRoundResult({ room_id: roomRef.current?.room_id, room_type: roomType });
      return res?.status ? res : null;
    },
    settleDelay: (result) => (result?.data?.length > 0 ? 3500 : 1500),
    onRoundEnd: (result) => {
      setSelection(null);
      if (result?.data?.length > 0) {
        refreshProfile();
        setDialog({
          outcome: result.data[0]?.win_loss?.status === "loss" ? "loss" : "win",
          option: result.result1?.[0]?.optionDetails?.[0],
          period: roomRef.current?.room_id,
        });
      }
    },
    onSettled: () => {
      setDialog(null);
      records.refreshAfterRound();
    },
  });

  const changeRoom = (type) => {
    setRoomType(type);
    setSelection(null);
  };

  // An open slip can't be placed once the round stops taking bets.
  useEffect(() => {
    if (round.bettingClosed) setSelection(null);
  }, [round.bettingClosed]);

  const pick = (option) => {
    if (round.bettingClosed) {
      notifyError(BETS_CLOSED);
      return;
    }
    setSelection({ ...option, key: Date.now() });
  };

  const placeBet = async ({ stake }) => {
    setSubmitting(true);
    try {
      const res = await winGoApi.placeBet({
        amount: stake,
        option: selection.id,
        room: records.room?.room_id,
        room_type: roomType,
      });
      if (res.status) {
        notifySuccess(res.message);
        setSelection(null);
        applyWallet(res);
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setSubmitting(false);
    }
  };

  const recentResults = records.latestRounds.slice(1, 6);

  return (
    <>
      <LotteryLayout
        rail={
          <>
            <WalletStrip />
            <RoomTypeTabs gameName="Win Go" rooms={WIN_GO_ROOMS} value={roomType} onChange={changeRoom} />
            <RoundCard
              title={`Win Go ${roomLabel}`}
              period={records.room?.room_id}
              seconds={round.secondsLeft}
              bettingClosed={round.bettingClosed}
            >
              <div>
                <p className="text-xs text-muted-foreground">Recent results</p>
                <div className="mt-2 flex gap-1.5">
                  {recentResults.map((row, index) => (
                    <img key={index} src={getWinGoOption(row.winner_option)?.image} alt="" className="size-8 object-contain" />
                  ))}
                </div>
              </div>
            </RoundCard>
          </>
        }
        main={
          <>
            <section className="surface-panel relative space-y-6 p-6">
              <div className="grid grid-cols-3 gap-3">
                {colourButtons.map(({ id, label, className }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => pick({ id, name: label, image: getWinGoOption(id).image })}
                    className={cn(
                      "h-14 bg-gradient-to-b font-display text-base font-semibold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.98]",
                      className,
                      selection?.id === id && "ring-2 ring-white/80"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-5 gap-4 rounded-2xl border bg-background/40 p-5">
                {numberImages.map((image, number) => {
                  const id = OPTION.numberToId(number);
                  return (
                    <button
                      key={number}
                      type="button"
                      onClick={() => pick({ id, name: "", image })}
                      className={cn(
                        "mx-auto rounded-full transition-transform hover:scale-110",
                        selection?.id === id && "scale-110 ring-2 ring-primary ring-offset-2 ring-offset-card"
                      )}
                      aria-label={`Number ${number}`}
                    >
                      <img src={image} alt="" className="size-14 xl:size-16" />
                    </button>
                  );
                })}
              </div>

              <MultiplierPicker value={multiplier} onChange={setMultiplier} className="justify-center" />

              <div className="grid grid-cols-2 overflow-hidden rounded-full shadow-lg">
                <button
                  type="button"
                  onClick={() => pick({ id: OPTION.BIG, name: "Join Big", image: getWinGoOption(OPTION.BIG).image })}
                  className="h-12 bg-gradient-to-b from-amber-400 to-orange-500 font-display text-lg font-semibold text-white hover:brightness-110"
                >
                  Big
                </button>
                <button
                  type="button"
                  onClick={() => pick({ id: OPTION.SMALL, name: "Join Small", image: getWinGoOption(OPTION.SMALL).image })}
                  className="h-12 bg-gradient-to-b from-sky-400 to-blue-600 font-display text-lg font-semibold text-white hover:brightness-110"
                >
                  Small
                </button>
              </div>

              <LastCallOverlay seconds={round.settling ? 0 : round.secondsLeft} />
            </section>

            {selection && (
              <BetSlip
                key={selection.key}
                title={`Win Go ${roomLabel}`}
                multiplier={multiplier}
                onMultiplierChange={setMultiplier}
                onCancel={() => setSelection(null)}
                onSubmit={placeBet}
                submitting={submitting}
              >
                <div className="flex items-center gap-3">
                  <img src={selection.image} alt="" className="size-10 object-contain" />
                  <span className="font-semibold">{selection.name}</span>
                </div>
              </BetSlip>
            )}
          </>
        }
        records={
          <RecordsPanel tab={records.tab} onTabChange={records.setTab} pager={records.pager}>
            {records.tab === RECORD_TABS.MINE ? (
              <RecordsTable
                columns={["Period", "Amount", "Number", "Color"]}
                rows={records.myBetRows}
                loading={records.tableLoading}
                renderRow={(row, index) => (
                  <TableRow key={row._id ?? index}>
                    <TableCell className="font-mono text-xs">{row.room?.room_id}</TableCell>
                    <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
                    <TableCell>{getWinGoOption(row.option?.id)?.name}</TableCell>
                    <TableCell>
                      <OptionCell id={row.option?.id} />
                    </TableCell>
                  </TableRow>
                )}
              />
            ) : (
              <RecordsTable
                columns={["Period", "Room Type", "Number", "Color"]}
                rows={records.historyRows}
                loading={records.tableLoading}
                renderRow={(row, index) => (
                  <TableRow key={row._id ?? index}>
                    <TableCell className="font-mono text-xs">{row.room_id}</TableCell>
                    <TableCell>{humanize(row.room_type)}</TableCell>
                    <TableCell>{getWinGoOption(row.winner_option)?.name}</TableCell>
                    <TableCell>
                      <OptionCell id={row.winner_option} />
                    </TableCell>
                  </TableRow>
                )}
              />
            )}
          </RecordsPanel>
        }
      />

      <ResultDialog open={Boolean(dialog)} outcome={dialog?.outcome} roomType={roomType} period={dialog?.period}>
        {dialog?.option && (
          <span className="flex items-center gap-2 text-xs font-semibold">
            <span className="rounded-md bg-success px-2 py-1 text-white">{dialog.option.color_values?.[0]}</span>
            <span className="flex size-6 items-center justify-center rounded-full bg-success text-white">{dialog.option.option_name}</span>
            <span className="rounded-md bg-success px-2 py-1 text-white">
              {[4, 5, 6, 7, 8].includes(dialog.option.id) ? "Small" : "Big"}
            </span>
          </span>
        )}
      </ResultDialog>
    </>
  );
}
