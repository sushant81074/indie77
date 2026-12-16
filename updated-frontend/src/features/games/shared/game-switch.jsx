import { useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "react-router-dom";
import { Wrench } from "lucide-react";

import { http } from "@/api/client";
import { allGames } from "@/config/catalog";
import { Button } from "@/ui/button";
import { OnTop } from "@/features/games/shared/FitScreen";

// The admin's on/off switches (server keys). A lobby id maps to its key
// where the two differ.
const SWITCH_KEY = { "5d": "five-d", "7up-7down": "seven-up-down", "number-roulette": "roulette", instantlotto: "instantlotto60", quick3d: "quick3d90" };
export const switchKeyOf = (gameId) => SWITCH_KEY[gameId] ?? gameId.replace(/^table-/, "");

/** `{ key: on }` for every game, refreshed every 15 seconds. */
export function useGameSwitches() {
  const { data } = useQuery({
    queryKey: ["game-switch"],
    queryFn: () => http.get("game-switch", undefined, { silent: true }),
    select: (res) => res?.data ?? {},
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
  return data ?? {};
}

/** Whether a lobby game is switched off. */
export function useGameOff(gameId) {
  const switches = useGameSwitches();
  return gameId ? switches[switchKeyOf(gameId)] === false : false;
}

// Hidden from the lobby or not, a game's page still follows its switch.
const ALL_GAMES = allGames;
const gameAt = (pathname) => ALL_GAMES.find((game) => pathname.toLowerCase() === game.path.toLowerCase());

/**
 * Over a switched-off game's page: it can't be played, and anything left in
 * play was refunded in full.
 */
export function GameDownNotice() {
  const { pathname } = useLocation();
  const switches = useGameSwitches();
  const game = gameAt(pathname);
  if (!game || switches[switchKeyOf(game.id)] !== false) return null;
  return (
    <OnTop>
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm lg:pl-[var(--shell-sidebar-width)] exch:lg:pl-4 exch:xl:pl-[var(--shell-sidebar-width)]">
      <div className="surface-panel w-full max-w-md space-y-4 p-6 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-400/15 text-amber-300">
          <Wrench className="size-7" />
        </span>
        <div className="space-y-2">
          <h2 className="font-display text-xl font-bold">{game.name} is down for now</h2>
          <p className="text-sm text-muted-foreground">
            The game had an issue, so we have switched it off. If you had a bet or a game in play, the full amount is already back in your wallet. Sorry for
            the inconvenience.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild className="flex-1">
            <Link to="/">Back to lobby</Link>
          </Button>
          <Button asChild variant="outline" className="flex-1">
            <Link to="/transactions">View statement</Link>
          </Button>
        </div>
      </div>
    </div>
    </OnTop>
  );
}
