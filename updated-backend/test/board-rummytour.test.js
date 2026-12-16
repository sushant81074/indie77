// Pool & Deals Rummy: deal after deal for an entry pool. Pool 101 / 201
// (points add up; reach the target and you're out; the last player wins),
// Deals (chips pass to each deal's winner; the most chips after the last
// deal wins; level players share); drops and wrong declarations at the
// format's costs; a correct declaration ending the deal; leaving mid-deal;
// the next deal dealt by the server; the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let engine;
let Match;

before(async () => {
  app = await startApp();
  engine = require(path.join(ROOT, "src/modules/games/board/rummytour.engine"));
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const api = (method, url, token, body) => app.api(method, url, { token, body });
const lobby = async (token) => (await api("GET", "/board/rummytour/lobby", token)).body.data;
const step = (token, id, s, body = {}) => api("POST", `/board/rummytour/match/${id}/${s}`, token, body);

/** A table played by `n` players, started (the wait cut short for six-seat tables). */
const table = async (name, n = 2, balance = 1000) => {
  const users = [];
  for (let i = 0; i < n; i += 1) users.push(await app.makeUser(balance));
  const t = (await lobby(users[0].token)).tables.find((x) => x.name === name);
  let id;
  for (const u of users) {
    const res = await api("POST", "/board/rummytour/join", u.token, { table: t.id });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    id = res.body.data.id;
  }
  let m = await Match.findById(id).lean();
  if (m.status === "waiting") {
    await Match.updateOne({ _id: id }, { $set: { wait_until: new Date(Date.now() - 1) } });
    await engine.sweep();
  }
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  m = await Match.findById(id).lean();
  assert.equal(m.status, "playing");
  return { id, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
/** Ends the pause between deals (the server deals the next). */
const nextDeal = async (id) => {
  await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
  return Match.findById(id).lean();
};
/** A declarable hand: three pure sequences and a four-card one, plus a spare card. */
const WINNING = ["AS", "2S", "3S", "4H", "5H", "6H", "7D", "8D", "9D", "TC", "JC", "QC", "KC", "2D"];

describe("Pool & Deals Rummy", () => {
  test("the lobby: pool 101 / 201 and deals tables with their formats", async () => {
    const { token } = await app.makeUser(100);
    const data = await lobby(token);
    assert.equal(data.tables.length, 5);
    const p = data.tables.find((t) => t.name === "Pool 201 · Six 100");
    assert.equal(p.target, 201);
    assert.equal(data.tables.find((t) => t.name === "Deals ×3 · Six 50").deals_total, 3);
  });

  test("Pool 101: drops add 20 a deal; at 101 a player is out and the other wins the pool", async () => {
    const { id, users } = await table("Pool 101 · Duel 20");
    let m = await Match.findById(id).lean();
    // The same player drops every deal (first drop: 20).
    const loserSeat = m.turn;
    for (let deal = 1; deal <= 6; deal += 1) {
      m = await Match.findById(id).lean();
      if (m.status !== "playing") break;
      if (m.cs.phase === "between") m = await nextDeal(id);
      if (m.turn !== loserSeat) {
        // The other player discards so the turn comes round.
        const other = users[m.turn];
        await step(other.token, id, "draw", { from: "stock" });
        const hand = (await api("GET", `/board/rummytour/match/${id}`, other.token)).body.data.hand;
        await step(other.token, id, "discard", { card: hand[hand.length - 1] });
      }
      const res = await step(users[loserSeat].token, id, "drop");
      assert.equal(res.status, 200, JSON.stringify(res.body));
      m = await Match.findById(id).lean();
      if (m.status === "playing") {
        assert.equal(m.cs.scores[loserSeat], deal * 20);
        assert.equal(m.cs.scores[1 - loserSeat], 0);
      }
    }
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    assert.equal(m.cs.scores[loserSeat], 120);
    assert.equal(m.players[loserSeat].busted, true);
    assert.equal(m.players[1 - loserSeat].rank, 1);
    assert.equal(m.players[1 - loserSeat].payout, 36);
    assert.equal(await app.balance(users[1 - loserSeat].user._id), 1000 - 20 + 36);
    assert.equal(await app.balance(users[loserSeat].user._id), 980);
  });

  test("a correct declaration ends the deal (the other scored on their hand); a wrong one costs 80", async () => {
    const { id, users } = await table("Pool 201 · Six 100", 2);
    let m = await Match.findById(id).lean();
    const seat = m.turn;
    const cs = { ...m.cs, hands: m.cs.hands.map((h, i) => (i === seat ? WINNING : h)), phase: "discard", cut: "KH" };
    await Match.updateOne({ _id: id }, { $set: { cs } });
    let res = await step(users[seat].token, id, "declare", { card: "2D" });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    m = await Match.findById(id).lean();
    assert.equal(m.cs.phase, "between");
    const last = m.cs.results.at(-1);
    assert.equal(last.winner, seat);
    assert.equal(last.points[seat], 0);
    assert.ok(last.points[1 - seat] > 0 && last.points[1 - seat] <= 80);
    assert.equal(m.cs.scores[1 - seat], last.points[1 - seat]);
    const view = (await api("GET", `/board/rummytour/match/${id}`, users[0].token)).body.data;
    assert.equal(view.last_deal.winner, seat);
    assert.ok(view.last_deal.shown[1 - seat].hand.length === 13, "the hands are shown after the deal");
    // Next deal: a wrong declaration (a hand that can't be grouped) costs 80 and, heads-up, gives the deal away.
    m = await nextDeal(id);
    assert.equal(m.cs.deal_no, 2);
    const s2 = m.turn;
    const junk = ["2S", "5H", "9D", "KC", "3C", "7S", "JH", "4D", "8C", "QS", "6H", "TD", "AC", "9S"];
    await Match.updateOne({ _id: id }, { $set: { cs: { ...m.cs, hands: m.cs.hands.map((h, i) => (i === s2 ? junk : h)), phase: "discard", cut: "KH" } } });
    const before = (await Match.findById(id).lean()).cs.scores[s2];
    res = await step(users[s2].token, id, "declare", { card: "9S" });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    m = await Match.findById(id).lean();
    assert.equal(m.cs.scores[s2], before + 80);
    assert.equal(m.cs.results.at(-1).winner, 1 - s2);
  });

  test("Pool 201 drops cost 25 before drawing and 50 after", async () => {
    const { id, users } = await table("Pool 201 · Six 100", 3);
    let m = await Match.findById(id).lean();
    const a = m.turn;
    await step(users[a].token, id, "drop");
    m = await Match.findById(id).lean();
    assert.equal(m.cs.penalty[a], 25);
    const b = m.turn;
    await step(users[b].token, id, "draw", { from: "stock" });
    const hand = (await api("GET", `/board/rummytour/match/${id}`, users[b].token)).body.data.hand;
    await step(users[b].token, id, "discard", { card: hand[0] });
    m = await Match.findById(id).lean();
    const c = m.turn;
    await step(users[c].token, id, "draw", { from: "stock" });
    const hc = (await api("GET", `/board/rummytour/match/${id}`, users[c].token)).body.data.hand;
    await step(users[c].token, id, "discard", { card: hc[0] });
    // Back to b, who has drawn this deal: a drop now is a middle drop.
    m = await Match.findById(id).lean();
    assert.equal(m.turn, b);
    await step(users[b].token, id, "drop");
    m = await Match.findById(id).lean();
    // Two of three dropped: the third wins the deal.
    assert.equal(m.cs.phase, "between");
    assert.equal(m.cs.results.at(-1).winner, c);
    assert.deepEqual([m.cs.scores[a], m.cs.scores[b], m.cs.scores[c]], [25, 50, 0]);
    await Match.updateOne({ _id: id }, { $set: { status: "cancelled" } });
  });

  test("Deals: chips pass to each deal's winner; after the last deal the most chips wins", async () => {
    const { id, users } = await table("Deals ×2 · Duel 20");
    let m = await Match.findById(id).lean();
    assert.deepEqual(m.cs.chips, [160, 160]);
    const dropper = m.turn;
    await step(users[dropper].token, id, "drop");
    m = await Match.findById(id).lean();
    assert.deepEqual([m.cs.chips[dropper], m.cs.chips[1 - dropper]], [140, 180]);
    m = await nextDeal(id);
    const next = m.turn;
    await step(users[next].token, id, "drop");
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    const chips = m.cs.chips;
    const winner = chips[0] > chips[1] ? 0 : chips[1] > chips[0] ? 1 : -1;
    if (winner >= 0) assert.equal(m.players[winner].payout, 36);
    else assert.deepEqual(m.players.map((p) => p.payout), [18, 18], "level players share");
    let total = 0;
    for (const u of users) total += await app.balance(u.user._id);
    assert.equal(r2(total + m.fee), 2000);
  });

  test("leaving mid-deal: out of the game and the deal; the others play on; places and the money add up", async () => {
    const { id, users } = await table("Pool 101 · Six 50", 3);
    let m = await Match.findById(id).lean();
    const leaver = (m.turn + 1) % 3;
    const res = await api("POST", `/board/rummytour/match/${id}/leave`, users[leaver].token);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    m = await Match.findById(id).lean();
    assert.equal(m.players[leaver].state, "left");
    assert.equal(m.cs.out[leaver], "left");
    assert.equal(m.status, "playing");
    // The two left drop in turn until one is out.
    for (let guard = 0; guard < 40; guard += 1) {
      m = await Match.findById(id).lean();
      if (m.status !== "playing") break;
      if (m.cs.phase === "between") {
        await nextDeal(id);
        continue;
      }
      await step(users[m.turn].token, id, "drop");
    }
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    assert.equal(m.players[leaver].rank, 3);
    const winner = m.players.find((p) => p.rank === 1);
    assert.equal(winner.payout, 135);
    let total = 0;
    for (const u of users) total += await app.balance(u.user._id);
    assert.equal(r2(total + m.fee), 3000);
  });
});
