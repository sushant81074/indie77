import { ArrowDownToLine, ArrowUpFromLine, Banknote, Bomb, Briefcase, Cherry, CircleDot, Crown, Dices, Gamepad2, Goal, History, LayoutDashboard, MonitorPlay, Plane, Power, Radio, ReceiptText, Rocket, Settings, SlidersHorizontal, Spade, SquareStack, Ticket, Trophy, UserCog, Users, Wallet, Zap, Castle, Megaphone, Percent } from "lucide-react";

import { ARCADE_GAMES } from "@/features/arcade/games";
import { CRASH_GAMES } from "@/features/crash/games";
import { SPORTS } from "@/features/sports/sports";
import { TABLE_GAMES } from "@/features/tables/games";

import { env } from "@/config/env";
import { ROUND_GAMES } from "@/config/round-games";
import { useRole } from "@/features/team/role";

const arcadeItems = (group, icon) => ARCADE_GAMES.filter((g) => g.group === group).map((g) => ({ to: `/arcade/${g.key}`, label: g.name, icon }));
const roundItems = (ids) =>
  ids
    .map((id) => ROUND_GAMES.find((game) => game.id === id))
    .filter(Boolean)
    .map((game) => ({ to: `/rounds/${game.id}`, label: game.name, icon: CircleDot }));

