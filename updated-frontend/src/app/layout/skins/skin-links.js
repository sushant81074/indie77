import { CalendarDays, Cherry, Crown, Dices, Ellipsis, Flame, Gamepad2, Gift, House, LayoutGrid, Radio, Rocket, Spade, Star, Swords, Ticket, TrendingUp, Trophy, Tv, Volleyball, Zap } from "lucide-react";
import { guestTo } from "@/app/routes/open-paths";

// The menus of the exchange skins (brand layout "onex" and "fairplay"), pointing at the
// exchange's own pages. `auth` links send a visitor to the login page.

const sport = (code, label) => ({ label, to: `/sports?sport=${code}`, auth: true, sport: code });

/** 1xbt: the menu bar under the top row, in the reference sportsbook's order. */
export const onexMenu = [
  { label: "Top events", to: "/", icon: Trophy },
  sport("CRICKET", "Cricket"),
  { label: "Sports", to: "/sports", auth: true },
  { label: "Live", to: "/sports?view=inplay", auth: true },
  sport("VCRICKET", "Virtual Cricket"),
  { label: "Fantasy", to: "/fantasy", auth: true },
  { label: "Casino", to: "/casino-list" },
  { label: "Crash", to: "/game-list/crash" },
  { label: "Slots", to: "/game-list/slots" },
  { label: "Live Casino", to: "/game-list/live" },
  { label: "Lottery", to: "/game-list/lottery" },
  sport("FOOTBALL", "Football"),
  sport("TENNIS", "Tennis"),
];

/** Fairplay: the strip of marked tabs under the black bar. */
export const fairplayTabs = [
  { label: "Inplay", to: "/", icon: Radio },
  { label: "Fantasy", to: "/fantasy", auth: true, icon: Crown },
  { label: "Sportsbook", to: "/sports", auth: true, icon: Trophy },
  { label: "Live Casino", to: "/game-list/live", icon: Tv },
  { label: "Crash Games", to: "/game-list/crash", icon: Flame },
  { label: "Live Card", to: "/casino-list?cat=tables", icon: Spade },
  { label: "Slot Games", to: "/game-list/slots", icon: Gamepad2 },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket },
  { label: "Our Casino", to: "/casino-list", icon: LayoutGrid },
  { label: "Virtual", to: "/game-list/virtual", icon: Dices },
];

/** Hyper.EX.69: the "Games" rows of the rail's home menu. */
export const hyperGames = [
  { label: "Crash Games", to: "/game-list/crash", icon: Rocket },
  { label: "Slots", to: "/game-list/slots", icon: Gamepad2 },
  { label: "Live Casino", to: "/game-list/live", icon: Tv },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket },
  { label: "Virtual Cricket", to: "/sports?sport=VCRICKET", auth: true, icon: Dices },
  { label: "Fantasy", to: "/fantasy", auth: true, icon: Crown },
];

/** parimth: the top bar's links, with their small outline icons. */
export const parimthNav = [
  { label: "Live Events", to: "/sports?view=inplay", auth: true, icon: Tv },
  { label: "Upcoming events", to: "/sports", auth: true, icon: CalendarDays },
  { label: "Promotions", to: "/promotion", auth: true, icon: Gift },
  { label: "Live Casino", to: "/game-list/live", icon: Spade },
  { label: "Instant Games", to: "/game-list/crash", icon: Rocket },
  { label: "Slots", to: "/game-list/slots", icon: Gamepad2 },
  { label: "More", to: "/casino-list", icon: Ellipsis },
];

/** jetsetspn: the centred row of capitals under the logo. */
export const jetsetNav = [
  { label: "Promotions", to: "/promotion", auth: true },
  { label: "Casino", to: "/casino-list" },
  { label: "Live Casino", to: "/game-list/live" },
  { label: "Sports", to: "/sports", auth: true },
  { label: "Live Sports", to: "/sports?view=inplay", auth: true },
  { label: "Card Games", to: "/casino-list?cat=tables" },
  { label: "Mini Games", to: "/game-list/crash" },
];

/** goldenbt: the capitals beside the logo (Promotions with its HOT tag). */
export const goldenNav = [
  { label: "Sports", to: "/sports", auth: true, icon: Volleyball },
  { label: "In-Play", to: "/sports?view=inplay", auth: true, icon: Radio },
  { label: "Virtual Sport", to: "/sports?sport=VCRICKET", auth: true, icon: Dices },
  { label: "Casino", to: "/casino-list", icon: Spade },
  { label: "Live Casino", to: "/game-list/live", icon: Tv },
  { label: "Instant", to: "/game-list/crash", icon: Zap },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket },
  { label: "Promotions", to: "/promotion", auth: true, icon: Gift, badge: "Hot" },
];

