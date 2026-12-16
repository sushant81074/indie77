// Writes the older round games' fair odds (shared/fair-odds.js) into their
// option lists (Win Go and Fortune Wheel keep none; they pay by wheelOdds), so every page that shows an option's `times` shows what it
// really pays (floored to the paisa; payouts use the exact figure). Run at
// start-up; it changes nothing but those displayed multipliers.
const model = (name) => require(`../../../models/games/${name}`);
const { AB_CHANCES, CAR_MULTIPLIERS, DT_CHANCES, SEVEN_CHANCES, rtpOf, ZOO_CHANCES } = require("./fair-odds");
const k3Rules = require("../k3/k3.rules");
const fiveDRules = require("../five-d/five-d.rules");

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;

const setTimes = async (Option, timesOf) => {
  const options = await Option.find({}).select("id").lean();
  const writes = options
    .map((option) => [option.id, timesOf(option.id)])
    .filter(([, times]) => Number.isFinite(times))
    .map(([id, times]) => ({ updateOne: { filter: { id }, update: { $set: { times: floor2(times) } } } }));
  if (writes.length) await Option.bulkWrite(writes);
};

const syncFairOdds = async () => {
  const k3 = model("k3/option.model");
  const k3Options = await k3.find({}).lean();
  const k3Rtp = await rtpOf("k3");
  await setTimes(k3, (id) => {
    const option = k3Options.find((o) => o.id === id);
    return option ? k3Rtp / k3Rules.winChance(option) : NaN;
  });

  const fiveD = model("five-d/option.model");
  const fiveDOptions = await fiveD.find({}).lean();
  const fiveDRtp = await rtpOf("five-d");
  await setTimes(fiveD, (id) => {
    const option = fiveDOptions.find((o) => o.id === id);
    return option ? fiveDRtp / fiveDRules.winChance(option) : NaN;
  });

  for (const [key, path, chances] of [
    ["dragon-tiger", "dragon-tiger/option.model", DT_CHANCES],
    ["andar-bahar", "andar-bahar/option.model", AB_CHANCES],
    ["seven-up-down", "seven-up-down/option.model", SEVEN_CHANCES],
  ]) {
    const rtp = await rtpOf(key);
    await setTimes(model(path), (id) => (chances[id] ? rtp / chances[id] : NaN));
  }

  const carRtp = await rtpOf("car-roulette");
  await setTimes(model("car-roulette/option.model"), (id) => (CAR_MULTIPLIERS[id] ? carRtp * CAR_MULTIPLIERS[id] : NaN));

  const zooRtp = await rtpOf("zoo-roulette");
  await setTimes(model("zoo-roulette/option.model"), (id) => (ZOO_CHANCES[id] ? zooRtp / ZOO_CHANCES[id] : NaN));
};

module.exports = { syncFairOdds };
