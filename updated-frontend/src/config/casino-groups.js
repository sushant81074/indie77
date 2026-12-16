import { gameCategories } from "@/config/catalog";

// The exchange layout's casino lists. "Our Casino" lists every genre of games we have
// (the catalog's genres, in its order), so a genre added to the catalog shows here by
// itself and no category without games of ours is ever listed. The other lists (crash,
// virtual, live, slots, lottery) are whole genres too, on their own pages.

const genre = (...ids) => gameCategories.filter((c) => ids.includes(c.id)).flatMap((c) => c.games);

/** Our Casino's categories: one per genre that has games, named as in the lobby. */
export const casinoGroups = () => gameCategories.filter((c) => c.games.length > 0).map((c) => ({ id: c.id, label: c.title, games: c.games }));

/** Every game once, in the genres' order ("All Casino"). */
export const allCasinoGames = () => {
  const seen = new Set();
  return casinoGroups()
    .flatMap((group) => group.games)
    .filter((game) => !seen.has(game.id) && seen.add(game.id));
};

/** The other lists, by the address they open at (/game-list/:kind). */
export const GAME_LISTS = {
  crash: { title: "Crash", games: () => genre("crash") },
  virtual: { title: "Our Virtual", games: () => genre("instant", "mines") },
  live: { title: "Live Casino", games: () => genre("multiplayer", "chess", "rummygames", "trickcards", "classiccards", "solocards") },
  slots: { title: "Slot Game", games: () => genre("slots") },
  lottery: { title: "Lottery", games: () => genre("lottery") },
};
