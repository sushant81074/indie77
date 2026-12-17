const mongoose = require("mongoose");

// Every kind of bet the platform takes, in one place: how to find a bet from
// its reference, whose it is, which game it belongs to, and how to stop it
// settling if it is still open (the same single claim the game switch uses,
// so a bet is either settled by its game or voided, never both).
//
// A bet's reference is "<model name>:<id>"; every wallet entry a bet causes
// (stake, wins, refunds, void) carries it.
const model = (name) => require(`../models/games/${name}`);

// Settles nothing, claims the open bet: status-based games.
const ACTIVE = { filter: { status: "active" }, update: { $set: { status: "refunded", payout: 0 } } };
// The older round games: a flag their settlement already respects.
const ROUND = { filter: { refunded: { $ne: true } }, update: { $set: { refunded: true, winning_amt: 0 } } };

const round = (file, game) => ({ load: () => model(file), game: () => game, user: (doc) => doc.user_id, claim: ROUND });

const KINDS = {
  CrashBet: { load: () => model("crash/bet.model"), game: (doc) => doc.game, user: (doc) => doc.user, claim: ACTIVE },
  TableBet: { load: () => model("table/bet.model"), game: (doc) => doc.game, user: (doc) => doc.user, claim: ACTIVE },
  ArcadePlay: { load: () => model("arcade/play.model"), game: (doc) => doc.game, user: (doc) => doc.user, claim: ACTIVE },
  BoardEntry: { load: () => model("board/entry.model"), game: (doc) => doc.game, user: (doc) => doc.user, claim: ACTIVE },
  DealBet: { load: () => model("deal/bet.model"), game: () => "bankersdeal", user: (doc) => doc.user, claim: ACTIVE },
  HiloRound: { load: () => model("hilo/round.model"), game: () => "hilo", user: (doc) => doc.user, claim: ACTIVE },
  GoalRound: { load: () => model("goal/round.model"), game: () => "goal", user: (doc) => doc.user, claim: ACTIVE },
  LinesBet: { load: () => model("lines/bet.model"), game: () => "lines", user: (doc) => doc.user, claim: null },
  betDetails: { load: () => model("plinko/bet.model"), game: () => "plinko", user: (doc) => doc.userId, claim: null },
  minesBetDetails: {
    load: () => model("mines/bet.model"),
    game: () => "mines-classic",
    user: (doc) => doc.userId,
    claim: { filter: { is_cashout: false }, update: { $set: { is_cashout: true, payout: 0 } } },
  },
  aviatorBettingDetails: {
    load: () => model("aviator/bet.model"),
    game: () => "aviator",
    user: (doc) => doc.userId,
    claim: { filter: { cahsoutBeforeFlewAway: false, refunded: { $ne: true } }, update: { $set: { refunded: true, cahsoutBeforeFlewAway: true, winingAmount: 0 } } },
  },
  ColorBetting: round("win-go/betting.model", "win-go"),
  k3lotreBetting: round("k3/betting.model", "k3"),
  "5dBetting": round("five-d/betting.model", "five-d"),
  DragonTigerBetting: round("dragon-tiger/betting.model", "dragon-tiger"),
  AndarBaharBetting: round("andar-bahar/betting.model", "andar-bahar"),
  sevenupanddownBetting: round("seven-up-down/betting.model", "seven-up-down"),
  CarRouletteBetting: round("car-roulette/betting.model", "car-roulette"),
  ZooRouletteBetting: round("zoo-roulette/betting.model", "zoo-roulette"),
  rouletteBetting: round("number-roulette/betting.model", "roulette"),
  FortuneWheelBetting: round("fortune-wheel/betting.model", "fortune-wheel"),
  NumberBetting: round("number/betting.model", "number"),
  // Sports bets are placed, resulted and voided in the sportsbook service; this
  // record only ties their wallet entries together (no claim: not voidable here).
  SportsBet: { load: () => require("../models/sports-bet.model"), game: () => "sports", user: (doc) => doc.user, claim: null },
};

/** A bet's reference from its model (or model name) and id. */
const betRef = (Model, id) => `${typeof Model === "string" ? Model : Model.modelName}:${id}`;

/** Wallet tags for a bet of `Model` with `id` (and the bet doc, for games keyed per doc). */
const betTags = (Model, id, doc = {}) => ({ game: KINDS[Model.modelName]?.game(doc) ?? "", bet: betRef(Model, id) });

/** A new id for a bet about to be placed (its stake is taken before the bet is saved). */
const newBetId = () => new mongoose.Types.ObjectId();

/** `{ kind, id, spec }` for a reference, or null when it isn't one. */
const parseRef = (ref) => {
  const text = String(ref ?? "");
  const at = text.lastIndexOf(":");
  if (at < 1) return null;
  const kind = text.slice(0, at);
  const id = text.slice(at + 1);
  const spec = KINDS[kind];
  if (!spec || !mongoose.isValidObjectId(id)) return null;
  return { kind, id, spec };
};

/** The bet document behind a reference (lean), or null. */
const loadBet = async (ref) => {
  const parsed = parseRef(ref);
  if (!parsed) return null;
  const doc = await parsed.spec.load().findById(parsed.id).lean();
  return doc ? { ...parsed, doc, user: String(parsed.spec.user(doc)), game: parsed.spec.game(doc) } : null;
};

/** Stops an open bet from settling. Returns true if it was still open. */
const claimOpen = async (ref) => {
  const parsed = parseRef(ref);
  if (!parsed?.spec.claim) return false;
  const claimed = await parsed.spec.load().updateOne({ _id: parsed.id, ...parsed.spec.claim.filter }, parsed.spec.claim.update);
  return claimed.modifiedCount > 0;
};

// Games outside the switch list (their own names on statements).
const EXTRA_NAMES = { "mines-classic": "Mines (classic)", number: "Number markets", "card-room": "Card room", sports: "Sports" };
let names;
/** The name players see for a game key (the key itself if unknown). */
const gameName = (key) => {
  if (!key) return "";
  if (!names) {
    const { GAMES } = require("../modules/games/shared/game-switch");
    names = new Map([...GAMES.map((g) => [g.key, g.name]), ...Object.entries(EXTRA_NAMES)]);
  }
  return names.get(key) ?? key;
};

/**
 * Every game on the platform, for any list of games to pick from: `[{ key, name, group }]` by
 * name. It is built from the game switches, so a new game is in every list at once. `also`:
 * keys to include that aren't games any more (e.g. older ones a player has entries for).
 */
const allGames = (also = []) => {
  const { GAMES } = require("../modules/games/shared/game-switch");
  const list = GAMES.map(({ key, name, group }) => ({ key, name, group }));
  const known = new Set(list.map((g) => g.key));
  const extra = new Set([...(require("../core/sportsbook").enabled() ? ["sports"] : []), ...also]);
  for (const key of extra) if (key && !known.has(key)) list.push({ key, name: gameName(key), group: key === "sports" ? "sports" : "other" });
  // Two games with one name (7 Up 7 Down as cards and as rounds) are told apart by their kind.
  const count = new Map();
  for (const g of list) count.set(g.name, (count.get(g.name) ?? 0) + 1);
  return list.map((g) => (count.get(g.name) > 1 ? { ...g, name: `${g.name} (${g.group})` } : g)).sort((a, b) => a.name.localeCompare(b.name));
};

module.exports = { KINDS, betRef, betTags, newBetId, parseRef, loadBet, claimOpen, gameName, allGames };
