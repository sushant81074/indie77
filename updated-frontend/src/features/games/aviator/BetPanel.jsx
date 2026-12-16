import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { aviatorApi } from "@/api/games";
import { applyWallet, refreshProfile } from "@/features/account/profile-query";
import { ActionButton } from "@/features/games/crash/ActionButton";
import { BetSlip } from "@/features/games/crash/BetSlip";
import { MIN_AUTO_CASHOUT, floor2, slipMoney } from "@/features/games/crash/crash-math";
import { useExitGuard } from "@/features/games/shared/exit-guard";
import { notifySuccess } from "@/lib/notify";
import { aviatorSounds } from "@/features/games/aviator/aviator-sounds";

const PRESETS = [10, 100, 500, 1000];

function CashOutToast({ multiplier, winnings }) {
  return (
    <div className="flex w-[300px] items-center justify-between gap-3 rounded-full bg-[#043504] p-1.5 pl-5 text-white">
      <div className="text-xs font-bold text-[#8aa68d]">
        <p>You have cashed</p>
        <p className="text-lg text-white">{Number(multiplier).toFixed(2)}X</p>
      </div>
      <div className="rounded-full bg-[#20af0c] px-6 py-2 text-center font-bold">
        <p className="text-[11px]">Win RS.</p>
        <p className="text-sm">{Number(winnings)?.toFixed(2)}</p>
      </div>
    </div>
  );
}

const cheer = (multiplier, winnings) => {
  aviatorSounds.cashOut();
  toast.custom(() => <CashOutToast multiplier={multiplier} winnings={winnings} />, { duration: 5000 });
};

/**
 * One Aviator bet panel, with what the other crash games' panels have: bet
 * on this round (or queue one for the next while the plane flies), cancel
 * before take-off, cash out in flight, an auto cash-out (2.00x or more,
 * cashed by the server) and auto bet every round.
 */
export function BetPanel({ stage, gameId, multiplier, flewAway = false }) {
  const [amount, setAmount] = useState(10);
  const [autoOn, setAutoOn] = useState(false);
  const [autoValue, setAutoValue] = useState("2.00");
  const [autoBet, setAutoBet] = useState(false);
  // The bet in play: { id, amount, auto, gameId }.
  const [bet, setBet] = useState(null);
  const [queued, setQueued] = useState(false);
  const [lastWin, setLastWin] = useState(null);
  const [busy, setBusy] = useState(false);
  const autoPlaced = useRef(null);

  const waiting = stage === "waiting";
  const playing = stage === "play" && !flewAway;
  const auto = Number(autoValue);
  const autoValid = !autoOn || (auto >= MIN_AUTO_CASHOUT && floor2(auto) === auto);

  const won = (at, winnings) => {
    setBet(null);
    setLastWin({ at, payout: winnings });
    cheer(at, winnings);
  };

  // A new round: last round's bet is over (won or lost) and its badge goes.
  useEffect(() => {
    setBet((current) => (current && current.gameId !== gameId ? null : current));
    if (waiting) setLastWin(null);
  }, [gameId, waiting]);

  // The server cashes an auto bet out the moment the plane reaches it.
  useEffect(() => {
    if (!bet?.auto || stage !== "play" || !(multiplier >= bet.auto)) return;
    won(bet.auto, Math.round(bet.amount * bet.auto * 100) / 100);
    setTimeout(refreshProfile, 600);
  }, [bet, stage, multiplier]);

  // Flew away with the bet still open: it is lost.
  useEffect(() => {
    if (flewAway && bet && !(bet.auto && multiplier >= bet.auto)) setBet(null);
  }, [flewAway, bet, multiplier]);

  const send = async (type, extra = {}) => {
    setBusy(true);
    try {
      return await aviatorApi.placeBet({ type, betAmount: bet?.amount ?? amount, gameId, ...extra });
    } catch {
      // Surfaced by the API client.
      return null;
    } finally {
      setBusy(false);
    }
  };

  const place = async () => {
    if (!autoValid) return;
    const res = await send("bet", { betAmount: amount, ...(autoOn && { autoCashout: auto }) });
    if (res?.success) {
      aviatorSounds.bet();
      setBet({ id: res.data?._id, amount, auto: autoOn ? auto : null, gameId });
      applyWallet(res);
    } else {
      setAutoBet(false);
    }
  };

  const cancel = async () => {
    if (queued) {
      setQueued(false);
      return;
    }
    const res = await send("cancel", { betId: bet?.id });
    if (res?.success) {
      setBet(null);
      notifySuccess("Bet cancelled, stake refunded.");
      applyWallet(res);
    }
  };

  const cashOut = async () => {
    const at = Number(Number(multiplier ?? 0).toFixed(2));
    const res = await send("cashout", { betId: bet?.id, multiplyNumbers: at });
    if (res?.success) {
      won(res.data?.multiplyNumber ?? at, res.data?.winingAmount ?? bet.amount * at);
      applyWallet(res);
    }
  };

  // A bet asked for while the plane flew goes on as the next round opens;
  // auto bet places one in every round.
  useEffect(() => {
    if (!waiting || bet || busy || gameId == null) return;
    if (queued) {
      setQueued(false);
      place();
    } else if (autoBet && autoPlaced.current !== gameId) {
      autoPlaced.current = gameId;
      place();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, gameId, queued, autoBet, Boolean(bet)]);

  // Leaving with the back button: a bet waiting for take-off is cancelled, a
  // bet in the air is cashed out where the plane is.
  useExitGuard(async () => {
    setQueued(false);
    setAutoBet(false);
    if (!bet || flewAway) return;
    if (waiting) await cancel();
    else if (playing) await cashOut();
  });

  let action;
  if (bet && playing && bet.gameId === gameId) {
    action = (
      <ActionButton
        compact
        tone="cashout"
        caption="Cash out"
        value={slipMoney(floor2(bet.amount * (Number(multiplier) || 1)))}
        note={bet.auto ? `Auto at ${bet.auto.toFixed(2)}x` : `${floor2(Number(multiplier) || 1).toFixed(2)}x`}
        busy={busy}
        onClick={cashOut}
      />
    );
  } else if (bet || queued) {
    action = (
      <ActionButton
        compact
        tone="cancel"
        caption="Cancel"
        value={slipMoney(bet?.amount ?? amount)}
        note={queued ? "Waiting for next round" : bet.auto ? `Bet placed · auto ${bet.auto.toFixed(2)}x` : "Bet placed"}
        busy={busy}
        disabled={Boolean(bet) && !waiting}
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
        note={waiting ? (autoOn ? `Auto cash out ${autoValue}x` : null) : "Next round"}
        busy={busy}
        disabled={!autoValid || stage == null}
        onClick={waiting ? place : () => setQueued(true)}
      />
    );
  }

  const locked = Boolean(bet) || queued || busy;
  return (
    <BetSlip
      lastWin={lastWin}
      amount={{ value: amount, onChange: setAmount, min: 1, presets: PRESETS }}
      action={action}
      locked={locked}
      auto={{ autoBet, setAutoBet, autoOn, setAutoOn, autoValue, setAutoValue, minAuto: MIN_AUTO_CASHOUT, autoValid }}
    />
  );
}
