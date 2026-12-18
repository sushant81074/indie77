import { LayoutGrid } from "lucide-react";
import { create } from "zustand";

import { useBrand } from "@/config/brand";
import { catalogGenres, gameCategories } from "@/config/catalog";
import { early } from "@/config/early";

// What the panel's admins set for this site (GET /common/site, from the admin panel's
// "Player site" page), loaded at start before the app's modules are, so every list of games
// is built in the admin's order:
//
//   notice       { text, mode: "ticker" | "popup" | "both", id } or null
//   lobby        { genres: [{ id, title, hidden, games: [game id…] }], hidden_games } or null
//   signup_open  whether players may make their own accounts (off: the admin makes them)
//   phone_verify { provider: "firebase", config } when sign-up codes go through Firebase, else null
//   banners      [{ id, image, link, title }] the admin's home banners (images in S3), or [] for
//                each skin's own drawn banner
//
// The copy from the last visit is used until the reply comes, as with the brand.

const STORE_KEY = "site:v1";
const DEFAULTS = Object.freeze({ notice: null, lobby: null, signup_open: true, phone_verify: null, banners: [] });

const remembered = () => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORE_KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
};

const hasRemembered = () => {
  try {
    return Boolean(localStorage.getItem(STORE_KEY));
  } catch {
    return false;
  }
};

export const useSite = create(() => remembered());

/**
 * The site's WhatsApp: the number the admin set (Player site → Player accounts → WhatsApp for IDs
 * and help), else the brand's support WhatsApp (super admin → client → Brand), else null. Every
 * WhatsApp button (get an ID, help, live support, Register when sign-up is closed) uses this.
 */
export const useWhatsApp = () => {
  const own = useSite((site) => site.help_whatsapp);
  const support = useBrand((brand) => brand.support?.whatsapp);
  return own || support || null;
};

/** Whether players may sign up themselves (re-renders when it changes). */
export const useSignupOpen = () => useSite((site) => Boolean(site.signup_open));

const NO_BANNERS = [];
/** The admin's home banners, in their order (empty: the skin shows its own). */
export const useBanners = () => useSite((site) => (Array.isArray(site.banners) && site.banners.length ? site.banners : NO_BANNERS));

/** Firebase settings for sign-up codes, or null (the old OTP). */
export const usePhoneVerify = () => useSite((site) => site.phone_verify ?? null);

/**
 * Puts gameCategories in the lobby's order: its genres first (renamed, or new ones of the admin's
 * own), each with its games in the admin's order, then any genre and game it doesn't mention in
 * the code's order (so a new game shows up by itself). Hidden genres and games are left out.
 * Rearranges the array in place: every module that imports it sees the same lists.
 */
export function applyLobby(lobby) {
  const original = Object.fromEntries(catalogGenres.map((genre) => [genre.id, genre]));
  const games = Object.fromEntries(catalogGenres.flatMap((genre) => genre.games.map((game) => [game.id, game])));
  const genres = Array.isArray(lobby?.genres) ? lobby.genres : [];
  const hidden = new Set(lobby?.hidden_games ?? []);
  const placed = new Set(genres.flatMap((genre) => genre.games ?? []));
  const mentioned = new Set(genres.map((genre) => genre.id));
  // The code's games of a genre that the lobby doesn't place anywhere.
  const unplaced = (id) => (original[id]?.games ?? []).filter((game) => !placed.has(game.id));

  const arranged = genres
    .filter((genre) => !genre.hidden)
    .map((genre) => {
      const base = original[genre.id];
      const list = [...(genre.games ?? []).map((id) => games[id]).filter(Boolean), ...unplaced(genre.id)].filter((game) => !hidden.has(game.id));
      return base
        ? { ...base, title: genre.title || base.title, games: list }
        : { id: genre.id, title: genre.title || genre.id, description: "", icon: LayoutGrid, art: list[0]?.art, games: list, custom: true };
    });
  const rest = catalogGenres.filter((genre) => !mentioned.has(genre.id)).map((genre) => ({ ...genre, games: unplaced(genre.id).filter((game) => !hidden.has(game.id)) }));
  // A genre left with no games (all moved or hidden) isn't listed.
  const next = [...arranged, ...rest].filter((genre) => genre.games.length > 0);
  gameCategories.splice(0, gameCategories.length, ...next);
}

const store = (site) => {
  useSite.setState(site, true);
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(site));
  } catch {
    // Private mode: fetched again next time.
  }
};

/**
 * Loads the settings. The lobby order applies once, before the app is loaded, so a first visit
 * waits for them, at most `waitMs`. Later visits start at once with the copy from the last one: a
 * lobby the admin has changed since shows from the next visit; the notice, banners and sign-up
 * switch apply as soon as the reply comes.
 */
export function loadSite({ waitMs = 1500 } = {}) {
  const known = hasRemembered();
  const fetched = early("common/site")
    .then((body) => {
      if (body?.status && body.data) store({ ...DEFAULTS, ...body.data });
    })
    .catch(() => {});
  return (known ? Promise.resolve() : Promise.race([fetched, new Promise((resolve) => setTimeout(resolve, waitMs))])).then(() => applyLobby(useSite.getState().lobby));
}
