const wallet = require("../../../services/wallet.service");
const { createCardGame } = require("./cardgame.engine");

// The card games on cardgame.engine.js: each is its rules module, its
// default tables and the limits an admin may set for its points tables.
// `points`: [fewest, most] points a player may stand to lose, and the
// smallest point value (games scored in thousands use paise per point).
const r2 = wallet.round2;
const table = (t) => ({ max_missed: 3, wait_seconds: 90, ...t, ...(t.money === "points" ? { entry: r2(t.point_value * t.max_points), prizes: [1] } : {}) });

const DEFS = [
  {
    KEY: "straightrummy",
    GAME: "straightrummy",
    label: "Straight Rummy",
    rules: require("./straightrummy.rules"),
    seats: [2, 3, 4],
    points: { range: [20, 500], min_value: 0.05 },
    tables: [
      { name: "Head to head ₹20", seats: 2, entry: 20, prizes: [1], variant: "quick", sort: 1 },
      { name: "Four players ₹20", seats: 4, entry: 20, prizes: [0.7, 0.3], variant: "quick", sort: 2 },
      { name: "Four players ₹100", seats: 4, entry: 100, prizes: [0.7, 0.3], variant: "standard", sort: 3 },
      { name: "Points ₹0.50", seats: 4, money: "points", point_value: 0.5, max_points: 150, variant: "standard", sort: 4 },
    ].map((t) => table({ turn_seconds: 30, match_minutes: 60, ...t })),
  },
  {
    KEY: "ginrummy",
    GAME: "ginrummy",
    label: "Gin Rummy",
    rules: require("./ginrummy.rules"),
    seats: [2],
    points: { range: [50, 800], min_value: 0.05 },
    tables: [
      { name: "Quick gin ₹20", entry: 20, prizes: [1], variant: "quick", sort: 1 },
      { name: "Gin ₹50", entry: 50, prizes: [1], variant: "standard", sort: 2 },
      { name: "Gin ₹200", entry: 200, prizes: [1], variant: "standard", sort: 3 },
      { name: "Points ₹0.25", money: "points", point_value: 0.25, max_points: 400, variant: "standard", sort: 4 },
    ].map((t) => table({ seats: 2, turn_seconds: 25, match_minutes: 60, ...t })),
  },
  {
    KEY: "canasta",
    GAME: "canasta",
    label: "Canasta",
    rules: require("./canasta.rules"),
    seats: [4],
    points: { range: [500, 12000], min_value: 0.01 },
    tables: [
      { name: "Quick game ₹20", entry: 20, prizes: [1], variant: "quick", sort: 1, match_minutes: 90 },
      { name: "Full game ₹50", entry: 50, prizes: [1], variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, prizes: [1], variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, turn_seconds: 40, match_minutes: 150, ...t })),
  },
  {
    KEY: "handfoot",
    GAME: "handfoot",
    label: "Hand & Foot",
    rules: require("./handfoot.rules"),
    seats: [4],
    points: { range: [500, 20000], min_value: 0.01 },
    tables: [
      { name: "Two rounds ₹20", entry: 20, prizes: [1], variant: "quick", sort: 1, match_minutes: 90 },
      { name: "Four rounds ₹50", entry: 50, prizes: [1], variant: "standard", sort: 2 },
      { name: "Four rounds ₹200", entry: 200, prizes: [1], variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, turn_seconds: 45, match_minutes: 170, ...t })),
  },
  {
    KEY: "cribbage",
    GAME: "cribbage",
    label: "Cribbage",
    rules: require("./cribbage.rules"),
    seats: [2],
    points: { range: [30, 121], min_value: 0.05 },
    tables: [
      { name: "Quick to 61 ₹20", entry: 20, prizes: [1], variant: "quick", sort: 1, match_minutes: 30 },
      { name: "To 121 ₹50", entry: 50, prizes: [1], variant: "standard", sort: 2 },
      { name: "To 121 ₹200", entry: 200, prizes: [1], variant: "standard", sort: 3 },
      { name: "Points ₹1", money: "points", point_value: 1, max_points: 90, variant: "standard", sort: 4 },
    ].map((t) => table({ seats: 2, turn_seconds: 25, match_minutes: 50, ...t })),
  },
  {
    KEY: "crazyeights",
    GAME: "crazyeights",
    label: "Crazy Eights",
    rules: require("./classics.rules").eights,
    seats: [2, 3, 4],
    points: { range: [20, 300], min_value: 0.05 },
    tables: [
      { name: "Head to head ₹10", seats: 2, entry: 10, prizes: [1], variant: "quick", sort: 1 },
      { name: "Four players ₹20", seats: 4, entry: 20, prizes: [0.7, 0.3], variant: "standard", sort: 2 },
      { name: "Four players ₹100", seats: 4, entry: 100, prizes: [0.7, 0.3], variant: "standard", sort: 3 },
      { name: "Points ₹0.50", seats: 4, money: "points", point_value: 0.5, max_points: 100, variant: "standard", sort: 4 },
    ].map((t) => table({ turn_seconds: 20, match_minutes: 40, ...t })),
  },
  {
    KEY: "gofish",
    GAME: "gofish",
    label: "Go Fish",
    rules: require("./classics.rules").gofish,
    seats: [2, 3, 4],
    tables: [
      { name: "Head to head ₹10", seats: 2, entry: 10, prizes: [1], sort: 1 },
      { name: "Four players ₹10", seats: 4, entry: 10, prizes: [0.7, 0.3], sort: 2 },
      { name: "Four players ₹50", seats: 4, entry: 50, prizes: [0.7, 0.3], sort: 3 },
    ].map((t) => table({ turn_seconds: 20, match_minutes: 20, ...t })),
  },
  {
    KEY: "oldmaid",
    GAME: "oldmaid",
    label: "Old Maid",
    rules: require("./classics.rules").oldmaid,
    seats: [2, 3, 4],
    tables: [
      { name: "Four players ₹10", seats: 4, entry: 10, prizes: [1], sort: 1 },
      { name: "Three players ₹20", seats: 3, entry: 20, prizes: [1], sort: 2 },
      { name: "Four players ₹50", seats: 4, entry: 50, prizes: [1], sort: 3 },
    ].map((t) => table({ turn_seconds: 15, match_minutes: 10, ...t })),
  },
  {
    KEY: "hearts",
    GAME: "hearts",
    label: "Hearts",
    rules: require("./tricks.rules").hearts,
    seats: [4],
    points: { range: [20, 200], min_value: 0.05 },
    tables: [
      { name: "Quick ₹20", entry: 20, prizes: [1], variant: "quick", sort: 1, match_minutes: 40 },
      { name: "To 100 ₹50", entry: 50, prizes: [0.7, 0.3], variant: "standard", sort: 2 },
      { name: "To 100 ₹200", entry: 200, prizes: [0.7, 0.3], variant: "standard", sort: 3 },
      { name: "Points ₹0.50", money: "points", point_value: 0.5, max_points: 100, variant: "standard", sort: 4 },
    ].map((t) => table({ seats: 4, turn_seconds: 20, match_minutes: 75, ...t })),
  },
  {
    KEY: "spades",
    GAME: "spades",
    label: "Spades",
    rules: require("./tricks.rules").spades,
    seats: [4],
    tables: [
      { name: "Quick ₹20", entry: 20, variant: "quick", sort: 1, match_minutes: 50 },
      { name: "Full game ₹50", entry: 50, variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 20, match_minutes: 90, ...t })),
  },
  {
    KEY: "euchre",
    GAME: "euchre",
    label: "Euchre",
    rules: require("./tricks.rules").euchre,
    seats: [4],
    tables: [
      { name: "Quick ₹20", entry: 20, variant: "quick", sort: 1, match_minutes: 25 },
      { name: "Full game ₹50", entry: 50, variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 20, match_minutes: 45, ...t })),
  },
  {
    KEY: "whist",
    GAME: "whist",
    label: "Whist",
    rules: require("./tricks.rules").whist,
    seats: [4],
    tables: [
      { name: "Quick ₹20", entry: 20, variant: "quick", sort: 1, match_minutes: 25 },
      { name: "Full game ₹50", entry: 50, variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 20, match_minutes: 40, ...t })),
  },
  {
    KEY: "sergeantmajor",
    GAME: "sergeantmajor",
    label: "Sergeant Major",
    rules: require("./tricks.rules").sergeant,
    seats: [3],
    tables: [
      { name: "Three players ₹20", entry: 20, sort: 1 },
      { name: "Three players ₹100", entry: 100, sort: 2 },
    ].map((t) => table({ seats: 3, prizes: [1], turn_seconds: 20, match_minutes: 90, ...t })),
  },
  {
    KEY: "pinochle",
    GAME: "pinochle",
    label: "Pinochle",
    rules: require("./tricks2.rules").pinochle,
    seats: [4],
    tables: [
      { name: "Quick ₹20", entry: 20, variant: "quick", sort: 1, match_minutes: 40 },
      { name: "Full game ₹50", entry: 50, variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 25, match_minutes: 60, ...t })),
  },
  {
    KEY: "ddpinochle",
    GAME: "ddpinochle",
    label: "Double Deck Pinochle",
    rules: require("./tricks2.rules").ddpinochle,
    seats: [4],
    tables: [
      { name: "Quick ₹20", entry: 20, variant: "quick", sort: 1, match_minutes: 70 },
      { name: "Full game ₹50", entry: 50, variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 25, match_minutes: 120, ...t })),
  },
  {
    KEY: "bridge",
    GAME: "bridge",
    label: "Bridge",
    rules: require("./tricks2.rules").bridge,
    seats: [4],
    tables: [
      { name: "Rubber ₹20", entry: 20, sort: 1 },
      { name: "Rubber ₹100", entry: 100, sort: 2 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 30, match_minutes: 90, variant: "rubber", ...t })),
  },
  {
    KEY: "sheepshead",
    GAME: "sheepshead",
    label: "Sheepshead",
    rules: require("./tricks2.rules").sheepshead,
    seats: [4],
    points: { range: [6, 60], min_value: 0.5 },
    tables: [
      { name: "Two hands ₹20", entry: 20, prizes: [1], variant: "quick", sort: 1, match_minutes: 20 },
      { name: "Four hands ₹50", entry: 50, prizes: [0.7, 0.3], variant: "standard", sort: 2 },
      { name: "Points ₹5", money: "points", point_value: 5, max_points: 24, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, turn_seconds: 20, match_minutes: 35, ...t })),
  },
  {
    KEY: "twentynine",
    GAME: "twentynine",
    label: "Twenty-Nine",
    rules: require("./tricks2.rules").twentynine,
    seats: [4],
    tables: [
      { name: "Quick ₹20", entry: 20, variant: "quick", sort: 1, match_minutes: 50 },
      { name: "Full game ₹50", entry: 50, variant: "standard", sort: 2 },
      { name: "Full game ₹200", entry: 200, variant: "standard", sort: 3 },
    ].map((t) => table({ seats: 4, prizes: [1], turn_seconds: 20, match_minutes: 90, ...t })),
  },
  ...chessDefs(),
];


