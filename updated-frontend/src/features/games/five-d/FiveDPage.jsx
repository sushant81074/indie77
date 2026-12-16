import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { fiveDApi } from "@/api/games";
import { SOCKET_NAMESPACES } from "@/config/env";
import {applyWallet, refreshProfile } from "@/features/account/profile-query";
import { FIVE_D_POSITIONS, FIVE_D_ROOMS, RIVAL_TYPES, describeFiveDBet, isNumericOption, sumOfDigits } from "@/features/games/five-d/constants";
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

const IDLE_DIGITS = [0, 2, 4, 6, 8];
const SHUFFLE_TICKS = 30;
const EMPTY = { nums: [], type: [] };
const randomDigit = () => Math.floor(Math.random() * 10);

function DigitBall({ value, label, tone = "muted", size = "md" }) {
  return (
    <span className="flex flex-col items-center gap-1">
      <span
        className={cn(
          "flex items-center justify-center rounded-full font-display font-bold tabular-nums",
          size === "lg" ? "size-16 text-3xl" : "size-8 text-sm",
          tone === "primary" ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
        )}
      >
        {value}
      </span>
      {label && <span className="text-[11px] text-muted-foreground">{label}</span>}
    </span>
  );
}

export default function FiveDPage() {
  const [roomType, setRoomType] = useState(FIVE_D_ROOMS[0].type);
  const [position, setPosition] = useState(0);
  const [selection, setSelection] = useState(EMPTY);
  const [slipKey, setSlipKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [digits, setDigits] = useState(IDLE_DIGITS);
  const [dialog, setDialog] = useState(null);
  const shuffleTimer = useRef();
  const roomLabel = FIVE_D_ROOMS.find((room) => room.type === roomType)?.label;

  const { data: options = [] } = useQuery({
    queryKey: ["5d", "options"],
    // The bet options never change; a failed load is retried (not kept empty).
    queryFn: requireOk(fiveDApi.getOptions, "The bet options"),
    select: (res) => res.data ?? [],
    staleTime: Infinity,
  });
  const positionName = position === 5 ? "sum" : FIVE_D_POSITIONS[position];
  const positionOptions = options.filter((option) => option.option_name === positionName);
  const typeOptions = positionOptions.filter((option) => !isNumericOption(option));
  const numberOptions = positionOptions.filter(isNumericOption);

  const records = useLotteryRecords({
    game: "5d",
    api: fiveDApi,
    roomType,
    selectHistory: (res, page) => ({ rows: res.data, hasNext: page < res.pagination?.totalPages, hasPrev: page > 1 }),
    selectMyBets: (res, page) => ({ rows: res.data?.data, hasNext: page < res.data?.pagination?.totalPages, hasPrev: page > 1 }),
  });
  const roomRef = useRef(records.room);
  roomRef.current = records.room;
  const lastRound = records.latestRounds[0];

  const roll = (finalDigits) => {
    clearInterval(shuffleTimer.current);
    let ticks = 0;
    shuffleTimer.current = setInterval(() => {
      ticks += 1;
      setDigits(Array.from({ length: 5 }, randomDigit));
      if (ticks > SHUFFLE_TICKS) {
        clearInterval(shuffleTimer.current);
        if (finalDigits?.length) setDigits(finalDigits);
      }
    }, 100);
  };
  useEffect(() => () => clearInterval(shuffleTimer.current), []);

  const round = useLotteryRound({
    namespace: SOCKET_NAMESPACES.fived,
    roomType,
    fetchResult: async () => {
      const res = await fiveDApi.getRoundResult({ room_id: roomRef.current?.room_id, room_type: roomType });
      return res?.status ? res.result : null;
    },
    settleDelay: () => 4500,
    onRoundEnd: (result) => {
      setSelection(EMPTY);
      roll(result?.outcome);
      notifySuccess("Result Declared");
      if (result?.is_play) {
        refreshProfile();
        setDialog({ outcome: result.is_win ? "win" : "loss", result, period: roomRef.current?.room_id });
      }
    },
    onSettled: () => {
      setDialog(null);
      setDigits(IDLE_DIGITS);
      records.refreshAfterRound();
    },
  });

  // An open slip can't be placed once the round stops taking bets.
  useEffect(() => {
    if (round.bettingClosed) setSelection(EMPTY);
  }, [round.bettingClosed]);

  const ensureOpen = () => {
    if (round.bettingClosed) {
      notifyError("Bet is closed");
      return false;
    }
    return true;
  };

  // Any digits plus big/small and/or odd/even; each pick is its own bet.
  const toggleNumber = (option) => {
    if (!ensureOpen()) return;
    setSelection((current) => ({
      ...current,
      nums: current.nums.some((item) => item.id === option.id) ? current.nums.filter((item) => item.id !== option.id) : [...current.nums, option],
    }));
  };
  const toggleType = (option) => {
    if (!ensureOpen()) return;
    setSelection((current) => {
      const picked = current.type.some((item) => item.id === option.id);
      const rest = current.type.filter((item) => item.id !== option.id && item.option_value !== RIVAL_TYPES[option.option_value]);
      return { ...current, type: picked ? rest : [...rest, option] };
    });
  };

  const chosen = [...selection.type, ...selection.nums];

  const placeBet = async ({ stake }) => {
    setSubmitting(true);
    try {
      const res = await fiveDApi.placeBet({
        option: chosen.map((option) => option.id),
        amount: stake * chosen.length,
        room: records.room?.room_id,
        type: roomType,
      });
      if (res.status) {
        notifySuccess(res.message);
        setSelection(EMPTY);
        setSlipKey((key) => key + 1);
        applyWallet(res);
      }
    } catch {
      // Surfaced by the API client.
    } finally {
      setSubmitting(false);
    }
  };

  const changeRoom = (type) => {
    setRoomType(type);
    setSelection(EMPTY);
  };

  return (
    <>
      <LotteryLayout
        rail={
          <>
            <WalletStrip />
            <RoomTypeTabs gameName="5D" rooms={FIVE_D_ROOMS} value={roomType} onChange={changeRoom} />
            <RoundCard title={`5D ${roomLabel}`} period={records.room?.room_id} seconds={round.secondsLeft} bettingClosed={round.bettingClosed}>
              <div>
                <p className="text-xs text-muted-foreground">Lottery Results</p>
                <div className="mt-2 flex items-start gap-2">
                  {(lastRound?.outcome ?? []).map((digit, index) => (
                    <DigitBall key={index} value={digit} label={FIVE_D_POSITIONS[index]} />
                  ))}
                  <span className="pt-1.5 text-muted-foreground">=</span>
                  <DigitBall value={lastRound?.outcome?.length ? sumOfDigits(lastRound.outcome) : "–"} tone="primary" />
                </div>
              </div>
            </RoundCard>
          </>
        }
        main={
          <>
            <div className="grid grid-cols-5 gap-3 rounded-2xl border bg-gradient-to-b from-sky-950/50 to-background/60 p-4 shadow-inner">
              {digits.map((digit, index) => (
                <div key={index} className="flex h-24 items-center justify-center rounded-xl bg-white/5">
                  <DigitBall value={digit} size="lg" />
                </div>
              ))}
            </div>

            {options.length > 0 && (
              <section className="surface-panel relative overflow-hidden">
                <div className="grid grid-cols-6 border-b">
                  {FIVE_D_POSITIONS.map((label, index) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setPosition(index);
                        setSelection(EMPTY);
                      }}
                      className={cn(
                        "relative h-12 font-display text-lg font-bold transition-colors",
                        index === position ? "text-foreground after:absolute after:inset-x-5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="space-y-6 p-6">
                  <div className="grid grid-cols-4 gap-3">
                    {typeOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleType(option)}
                        className={cn(
                          "rounded-xl py-3 text-sm font-semibold capitalize transition-colors",
                          selection.type.some((item) => item.id === option.id) ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-accent"
                        )}
                      >
                        {option.option_value} {option.times}
                      </button>
                    ))}
                  </div>
                  {position !== 5 && (
                    <div className="grid grid-cols-5 gap-4 sm:grid-cols-10">
                      {numberOptions.map((option) => (
                        <button key={option.id} type="button" onClick={() => toggleNumber(option)} className="flex flex-col items-center gap-1">
                          <span
                            className={cn(
                              "flex size-11 items-center justify-center rounded-full border font-display text-base font-bold transition-colors",
                              selection.nums.some((item) => item.id === option.id)
                                ? "border-primary bg-primary text-primary-foreground"
                                : "hover:border-primary/60"
                            )}
                          >
                            {option.option_value}
                          </span>
                          <span className="text-[11px] text-muted-foreground">{option.times}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <LastCallOverlay seconds={round.settling ? 0 : round.secondsLeft} />
              </section>
            )}

            {chosen.length > 0 && (
              <BetSlip
                key={slipKey}
                title={`5D ${roomLabel} · ${FIVE_D_POSITIONS[position]}`}
                betCount={chosen.length}
                onCancel={() => setSelection(EMPTY)}
                onSubmit={placeBet}
                submitting={submitting}
              >
                <div className="flex flex-wrap gap-1.5">
                  {chosen.map((option) => (
                    <span key={option.id} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold capitalize text-primary-foreground">
                      {describeFiveDBet(option)}
                    </span>
                  ))}
                </div>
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
                    <TableCell className="font-medium capitalize">{describeFiveDBet(row.option)}</TableCell>
                    <TableCell className="tabular-nums">{formatAmount(row.bet_amount)}</TableCell>
                    <TableCell className="font-mono tracking-widest">{row.room?.outcome?.length ? row.room.outcome.join("") : "—"}</TableCell>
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
                columns={["Period", "Option", "Sum"]}
                rows={records.historyRows}
                loading={records.tableLoading}
                renderRow={(row, index) => (
                  <TableRow key={row._id ?? index}>
                    <TableCell className="font-mono text-xs">{row.room_id}</TableCell>
                    <TableCell>
                      <span className="flex gap-1">
                        {(row.outcome ?? []).map((digit, i) => (
                          <DigitBall key={i} value={digit} />
                        ))}
                      </span>
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">{sumOfDigits(row.outcome)}</TableCell>
                  </TableRow>
                )}
              />
            )}
          </RecordsPanel>
        }
      />

      <ResultDialog open={Boolean(dialog)} outcome={dialog?.outcome} roomType={roomType} period={dialog?.period}>
        <span className="flex gap-1.5">
          {(dialog?.result?.outcome ?? []).map((digit, i) => (
            <DigitBall key={i} value={digit} />
          ))}
        </span>
      </ResultDialog>
    </>
  );
}
