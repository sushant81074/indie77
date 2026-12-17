import { create } from "zustand";

import { brandPalette, casinoVars } from "@/config/casino-colors";
import { CASINO_KEYS, CASINO_LAYOUTS, CASINO_THEMES, casinoBuiltIns, isCasinoSkin } from "@/config/casino-skins";
import { early } from "@/config/early";
import { env } from "@/config/env";

// The site's brand, loaded from the panel at start (GET /common/brand, set by the
// provider's control panel), so no client needs its own copy of the code. Until it arrives the
// copy kept from the last visit is used, so a returning player never sees the
// placeholder flash.
//
//   name / short_name   what the site calls itself (short_name on game art)
//   theme               colour preset: "midnight" (dark), "saffron" (light exchange look), "reddyanna" (the same in blue and
//                       slate), "royalwin" (black and gold), "onexbt" (11xbet, once 1xbt: navy and green), "fairplay" (black and orange) or "hyper" (slate and blue);
//                       onexbt, fairplay and hyper each come in a light and a dark mode the player can switch (useMode below)
//   layout              "classic", "exchange", or one of the exchange family's own skins: "onex" (1xbt), "fairplay", "hyper",
//                       or a casino layout (config/casino-skins.js: "parimth", "jetsetspn", "goldenbt", "rolletto", …); with it the theme
//                       is a casino client's colours (the same key, or another client's on the same layout)
//   primary             accent colour (#rrggbb) over the theme's, or null
//   colors              casino layouts only: the client's own colours over its theme's, or null; { page, primary, alt, … }
//                       for both modes or { dark: {…}, light: {…} } (config/casino-colors.js fills in the rest)
//   app_url             where the Android app is downloaded ("indie" layout: the strip at the top; none without it), or null
//   logo_url / favicon_url (logo_light_url: the logo for light mode, when the dark one would not show), support { whatsapp, telegram, email, phone }

const STORE_KEY = "brand:v1";
const DEFAULTS = Object.freeze({
  name: "LOGO",
  short_name: "LOGO",
  theme: "midnight",
  layout: "classic",
  primary: null,
  colors: null,
  domain: null,
  logo_url: null,
  favicon_url: null,
  support: {},
});

const remembered = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) ?? {};
  } catch {
    return {};
  }
};

// A build may pin its brand (a client's own app): VITE_BRAND is the brand as JSON. Its
// fields win over the panel's, so the app always shows that client whatever server it
// talks to; fields it leaves out (support links, say) still come from the panel.
const PINNED = (() => {
  try {
    return import.meta.env.VITE_BRAND ? JSON.parse(import.meta.env.VITE_BRAND) : null;
  } catch {
    return null;
  }
})();

