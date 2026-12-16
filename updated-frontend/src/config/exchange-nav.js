import { gameCategories } from "@/config/catalog";
import { resolveRouteTitle } from "@/config/navigation";
import { SPORT_ORDER } from "@/features/sports/labels";

// The exchange layout's menus (brand layout "exchange"), in the exchange's own
// order: the slate menu under the top bar, the category strip on phones, the
// sidebar and the sport tabs. `auth` links lead to the login page for a visitor.

/** Every sport the exchange lists, in its order: [code, name]. Ours that it doesn't list follow. */
const EXCHANGE_SPORTS = [
  ["POLITICS", "Politics"],
  ["CRICKET", "Cricket"],
  ["VCRICKET", "Virtual Cricket"],
  ["FOOTBALL", "Football"],
  ["TENNIS", "Tennis"],
  ["TABLE_TENNIS", "Table Tennis"],
  ["BADMINTON", "Badminton"],
  ["ESOCCER", "Esoccer"],
  ["BASKETBALL", "Basketball"],
  ["VOLLEYBALL", "Volleyball"],
  ["SNOOKER", "Snooker"],
  ["ICE_HOCKEY", "Ice Hockey"],
  ["E_GAMES", "E Games"],
  ["FUTSAL", "Futsal"],
  ["HANDBALL", "Handball"],
  ["KABADDI", "Kabaddi"],
  ["GOLF", "Golf"],
  ["RUGBY_LEAGUE", "Rugby League"],
  ["BOXING", "Boxing"],
  ["BEACH_VOLLEYBALL", "Beach Volleyball"],
  ["MMA", "Mixed Martial Arts"],
  ["MOTOGP", "MotoGP"],
  ["CHESS", "Chess"],
  ["CYCLING", "Cycling"],
  ["MOTORBIKES", "Motorbikes"],
  ["ATHLETICS", "Athletics"],
  ["BASKETBALL_3X3", "Basketball 3X3"],
  ["SUMO", "Sumo"],
  ["VIRTUAL_SPORTS", "Virtual sports"],
  ["MOTOR_SPORTS", "Motor Sports"],
  ["BASEBALL", "Baseball"],
  ["RUGBY_UNION", "Rugby Union"],
  ["DARTS", "Darts"],
  ["AMERICAN_FOOTBALL", "American Football"],
  ["SOCCER", "Soccer"],
  ["ESPORTS", "Esports"],
  ["BOAT_RACING", "Boat Racing"],
  ["WRESTLING", "Wrestling"],
];
const RACING = [
  ["HORSE_RACING", "Horse Racing"],
  ["GREYHOUND_RACING", "Greyhound Racing"],
];
const NAMES = Object.fromEntries([...EXCHANGE_SPORTS, ...RACING, ["HOCKEY", "Hockey"]]);

/** A sport's name the exchange way (our codes included). */
export const exchangeSportName = (code) => NAMES[code] ?? String(code).toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const sportLink = ([code, label]) => ({ label, to: `/sports?sport=${code}`, auth: true, sport: code });

/** The sidebar's All Sports: the exchange's list, then any sport of ours it doesn't have. */
export const sidebarSports = [...EXCHANGE_SPORTS, ...SPORT_ORDER.filter((code) => !NAMES[code] || code === "HOCKEY").filter((code) => !EXCHANGE_SPORTS.some(([c]) => c === code)).map((code) => [code, exchangeSportName(code)])].map(sportLink);
export const racingLinks = RACING.map(sportLink);

/** The home page's sport tabs, in the exchange's order (ours it doesn't list follow). */
const TAB_ORDER = ["CRICKET", "FOOTBALL", "TENNIS", "VCRICKET", "TABLE_TENNIS", "BASKETBALL", "HORSE_RACING", "GREYHOUND_RACING", "WRESTLING", "VOLLEYBALL", "BADMINTON", "E_GAMES", "SNOOKER", "AMERICAN_FOOTBALL", "BOXING", "MMA", "MOTOR_SPORTS", "ICE_HOCKEY", "DARTS", "FUTSAL", "ESOCCER", "KABADDI", "POLITICS", "BOAT_RACING"];
export const sportTabCodes = [...TAB_ORDER, ...SPORT_ORDER.filter((code) => !TAB_ORDER.includes(code))];

/** The menu bar under the top bar (wide screens), in the reference exchange's order.
 *  `tag` items blink red, white and yellow (the exchange's "new" items). */
export const menuLinks = [
  { label: "Home", to: "/" },
  sportLink(["CRICKET", "Cricket"]),
  sportLink(["FOOTBALL", "Football"]),
  sportLink(["TENNIS", "Tennis"]),
  { label: "Fantasy 11", to: "/fantasy", auth: true, tag: true },
  sportLink(["VCRICKET", "Virtual Cricket"]),
  { label: "Casino", to: "/casino-list" },
  { label: "Sports Book", to: "/sports", auth: true },
  { label: "Crash", to: "/game-list/crash", tag: true },
  sportLink(["BASKETBALL", "Basketball"]),
  sportLink(["HORSE_RACING", "Horse Racing"]),
  sportLink(["GREYHOUND_RACING", "Greyhound Racing"]),
  { label: "Lottery", to: "/game-list/lottery" },
  { label: "Live Casino", to: "/game-list/live" },
  { label: "Slots", to: "/game-list/slots" },
  sportLink(["KABADDI", "Kabaddi"]),
  sportLink(["POLITICS", "Politics"]),
  sportLink(["TABLE_TENNIS", "Table Tennis"]),
  sportLink(["VOLLEYBALL", "Volleyball"]),
];

/** The tab bar on phones, under the top bar. "Others" opens the menu drawer. */
export const stripLinks = [
  { label: "Inplay", to: "/" },
  { label: "Sports", to: "/sports", auth: true },
  { label: "Casino", to: "/casino-list" },
  { label: "Live Casino", to: "/game-list/live" },
  { label: "Crash", to: "/game-list/crash", tag: true },
  { label: "Others", drawer: true },
];

/** The sidebar's Others: Our Casino, Virtual Cricket and Fantasy, the casino's own lists, then
 *  every genre of games we have (each opens its category in Our Casino), as the LOGO panel's
 *  menu lists them. */
export const otherLinks = [
  { label: "Our Casino", to: "/casino-list" },
  { label: "Virtual Cricket", to: "/sports?sport=VCRICKET", auth: true },
  { label: "Fantasy Game", to: "/fantasy", auth: true },
  { label: "Our Virtual", to: "/game-list/virtual" },
  { label: "Live Casino", to: "/game-list/live" },
  ...gameCategories.filter((c) => c.games.length > 0).map((c) => ({ label: c.title, to: `/casino-list?cat=${c.id}`, genre: c.id })),
];

/** Kept for older callers: every sport of ours. */
export const sportLinks = SPORT_ORDER.map((code) => sportLink([code, exchangeSportName(code)]));

// Pages the exchange names its own way (on the slate bar over the page).
const EXCHANGE_TITLES = {
  "/game-history": "Casino Results",
  "/transactions": "Account Statement",
  "/casino-list": "Our Casino",
  "/game-list/crash": "Crash",
  "/game-list/virtual": "Our Virtual",
  "/game-list/live": "Live Casino",
  "/game-list/slots": "Slot Game",
  "/game-list/lottery": "Lottery",
  "/stake-buttons": "Set Button Values",
  "/sports": "Sports",
};

/** The page's name in the exchange layout. */
export const exchangeTitle = (pathname) => EXCHANGE_TITLES[pathname] ?? resolveRouteTitle(pathname);
