const cron = require("node-cron");

const { holdLease } = require("../core/lease");
const Game = require("../models/game.model");
const andarBahar = require("../modules/games/andar-bahar/andar-bahar.service");
const carRoulette = require("../modules/games/car-roulette/car-roulette.service");
const dragonTiger = require("../modules/games/dragon-tiger/dragon-tiger.service");
const fiveD = require("../modules/games/five-d/five-d.service");
const fortuneWheel = require("../modules/games/fortune-wheel/fortune-wheel.service");
const k3 = require("../modules/games/k3/k3.service");
const numberRoulette = require("../modules/games/number-roulette/number-roulette.service");
const sevenUpDown = require("../modules/games/seven-up-down/seven-up-down.service");
const winGo = require("../modules/games/win-go/win-go.service");
const zooRoulette = require("../modules/games/zoo-roulette/zoo-roulette.service");

const CYCLES = { winGo, k3, fiveD, dragonTiger, andarBahar, sevenUpDown, carRoulette, zooRoulette, numberRoulette, fortuneWheel };
const LEASE = "round-keeper";
const LEASE_TTL_MS = 5000;
const TYPES_TTL_MS = 10000;

// Enabled room types per typed game (Win Go 30sec, 1min, ...), re-read every few seconds.
let types = { at: 0, bySlug: new Map() };
const roomTypes = async () => {
  if (Date.now() - types.at < TYPES_TTL_MS) return types.bySlug;
  const rows = await Game.find({ game_status: true, game_type: { $nin: [null, ""] } }).select("game_slug game_type -_id").lean();
  const bySlug = new Map();
  for (const row of rows) bySlug.set(row.game_slug, [...(bySlug.get(row.game_slug) ?? []), row.game_type]);
  types = { at: Date.now(), bySlug };
  return bySlug;
};

let running = false;

/**
 * Keeps every enabled round game running continuously: each tick opens the
 * next round of any game or room type whose round has closed. Only the
 * instance holding the lease does this, so several API instances never open
 * competing rounds.
 */
const keepRoundsOpen = async () => {
  if (running) return;
  running = true;
  try {
    if (!(await holdLease(LEASE, LEASE_TTL_MS))) return;
    const bySlug = await roomTypes();
    await Promise.all(
      Object.entries(CYCLES).map(async ([name, { rounds }]) => {
        const list = rounds.typed ? bySlug.get(rounds.slug) ?? [] : [undefined];
        for (const roomType of list) {
          await rounds.keepOpen(roomType).catch((error) => console.error(`Round keeper (${name} ${roomType ?? ""}) failed:`, error.message));
        }
      })
    );
  } finally {
    running = false;
  }
};

const startRoundKeeperJob = () => cron.schedule("*/1 * * * * *", () => keepRoundsOpen().catch((error) => console.error("Round keeper failed:", error.message)));

module.exports = { startRoundKeeperJob, keepRoundsOpen };