// Logos that ship with the app (public/brand) for the clients whose look is built in. They
// fill in whenever the brand names that client but carries no logo of its own, so the logo
// and the tab icon are there from the first paint, after every reload and in the app.
const BUILT_IN = [
  {
    match: (brand) => /^saffronexch\./i.test(brand.domain ?? "") || /^saffron\s*exch$/i.test(String(brand.name ?? "").trim()),
    // Under the build's base, so a panel served from a sub-path (/saffronexch-player/) finds them.
    logo_url: `${import.meta.env.BASE_URL}brand/saffronexch-logo.png`,
    favicon_url: `${import.meta.env.BASE_URL}brand/saffronexch-icon.png`,
  },
  {
    match: (brand) => /^reddyanna\./i.test(brand.domain ?? "") || /^reddy\s*anna$/i.test(String(brand.name ?? "").trim()),
    logo_url: `${import.meta.env.BASE_URL}brand/reddyanna-logo.png`,
    favicon_url: `${import.meta.env.BASE_URL}brand/reddyanna-icon.png`,
  },
  {
    match: (brand) => /^royalwin\./i.test(brand.domain ?? "") || /^royal\s*win$/i.test(String(brand.name ?? "").trim()),
    logo_url: `${import.meta.env.BASE_URL}brand/royalwin-logo.png`,
    favicon_url: `${import.meta.env.BASE_URL}brand/royalwin-icon.png`,
  },
  {
    match: (brand) => /^(1xbt|11xbet)\./i.test(brand.domain ?? "") || /^(1\s*xbt|11\s*xbet)$/i.test(String(brand.name ?? "").trim()),
    logo_url: `${import.meta.env.BASE_URL}brand/onexbt-logo.png`,
    favicon_url: `${import.meta.env.BASE_URL}brand/onexbt-icon.png`,
  },
  {
    match: (brand) => /^fairplay/i.test(brand.domain ?? "") || /^fair\s*play$/i.test(String(brand.name ?? "").trim()),
    logo_url: `${import.meta.env.BASE_URL}brand/fairplay-logo.png`,
    favicon_url: `${import.meta.env.BASE_URL}brand/fairplay-icon.png`,
  },
  {
    match: (brand) => /^hyper/i.test(brand.domain ?? "") || /^hyper\.?ex/i.test(String(brand.name ?? "").trim()),
    logo_url: `${import.meta.env.BASE_URL}brand/hyperex69-final-logo.png`,
    logo_light_url: `${import.meta.env.BASE_URL}brand/hyperex69-final-logo-light.png`,
    favicon_url: `${import.meta.env.BASE_URL}brand/hyperex69-final-icon.png`,
  },
  // The casino family (config/casino-skins.js): <key>-logo.png, -logo-light.png and -icon.png.
  ...casinoBuiltIns(import.meta.env.BASE_URL),
];
const withBuiltIn = (brand) => {
  const own = BUILT_IN.find((b) => b.match(brand));
  if (!own) return brand;
  // The light-mode logo goes with the built-in logo only (a panel's own logo has no light twin).
  const logoUrl = brand.logo_url || own.logo_url;
  const fileOf = (url) => String(url).split("/").pop();
  const lightUrl = brand.logo_light_url || (own.logo_light_url && fileOf(logoUrl) === fileOf(own.logo_url) ? own.logo_light_url : null);
  return { ...brand, logo_url: logoUrl, logo_light_url: lightUrl, favicon_url: brand.favicon_url || own.favicon_url };
};

export const useBrand = create(() => withBuiltIn({ ...DEFAULTS, ...remembered(), ...PINNED }));

/** The brand right now (outside React). */
export const currentBrand = () => useBrand.getState();

// The exchange family: the exchange layout and the skins built on it (each has its own
// shell and home page, and shares the exchange's sports, game and account pages).
const EXCHANGE_LAYOUTS = new Set(["exchange", "onex", "fairplay", "hyper", ...CASINO_LAYOUTS]);

/** True when the panel uses the exchange layout or one of its skins (re-renders when the brand changes). */
export const useExchange = () => useBrand((brand) => EXCHANGE_LAYOUTS.has(brand.layout));

/** The same, outside React (class helpers such as buttonVariants). */
export const isExchange = () => EXCHANGE_LAYOUTS.has(currentBrand().layout);

/** The exchange skin: "onex", "fairplay", "hyper", or "exchange" (the plain exchange; also for the classic layout). */
export const useSkin = () => useBrand((brand) => (EXCHANGE_LAYOUTS.has(brand.layout) ? brand.layout : "exchange"));

// Light and dark: the themes that come in both, and the one each starts in. The player's
// choice is kept per theme, so a panel's own default never overrides it.
const MODE_KEY = "mode:v1";
export const MODE_DEFAULTS = { onexbt: "light", fairplay: "dark", hyper: "dark", ...Object.fromEntries(CASINO_KEYS.map((key) => [key, CASINO_THEMES[key].mode])) };
const savedModes = () => {
  try {
    return JSON.parse(localStorage.getItem(MODE_KEY)) ?? {};
  } catch {
    return {};
  }
};
const modeOf = (theme) => (MODE_DEFAULTS[theme] ? (["light", "dark"].includes(savedModes()[theme]) ? savedModes()[theme] : MODE_DEFAULTS[theme]) : null);

// Bumped on every switch, so the switches re-render (the brand itself is unchanged).
const useModeTick = create(() => ({ tick: 0 }));

/** The page's mode ("light" / "dark"), or null when the theme has only one. */
export const useMode = () => {
  useModeTick((state) => state.tick);
  return useBrand((brand) => modeOf(brand.theme));
};

