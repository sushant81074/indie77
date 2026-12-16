const crypto = require("crypto");

const config = require("../config/env");
const PlatformBrand = require("../models/platform-brand.model");
const { publish, subscribe } = require("./bus");
// The casino family (written by updated-frontend/scripts/make-casino-skins.mjs): each client's
// theme and the layout it is built for, and the casino layouts.
const CASINO = require("./casino-themes.json");

// The panel's brand: what the sites and the admin panel call themselves and how
// they look. One build serves every client; each loads this at start
// (GET /common/brand) and sets its name, theme, colours, logo and favicon from it.
//
//   theme    a preset of colours and shapes: "midnight" (dark, the default) or
//            "saffron" (the light exchange look that used to be a separate copy
//            of the apps), or "reddyanna" (the same look in blue and slate)
//   layout   "classic" (sidebar lobby), "exchange" (top menu, sports first), or an exchange skin:
//            "onex" (1xbt: navy sportsbook, three columns), "fairplay" (black bar, tab strip, orange cards)
//            or "hyper" (slate casino: a folding rail of rounded panels, pill tabs, blue buttons);
//            empty = the theme's own layout
//            or a casino layout (casino-themes.json: "parimth", "jetsetspn", "goldenbt", "rolletto", …)
//   primary  an accent colour (#rrggbb) over the theme's own, or empty
//   colors   casino layouts only: the client's own colours over its theme's, or null:
//            { page, primary, alt, … } for both modes or { dark: {…}, light: {…} }, each #rrggbb
//
// The env (BRAND_*) gives the defaults; the provider's control panel overrides
// them (PUT /platform/brand). Cached here; a change reaches every instance over the bus.

const THEMES = {
  midnight: { layout: "classic" },
  saffron: { layout: "exchange" },
  reddyanna: { layout: "exchange" },
  royalwin: { layout: "exchange" },
  onexbt: { layout: "onex" },
  fairplay: { layout: "fairplay" },
  hyper: { layout: "hyper" },
  ...Object.fromEntries(Object.entries(CASINO.themes).map(([key, { layout }]) => [key, { layout }])),
};
const LAYOUTS = ["classic", "exchange", "onex", "fairplay", "hyper", ...CASINO.layouts];
// The colours a casino client may set (the rest are worked out from these by the sites).
const COLOR_KEYS = ["page", "bar", "barFg", "panel", "head", "btn", "btnFg", "edge", "line", "cell", "text", "heading", "sub", "primary", "primaryFg", "alt", "altFg", "odds", "back", "lay", "success", "danger"];
const IMAGES = { logo: 256 * 1024, favicon: 64 * 1024 };
const IMAGE_TYPES = ["image/png", "image/webp", "image/jpeg", "image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"];
const SUPPORT = ["whatsapp", "telegram", "email", "phone"];
const HEX = /^#[0-9a-f]{6}$/i;
const TOPIC = "platform-brand";

let cached = null;
let listening = false;

const listen = () => {
  if (listening) return;
  listening = true;
  subscribe(TOPIC, () => {
    cached = null;
  });
};

const read = async () => {
  listen();
  if (!cached) cached = (await PlatformBrand.findOne({ key: "brand" }).lean()) ?? {};
  return cached;
};

const imageUrl = (row, name) => (row?.[name]?.hash ? `/api/v1/common/brand/${name}?v=${row[name].hash}` : null);

/** The brand as the sites read it (defaults filled in). */
const publicBrand = async () => {
  const row = await read();
  const theme = THEMES[row.theme] ? row.theme : THEMES[config.brand.theme] ? config.brand.theme : "midnight";
  const name = row.name || config.brand.name;
  return {
    name,
    short_name: row.short_name || name.slice(0, 12),
    theme,
    layout: LAYOUTS.includes(row.layout) ? row.layout : THEMES[theme].layout,
    // True when the layout is the theme's own (none chosen).
    layout_auto: !LAYOUTS.includes(row.layout),
    primary: HEX.test(row.primary ?? "") ? row.primary : HEX.test(config.brand.primary) ? config.brand.primary : null,
    colors: storedColors(row),
    domain: row.domain || config.brand.domain || null,
    support: Object.fromEntries(SUPPORT.map((key) => [key, row.support?.[key] || null])),
    logo_url: imageUrl(row, "logo"),
    favicon_url: imageUrl(row, "favicon"),
    updated_at: row.updatedAt ?? null,
  };
};

