// The casino clients' colours, one entry per client (theme). make-casino-skins.mjs turns them into
// the CSS variables both apps use, the boot colours and the registry (src/config/casino-skins.js).
//
// An entry:
//   layout     the page structure it uses (src/config/casino-skins.js CASINO_LAYOUTS); default: its own key
//   mode       the mode it starts in, "dark" (default) or "light"
//   radius / font / display   corner size and fonts; default: the layout's own (LAYOUT_BASE)
//   colors     colours for both modes, e.g. { primary: "#1ee7a6", alt: "#f73d3c" }
//   dark / light  each mode's own colours, over `colors`
// Only `page` and `primary` are needed: src/config/casino-colors.js works out every other colour
// (the names are listed there). Give any of them to match the client's site more closely.
//
// A client on an existing layout with new colours is one entry, e.g.
//   spintime: { layout: "winstler", dark: { page: "#0d1030", primary: "#ffcc00" } },
// then: node scripts/new-casino-client.mjs spintime (folder, logos, build files; see that file).
//
// The first four were measured on each client's reference site (dark, Dec 2026); their light
// colours are our own, built from the same hues (the references show only a dark look).

// Each layout's own corners and fonts (the reference's), for clients that do not set their own.
export const LAYOUT_BASE = {
  parimth: { radius: "0.25rem", font: '"Inter", ui-sans-serif, system-ui, sans-serif', display: '"Inter", ui-sans-serif, sans-serif' },
  jetsetspn: { radius: "0.5rem", font: '"Open Sans", "Lato", ui-sans-serif, system-ui, sans-serif', display: '"Cinzel", Georgia, serif' },
  goldenbt: { radius: "1rem", font: '"Roboto", ui-sans-serif, system-ui, sans-serif', display: '"Roboto", ui-sans-serif, sans-serif' },
  rolletto: { radius: "0.3125rem", font: '"Inter", ui-sans-serif, system-ui, sans-serif', display: '"Kanit", "Outfit", "Inter", ui-sans-serif, sans-serif' },
  frestbt: { radius: "1rem", font: '"Inter", ui-sans-serif, system-ui, sans-serif', display: '"Lilita One", "Outfit", ui-sans-serif, sans-serif' },
  winstler: { radius: "0.75rem", font: '"Roboto", ui-sans-serif, system-ui, sans-serif', display: '"Roboto", ui-sans-serif, sans-serif' },
  mystakebt: { radius: "0.5rem", font: '"Inter", ui-sans-serif, system-ui, sans-serif', display: '"Anton", "Roboto Condensed", Impact, ui-sans-serif, sans-serif' },
  donbt: { radius: "0.75rem", font: '"Roboto", ui-sans-serif, system-ui, sans-serif', display: '"Poppins", "Roboto", ui-sans-serif, sans-serif' },
  indie: { radius: "0.5rem", font: '"Inter", ui-sans-serif, system-ui, sans-serif', display: '"Inter", ui-sans-serif, sans-serif' },
  kasino: { radius: "0.5rem", font: '"Inter", ui-sans-serif, system-ui, sans-serif', display: '"Inter", ui-sans-serif, sans-serif' },
  jackofalltrades: { radius: "1.25rem", font: '"Outfit", "Poppins", ui-sans-serif, system-ui, sans-serif', display: '"Outfit", "Poppins", ui-sans-serif, sans-serif' },
};

