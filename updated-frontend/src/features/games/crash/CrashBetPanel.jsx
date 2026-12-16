import { useEffect, useRef, useState } from "react";

import { ActionButton } from "@/features/games/crash/ActionButton";
import { BetSlip } from "@/features/games/crash/BetSlip";
import { MIN_AUTO_CASHOUT, floor2, slipMoney } from "@/features/games/crash/crash-math";
import { notifySuccess } from "@/lib/notify";
import { formatINR } from "@/lib/utils";

/**
 * One of the two bet panels of a classic crash game: bet (on this round, or
 * the next once it has taken off), cancel before take-off, cash out in
 * flight, with optional auto cash-out and auto bet.
 */
export function CrashBetPanel({ game, clock, slot }) {
  const { config, round, mine } = game;
  const [amount, setAmount] = useState(10);
  const [autoOn, setAutoOn] = useState(false);
  const [autoValue, setAutoValue] = useState("2.00");
  const [autoBet, setAutoBet] = useState(false);
  const [busy, setBusy] = useState(false);
  const autoPlaced = useRef(null);

  useEffect(() => {
    if (config) setAmount((value) => Math.max(value, config.min_bet));
  }, [config]);

  const roundNo = round?.round_no ?? 0;
  const bet = mine.find((b) => b.slot === slot && b.status === "active" && (b.round_no === roundNo || b.round_no === roundNo + 1));
  const lastWin = mine.find((b) => b.slot === slot && b.status === "won" && b.round_no === roundNo);
  const onThisRound = bet && bet.round_no === roundNo;
  const flying = clock.phase === "flying";
  const auto = Number(autoValue);
  const minAuto = config?.min_auto_cashout ?? MIN_AUTO_CASHOUT;
  const autoValid = !autoOn || (auto >= minAuto && floor2(auto) === auto);

  const place = async () => {
    if (!autoValid) return;
    setBusy(true);
    try {
      const res = await game.placeBet({ amount, slot, autoCashout: autoOn ? auto : null });
      if (res?.status && res.message !== "Bet placed") notifySuccess(res.message);
    } catch {
      setAutoBet(false);
    } finally {
      setBusy(false);
    }
  };

  // Auto bet: a new bet as soon as each new round opens.
  useEffect(() => {
    if (!autoBet || !round || round.status !== "betting" || bet || autoPlaced.current === round.round_no) return;
    autoPlaced.current = round.round_no;
    place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBet, round?.round_no, round?.status, Boolean(bet)]);

  const cancel = async () => {
    setBusy(true);
    try {
      await game.cancelBet(bet._id);
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(false);
    }
  };
  const cashOut = async () => {
    setBusy(true);
    try {
      const res = await game.cashOut(bet._id);
      if (res?.status) notifySuccess(`Won ${formatINR(res.data.payout)} at ${res.data.cashout_at}x`);
    } catch {
      // Shown by the API client.
    } finally {
      setBusy(false);
    }
  };

  let action;
  if (bet && onThisRound && flying) {
    action = (
      <ActionButton
        compact
        tone="cashout"
        caption="Cash out"
        value={slipMoney(floor2(bet.amount * clock.multiplier))}
        note={`${floor2(clock.multiplier).toFixed(2)}x`}
        busy={busy}
        onClick={cashOut}
      />
    );
  } else if (bet) {
    action = (
      <ActionButton
        compact
        tone="cancel"
        caption="Cancel"
        value={slipMoney(bet.amount)}
        note={onThisRound ? (clock.phase === "betting" ? "Bet placed" : "In this flight") : "Waiting for next round"}
        busy={busy}
        disabled={onThisRound && clock.phase !== "betting"}
        onClick={cancel}
      />
    );
  } else {
    action = (
      <ActionButton
        compact
        tone="bet"
        caption="Bet"
        value={slipMoney(amount)}
        note={clock.phase === "betting" ? (autoOn ? `Auto cash out ${autoValue}x` : null) : "Next round"}
        busy={busy}
        disabled={!config?.enabled || !autoValid}
        onClick={place}
      />
    );
  }

  const locked = Boolean(bet) || busy;
  return (
    <BetSlip
      lastWin={lastWin && { payout: lastWin.payout, at: lastWin.cashout_at }}
      amount={{ value: amount, onChange: setAmount, min: config?.min_bet, max: config?.max_bet, presets: [config?.min_bet ?? 10, 100, 500, 1000] }}
      action={action}
      locked={locked}
      auto={{ autoBet, setAutoBet, autoOn, setAutoOn, autoValue, setAutoValue, minAuto, autoValid }}
    />
  );
}
