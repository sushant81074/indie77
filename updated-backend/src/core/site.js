// The player site's settings that the panel's own admins control (stored in SiteSetting):
//
//   notice  a message for players: a scrolling bar over the site, a popup, or both
//   lobby   the order of the game genres (renamed, hidden, or new ones of the admin's own)
//           and the order of the games in each; games may move between genres or be hidden
//   signup  whether players may make their own accounts (with a verified mobile number). On by
//           default; an owner or admin may close it, then accounts come from the admin panel.
//   help    the WhatsApp number players are sent to when a code can't be sent (to get an ID
//           from an agent, or help logging in). Empty = the brand's support WhatsApp.
//   banners the home page's banners, in order: { items: [{ id, image, title, link, active }] }.
//           Images are stored by core/uploads.js (S3 in production). None = each skin's own.
//
// The player site reads them at start (GET /common/site); the admin panel sets them
// (/admin/site/*). A game the lobby doesn't place (a new one) keeps its own genre, at the end.
const crypto = require("crypto");

const SiteSetting = require("../models/site-setting.model");
const phoneVerify = require("../services/phone-verify.service");
const sms = require("../services/sms.service");
const CATALOG = require("../data/lobby-catalog.json");

const NOTICE_MODES = ["ticker", "popup", "both"];
const GAME_IDS = new Set(CATALOG.flatMap((genre) => genre.games.map((game) => game.id)));
const GENRE_IDS = new Set(CATALOG.map((genre) => genre.id));
const GENRE_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const MAX_GENRES = 60;

const DEFAULTS = {
  notice: { enabled: false, text: "", mode: "ticker" },
  lobby: null,
  signup: { open: true },
  help: { whatsapp: "" },
  banners: { items: [] },
};
const MAX_BANNERS = 12;

const read = async (key) => {
  const row = await SiteSetting.findOne({ key }).lean();
  return row ? { ...row.value, updated_at: row.updatedAt, by: row.by } : DEFAULTS[key] && { ...DEFAULTS[key], updated_at: null, by: null };
};

const write = async (key, value, by) => {
  await SiteSetting.findOneAndUpdate({ key }, { key, value, by: by ?? null }, { upsert: true, new: true });
  return read(key);
};

class Invalid extends Error {}

const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** A notice as given (enabled, text, mode), checked; throws Invalid. */
const cleanNotice = (body = {}) => {
  const notice = { enabled: Boolean(body.enabled), text: text(body.text, 500), mode: NOTICE_MODES.includes(body.mode) ? body.mode : "ticker" };
  if (notice.enabled && !notice.text) throw new Invalid("Write the notice before turning it on.");
  return notice;
};

/** The help settings as given ({ whatsapp }), checked; throws Invalid. Stored as "+<digits>". */
const cleanHelp = (body = {}) => {
  const raw = text(body.whatsapp, 40);
  if (!raw) return { whatsapp: "" };
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) throw new Invalid("Give the WhatsApp number with its country code, e.g. +91 98765 43210.");
  return { whatsapp: `+${digits}` };
};

/**
 * A lobby as given: { genres: [{ id, title, hidden, games: [game id…] }], hidden_games: [game id…] },
 * checked. Unknown games are dropped, a game is kept in the first genre that lists it, and a genre
 * of the admin's own (an id not in the catalog) needs a title. null (or reset) is the site's own order.
 */
const cleanLobby = (body) => {
  if (body == null || body.reset) return null;
  if (!Array.isArray(body.genres)) throw new Invalid("genres must be a list.");
  if (body.genres.length > MAX_GENRES) throw new Invalid(`At most ${MAX_GENRES} genres.`);
  const placed = new Set();
  const seenGenres = new Set();
  const genres = body.genres.map((g) => {
    const id = String(g?.id ?? "").trim().toLowerCase();
    if (!GENRE_ID.test(id)) throw new Invalid(`"${id}" isn't a valid genre id (letters, digits and dashes).`);
    if (seenGenres.has(id)) throw new Invalid(`The genre "${id}" is listed twice.`);
    seenGenres.add(id);
    const title = text(g.title, 40);
    const custom = !GENRE_IDS.has(id);
    if (custom && !title) throw new Invalid("A new genre needs a name.");
    const games = (Array.isArray(g.games) ? g.games : []).map(String).filter((game) => GAME_IDS.has(game) && !placed.has(game) && placed.add(game));
    return { id, title, hidden: Boolean(g.hidden), custom, games };
  });
  const hidden = [...new Set((Array.isArray(body.hidden_games) ? body.hidden_games : []).map(String).filter((game) => GAME_IDS.has(game)))];
  return { genres, hidden_games: hidden };
};