// Chess, one game per variant, two players, the winner takes the pool (a draw
// splits it). Tables differ by time control: each side's minutes and the
// seconds added after each move. The match runs as long as both clocks could.
function chessDefs() {
  const chessRules = require("./chess.rules");
  const clockTable = ({ name, entry, minutes, inc = 0, sort }) =>
    table({ name, entry, seats: 2, prizes: [1], clock_minutes: minutes, clock_increment: inc, turn_seconds: 60, max_missed: 1, wait_seconds: 90, match_minutes: Math.min(180, Math.ceil(2 * minutes + (inc * 160) / 60 + 3)), sort });
  const STANDARD_TABLES = [
    { name: "Bullet 1+0 ₹10", entry: 10, minutes: 1, sort: 1 },
    { name: "Blitz 3+2 ₹20", entry: 20, minutes: 3, inc: 2, sort: 2 },
    { name: "Blitz 5+0 ₹50", entry: 50, minutes: 5, sort: 3 },
    { name: "Rapid 10+5 ₹100", entry: 100, minutes: 10, inc: 5, sort: 4 },
    { name: "Classical 30+0 ₹200", entry: 200, minutes: 30, sort: 5 },
  ];
  const VARIANT_TABLES = [
    { name: "Bullet 1+0 ₹10", entry: 10, minutes: 1, sort: 1 },
    { name: "Blitz 3+2 ₹20", entry: 20, minutes: 3, inc: 2, sort: 2 },
    { name: "Rapid 10+0 ₹50", entry: 50, minutes: 10, sort: 3 },
  ];
  const games = [
    ["chess", "standard", "Chess", STANDARD_TABLES],
    ["chess960", "chess960", "Chess960", VARIANT_TABLES],
    ["threecheck", "threecheck", "Three-check", VARIANT_TABLES],
    ["kingofthehill", "kingofthehill", "King of the Hill", VARIANT_TABLES],
    ["atomic", "atomic", "Atomic Chess", VARIANT_TABLES],
    ["crazyhouse", "crazyhouse", "Crazyhouse", VARIANT_TABLES],
    ["antichess", "antichess", "Antichess", VARIANT_TABLES],
    ["horde", "horde", "Horde", VARIANT_TABLES],
    ["racingkings", "racingkings", "Racing Kings", VARIANT_TABLES],
  ];
  return games.map(([key, variant, label, tables]) => ({
    KEY: key,
    GAME: key,
    label,
    rules: chessRules.forVariant(variant),
    seats: [2],
    tables: tables.map(clockTable),
  }));
}

const GAMES = Object.fromEntries(
  DEFS.map((d) => [
    d.GAME,
    Object.assign(createCardGame({ ...d, variants: Object.keys(d.rules.VARIANTS ?? { standard: {} }) }), { SEATS: d.seats, POINTS: d.points, VARIANT_NAMES: Object.fromEntries(Object.entries(d.rules.VARIANTS ?? {}).map(([k, v]) => [k, v.name])) }),
  ])
);

module.exports = { GAMES, DEFS };