/** rolletto: the second row of the header (New tags on the newest). */
export const rollettoNav = [
  { label: "Sports", to: "/sports", auth: true, icon: Volleyball },
  { label: "Live", to: "/sports?view=inplay", auth: true, icon: Radio },
  { label: "Virtual sports", to: "/sports?sport=VCRICKET", auth: true, icon: Dices, badge: "New" },
  { label: "Live Casino", to: "/game-list/live", icon: Tv },
  { label: "Casino", to: "/casino-list", icon: Spade },
  { label: "Mini Games", to: "/game-list/crash", icon: Rocket },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket },
  { label: "Fantasy", to: "/fantasy", auth: true, icon: Crown },
  { label: "Promotions", to: "/promotion", auth: true, icon: Gift, badge: "New" },
];

/** winstler (and every client on its layout): the sidebar's menu. */
export const winstlerNav = [
  { label: "Home", to: "/", icon: House },
  { label: "Slots", to: "/game-list/slots", icon: Cherry },
  { label: "Live casino", to: "/game-list/live", icon: Spade },
  { label: "Sports", to: "/sports", auth: true, icon: Volleyball },
  { label: "Predictions", to: "/sports?sport=VCRICKET", auth: true, icon: TrendingUp },
  { label: "Promotions", to: "/promotion", auth: true, icon: Gift },
  { label: "Rewards", to: "/promotion?tab=rewards", auth: true, icon: Star },
];

/** jackofalltrades: the sidebar's sections (the Casino | Sports switch sits above them). */
export const jackNav = [
  [
    { label: "Instant Games", to: "/game-list/crash", icon: Rocket },
    { label: "VIP Club", to: "/promotion", auth: true, icon: Crown },
    { label: "Tournaments", to: "/promotion?tab=tournaments", auth: true, icon: Trophy },
  ],
  [
    { label: "Promotions", to: "/promotion?tab=all", auth: true, icon: Gift },
    { label: "Live Casino", to: "/game-list/live", icon: Tv },
  ],
  [{ label: "Lottery", to: "/game-list/lottery", icon: Ticket }],
];

/** frestbt: the floating bar's links (Promotions in the brand colour). */
export const freshNav = [
  { label: "Sports", to: "/sports", auth: true },
  { label: "Casino", to: "/casino-list" },
  { label: "Live Casino", to: "/game-list/live" },
  { label: "Mini Games", to: "/game-list/crash" },
  { label: "Exclusive Games", to: "/casino-list?cat=tables" },
  { label: "Tournament", to: "/promotion?tab=tournaments", auth: true },
  { label: "Promotions", to: "/promotion", auth: true, hot: true },
];

/** mystakebt and donbt: the nav row under the sign-in row (New / Hot tags as their sites have). */
export const inlineNav = [
  { label: "Sports", to: "/sports", auth: true, icon: Volleyball },
  { label: "Live Sports", to: "/sports?view=inplay", auth: true, icon: Radio },
  { label: "Slots", to: "/game-list/slots", icon: Cherry },
  { label: "Live Casino", to: "/game-list/live", icon: Spade },
  { label: "Virtual", to: "/sports?sport=VCRICKET", auth: true, icon: Dices },
  { label: "Mini Games", to: "/game-list/crash", icon: Gamepad2 },
  { label: "Tournaments", to: "/promotion?tab=tournaments", auth: true, icon: Swords },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket, badge: "New" },
  { label: "Promotions", to: "/promotion", auth: true, icon: Gift, badge: "Hot" },
];

/** The home link the phone bars start with. */
export const homeLink = { label: "Home", to: "/", icon: House };
export const sportsLink = { label: "Sports", to: "/sports", auth: true, icon: Volleyball };
export const casinoLink = { label: "Casino", to: "/casino-list", icon: Spade };
export const liveCasinoLink = { label: "Live Casino", to: "/game-list/live", icon: Tv };
export const miniGamesLink = { label: "Mini Games", to: "/game-list/crash", icon: Rocket };
export const flameLink = { label: "Promotions", to: "/promotion", auth: true, icon: Flame };
export const allLiveLink = { label: "All Live", to: "/sports?view=inplay", auth: true, icon: Flame };
export const gridLink = { label: "All Games", to: "/casino-list", icon: LayoutGrid };
export const trophyLink = { label: "Top events", to: "/", icon: Trophy };

/** Where a link goes for this visitor. */
export const hrefOf = (link, isAuthenticated) => (link.auth ? guestTo(link.to, isAuthenticated) : link.to);

/** Whether a link is the page that is open (its query included). The sports page's filters
 *  (a sport, in play) are menu items of their own, so plain "Sports" is open only without one. */
export const isOpen = (link, pathname, search) => {
  if (link.to === "/") return pathname === "/" && !search;
  if (link.to.includes("?")) return `${pathname}${search}` === link.to;
  if (pathname === link.to) return !(link.to === "/sports" && /[?&](sport|view)=/.test(search));
  return pathname.startsWith(`${link.to}/`);
};
