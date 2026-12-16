// Referral commission on a bet (services/commission.service.js, used by Win Go, K3, 5D, the number
// games and roulette): each referrer up the chain gets its level's % of the stake in its bonus wallet.
const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

test("a bet pays each referrer up the chain its level's percentage, levels switched off pay nothing", async () => {
  const { distributeBetCommission } = require("../src/services/commission.service");
  const Levels = app.model("commission-level.model");
  const users = app.model("user.model");
  await Levels.deleteMany({});
  await Levels.create([{ level: 1, commission: 2, status: true }, { level: 2, commission: 1, status: false }]);
  const { user: top } = await app.makeUser(0);
  const { user: mid } = await app.makeUser(0);
  const { user: bettor } = await app.makeUser(1000);
  await users.updateOne({ _id: mid._id }, { referred_by: top.referral_code });
  await users.updateOne({ _id: bettor._id }, { referred_by: mid.referral_code });

  const paid = await distributeBetCommission({ game: "wingo", bettorId: bettor._id, betAmount: 500, maxLevels: 2, roomId: "r1" });
  assert.deepEqual(paid.map((p) => [String(p.user_id), p.level, p.commission_amount]), [[String(mid._id), 1, 10]]);
  assert.equal((await users.findById(mid._id).lean()).bonus_wallet_balance, 10);
  assert.equal((await users.findById(top._id).lean()).bonus_wallet_balance ?? 0, 0, "level 2 is off");
  assert.deepEqual(await distributeBetCommission({ game: "wingo", bettorId: top._id, betAmount: 500, maxLevels: 2 }), [], "no referrer, nothing paid");
});
