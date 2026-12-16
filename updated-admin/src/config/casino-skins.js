// The casino family of exchange skins, in two parts, so a new client is colours and a logo:
//
//   LAYOUTS  page structures, in code: the shell, home, menus and sign-in of one reference site
//            (app/layout/skins, features/home). Several clients can share one.
//   THEMES   one per client: its colours (scripts/casino-palettes.mjs → src/index.css) and the
//            layout it uses. The brand names both: {"theme":"spintime","layout":"winstler"}.
//
// A theme's entry here:
//   layout  the layout it is built for (a brand may still pick another casino layout)
//   mode    the mode it starts in (each comes in light and dark; the player's choice is kept)
//   page    the page colour per mode (the boot background before the stylesheet loads)
//   bar     the top bar's colour per mode (the phone's status bar)
//
// A new client: add it to scripts/casino-palettes.mjs and run scripts/new-casino-client.mjs
// (README in that file). The THEMES block below is written by scripts/make-casino-skins.mjs;
// this file is copied into the admin app.

export const CASINO_LAYOUTS = ["parimth", "jetsetspn", "goldenbt", "rolletto", "winstler", "frestbt", "jackofalltrades", "mystakebt", "donbt", "kasino", "indie"];

// casino-themes:begin (written by scripts/make-casino-skins.mjs; edit scripts/casino-palettes.mjs)
export const CASINO_THEMES = {
  parimth: { layout: "parimth", mode: "dark", page: { dark: "#060606", light: "#f9faed" }, bar: { dark: "#161617", light: "#f8ff13" } },
  jetsetspn: { layout: "jetsetspn", mode: "dark", page: { dark: "#0a0a0a", light: "#faf6ed" }, bar: { dark: "#0a0a0a", light: "#cfad63" } },
  goldenbt: { layout: "goldenbt", mode: "dark", page: { dark: "#000000", light: "#faf5ed" }, bar: { dark: "#231f20", light: "#f1ac33" } },
  rolletto: { layout: "rolletto", mode: "dark", page: { dark: "#001c2d", light: "#edfaf6" }, bar: { dark: "#001c2d", light: "#1ee7a6" } },
  winstler: { layout: "winstler", mode: "dark", page: { dark: "#17181e", light: "#faf8ed" }, bar: { dark: "#17181e", light: "#ead227" } },
  spintime: { layout: "winstler", mode: "dark", page: { dark: "#0e0825", light: "#faf6ed" }, bar: { dark: "#0e0825", light: "#e8ab08" } },
  gxmble: { layout: "winstler", mode: "dark", page: { dark: "#070618", light: "#faedf2" }, bar: { dark: "#070618", light: "#e34184" } },
  trixino: { layout: "winstler", mode: "dark", page: { dark: "#0a0a19", light: "#f5edfa" }, bar: { dark: "#0a0a19", light: "#9d1aee" } },
  mystakebt: { layout: "mystakebt", mode: "dark", page: { dark: "#1b1b22", light: "#edf6fa" }, bar: { dark: "#1b1b22", light: "#00aaeb" } },
  donbt: { layout: "donbt", mode: "dark", page: { dark: "#030303", light: "#faf6ed" }, bar: { dark: "#191919", light: "#ffc22e" } },
  kasino: { layout: "kasino", mode: "dark", page: { dark: "#0c0d0f", light: "#faf6ed" }, bar: { dark: "#1b1c20", light: "#ffba12" } },
  jackofalltrades: { layout: "jackofalltrades", mode: "dark", page: { dark: "#0c121e", light: "#edfaf3" }, bar: { dark: "#0c121e", light: "#00ec66" } },
  frestbt: { layout: "frestbt", mode: "dark", page: { dark: "#18181f", light: "#faefed" }, bar: { dark: "#0a0a0d", light: "#ff4b26" } },
  indie: { layout: "indie", mode: "dark", page: { dark: "#1a1a1a", light: "#faf6ed" }, bar: { dark: "#1a1a1a", light: "#d1ae52" } },
};
// casino-themes:end

/** Every casino client (theme) key. */
export const CASINO_KEYS = Object.keys(CASINO_THEMES);

/** Whether a brand layout is one of the casino layouts. */
export const isCasinoSkin = (layout) => CASINO_LAYOUTS.includes(layout ?? "");

/** Whether a brand theme is one of the casino clients' colours. */
export const isCasinoTheme = (theme) => Object.hasOwn(CASINO_THEMES, theme ?? "");

/** The built-in logos of a casino client (public/brand/<key>-logo.png, -logo-light.png, -icon.png). */
export const casinoBuiltIns = (base) =>
  CASINO_KEYS.map((key) => ({
    match: (brand) => new RegExp(`^${key}\\.`, "i").test(brand.domain ?? "") || String(brand.name ?? "").trim().toLowerCase() === key,
    logo_url: `${base}brand/${key}-logo.png`,
    logo_light_url: `${base}brand/${key}-logo-light.png`,
    favicon_url: `${base}brand/${key}-icon.png`,
  }));
