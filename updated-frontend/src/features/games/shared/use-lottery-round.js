import { useCallback, useEffect, useRef, useState } from "react";

import { useRoundCalls } from "@/features/games/art/use-round-calls";
import { useGameSocket, useSocketEvent } from "@/features/games/shared/socket";

/**
 * Drives one timed lottery room from the server's `roomTimmer<type>` ticks
 * ({ secondDetail, betPlaceStatus }):
 *   1. counting down, bets open
 *   2. betPlaceStatus false -> bets closed, the round result is fetched
 *   3. secondDetail reaches 0 -> the final result is fetched and the round
 *      "settles" (dialogs/animations) for `settleDelay(result)` ms
 *   4. `onSettled` runs (refresh room and history) and the next round starts
 */
export function useLotteryRound({ namespace, roomType, fetchResult, settleDelay, onRoundEnd, onSettled }) {
  const socket = useGameSocket(namespace);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [bettingClosed, setBettingClosed] = useState(false);
  const [settling, setSettling] = useState(false);
  const [result, setResult] = useState(null);

  const callbacks = useRef({});
  callbacks.current = { fetchResult, settleDelay, onRoundEnd, onSettled };
  const phase = useRef({ closed: false, settling: false });
  const settleTimer = useRef();

  const loadResult = useCallback(async () => {
    try {
      const next = await callbacks.current.fetchResult();
      if (next) setResult(next);
      return next ?? null;
    } catch {
      return null;
    }
  }, []);

  const resetRound = useCallback(() => {
    clearTimeout(settleTimer.current);
    phase.current = { closed: false, settling: false };
    setBettingClosed(false);
    setSettling(false);
    setResult(null);
  }, []);

  useEffect(() => {
    resetRound();
    setSecondsLeft(null);
  }, [roomType, resetRound]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  useSocketEvent(socket, roomType ? `roomTimmer${roomType}` : null, (tick) => {
    if (phase.current.settling) return;

    if (tick?.betPlaceStatus === false && !phase.current.closed) {
      phase.current.closed = true;
      setBettingClosed(true);
      loadResult();
    }

    const seconds = Number(tick?.secondDetail);
    if (seconds > 0) {
      setSecondsLeft(seconds);
      return;
    }

    phase.current.settling = true;
    setSecondsLeft(0);
    setSettling(true);
    loadResult().then((finalResult) => {
      callbacks.current.onRoundEnd?.(finalResult);
      settleTimer.current = setTimeout(() => {
        resetRound();
        callbacks.current.onSettled?.();
      }, callbacks.current.settleDelay(finalResult));
    });
  });

  useRoundCalls({ open: secondsLeft != null && secondsLeft > 0 && !bettingClosed && !settling, left: secondsLeft ?? 0 });

  return { secondsLeft: secondsLeft ?? 0, bettingClosed: bettingClosed || settling, settling, result };
}