/** Where a banner opens: "" (nowhere), a path of the site ("/deposit") or a web address. */
const cleanLink = (value) => {
  const link = text(value, 300);
  if (!link) return "";
  if (/^\/(?!\/)[^\s]*$/.test(link)) return link;
  try {
    const url = new URL(link);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
  } catch {
    // Not a web address: refused below.
  }
  throw new Invalid("A banner opens a page of the site (starting with /, e.g. /deposit) or a web address (https://...).");
};
const cleanBannerText = (body = {}) => ({ title: text(body.title, 80), link: cleanLink(body.link) });

const banners = async () => {
  const value = await read("banners");
  return { ...value, items: Array.isArray(value?.items) ? value.items : [] };
};
/** Checks a new banner's title and link before its image is stored; throws Invalid. */
const checkNewBanner = async (body) => {
  if ((await banners()).items.length >= MAX_BANNERS) throw new Invalid(`At most ${MAX_BANNERS} banners: delete one first.`);
  return cleanBannerText(body);
};
/** Adds a banner (its image already stored) at the end, shown. */
const addBanner = async ({ image, title, link }, by) => {
  const { items } = await banners();
  const item = { id: crypto.randomBytes(6).toString("hex"), image, title, link, active: true };
  return write("banners", { items: [...items, item] }, by);
};
/**
 * Saves the order, titles, links and on/off of the banners: { items: [{ id, title, link, active }] }.
 * Images can't be changed here (upload a new banner); banners the list leaves out stay, at the end.
 */
const saveBanners = async (body, by) => {
  if (!Array.isArray(body?.items)) throw new Invalid("Send the banners as a list.");
  const { items } = await banners();
  const byId = new Map(items.map((item) => [item.id, item]));
  const seen = new Set();
  const ordered = [];
  for (const given of body.items) {
    const item = byId.get(String(given?.id));
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    ordered.push({ ...item, ...cleanBannerText(given), active: given.active !== false });
  }
  return write("banners", { items: [...ordered, ...items.filter((item) => !seen.has(item.id))] }, by);
};
/** Removes a banner; returns it (so its image can be deleted), or null. */
const removeBanner = async (id, by) => {
  const { items } = await banners();
  const item = items.find((entry) => entry.id === String(id));
  if (!item) return null;
  await write("banners", { items: items.filter((entry) => entry !== item) }, by);
  return item;
};

const notice = () => read("notice");
const lobby = () => read("lobby");
const signupOpen = async () => Boolean((await read("signup")).open);
const help = () => read("help");

const setNotice = (body, by) => write("notice", cleanNotice(body), by);
const setLobby = async (body, by) => {
  const value = cleanLobby(body);
  if (value === null) {
    await SiteSetting.deleteOne({ key: "lobby" });
    return read("lobby");
  }
  return write("lobby", value, by);
};
const setSignup = (body, by) => write("signup", { open: Boolean(body?.open) }, by);
const setHelp = (body, by) => write("help", cleanHelp(body), by);

/** What the player site reads at start. */
const publicSite = async () => {
  const [n, l, s, h, b] = await Promise.all([notice(), lobby(), signupOpen(), help(), banners()]);
  return {
    notice: n.enabled && n.text ? { text: n.text, mode: n.mode, id: n.updated_at ? new Date(n.updated_at).getTime() : 0 } : null,
    lobby: l && Array.isArray(l.genres) ? { genres: l.genres.map(({ id, title, hidden, games }) => ({ id, title, hidden, games })), hidden_games: l.hidden_games ?? [] } : null,
    signup_open: s,
    // Where "Get your ID / help on WhatsApp" goes (null = the brand's support WhatsApp).
    help_whatsapp: h.whatsapp || null,
    // The home banners shown, in order ([] = each skin's own).
    banners: b.items.filter((item) => item.active !== false).map(({ id, image, title, link }) => ({ id, image, title: title || "", link: link || "" })),
    // Sign-up verifies the number with Firebase when this panel has it set up (null = the old OTP).
    phone_verify: phoneVerify.webConfig() ? { provider: "firebase", config: phoneVerify.webConfig() } : null,
    // Our own codes by SMS (services/sms.service.js): the site offers "log in with a code".
    otp_login: !phoneVerify.enabled() && sms.ready(),
  };
};

module.exports = { CATALOG, NOTICE_MODES, MAX_BANNERS, Invalid, notice, lobby, signupOpen, help, banners, setNotice, setLobby, setSignup, setHelp, checkNewBanner, addBanner, saveBanners, removeBanner, publicSite, cleanLobby, cleanNotice, cleanHelp, cleanLink };
