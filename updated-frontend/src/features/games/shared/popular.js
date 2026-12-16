import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { http } from "@/api/client";
import { gameCategories } from "@/config/catalog";
import { useIsAuthenticated } from "@/stores/session-store";

import { switchKeyOf } from "./game-switch";

// "Most popular" on the dashboard: the server counts how often each game is
// opened (in its cache) and returns the most opened ones.

const PLAYABLE = gameCategories.flatMap((category) => category.games).filter((game) => !game.comingSoon);
const BY_KEY = new Map(PLAYABLE.map((game) => [switchKeyOf(game.id), game]));
const gameAt = (pathname) => PLAYABLE.find((game) => pathname.toLowerCase() === game.path.toLowerCase());
// Until players have opened enough games, the list is filled out with a spread of every
// category: the first game of each, then the second of each, and so on.
const depth = Math.max(...gameCategories.map((category) => category.games.length));
const SPREAD = Array.from({ length: depth }, (_, i) => gameCategories.map((category) => category.games.filter((game) => !game.comingSoon)[i]))
  .flat()
  .filter(Boolean);

/** Counts the game on screen each time a signed-in player opens one (from a tile, the menu, search or a link). */
export function useGameVisits() {
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  useEffect(() => {
    const game = isAuthenticated && gameAt(pathname);
    if (game) http.post("popular-games/visit", { game: switchKeyOf(game.id) }, { silent: true }).catch(() => undefined);
  }, [pathname, isAuthenticated]);
}

/**
 * `count` games for "Most popular": the most opened first (`rank` 1, 2, 3…),
 * then games nobody has ranked yet (`rank` null) to fill the list.
 */
export function usePopularGames(count = 24) {
  const { data } = useQuery({
    queryKey: ["popular-games"],
    queryFn: () => http.get("popular-games", { count: 30 }, { silent: true }),
    select: (res) => res?.data ?? [],
    staleTime: 60_000,
  });
  const ranked = (data ?? []).map((row) => BY_KEY.get(row.game)).filter(Boolean);
  return [...new Set([...ranked, ...SPREAD])].slice(0, count).map((game, i) => ({ game, rank: i < ranked.length ? i + 1 : null }));
}
