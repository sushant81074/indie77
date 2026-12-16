// The home banners set from the admin panel (core/site.js, /admin/site/banners): uploaded images
// (stored by core/uploads.js: S3 in production, the server's public/uploads here), their order,
// titles, links and on/off, read by every skin's home through GET /common/site.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { after, before, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

const adminWithRole = async (role) => {
  const admin = await app.model("admin.model").create({ name: role, email: `${role}${Date.now()}${Math.random()}@test.local`, password: "x", status: true, role });
  return app.signIn(admin, "admin");
};
const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5c50000000049454e44ae426082", "hex");
const bannerForm = (fields = {}, { type = "image/png", bytes = png } = {}) => {
  const form = new FormData();
  form.append("image", new Blob([bytes], { type }), "banner.png");
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  return form;
};
const shown = async () => (await app.api("GET", "/common/site")).body.data.banners;

test("home banners: owners and admins upload, order, hide and delete them; the site shows the visible ones", async () => {
  const admin = await adminWithRole("admin");
  assert.deepEqual(await shown(), [], "none until uploaded: each skin shows its own");

  // Managers can't; a link must be a site path or a web address; the image must be an image.
  assert.equal((await app.api("POST", "/admin/site/banners", { token: await adminWithRole("manager"), form: bannerForm() })).status, 403);
  const badLink = await app.api("POST", "/admin/site/banners", { token: admin, form: bannerForm({ link: "javascript:alert(1)" }) });
  assert.equal(badLink.status, 400);
  assert.match(badLink.body.message, /opens a page of the site/);
  assert.equal((await app.api("POST", "/admin/site/banners", { token: admin, form: bannerForm({}, { type: "text/plain" }) })).status, 400);

  const first = await app.api("POST", "/admin/site/banners", { token: admin, form: bannerForm({ title: "  Welcome   bonus ", link: "/deposit" }) });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  const second = await app.api("POST", "/admin/site/banners", { token: admin, form: bannerForm({ link: "https://example.com/offer" }) });
  const [a, b] = second.body.data;
  assert.equal(a.title, "Welcome bonus");
  assert.match(a.image, /^uploads\/banners\/\d+_banner\.png$/);
  assert.ok(fs.existsSync(path.join(app.root, "public", a.image)), "stored on this server (no S3 in tests)");
  assert.deepEqual((await shown()).map((x) => x.link), ["/deposit", "https://example.com/offer"]);

  // Reorder and hide the first: the site shows only the second.
  const saved = await app.api("PUT", "/admin/site/banners", { token: admin, body: { items: [{ id: b.id, title: "Offer", link: b.link }, { id: a.id, title: a.title, link: a.link, active: false }] } });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.data.map((x) => [x.id, x.active]), [[b.id, true], [a.id, false]]);
  assert.deepEqual((await shown()).map((x) => [x.id, x.title]), [[b.id, "Offer"]]);
  assert.equal((await app.api("PUT", "/admin/site/banners", { token: admin, body: { items: [{ id: b.id, link: "ftp://x" }] } })).status, 400);

  // The admin page lists all of them, hidden ones too.
  assert.equal((await app.api("GET", "/admin/site", { token: admin })).body.data.banners.length, 2);

  // Deleting removes it and its image.
  const removed = await app.api("DELETE", `/admin/site/banners/${a.id}`, { token: admin });
  assert.equal(removed.status, 200);
  assert.equal((await app.api("DELETE", `/admin/site/banners/${a.id}`, { token: admin })).status, 404);
  assert.deepEqual((await app.api("GET", "/admin/site", { token: admin })).body.data.banners.map((x) => x.id), [b.id]);
  assert.equal((await app.api("DELETE", `/admin/site/banners/${b.id}`, { token: admin })).status, 200);
  assert.deepEqual(await shown(), []);
  for (const image of [a.image, b.image]) assert.equal(fs.existsSync(path.join(app.root, "public", image)), false, "image deleted");
});
