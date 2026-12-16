import { useEffect, useRef } from "react";

/**
 * Leaving a game with the back button settles the player's open bets first:
 * a bet whose round hasn't started is cancelled (stake refunded), a crash bet
 * in the air is cashed out where the flight is. Bets in a round already under
 * way in other games are left to settle as usual.
 *
 * Each game registers what "settle on leaving" means for it with
 * useExitGuard; the back button runs them all before going to the lobby.
 */
const guards = new Set();

/** Registers `fn` (async, may be called any time) while the game is on screen. */
export function useExitGuard(fn) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    const guard = () => latest.current();
    guards.add(guard);
    return () => guards.delete(guard);
  }, []);
}

// Leaving never hangs on a slow network: after this, the player goes anyway.
const LEAVE_TIMEOUT_MS = 6000;

/** Runs every registered guard (in parallel); resolves when done or timed out. */
export const settleBeforeLeaving = () =>
  Promise.race([
    Promise.allSettled([...guards].map((guard) => Promise.resolve().then(guard))),
    new Promise((resolve) => setTimeout(resolve, LEAVE_TIMEOUT_MS)),
  ]);

// Routes that are games (the back button on these returns to the lobby).
const GAME_ROUTE = /^\/(crash|tables|arcade|lottery|mini-games|roulette|deal)(\/|$)/;
export const isGameRoute = (pathname) => GAME_ROUTE.test(pathname);
/** Any game screen, board, card and dealer games included: the exchange layout shows only its bar above them. */
const GAME_SCREEN = /^\/(crash|tables|arcade|lottery|mini-games|roulette|deal|board|cards|dealer)(\/|$)/;
export const isGameScreen = (pathname) => GAME_SCREEN.test(pathname);
