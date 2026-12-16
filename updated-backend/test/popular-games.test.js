// The lobby's "Most popular" row: games are ranked by how often signed-in
// players open them; the count lives in the cache, not the database.
const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

const visit = (token, game) => app.api("POST", "/popular-games/visit", { token, body: { game } });

describe("popular games", () => {
  test("starts empty and is public", async () => {
    const r = await app.api("GET", "/popular-games", { plain: true });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.data, []);
  });

  test("opening games ranks them, most opened first", async () => {
    const a = await app.makeUser();
    const b = await app.makeUser();
    const c = await app.makeUser();
    for (const player of [a, b, c]) assert.equal((await visit(player.token, "aviator")).status, 200);
    for (const player of [a, b]) await visit(player.token, "mines");
    await visit(a.token, "plinko");
    const r = await app.api("GET", "/popular-games", { plain: true });
    assert.deepEqual(r.body.data, [
      { game: "aviator", visits: 3 },
      { game: "mines", visits: 2 },
      { game: "plinko", visits: 1 },
    ]);
    assert.equal((await app.api("GET", "/popular-games?count=2", { plain: true })).body.data.length, 2);
  });

  test("reopening a game straight away is the same visit", async () => {
    const player = await app.makeUser();
    await visit(player.token, "k3");
    await visit(player.token, "k3");
    const row = (await app.api("GET", "/popular-games", { plain: true })).body.data.find((g) => g.game === "k3");
    assert.equal(row.visits, 1);
  });

  test("only signed-in players count, and only for real games", async () => {
    assert.equal((await app.api("POST", "/popular-games/visit", { body: { game: "aviator" } })).status, 401);
    const player = await app.makeUser();
    assert.equal((await visit(player.token, "no-such-game")).status, 404);
    assert.equal((await visit(player.token, "")).status, 404);
    const games = (await app.api("GET", "/popular-games", { plain: true })).body.data.map((g) => g.game);
    assert.ok(!games.includes("no-such-game"));
  });
});
