import { useEffect, useRef, useState } from "react";

/**
 * Round flow shared by the table games:
 *   open     -> bets accepted
 *   closed   -> server stopped bets; poll `fetchResult` until `isReady`
 *   revealing-> clock reached `revealAt` with a result in hand; the game
 *               animates it via `onReveal`, then after `holdMs(result)` the
 *               round resets (`onReset`) and the next round starts.
 */
export function useTableRound({ timer, fetchResult, isReady = Boolean, revealAt = 1, pollMs = 1000, holdMs, onReveal, onReset }) {
  const [phase, setPhase] = useState("open");
  const [result, setResult] = useState(null);
  const callbacks = useRef({});
  callbacks.current = { fetchResult, isReady, holdMs, onReveal, onReset };

  // Bets close: start polling for the result.
  useEffect(() => {
    if (phase === "open" && !timer.betOpen) setPhase("closed");
    if (phase === "closed" && timer.betOpen && timer.seconds > revealAt) {
      // A new round started before a result ever arrived.
      setResult(null);
      setPhase("open");
    }
  }, [phase, timer.betOpen, timer.seconds, revealAt]);

  useEffect(() => {
    if (phase !== "closed" || result) return undefined;
    let cancelled = false;
    let timeout;
    const poll = async () => {
      try {
        const next = await callbacks.current.fetchResult();
        if (cancelled) return;
        if (next && callbacks.current.isReady(next)) {
          setResult(next);
          return;
        }
      } catch {
        // Retry below.
      }
      if (!cancelled) timeout = setTimeout(poll, pollMs);
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [phase, result, pollMs]);

  // Reveal once the clock runs down and the result is known.
  useEffect(() => {
    if (phase !== "closed" || !result) return;
    if (timer.seconds == null || timer.seconds <= revealAt) {
      setPhase("revealing");
      callbacks.current.onReveal?.(result);
    }
  }, [phase, result, timer.seconds, revealAt]);

  useEffect(() => {
    if (phase !== "revealing") return undefined;
    const timeout = setTimeout(() => {
      setResult(null);
      setPhase("open");
      timer.reset();
      callbacks.current.onReset?.();
    }, callbacks.current.holdMs(result));
    return () => clearTimeout(timeout);
    // The hold starts once per reveal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  return { phase, result, betOpen: phase === "open" && timer.betOpen };
}
