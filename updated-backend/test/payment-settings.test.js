// Payment settings on a fresh database: the admin's first save creates the rows (core of
// "Payment settings not configured." on deposits when amount_setting was never seeded).
const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

test("saving limits, bonus and referral amount creates the rows when missing", async () => {
  const PaymentSetting = app.model("payment-setting.model");
  await PaymentSetting.deleteMany({ type: { $in: ["amount_setting", "bonus", "referalAmount"] } });
  const admin = await app.model("admin.model").create({ name: "owner", email: `owner${Date.now()}@test.local`, password: "x", status: true, role: "owner" });
  const token = await app.signIn(admin, "admin");

  const limits = { min_fund_amount: 200, max_fund_amount: 25000, min_withdrawal_amount: 300, max_withdrawal_amount: 20000 };
  const saved = await app.api("PUT", "/admin/update-payment-setting", { token, body: limits });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  await app.api("PUT", "/admin/update-payment-setting", { token, body: { bonus: 50 } });
  await app.api("PUT", "/admin/update-payment-setting", { token, body: { commission: 25 } });

  const rows = (await app.api("GET", "/admin/get-payment-setting", { token })).body.data;
  const byType = Object.fromEntries(rows.map((row) => [row.type, row]));
  assert.equal(byType.amount_setting.min_fund_amount, 200);
  assert.equal(byType.amount_setting.max_withdrawal_amount, 20000);
  assert.equal(byType.bonus.commission, 50);
  assert.equal(byType.referalAmount.commission, 25);
  assert.equal(rows.filter((row) => row.type === "amount_setting").length, 1, "one row, not a new one per save");

  await app.api("PUT", "/admin/update-payment-setting", { token, body: { ...limits, min_fund_amount: 500 } });
  const again = (await app.api("GET", "/admin/get-payment-setting", { token })).body.data.filter((row) => row.type === "amount_setting");
  assert.equal(again.length, 1);
  assert.equal(again[0].min_fund_amount, 500);
});
