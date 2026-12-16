const mongoose = require("mongoose");

const GameConfig = require("../../../models/game-config.model");
const { forgetConfig } = require("../../../services/game-config.service");
const { ARCADE_GAMES } = require("./arcade.games");

// Every slot machine (and the Pumpkin Patch tower from the same set) runs at
// the standard 93% return. Once per database, on start, any slot whose saved
// settings hold another RTP is put back to 93%; admins can still change a
// game's RTP afterwards from its settings.
const STANDARD_RTP = 0.93;
const MARKER = "slot-rtp-93-v1";

const slotKeys = () =>
  Object.values(ARCADE_GAMES)
    .filter((game) => typeof game.parts === "function" || game.key === "pumpkinpatch")
    .map((game) => game.key);

const resetSlotRtp = async () => {
  const upkeep = mongoose.connection.db.collection("upkeep");
  if (await upkeep.findOne({ _id: MARKER })) return;
  const keys = slotKeys();
  const off = await GameConfig.find({ key: { $in: keys }, rtp: { $ne: STANDARD_RTP } }, { key: 1, rtp: 1 }).lean();
  if (off.length) {
    await GameConfig.updateMany({ key: { $in: off.map((c) => c.key) } }, { $set: { rtp: STANDARD_RTP } });
    off.forEach((c) => forgetConfig(c.key));
  }
  await upkeep.insertOne({ _id: MARKER, at: new Date(), slots: keys.length, reset: off.map((c) => ({ key: c.key, was: c.rtp })) });
  console.log(`Slot RTP check: ${keys.length} slots, ${off.length} reset to 93%${off.length ? ` (${off.map((c) => `${c.key} was ${c.rtp}`).join(", ")})` : ""}.`);
};

module.exports = { resetSlotRtp, slotKeys, STANDARD_RTP };
