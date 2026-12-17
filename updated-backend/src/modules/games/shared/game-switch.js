// The admin's on/off switch for every game.
//
// Each game's switch is the `enabled` flag of its game-config document (the
// platform's own games use their key; the older round games, Aviator and
// Plinko use `fair-<key>`). Off means:
//   - no new bets, moves or cash-outs (the gate below refuses them), and the
//     engines start no new rounds;
//   - every bet still open on that game (a round not yet settled, a flight
//     in the air, a step game in progress) is refunded in full to the
//     player's wallet at once, with a statement line saying the game had an
//     issue. Each refund is a single claim on the bet (or round), so a bet is
//     either settled by the game or refunded, never both.
const random = require("../../../core/random");
const { getKey, setKey } = require("../../../core/redis");
const GameConfig = require("../../../models/game-config.model");
const { configOf, forgetConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef } = require("../../../services/bets.service");

const model = (name) => require(`../../../models/games/${name}`);
const { CRASH_GAMES } = require("../crash/crash.games");
const { TABLE_GAMES } = require("../table/table.games");
const { ARCADE_GAMES } = require("../arcade/arcade.games");

// ---- Refunds ----

const noteFor = (name, amount) =>
  `${name} had an issue and is down for now. Here's your ₹${wallet.round2(amount).toFixed(2)} back to your wallet. Sorry for the inconvenience.`;

/** Credits a refunded stake with its statement note; returns the refund. */
const refund = async (game, user, amount, bet = null) => {
  const value = wallet.round2(amount);
  if (!(value > 0)) return null;
  await wallet.credit(user, value, "game_refund", true, { mainWallet: true, note: noteFor(game.name, value), game: game.key, ...(bet ? { bet } : {}) });
  return { user: String(user), amount: value };
};

/** Claims (with `update`, only while it still matches `filter`) and refunds each open doc of `Model`. */
const refundEach = async (game, Model, filter, { update, amountOf, userOf }) => {
  const done = [];
  const open = await Model.find(filter).lean();
  for (const doc of open) {
    const claimed = await Model.findOneAndUpdate({ _id: doc._id, ...filter }, update, { new: true }).lean();
    if (!claimed) continue;
    const row = await refund(game, userOf(claimed), amountOf(claimed), betRef(Model, claimed._id));
    if (row) done.push(row);
  }
  return done;
};

// Crash games: the round in play is voided (it never crashes or pays) and its open bets refunded.
const refundCrash = async (game) => {
  const CrashRound = model("crash/round.model");
  const rounds = await CrashRound.find({ game: game.key, status: { $in: ["betting", "flying"] } }).lean();
  for (const round of rounds) await CrashRound.updateOne({ _id: round._id, status: round.status }, { $set: { status: "void" } });
  const done = await refundEach(game, model("crash/bet.model"), { game: game.key, status: "active" }, {
    update: { $set: { status: "refunded", payout: 0 } },
    amountOf: (bet) => bet.amount,
    userOf: (bet) => bet.user,
  });
  const engine = require("../crash/crash.engine");
  engine.refresh(game.key);
  for (const round of rounds) engine.emit(game.key, "void", { round_no: round.round_no, message: `${game.name} is switched off; open bets were refunded.` });
  return done;
};

const refundTable = (game) =>
  refundEach(game, model("table/bet.model"), { game: game.key, status: "active" }, {
    update: { $set: { status: "refunded", payout: 0 } },
    amountOf: (bet) => bet.amount,
    userOf: (bet) => bet.user,
  });

const refundDeal = (game) =>
  refundEach(game, model("deal/bet.model"), { status: "active" }, {
    update: { $set: { status: "refunded", payout: 0 } },
    amountOf: (bet) => bet.amount,
    userOf: (bet) => bet.user,
  });

const refundSteps = (path, extra = {}) => (game) =>
  refundEach(game, model(path), { status: "active", ...extra(game) }, {
    update: { $set: { status: "refunded", payout: 0 } },
    amountOf: (row) => row.amount,
    userOf: (row) => row.user,
  });