export const PALETTES = {
  // parimatchs-sports.com: near-black page, #151515 panels, #161617 top bar, #252527 buttons and
  // price boxes, the bright yellow #f8ff13 (Sign up #e1f038), live orange #ff5e3a, prices #68d4f9,
  // white text at 80%, 2-4px corners, Inter.
  parimth: {
    radius: "0.25rem",
    font: '"Inter", ui-sans-serif, system-ui, sans-serif',
    display: '"Inter", ui-sans-serif, sans-serif',
    dark: {
      page: "#060606", bar: "#161617", barFg: "#e0e0e0", panel: "#151515", head: "#1d1d1e",
      btn: "#252527", btnFg: "#e6e6e6", edge: "#3a3a3c", line: "#252527", cell: "#0f0f10",
      text: "#cccccc", heading: "#ededed", sub: "#808080",
      primary: "#f8ff13", primaryFg: "#000000", alt: "#ff5e3a", altFg: "#ffffff",
      odds: "#68d4f9", back: "#68d4f9", lay: "#f7a8b8", success: "#3fbf6f", danger: "#ff3b3b",
    },
    light: {
      page: "#f3f3f4", bar: "#ffffff", barFg: "#151515", panel: "#ffffff", head: "#ececee",
      btn: "#e4e4e7", btnFg: "#151515", edge: "#cfcfd4", line: "#e4e4e7", cell: "#f7f7f8",
      text: "#3b3b3f", heading: "#111111", sub: "#77777d",
      primary: "#f8ff13", primaryFg: "#000000", alt: "#e8492a", altFg: "#ffffff",
      odds: "#0a8cc4", back: "#9fd8f5", lay: "#f8b9c6", success: "#1f9d55", danger: "#e02424",
    },
  },
  // jetsetspins21.com: #0a0a0a page, maroon cards #231313 / #1b1515, gold #bf9a58→#e0c26e
  // (LOG IN, frames, lines), deep red #500e0e→#7b1010 (SIGN UP, buttons), white type, 8px tiles.
  jetsetspn: {
    radius: "0.5rem",
    font: '"Open Sans", "Lato", ui-sans-serif, system-ui, sans-serif',
    display: '"Cinzel", Georgia, serif',
    dark: {
      page: "#0a0a0a", bar: "#0a0a0a", barFg: "#ffffff", panel: "#1b1515", head: "#231313",
      btn: "#2a1c1c", btnFg: "#ffffff", edge: "#bf9a58", line: "#2d2020", cell: "#120d0d",
      text: "#ddd6cc", heading: "#ffffff", sub: "#9a8f86",
      primary: "#cfad63", primaryFg: "#ffffff", alt: "#7b1010", altFg: "#ffffff",
      odds: "#e0c26e", back: "#8fc3ea", lay: "#f0a9b6", success: "#3fae6a", danger: "#c4161c",
    },
    light: {
      page: "#f7f3ec", bar: "#ffffff", barFg: "#1a1010", panel: "#ffffff", head: "#f1e6d3",
      btn: "#efe5d4", btnFg: "#2a1a1a", edge: "#bf9a58", line: "#e8dcc8", cell: "#faf6ef",
      text: "#3d2f2f", heading: "#1a0f0f", sub: "#8a7a6a",
      primary: "#bf9a58", primaryFg: "#ffffff", alt: "#7b1010", altFg: "#ffffff",
      odds: "#9b7428", back: "#a9d3f2", lay: "#f6bcc6", success: "#2e8b57", danger: "#b3131a",
    },
  },
  // goldenbet.com: black page, #231f20 bars and bands, #332d2f dark pills, the gold-orange #f1ac33
  // (Sign Up, buttons, icons), grey text #adadad, pill buttons and 16-20px tiles, Roboto.
  goldenbt: {
    radius: "1rem",
    font: '"Roboto", ui-sans-serif, system-ui, sans-serif',
    display: '"Roboto", ui-sans-serif, sans-serif',
    dark: {
      page: "#000000", bar: "#231f20", barFg: "#ffffff", panel: "#231f20", head: "#332d2f",
      btn: "#332d2f", btnFg: "#d4d4d4", edge: "#4a4244", line: "#2f2a2b", cell: "#141213",
      text: "#adadad", heading: "#ffffff", sub: "#8a8486",
      primary: "#f1ac33", primaryFg: "#000000", alt: "#ff0000", altFg: "#ffffff",
      odds: "#f1ac33", back: "#8fc3ea", lay: "#f0a9b6", success: "#3fae6a", danger: "#ff3b30",
    },
    light: {
      page: "#f4f2f1", bar: "#ffffff", barFg: "#231f20", panel: "#ffffff", head: "#ebe7e5",
      btn: "#e6e1df", btnFg: "#332d2f", edge: "#d6cfcc", line: "#e6e1df", cell: "#faf9f8",
      text: "#5a5355", heading: "#231f20", sub: "#8a8486",
      primary: "#f1ac33", primaryFg: "#000000", alt: "#e00000", altFg: "#ffffff",
      odds: "#b57400", back: "#a9d3f2", lay: "#f6bcc6", success: "#2e8b57", danger: "#d92d20",
    },
  },
  // rlt1234.com: deep navy-teal page #001c2d, panels #00263d / #002338 / #012033, mint #1ee7a6
  // (Sign Up, icons, See All), red #f73d3c badges, white type, 5px corners, Kanit titles and Inter.
  rolletto: {
    radius: "0.3125rem",
    font: '"Inter", ui-sans-serif, system-ui, sans-serif',
    display: '"Kanit", "Outfit", "Inter", ui-sans-serif, sans-serif',
    dark: {
      page: "#001c2d", bar: "#001c2d", barFg: "#ffffff", panel: "#00263d", head: "#06314c",
      btn: "#00263d", btnFg: "#ffffff", edge: "#0f4a52", line: "#0a2f45", cell: "#012033",
      text: "#e9e9e9", heading: "#ffffff", sub: "#898a88",
      primary: "#1ee7a6", primaryFg: "#001c2d", alt: "#f73d3c", altFg: "#ffffff",
      odds: "#1ee7a6", back: "#8fc3ea", lay: "#f0a9b6", success: "#1ee7a6", danger: "#f73d3c",
    },
    light: {
      page: "#eef4f7", bar: "#ffffff", barFg: "#001c2d", panel: "#ffffff", head: "#dfeaf0",
      btn: "#e6eff4", btnFg: "#001c2d", edge: "#9fe6cf", line: "#d5e3ea", cell: "#f6fafc",
      text: "#2b4556", heading: "#001c2d", sub: "#6b7f8b",
      primary: "#1ee7a6", primaryFg: "#001c2d", alt: "#e5302f", altFg: "#ffffff",
      odds: "#0b9e6f", back: "#a9d3f2", lay: "#f6bcc6", success: "#0b9e6f", danger: "#e5302f",
    },
  },
  // The winstler layout's clients: one structure, each in its own colours (page, menu column,
  // buttons and the gradient's top, the brand colour, text). Light mode is worked out from these.
  // winstler777.co: #17181e page, #1f2029 column, #292a33 buttons, yellow #fffa4f→#ead227, pink promo.
  winstler: {
    colors: { primary: "#ead227", alt: "#f86cff" },
    dark: { page: "#17181e", bar: "#17181e", panel: "#1f2029", head: "#33343d", btn: "#292a33", text: "#a0a0a7", sub: "#81828a", heading: "#ffffff" },
  },
  // spinti777.me: deep violet #0e0825 page, #140c2f column, #1e1639 buttons, gold #ffd321→#d59700.
  spintime: {
    layout: "winstler",
    colors: { primary: "#e8ab08", alt: "#9b5cff" },
    dark: { page: "#0e0825", bar: "#0e0825", panel: "#140c2f", head: "#282043", btn: "#1e1639", text: "#847e97", sub: "#655e7c", heading: "#ffffff" },
  },
  // gxmble777.io: #070618 page, #161726 column and cards, #202130 buttons, coral-pink #ff6f6d→#e34184.
  gxmble: {
    layout: "winstler",
    colors: { primary: "#e34184", alt: "#ff6f6d" },
    dark: { page: "#070618", bar: "#070618", panel: "#161726", head: "#2a2b3a", btn: "#202130", text: "#c2c2c2", sub: "#8b8b99", heading: "#ffffff" },
  },
  // trixino777.com: #0a0a19 page, #0f0b29 column, indigo #1d1551 buttons (#4936c9→#2c2079), violet #b772ff→#9200e6.
  trixino: {
    layout: "winstler",
    font: '"Outfit", "Roboto", ui-sans-serif, system-ui, sans-serif',
    display: '"Outfit", "Roboto", ui-sans-serif, sans-serif',
    colors: { primary: "#9d1aee", alt: "#6e5ed4" },
    dark: { page: "#0a0a19", bar: "#0a0a19", panel: "#0f0b29", head: "#2c2079", btn: "#1d1551", text: "#9286df", sub: "#6e5ed4", heading: "#ffffff" },
  },
  // freshbet.com: a centred 1270px column on a #18181f page, the floating bar #0a0a0d, panels #22222a
  // with a #32323d edge, buttons and price boxes #2b2b36, orange-red #ff4b26, nav grey #999, Righteous
  // headings (Lilita One here) over Helvetica Neue (Inter).
  // jack55.com: #0c121e page, a floating #1c2333 sidebar, #161b28 cards, #242937 buttons, the
  // neon green #00ec66 (Register, active marks; dark text on it), blue-white text #ccd6f6 and
  // #929dbf, 20px panels and pill buttons, Poppins (Outfit here). Sportsbook: #242c3f rows,
  // #31394c price pills (edge).
  // mystake.bet: #1b1b22 page, #1d212d panels and search, #222735 buttons, sportsbook rows #252a36
  // and price pills #2e3442 (btn), the blue #00aaeb (white text), second blue #6291e4, quiet
  // #545469, New / Hot tags in cyan, condensed caps (Anton) on the area cards.
  mystakebt: {
    colors: { primary: "#00aaeb", alt: "#6291e4" },
    dark: { page: "#1b1b22", bar: "#1b1b22", panel: "#1d212d", head: "#252a36", btn: "#2e3442", cell: "#222735", edge: "#33394a", line: "#2a2f3c", text: "#d7d9e0", sub: "#8b8ba3", heading: "#ffffff", primaryFg: "#ffffff" },
  },
  // donbet.com: #030303 page, #171717 / #191919 panels and nav bar, see-through white glass, the
  // gold #ffd234 to #f5aa36 (buttons, icons, headings; dark text on it), a navy Register pill,
  // 24px paired panels with a 1px edge, Roboto with Poppins headings.
  donbt: {
    colors: { primary: "#ffc22e", alt: "#1f3a8a" },
    dark: { page: "#030303", bar: "#191919", panel: "#171717", head: "#1f1f1f", btn: "#262626", cell: "#111111", edge: "#2b2b2b", line: "#242424", text: "#e2e2e2", sub: "#8c8c8c", heading: "#ffffff", primaryFg: "#141414", altFg: "#ffffff" },
  },
  // kaasino0.com: #0c0d0f page, #1b1c20 top bar and icon rail, #151619 cards, #2b2d31 buttons,
  // the yellow #ffba12 (Sign Up, prices, headings; near-black text on it), a gold #a27a16 edge
  // round Log In, the lime #b8d624 NEW tag and win amounts, Inter up to 900. Sportsbook (the
  // winstler platform's provider): #25262f league cards, #34353f price boxes.
  kasino: {
    colors: { primary: "#ffba12", alt: "#b8d624" },
    dark: { page: "#0c0d0f", bar: "#1b1c20", panel: "#151619", head: "#25262f", btn: "#2f3036", cell: "#1b1c20", edge: "#a27a16", line: "#26272c", text: "#e6e6e8", sub: "#9a9ba1", heading: "#ffffff", primaryFg: "#050607", altFg: "#050607" },
  },
  jackofalltrades: {
    colors: { primary: "#00ec66", alt: "#7b61ff" },
    dark: { page: "#0c121e", bar: "#0c121e", panel: "#1c2333", head: "#242c3f", btn: "#242937", cell: "#161b28", edge: "#31394c", line: "#2a3244", text: "#ccd6f6", sub: "#929dbf", heading: "#ffffff", primaryFg: "#0c121e" },
  },
  frestbt: {
    colors: { primary: "#ff4b26", alt: "#ffb020" },
    dark: { page: "#18181f", bar: "#0a0a0d", barFg: "#ffffff", panel: "#22222a", head: "#2b2b36", btn: "#2b2b36", btnFg: "#ffffff", edge: "#32323d", line: "#2b2b36", text: "#cccccc", sub: "#999999", heading: "#ffffff" },
  },
  // indie (measured 16 Dec 2026 on the client's reference, a phone-first site in black and gold):
  // #1a1a1a page and bars, #222 cards, #333 lines, #0a0a0a foot bar, gold #d1ae52 with brown text,
  // amber #ffaa09 for amounts, grey type, 5-10px corners. Grey and brown are a step stronger than
  // the reference's, so small text stays readable.
  indie: {
    layout: "indie",
    dark: {
      page: "#1a1a1a", bar: "#1a1a1a", barFg: "#e3e3e3", panel: "#222222", head: "#2b2b2b",
      btn: "#303030", btnFg: "#e3e3e3", edge: "#4a4a4a", line: "#333333", cell: "#121212",
      text: "#b8b8b8", heading: "#ffffff", sub: "#9c9c9c",
      primary: "#d1ae52", primaryFg: "#472402", alt: "#ffaa09", altFg: "#1a1a1a",
      odds: "#e7c46a", back: "#8fc3ea", lay: "#f0a9b6", success: "#3fbf5f", danger: "#ea4e3d",
    },
  },
};