/** One stored image ({ type, buffer, hash }) or null. */
const image = async (name) => {
  if (!IMAGES[name]) return null;
  const stored = (await read())[name];
  return stored?.data ? { type: stored.type, buffer: Buffer.from(stored.data, "base64"), hash: stored.hash } : null;
};

/** "data:image/png;base64,...." → { type, data, hash }; throws with a reason. */
const parseImage = (name, value) => {
  const match = /^data:([a-z/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(value));
  if (!match || !IMAGE_TYPES.includes(match[1])) throw new Error(`${name} must be a PNG, WebP, JPEG, SVG or ICO image.`);
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > IMAGES[name]) throw new Error(`${name} must be at most ${IMAGES[name] / 1024} KB.`);
  return { type: match[1], data: buffer.toString("base64"), hash: crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 12) };
};

const text = (value, max) => String(value ?? "").trim().slice(0, max);

/** One set of colours: only known keys with #rrggbb values; throws on a bad value. */
const colorSet = (value, where) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${where} must be an object of colours.`);
  const out = {};
  for (const [key, colour] of Object.entries(value)) {
    if (!COLOR_KEYS.includes(key)) throw new Error(`${where}.${key} is not a colour the sites use (${COLOR_KEYS.join(", ")}).`);
    if (colour === "" || colour == null) continue;
    if (!HEX.test(colour)) throw new Error(`${where}.${key} must be a colour like #c2410c.`);
    out[key] = colour.toLowerCase();
  }
  return out;
};

/** The brand's `colors` as stored: null, one set, or { dark, light }. */
const parseColors = (value) => {
  if (value == null || value === "") return null;
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("colors must be an object.");
  if (value.dark !== undefined || value.light !== undefined) {
    const out = {};
    for (const mode of ["dark", "light"]) if (value[mode]) out[mode] = colorSet(value[mode], `colors.${mode}`);
    return Object.keys(out).length ? out : null;
  }
  const one = colorSet(value, "colors");
  return Object.keys(one).length ? one : null;
};

const storedColors = (row) => {
  try {
    return parseColors(row.colors);
  } catch {
    return null;
  }
};

/**
 * Applies a change from the control panel. Only the fields given change; "" (or
 * null for an image) clears a field back to its default. Returns the public brand.
 */
const update = async (changes, actor) => {
  const set = {};
  if (changes.name !== undefined) set.name = text(changes.name, 40);
  if (changes.short_name !== undefined) set.short_name = text(changes.short_name, 12);
  if (changes.theme !== undefined) {
    if (changes.theme && !THEMES[changes.theme]) throw new Error(`theme must be one of: ${Object.keys(THEMES).join(", ")}`);
    set.theme = changes.theme || "";
  }
  if (changes.layout !== undefined) {
    if (changes.layout && !LAYOUTS.includes(changes.layout)) throw new Error(`layout must be one of: ${LAYOUTS.join(", ")}`);
    set.layout = changes.layout || "";
  }
  if (changes.primary !== undefined) {
    if (changes.primary && !HEX.test(changes.primary)) throw new Error("primary must be a colour like #c2410c.");
    set.primary = changes.primary || "";
  }
  if (changes.colors !== undefined) set.colors = parseColors(changes.colors);
  if (changes.domain !== undefined) set.domain = text(changes.domain, 120).replace(/\/+$/, "");
  if (changes.support && typeof changes.support === "object") {
    for (const key of SUPPORT) if (changes.support[key] !== undefined) set[`support.${key}`] = text(changes.support[key], 120);
  }
  for (const name of Object.keys(IMAGES)) {
    if (changes[name] === undefined) continue;
    set[name] = changes[name] ? parseImage(name, changes[name]) : null;
  }
  set.by = text(actor, 120);
  await PlatformBrand.updateOne({ key: "brand" }, { $set: set }, { upsert: true });
  cached = null;
  await publish(TOPIC, {});
  return publicBrand();
};

module.exports = { publicBrand, image, update, THEMES, LAYOUTS };