// Aviator: the flight is ended at once and the bets not cashed out refunded.
const refundAviator = async (game) => {
  const AviatorPlay = model("aviator/play.model");
  const { KEYS } = require("../aviator/aviator.state");
  const current = await AviatorPlay.findOne().lean();
  if (!current) return [];
  if ((await getKey(KEYS.stage)) === "play") await setKey(KEYS.flewAway, true);
  return refundEach(game, model("aviator/bet.model"), { gameId: Number(current.gameId), cahsoutBeforeFlewAway: false, refunded: { $ne: true } }, {
    update: { $set: { refunded: true, cahsoutBeforeFlewAway: true, winingAmount: 0 } },
    amountOf: (bet) => bet.bettingAmount,
    userOf: (bet) => bet.userId,
  });
};

// The older round games: every round not yet settled is voided (so it is
// never settled), then each of its bets refunded: stake plus platform fee.
const UNSETTLED = {
  number: { winner_option: 0 },
  list: { "winner_option.0": { $exists: false } },
  declared: { is_declared: false },
};
const refundRounds = (folder, unsettled) => async (game) => {
  const Room = model(`${folder}/room.model`);
  const Betting = model(`${folder}/betting.model`);
  const rooms = await Room.find({ ...UNSETTLED[unsettled], voided: { $ne: true } }).select("_id").lean();
  for (const room of rooms) await Room.updateOne({ _id: room._id, ...UNSETTLED[unsettled], voided: { $ne: true } }, { $set: { voided: true } });
  const voided = await Room.find({ voided: true }).select("_id").lean();
  if (!voided.length) return [];
  return refundEach(game, Betting, { room_id: { $in: voided.map((room) => room._id) }, refunded: { $ne: true } }, {
    update: { $set: { refunded: true, winning_amt: 0 } },
    amountOf: (bet) => (Number(bet.bet_amount) || 0) + (Number(bet.platform_service_amt) || 0),
    userOf: (bet) => bet.user_id,
  });
};

// ---- The games ----

const ARCADE_GROUPS = {
  colorpredict: "lottery",
  instantlotto: "lottery",
  quick3d: "lottery",
  bingostar: "instant",
  keno: "instant",
  twentyone: "cards",
  fouraces: "cards",
  redqueen: "cards",
  mines: "mines",
  turbomines: "mines",
  cricketmines: "mines",
  moreorless: "instant",
  rider: "crash",
  balloonx: "crash",
  footballx: "crash",
  furystairs: "mines",
  boombasket: "mines",
  hotmines: "mines",
  rocketdice: "instant",
  dice: "instant",
  vortex: "instant",
  twist: "instant",
  fastfielder: "instant",
  luckydigits: "instant",
  chickenroad: "mines",
  fruittower: "mines",
  pumpkinpatch: "mines",
  tikiquest: "instant",
  magicidol: "instant",
  forestarrow: "instant",
  popcorn: "instant",
  luckyspin: "instant",
  doublewheel: "instant",
  colortwo: "instant",
  miniroulette: "roulette",
  flashroulette: "roulette",
  penaltyroulette: "roulette",
  robodice: "instant",
  baccaratroyale: "cards",
  sixorout: "mines",
  headstails: "instant",
  zombierun: "mines",
  snakesladders: "instant",
  striker: "instant",
  ludo30x: "instant",
  coinflip: "instant",
  thimbles: "instant",
  starvault: "slots",
  canyonstampede: "slots",
  velvetbull: "slots",
  bisoncoinrush: "slots",
  sunfirepharaoh: "slots",
  savannacoins: "slots",
  goldenmane: "slots",
  winterhowl: "slots",
  hollowmanor: "slots",
  blastshaft: "slots",
  bayoubounty: "slots",
  marshdecoy: "slots",
  graveshift: "slots",
  coldcontract: "slots",
  contrabandcheck: "slots",
  rumrunners: "slots",
  ironcrawler: "slots",
  outlawridge: "slots",
  boomtownmarshal: "slots",
  lockdownyard: "slots",
  riotamp: "slots",
  mudcatrun: "slots",
  catacombkeys: "slots",
  megamunch: "slots",
  coincloudburst: "slots",
  lodgehappyhour: "slots",
  deeptorpedo: "slots",
  heartbreakhavoc: "slots",
  oddityshow: "slots",
  staticward: "slots",
  monsooncellblock: "slots",
  tunnelbreakout: "slots",
  lastmilerow: "slots",
  boltcastle: "slots",
  flaresevens: "slots",
  cloverpyre: "slots",
  crimsoncourt: "slots",
  rubythrone: "slots",
  dragongate: "slots",
  frostfiresevens: "slots",
  bamboobank: "slots",
  beckoningcats: "slots",
  duskwolf: "slots",
  tripleblaze: "slots",
  sparklersky: "slots",
  prosperityspiral: "slots",
  thunderclap: "slots",
  safecracker: "slots",
  carnivalheat: "slots",
  overloadcircuit: "slots",
  hexhat: "slots",
  jadeelders: "slots",
  northstar: "slots",
  charmcauldron: "slots",
  ironvow: "slots",
  novaplinko: "instant",
  carrierace: "crash",
};

