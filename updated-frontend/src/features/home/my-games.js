import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { create } from "zustand";

import { allGames } from "@/config/catalog";

// The player's own game lists on the indie home: favourites (the star on a tile) and the games
// opened last. Kept on this device.

const KEY = "my-games:v1";
const RECENT = 24;

const saved = () => {
  try {
    const { favorites, recent } = JSON.parse(localStorage.getItem(KEY)) ?? {};
    return { favorites: Array.isArray(favorites) ? favorites : [], recent: Array.isArray(recent) ? recent : [] };
  } catch {
    return { favorites: [], recent: [] };
  }
};

const useMyGames = create(() => saved());

const change = (next) => {
  useMyGames.setState(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(useMyGames.getState()));
  } catch {
    // Private mode: the lists hold for this visit.
  }
};

export const toggleFavorite = (id) => {
  const { favorites } = useMyGames.getState();
  change({ favorites: favorites.includes(id) ? favorites.filter((f) => f !== id) : [id, ...favorites] });
};

export const useIsFavorite = (id) => useMyGames((state) => state.favorites.includes(id));
export const useFavoriteIds = () => useMyGames((state) => state.favorites);
export const useRecentIds = () => useMyGames((state) => state.recent);

/** Remembers each game as it is opened (the shell calls this once). */
export function useTrackRecent() {
  const { pathname } = useLocation();
  useEffect(() => {
    const game = allGames.find((g) => g.path.split("?")[0].toLowerCase() === pathname.toLowerCase());
    if (game) change({ recent: [game.id, ...useMyGames.getState().recent.filter((id) => id !== game.id)].slice(0, RECENT) });
  }, [pathname]);
}
