// How each casino layout draws the sportsbook (the sports list, the match page and the bet slip),
// after the reference site's own sportsbook. Colours come from the theme (sk-* and primary), so
// only the structure and the shapes are set here. Kinds:
//   "a"      the sportsbook most of the references run (freshbet, jack55, mystake, donbet, rolletto):
//            toolbar (search + Top Events / Upcoming / Live / My Bets), a left column (time filter,
//            top leagues, sports), sport tabs, leagues with date rows and rows of 1 X 2 price pills,
//            and the bet slip column with a coloured head;
//   "table"  the same sportsbook as goldenbet runs it: flat alternating rows, the league in the
//            brand colour over "Home - Away", titled panels with a coloured mark;
//   "b"      the winstler platform's (kaasino runs the same provider): a sports menu column inside
//            the page, a featured match, match cards, league chips, league cards with price boxes, the slip docked at the foot;
//   "pm"     parimth's: sport icons, Highlights / Events tabs, league bars, event cards with big
//            price buttons (price over its label); the shell already has the left column and slip;
//   "c"      jetsetspn's: tab buttons (the open one filled), a left sports list with counts, sections
//            with sport chips and a market picker, rows with price boxes, a slip card with tabs.
// Shapes: `row` a match row, `pill` a price, `card` a panel, `slipHead` the slip's head; `menu: false`
// leaves kind "b" without its sports menu column (the sport chips show at every width instead);
// `slim` narrows kind "a"'s prices on small phones and drops the overs, for longer team names.

const A = { kind: "a", row: "rounded", pill: "rounded", card: "rounded-md", slipHead: "bg-primary text-primary-foreground" };

export const BOOKS = {
  frestbt: A,
  rolletto: A,
  mystakebt: { ...A, pill: "rounded-[5px]" },
  donbt: { ...A, row: "rounded-md", pill: "rounded-md", slipHead: "bg-sk-panel text-foreground border-b border-sk-line" },
  jackofalltrades: { kind: "a", row: "rounded-[21px]", pill: "rounded-full bg-sk-edge", card: "rounded-[21px]", slipHead: "bg-primary text-primary-foreground" },
  // kaasino: the same provider, but its sports menu is the shell's icon rail, so none in the page.
  kasino: { kind: "b", menu: false, row: "rounded-lg", pill: "rounded-lg", card: "rounded-lg", slipHead: "bg-sk-panel text-foreground" },
  // Hyper.EX.69 (stake.com): rounded slate rows and price buttons, the slip head in the panel colour.
  hyper: { kind: "a", row: "rounded-md", pill: "rounded", card: "rounded-lg", slipHead: "bg-sk-head text-foreground" },
  goldenbt: { kind: "table", row: "rounded-none", pill: "rounded", card: "rounded-md", slipHead: "bg-sk-panel text-foreground" },
  winstler: { kind: "b", row: "rounded-md", pill: "rounded", card: "rounded-md", slipHead: "bg-sk-panel text-foreground" },
  parimth: { kind: "pm", row: "rounded-[6px_6px_1px_1px]", pill: "rounded-[2px]", card: "rounded-md", slipHead: "bg-sk-panel text-foreground" },
  // indie: the common sportsbook in the reference's shapes (10px cards, 5px buttons, a gold slip head).
  indie: { kind: "a", slim: true, row: "rounded-[8px]", pill: "rounded-[5px]", card: "rounded-[10px]", slipHead: "bg-primary text-primary-foreground" },
  jetsetspn: { kind: "c", row: "rounded-lg", pill: "rounded-md", card: "rounded-lg", slipHead: "bg-sk-panel text-foreground" },
};

/** The sportsbook of a layout (a new layout without an entry gets kind "a"). */
export const bookOf = (layout) => BOOKS[layout] ?? A;