const legacy = (key, name, group, folder, unsettled) => ({ key, name, group, config: `fair-${key}`, refundOpen: refundRounds(folder, unsettled) });

const GAMES = [
  { key: "aviator", name: "Aviator", group: "crash", config: "fair-aviator", refundOpen: refundAviator },
  ...Object.entries(CRASH_GAMES).map(([key, { name }]) => ({ key, name, group: "crash", config: key, refundOpen: refundCrash })),
  { key: "hilo", name: "Crash Hi-Lo", group: "cards", config: "hilo", refundOpen: refundSteps("hilo/round.model", () => ({})) },
  ...Object.entries(TABLE_GAMES).map(([key, { name, group }]) => ({ key, name, group: group ?? "cards", config: key, refundOpen: refundTable })),
  { key: "bankersdeal", name: "Banker's Deal", group: "cards", config: "bankersdeal", refundOpen: refundDeal },
  legacy("dragon-tiger", "Dragon Tiger (rounds)", "cards", "dragon-tiger", "number"),
  legacy("andar-bahar", "Andar Bahar (rounds)", "cards", "andar-bahar", "number"),
  legacy("win-go", "Win Go", "lottery", "win-go", "number"),
  legacy("k3", "K3", "lottery", "k3", "list"),
  legacy("five-d", "5D", "lottery", "five-d", "list"),
  { key: "goal", name: "Goal", group: "mines", config: "goal", refundOpen: refundSteps("goal/round.model", () => ({})) },
  { key: "plinko", name: "Plinko", group: "instant", config: "fair-plinko", refundOpen: async () => [] },
  { key: "lines", name: "Lines", group: "instant", config: "lines", refundOpen: async () => [] },
  { key: "snakesladderslive", name: "Snakes & Ladders Live", group: "multiplayer", config: "snakesladderslive", refundOpen: () => require("../board/board.engine").refundAll() },
  { key: "ludolive", name: "Ludo Live", group: "multiplayer", config: "ludolive", refundOpen: () => require("../board/ludo.engine").refundAll() },
  { key: "rummylive", name: "Rummy Live", group: "multiplayer", config: "rummylive", refundOpen: () => require("../board/rummy.engine").refundAll() },
  { key: "teenpattilive", name: "Teen Patti Live", group: "multiplayer", config: "teenpattilive", refundOpen: () => require("../board/teenpatti.engine").refundAll() },
  { key: "colourclash", name: "Colour Clash", group: "multiplayer", config: "colourclash", refundOpen: () => require("../board/clash.engine").refundAll() },
  { key: "carrom", name: "Carrom", group: "multiplayer", config: "carrom", refundOpen: () => require("../board/carrom.engine").refundAll() },
  { key: "rummytour", name: "Pool & Deals Rummy", group: "multiplayer", config: "rummytour", refundOpen: () => require("../board/rummytour.engine").refundAll() },
  { key: "callbreak", name: "Call Break", group: "multiplayer", config: "callbreak", refundOpen: () => require("../board/callbreak.engine").refundAll() },
  ...Object.values(require("../board/cardgames").DEFS).map((d) => ({ key: d.KEY, name: d.label, group: "multiplayer", config: d.KEY, refundOpen: () => require("../board/cardgames").GAMES[d.GAME].refundAll() })),
  ...Object.values(require("../board/solo/solo.engine").GAMES).map((g) => ({ key: g.KEY, name: g.label, group: "multiplayer", config: g.KEY, refundOpen: () => require("../board/solo/solo.engine").GAMES[g.GAME].refundAll() })),
  { key: "pokersng", name: "Poker Sit & Go", group: "multiplayer", config: "pokersng", refundOpen: () => require("../board/pokersng.engine").refundAll() },
  { key: "pokercash", name: "Poker Cash Tables", group: "multiplayer", config: "pokercash", refundOpen: () => require("../board/pokercash.engine").refundAll() },
  ...Object.values(require("../dealer/dealer.engine").GAMES).map((g) => ({ key: g.switchKey, name: g.name, group: "cards", config: g.switchKey, refundOpen: () => require("../dealer/dealer.engine").refundAll(g.key) })),
  { key: "blackjacktable", name: "Blackjack Table", group: "multiplayer", config: "blackjacktable", refundOpen: () => require("../board/blackjack.engine").refundAll() },
  { key: "chemmy", name: "Chemin de fer", group: "multiplayer", config: "chemmy", refundOpen: () => require("../board/chemmy.engine").refundAll() },
  legacy("seven-up-down", "7 Up 7 Down (rounds)", "lottery", "seven-up-down", "number"),
  legacy("car-roulette", "Car Roulette", "roulette", "car-roulette", "number"),
  legacy("zoo-roulette", "Zoo Roulette", "roulette", "zoo-roulette", "number"),
  legacy("roulette", "Number Roulette", "roulette", "number-roulette", "declared"),
  legacy("fortune-wheel", "Fortune Wheel", "roulette", "fortune-wheel", "number"),
  ...Object.values(ARCADE_GAMES).map((game) => ({
    key: game.key,
    name: game.name,
    group: ARCADE_GROUPS[game.key] ?? "instant",
    config: game.key,
    refundOpen: refundSteps("arcade/play.model", (g) => ({ game: g.key })),
  })),
];
const BY_KEY = new Map(GAMES.map((game) => [game.key, game]));

