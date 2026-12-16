const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

// With a bucket set, uploads go to S3 (a stand-in client here) and links are the public S3 address;
// removing a deposit account deletes its QR image there.
process.env.UPLOADS_S3_BUCKET = "test-bucket";
process.env.UPLOADS_PUBLIC_URL = "https://cdn.example.test";
process.env.UPLOADS_S3_PREFIX = "uploads";

const { startApp } = require("./helpers");
const uploads = require("../src/core/uploads");

const sent = [];
let app;
before(async () => {
  uploads.setS3Client({ send: async (command) => sent.push({ type: command.constructor.name, ...command.input }) });
  app = await startApp();
});
after(async () => app.stop());

const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5c50000000049454e44ae426082", "hex");

test("QR codes, payment proofs and avatars are stored in S3, and a removed account's QR is deleted", async () => {
  const token = await app.makeAdmin();

  const form = new FormData();
  form.append("upi_id", "shop@upi");
  form.append("qr_image", new Blob([png], { type: "image/png" }), "my qr.png");
  const added = await app.api("POST", "/admin/add-bank-details", { token, form });
  assert.equal(added.status, 200, JSON.stringify(added.body));
  const qr = added.body.data.qr_image;
  assert.match(qr, /^https:\/\/cdn\.example\.test\/uploads\/fund-requests\/\d+_[0-9a-f]{16}_qr\.png$/);
  const put = sent.find((c) => c.type === "PutObjectCommand");
  assert.equal(put.Bucket, "test-bucket");
  assert.equal(put.ContentType, "image/png");
  assert.equal(`https://cdn.example.test/${put.Key}`, qr);
  assert.deepEqual(Buffer.from(put.Body), png);

  // A player's avatar is made in S3 too.
  const { token: player } = await app.makeUser();
  await app.model("payment-setting.model").updateOne({ type: "amount_setting" }, { $set: { min_fund_amount: 1, max_fund_amount: 50000, min_withdrawal_amount: 1, max_withdrawal_amount: 50000 } }, { upsert: true });
  const deposit = new FormData();
  deposit.append("amount", "11");
  deposit.append("utr_no", "123456789012");
  deposit.append("image", new Blob([png], { type: "image/png" }), "proof.png");
  const depositRes = await app.api("POST", "/user/add-fund-request", { token: player, form: deposit });
  assert.equal(depositRes.status, 200, JSON.stringify(depositRes.body));
  assert.match(depositRes.body.data.image, /^https:\/\/cdn\.example\.test\/uploads\/fund-requests\/\d+_[0-9a-f]{16}\.png$/);

  const profile = await app.api("GET", "/user/profile", { token: player });
  const image = profile.body.data?.user?.image ?? profile.body.data?.image ?? profile.body.user?.image;
  assert.match(String(image), /^https:\/\/cdn\.example\.test\/uploads\/avatars\/[0-9a-f]{24}\.svg$/, JSON.stringify(profile.body).slice(0, 300));

  // Removing the account deletes its QR from S3 and clears the link.
  const removed = await app.api("PUT", "/admin/update-bank-details", { token, body: { bank_id: added.body.data._id, is_deleted: true } });
  assert.equal(removed.status, 200);
  const del = sent.find((c) => c.type === "DeleteObjectCommand");
  assert.equal(del?.Key, put.Key);
  const account = await app.model("bank-detail.model").findById(added.body.data._id).lean();
  assert.equal(account.qr_image, null);
  assert.equal(account.is_deleted, true);
});