/** Switches the theme's mode and remembers it. */
export function toggleMode() {
  const { theme } = currentBrand();
  if (!MODE_DEFAULTS[theme]) return;
  const next = modeOf(theme) === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(MODE_KEY, JSON.stringify({ ...savedModes(), [theme]: next }));
  } catch {
    // Private mode: it holds for this visit.
  }
  apply(currentBrand(), next);
  useModeTick.setState((state) => ({ tick: state.tick + 1 }));
}

/** The word printed on game art (cards, banners, balloons): the short name, upper case. */
export const brandWord = () => String(currentBrand().short_name || currentBrand().name).toUpperCase();

const absolute = (url) => (url && !/^https?:\/\//.test(url) ? `${env.apiOrigin}${url}` : url);

// "#c2410c" → "21 90% 40%" (the form the theme's CSS variables use).
const hslOf = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
};
const hslText = ({ h, s, l }) => `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;

// The page colour index.html paints before the stylesheet loads (and behind it on overscroll).
const BOOT_BG = {
  saffron: "html,body{background:#fff;color-scheme:light}",
  reddyanna: "html,body{background:#fff;color-scheme:light}",
  royalwin: "html,body{background:#0a0a0a;color-scheme:dark}",
  "onexbt-light": "html,body{background:#1d4268;color-scheme:light}",
  "onexbt-dark": "html,body{background:#0e1a27;color-scheme:dark}",
  "fairplay-light": "html,body{background:#f2f2f2;color-scheme:light}",
  "fairplay-dark": "html,body{background:#000;color-scheme:dark}",
  "hyper-light": "html,body{background:#f0f2f4;color-scheme:light}",
  "hyper-dark": "html,body{background:#12171b;color-scheme:dark}",
  midnight: "html,body{background:hsl(236 32% 5%);color-scheme:dark}",
  ...Object.fromEntries(CASINO_KEYS.flatMap((key) => ["dark", "light"].map((mode) => [`${key}-${mode}`, `html,body{background:${CASINO_THEMES[key].page[mode]};color-scheme:${mode}}`]))),
};

// The colour of the browser's bars on phones, per theme (the top bar's colour).
const THEME_COLOR = {
  saffron: "#ae4600",
  reddyanna: "#0088cc",
  royalwin: "#0a0a0a",
  "onexbt-light": "#1d4268",
  "onexbt-dark": "#0e1a27",
  "fairplay-light": "#ffffff",
  "fairplay-dark": "#000000",
  "hyper-light": "#ffffff",
  "hyper-dark": "#12171b",
  midnight: "#0b0c14",
  ...Object.fromEntries(CASINO_KEYS.flatMap((key) => ["dark", "light"].map((mode) => [`${key}-${mode}`, CASINO_THEMES[key].bar[mode]]))),
};

// A screen that is always in one mode (Fairplay's sign-in pages are dark, as the reference's are),
// whatever the player picked; the player's own choice is kept and comes back when it closes.
let heldMode = null;
const shownMode = (theme) => (heldMode && modeOf(theme) ? heldMode : modeOf(theme));

/** Holds a two-mode theme in `mode` until the returned function is called (for a useEffect). */
export function holdMode(mode) {
  heldMode = mode;
  apply(currentBrand());
  return () => {
    if (heldMode !== mode) return;
    heldMode = null;
    apply(currentBrand());
  };
}

/** Puts the brand on the page: theme preset, accent colour, title and favicon. */
function apply(brand, mode = shownMode(brand.theme)) {
  const root = document.documentElement;
  root.dataset.theme = brand.theme;
  // The skins share the exchange's structure (data-layout) and add their own (data-skin).
  root.dataset.layout = EXCHANGE_LAYOUTS.has(brand.layout) ? "exchange" : brand.layout;
  if (EXCHANGE_LAYOUTS.has(brand.layout) && brand.layout !== "exchange") root.dataset.skin = brand.layout;
  else delete root.dataset.skin;
  // The casino family shares its own structure on top (the `ck:` styles and the family's CSS rules).
  if (isCasinoSkin(brand.layout)) root.dataset.family = "casino";
  else delete root.dataset.family;
  if (mode) root.dataset.mode = mode;
  else delete root.dataset.mode;
  const look = mode ? `${brand.theme}-${mode}` : brand.theme;
  const bootBg = document.getElementById("boot-bg");
  if (bootBg) bootBg.textContent = BOOT_BG[look] ?? BOOT_BG.midnight;
  // A casino client's own colours (the brand's `colors`) are laid over its theme's.
  for (const name of useBrand.colorVars ?? []) root.style.removeProperty(name);
  useBrand.colorVars = [];
  const palette = isCasinoSkin(brand.layout) && mode ? brandPalette(brand.colors, mode) : null;
  // Casino layouts take their colours from `colors` (above), never the accent colour.
  const accent = isCasinoSkin(brand.layout) ? null : brand.primary;
  if (accent) {
    const hsl = hslOf(accent);
    root.style.setProperty("--primary", hslText(hsl));
    root.style.setProperty("--ring", hslText(hsl));
    // Dark text on a light accent, white on a dark one.
    root.style.setProperty("--primary-foreground", hsl.l > 0.6 ? "236 40% 7%" : "0 0% 100%");
    // The exchange look's buttons use a softer shade of the accent, edged with it.
    root.style.setProperty("--saffron-edge", hslText(hsl));
    root.style.setProperty("--saffron-soft", hslText({ h: hsl.h, s: hsl.s * 0.65, l: Math.min(0.9, hsl.l + 0.1) }));
    root.style.setProperty("--saffron-light", hslText({ h: hsl.h, s: hsl.s * 0.7, l: Math.min(0.9, hsl.l + 0.09) }));
  } else {
    ["--primary", "--ring", "--primary-foreground", "--saffron-edge", "--saffron-soft", "--saffron-light"].forEach((name) => root.style.removeProperty(name));
  }
  if (palette) {
    for (const [name, value] of Object.entries(casinoVars(palette, mode))) {
      root.style.setProperty(name, value);
      useBrand.colorVars.push(name);
    }
    if (bootBg) bootBg.textContent = `html,body{background:${palette.page};color-scheme:${mode}}`;
  }
  if (document.title === DEFAULTS.name || document.title === "" || document.title === useBrand.previousName) document.title = brand.name;
  useBrand.previousName = brand.name;
  if (brand.favicon_url) {
    // The tab icon, and the icon a phone uses for a home-screen shortcut.
    for (const rel of ["icon", "apple-touch-icon"]) {
      let link = document.querySelector(`link[rel='${rel}']`);
      if (!link) {
        link = document.createElement("link");
        link.rel = rel;
        document.head.append(link);
      }
      link.removeAttribute("type");
      link.href = brand.favicon_url;
    }
  }
  // The browser's own bars on phones (status bar, address bar) take the brand's colour.
  let themeColor = document.querySelector("meta[name='theme-color']");
  if (!themeColor) {
    themeColor = document.createElement("meta");
    themeColor.name = "theme-color";
    document.head.append(themeColor);
  }
  themeColor.content = palette?.bar || accent || THEME_COLOR[look] || THEME_COLOR.midnight;
}

/** Puts the brand on the page again (the mode was changed in another window of the site). */
export const refreshBrand = () => apply(currentBrand());

/**
 * Reads the brand from the panel and applies it. The app starts at once with the brand built in or
 * remembered from the last visit (the reply still applies when it comes); without either it waits
 * for the reply, at most `waitMs`.
 */
export function loadBrand({ waitMs = 1500 } = {}) {
  apply(currentBrand());
  const known = Boolean(PINNED?.name || remembered().name);
  const fetched = early("common/brand")
    .then((body) => {
      if (!body?.data?.name) return;
      const brand = withBuiltIn({ ...DEFAULTS, ...body.data, logo_url: absolute(body.data.logo_url), favicon_url: absolute(body.data.favicon_url), ...PINNED });
      useBrand.setState(brand, true);
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(brand));
      } catch {
        // Private mode: fine, it is fetched again next time.
      }
      apply(brand);
    })
    .catch(() => {});
  return known ? Promise.resolve() : Promise.race([fetched, new Promise((resolve) => setTimeout(resolve, waitMs))]);
}