/** Whether a game is on (unknown keys are on). */
const isOn = async (key) => {
  const game = BY_KEY.get(key);
  if (!game) return true;
  return (await configOf(game.config)).enabled !== false;
};

/** Every game's switch, for the admin page and the player site. */
const listSwitches = async () =>
  Promise.all(
    GAMES.map(async (game) => {
      const c = await configOf(game.config);
      return { key: game.key, name: game.name, group: game.group, on: c.enabled !== false, switched_at: c.switched_at ?? null, reason: c.switch_reason ?? "" };
    }),
  );

/** Refunds everything still open on a game (also run again shortly after, for bets in flight at the switch). */
const refundOpenBets = async (key) => {
  const game = BY_KEY.get(key);
  if (!game) return { count: 0, amount: 0, players: 0 };
  const rows = await game.refundOpen(game);
  return { count: rows.length, amount: wallet.round2(rows.reduce((s, r) => s + r.amount, 0)), players: new Set(rows.map((r) => r.user)).size };
};

/** Refunds a game closed through its settings page (by its config key). */
const refundForConfig = async (configKey) => {
  const game = GAMES.find((g) => g.config === configKey);
  if (!game) return null;
  await GameConfig.updateOne({ key: configKey }, { $set: { switched_at: new Date() } });
  const result = await refundOpenBets(game.key);
  setTimeout(() => refundOpenBets(game.key).catch(() => {}), 3000);
  return result;
};

/**
 * Turns a game on or off. Off refunds its open bets at once (and sweeps
 * again a few seconds later); returns the switch and what was refunded.
 */
const setSwitch = async (key, on, { reason = "", by = null } = {}) => {
  const game = BY_KEY.get(key);
  if (!game) return { error: "Unknown game." };
  await configOf(game.config);
  await GameConfig.updateOne(
    { key: game.config },
    { $set: { enabled: Boolean(on), switched_at: new Date(), switch_reason: on ? "" : String(reason).slice(0, 200), switched_by: by ? String(by) : null } },
  );
  forgetConfig(game.config);
  let refunded = { count: 0, amount: 0, players: 0 };
  if (!on) {
    refunded = await refundOpenBets(key);
    // Bets accepted in the instant before the switch landed.
    setTimeout(() => refundOpenBets(key).catch((error) => console.error(`Game switch sweep (${key}) failed:`, error.message)), 3000 + random.integer(0, 500));
  }
  return { data: { key, name: game.name, on: Boolean(on), refunded } };
};

// ---- The gate: player moves on a switched-off game are refused ----

