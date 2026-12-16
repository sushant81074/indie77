import { currentBrand, useBrand, useExchange } from "@/config/brand";
import { isCasinoTheme } from "@/config/casino-skins";
import { BANNER_IDS, SETS } from "virtual:game-banners";

// The exchange clients' game banners (scripts/make-saffron-covers.py): wide 16:9 casino banners,
// the game's name as a bevelled wordmark beside the game's object, one per game id. Only the
// exchange layout uses them; LOGO keeps each game's own (3:4) art. Each client's set differs
// only in the name on the corner badge; the brand's theme picks the set, and any other exchange
// panel gets the Saffron one. Only URLs are bundled: a banner loads when it is shown.
// The sets this build carries (scripts/vite-brand-assets.js): every set without a pinned brand,
// otherwise only that client's own (none for a portrait-art client).
// Themes whose lobby shows each game's own portrait (3:4) art, as the reference casino's tiles are.
/** Hyper.EX.69 and every casino client (whatever its layout) use the games' own portrait art. */
const portrait = (theme) => theme === "hyper" || isCasinoTheme(theme);
const setFor = (theme) => (portrait(theme) ? {} : (SETS[theme] ?? SETS.saffron ?? {}));

/** Whether a game has its own exchange banner (a full-bleed 16:9 picture). */
export const hasSaffronArt = (game) => Boolean(game && BANNER_IDS.has(game.id));

/** Whether the game shows a wide banner here (in a client's own build its plain picture may be that banner too). */
export const isBannerArt = (game, exchange, theme = currentBrand().theme) => Boolean(exchange && game && setFor(theme)[game.id]);

/** The picture for a game: its exchange banner (the brand's set) on the exchange layout, its own art otherwise. */
export const gameArt = (game, exchange, theme = currentBrand().theme) => (exchange && game && setFor(theme)[game.id]) || game?.art;

/** gameArt with the layout and theme read from the brand (re-renders when either changes). */
export const useGameArt = () => {
  const exchange = useExchange();
  const theme = useBrand((brand) => brand.theme);
  return (game) => gameArt(game, exchange, theme);
};

/** isBannerArt with the layout and theme read from the brand. */
export const useIsBannerArt = () => {
  const exchange = useExchange();
  const theme = useBrand((brand) => brand.theme);
  return (game) => isBannerArt(game, exchange, theme);
};