// Sidebar sections, in the order an operator works through them.
export const NAV_SECTIONS = [
  {
    title: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      // Managers' and agents' shares of house profit, statements and invoices.
      !env.controlMode && { to: "/commissions", label: "Commissions", icon: Percent, need: "commissions" },
    ].filter(Boolean),
  },
  {
    title: "Money",
    items: [
      { to: "/deposits", label: "Deposit requests", icon: ArrowDownToLine },
      {
        to: "/withdrawals",
        label: "Withdrawal requests",
        icon: ArrowUpFromLine,
      },
      { to: "/payment-accounts", label: "Payment accounts", icon: Banknote },
    ],
  },
  // Sports tools talk to the sportsbook's own socket with an admin's session,
  // so they aren't offered through the control panel (it has its own sports view).
  // Sports sessions are for owners and admins ("games"); sports money is read from
  // this API's own wallet records, so every staff role that reads sees it.
  !env.controlMode && {
    title: "Sports",
    items: [
      { to: "/sports", label: "All sports", icon: Trophy, end: true, need: "games" },
      { to: "/sports/in-play", label: "In-play", icon: Radio, need: "games" },
      ...SPORTS.map((sport) => ({ to: `/sports/sport/${sport.slug}`, label: sport.name, icon: sport.code === "VCRICKET" ? MonitorPlay : Trophy, need: "games" })),
      { to: "/sports/history", label: "Sports bet history", icon: History, need: "games" },
      { to: "/sports/money", label: "Sports money", icon: Wallet },
    ],
  },
  !env.controlMode && {
    title: "Fantasy",
    need: "games",
    items: [{ to: "/fantasy", label: "Fantasy contests", icon: Crown }],
  },
  {
    title: "Players",
    items: [
      { to: "/players", label: "Players", icon: Users },
      { to: "/bets", label: "Bets & voids", icon: ReceiptText },
    ],
  },
  // Games, grouped and ordered as on the player site.
  {
    title: "Slots",
    items: arcadeItems("slots", Cherry),
  },
  {
    title: "Multiplayer",
    items: [
      { to: "/board/ludo", label: "Ludo Live", icon: Dices },
      { to: "/board/rummy", label: "Rummy Live", icon: Spade },
      { to: "/board/teenpatti", label: "Teen Patti Live", icon: Spade },
      { to: "/board/clash", label: "Colour Clash", icon: SquareStack },
      { to: "/board/callbreak", label: "Call Break", icon: Spade },
      { to: "/board/rummytour", label: "Pool & Deals Rummy", icon: Spade },
      { to: "/board/carrom", label: "Carrom", icon: Dices },
      { to: "/board/pokersng", label: "Poker Sit & Go", icon: Spade },
      { to: "/board/pokercash", label: "Poker Cash Tables", icon: Spade },
      { to: "/board/chemmy", label: "Chemin de fer", icon: Spade },
      { to: "/board/blackjack", label: "Blackjack Tables", icon: Spade },
      { to: "/board/dealer", label: "Casino Tables", icon: Spade },
      { to: "/board/snakes", label: "Snakes & Ladders Live", icon: Dices },
    ],
  },
  {
    title: "Rummy games",
    items: [
      { to: "/board/ginrummy", label: "Gin Rummy", icon: Spade },
      { to: "/board/canasta", label: "Canasta", icon: Spade },
      { to: "/board/handfoot", label: "Hand & Foot", icon: Spade },
      { to: "/board/straightrummy", label: "Straight Rummy", icon: Spade },
    ],
  },
  {
    title: "Trick-taking games",
    items: [
      { to: "/board/hearts", label: "Hearts", icon: Spade },
      { to: "/board/spades", label: "Spades", icon: Spade },
      { to: "/board/euchre", label: "Euchre", icon: Spade },
      { to: "/board/whist", label: "Whist", icon: Spade },
      { to: "/board/sergeantmajor", label: "Sergeant Major", icon: Spade },
      { to: "/board/pinochle", label: "Pinochle", icon: Spade },
      { to: "/board/ddpinochle", label: "Double Deck Pinochle", icon: Spade },
      { to: "/board/bridge", label: "Bridge", icon: Spade },
      { to: "/board/sheepshead", label: "Sheepshead", icon: Spade },
      { to: "/board/twentynine", label: "Twenty-Nine", icon: Spade },
    ],
  },
  {
    title: "Chess",
    items: [
      { to: "/board/chess", label: "Chess", icon: Castle },
      { to: "/board/chess960", label: "Chess960", icon: Castle },
      { to: "/board/threecheck", label: "Three-check", icon: Castle },
      { to: "/board/kingofthehill", label: "King of the Hill", icon: Castle },
      { to: "/board/atomic", label: "Atomic Chess", icon: Castle },
      { to: "/board/crazyhouse", label: "Crazyhouse", icon: Castle },
      { to: "/board/antichess", label: "Antichess", icon: Castle },
      { to: "/board/horde", label: "Horde", icon: Castle },
      { to: "/board/racingkings", label: "Racing Kings", icon: Castle },
    ],
  },
  {
    title: "Classic card games",
    items: [
      { to: "/board/cribbage", label: "Cribbage", icon: Spade },
      { to: "/board/crazyeights", label: "Crazy Eights", icon: Spade },
      { to: "/board/gofish", label: "Go Fish", icon: Spade },
      { to: "/board/oldmaid", label: "Old Maid", icon: Spade },
    ],
  },
  {
    title: "Solo card games",
    items: [
      { to: "/board/klondike", label: "Klondike Solitaire", icon: Spade },
      { to: "/board/freecell", label: "FreeCell", icon: Spade },
      { to: "/board/spider", label: "Spider Solitaire", icon: Spade },
      { to: "/board/twintiles", label: "Twin Tiles", icon: Spade },
    ],
  },
  {
    title: "Crash games",
    items: [
      { to: "/aviator", label: "Aviator", icon: Plane },
      ...CRASH_GAMES.map((game) => ({ to: `/crash/${game.key}`, label: game.name, icon: Rocket })),
      ...arcadeItems("crash", Rocket),
    ],
  },
  {
    title: "Card games",
    items: [
      ...TABLE_GAMES.filter((game) => !game.group).map((game) => ({ to: `/tables/${game.key}`, label: game.name, icon: SquareStack })),
      { to: "/deal", label: "Banker's Deal", icon: Briefcase },
      { to: "/hilo", label: "Crash Hi-Lo", icon: Spade },
      ...arcadeItems("cards", Spade),
      ...roundItems(["dragon-tiger", "andar-bahar"]),
    ],
  },
  {
    title: "Lottery",
    items: [
      ...roundItems(["win-go", "k3", "5d"]),
      ...TABLE_GAMES.filter((game) => game.group === "lottery").map((game) => ({ to: `/tables/${game.key}`, label: game.name, icon: Ticket })),
      ...arcadeItems("lottery", Ticket),
    ],
  },
  {
    title: "Mines",
    items: [...arcadeItems("mines", Bomb), { to: "/tables/findthestone", label: "Find the Stone", icon: Bomb }, { to: "/goal", label: "Goal", icon: Goal }],
  },
  {
    title: "Instant games",
    items: [
      { to: "/plinko", label: "Plinko", icon: CircleDot },
      { to: "/lines", label: "Lines", icon: SlidersHorizontal },
      ...arcadeItems("instant", Zap),
      ...TABLE_GAMES.filter((game) => game.group === "instant").map((game) => ({ to: `/tables/${game.key}`, label: game.name, icon: Zap })),
      ...roundItems(["seven-up-down"]),
    ],
  },
  {
    title: "Roulette",
    items: [...arcadeItems("roulette", CircleDot), ...roundItems(["car-roulette", "zoo-roulette", "roulette", "fortune-wheel"])],
  },
  {
    title: "Configuration",
    items: [
      { to: "/game-switches", label: "Game switches", icon: Power },
      { to: "/games", label: "Games & settings", icon: Gamepad2 },
      { to: "/settings", label: "Payments & commission", icon: Settings },
      // The player site: notice, lobby order, who makes player accounts.
      { to: "/site", label: "Player site", icon: Megaphone, need: "site" },
      // The control panel manages a client's admins from its own side.
      !env.controlMode && { to: "/team", label: "Team", icon: UserCog, need: "team" },
    ].filter(Boolean),
  },
].filter(Boolean);

/** The sections and items the signed-in admin's role can use (`need` names a capability from /admin/me). */
// An agent's whole menu: their own players.
const AGENT_SECTIONS = [{ title: "Agent", items: [{ to: "/", label: "My players", icon: Users, end: true }, { to: "/my-commission", label: "My commission", icon: Percent }] }];

export const useNavSections = () => {
  const role = useRole();
  if (role.agent) return AGENT_SECTIONS;
  return NAV_SECTIONS.filter((section) => !section.need || role[section.need])
    .map((section) => ({ ...section, items: section.items.filter((item) => !item.need || role[item.need]) }))
    .filter((section) => section.items.length);
};

export const titleFor = (pathname) => {
  for (const section of [...NAV_SECTIONS, ...AGENT_SECTIONS.map((x) => ({ ...x, items: x.items.filter((i) => i.to !== "/") }))]) {
    for (const item of section.items) {
      if (item.end ? pathname === item.to : pathname.startsWith(item.to)) return item.label;
    }
  }
  // A single match's page (/sports/<id>).
  if (pathname.startsWith("/sports/")) return "Sports";
  return "";
};