// [pattern on the path after /api/v1, game key (or the matched :game)]
const GATED = [
  [/^\/crash\/(?!admin\/)([\w-]+)\/(bet|cancel|cashout)$/, 1],
  [/^\/arcade\/(?!admin\/)([\w-]+)\/(play|start|act|collect)$/, 1],
  [/^\/tables\/(?!admin\/)([\w-]+)\/(bet|clear)$/, 1],
  [/^\/deal\/(bet|clear|accept)$/, "bankersdeal"],
  [/^\/hilo\/(start|guess|skip|collect)$/, "hilo"],
  [/^\/goal\/(start|kick|collect)$/, "goal"],
  [/^\/lines\/bet$/, "lines"],
  [/^\/board\/snakes\/(join|match\/[\w]+\/roll)$/, "snakesladderslive"],
  [/^\/board\/ludo\/(join|match\/[\w]+\/(roll|move))$/, "ludolive"],
  [/^\/board\/rummy\/(join|match\/[\w]+\/(draw|discard|declare|drop))$/, "rummylive"],
  [/^\/board\/teenpatti\/(join|match\/[\w]+\/(see|bet|show|sideshow|answer))$/, "teenpattilive"],
  [/^\/board\/clash\/(join|match\/[\w]+\/move)$/, "colourclash"],
  [/^\/board\/pokersng\/join$/, "pokersng"],
  [/^\/board\/callbreak\/join$/, "callbreak"],
  [/^\/board\/(straightrummy|ginrummy|canasta|handfoot|cribbage|crazyeights|gofish|oldmaid|hearts|spades|euchre|whist|sergeantmajor|pinochle|ddpinochle|bridge|sheepshead|twentynine|klondike|freecell|spider|twintiles|chess|chess960|threecheck|kingofthehill|atomic|crazyhouse|antichess|horde|racingkings)\/join$/, 1],
  [/^\/board\/rummytour\/join$/, "rummytour"],
  [/^\/board\/carrom\/(join|match\/[\w]+\/move)$/, "carrom"],
  [/^\/board\/pokercash\/table\/[\w]+\/(sit|topup)$/, "pokercash"],
  [/^\/board\/chemmy\/table\/[\w]+\/(sit|move)$/, "chemmy"],
  [/^\/board\/blackjack\/table\/[\w]+\/(sit|bet)$/, "blackjacktable"],
  [/^\/board\/dealer\/threecard\/table\/[\w]+\/(sit|bet)$/, "threecardpoker"],
  [/^\/board\/dealer\/uth\/table\/[\w]+\/(sit|bet)$/, "ultimateholdem"],
  [/^\/board\/dealer\/casinoholdem\/table\/[\w]+\/(sit|bet)$/, "casinoholdem"],
  [/^\/board\/dealer\/caribbean\/table\/[\w]+\/(sit|bet)$/, "caribbeanstud"],
  [/^\/board\/dealer\/letitride\/table\/[\w]+\/(sit|bet)$/, "letitride"],
  [/^\/board\/dealer\/war\/table\/[\w]+\/(sit|bet)$/, "casinowar"],
  [/^\/board\/dealer\/paigow\/table\/[\w]+\/(sit|bet)$/, "paigowpoker"],
  [/^\/plinko\/betting$/, "plinko"],
  [/^\/aviator\/betting$/, "aviator"],
  [/^\/color\/betting$/, "win-go"],
  [/^\/k3lotre\/betting$/, "k3"],
  [/^\/5d\/betting$/, "five-d"],
  [/^\/dragon-tiger\/betting$/, "dragon-tiger"],
  [/^\/andar-bahar\/betting$/, "andar-bahar"],
  [/^\/sevenupdown\/betting$/, "seven-up-down"],
  [/^\/car-roulette\/betting$/, "car-roulette"],
  [/^\/zoo-roulette\/betting$/, "zoo-roulette"],
  [/^\/roulette\/betting$/, "roulette"],
  [/^\/fortuneWheel\/betting$/, "fortune-wheel"],
];

const gameOfRequest = (method, path) => {
  if (method !== "POST") return null;
  for (const [pattern, key] of GATED) {
    const match = path.match(pattern);
    if (match) return typeof key === "number" ? match[key] : key;
  }
  return null;
};

/** Express middleware (mounted at /api/v1, after the secure channel). */
const gate = async (req, res, next) => {
  try {
    const key = gameOfRequest(req.method, req.path);
    if (!key || (await isOn(key))) return next();
    const name = BY_KEY.get(key)?.name ?? "This game";
    return res.status(400).json({ status: false, success: false, code: "GAME_OFF", message: `${name} is switched off right now. Any open bets were refunded to your wallet.` });
  } catch (error) {
    return next(error);
  }
};

module.exports = { GAMES, isOn, listSwitches, setSwitch, refundOpenBets, refundForConfig, gate, gameOfRequest, noteFor };
