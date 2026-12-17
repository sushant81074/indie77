import { Outlet, useLocation } from "react-router-dom";

import { useFitGame } from "@/features/games/shared/fit-window";

// Table, arcade and roulette games: one screen each. The others size themselves: flight games fit
// their picture (useStageRoom), slots their reels, boards and card tables use FitScreen, and the
// lotteries are long pages with their history underneath.
const ONE_SCREEN = /^\/(tables|arcade|roulette|mini-games|deal)(\/|$)/;

/** Route frame for the games: keeps a game that is a little too tall for the window on one screen. */
export function FitGame() {
  const { pathname } = useLocation();
  const ref = useFitGame(ONE_SCREEN.test(pathname));
  return (
    <div ref={ref}>
      <Outlet />
    </div>
  );
}
