// Bet voiding and the statement: every stake and win carries its game and
// bet; a void puts the wallet back exactly as if the bet never happened
// (lost, won, still open, part paid from bonus), only once, and nothing more
// is paid on a voided bet afterwards.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let games;
let admin;
before(async () => {
  app = await startApp();
  games = require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES;
  admin = await app.makeAdmin();
});
after(async () => app.stop());

const round2 = (n) => Math.round(n * 100) / 100;
const wallets = async (userId) => {
  const u = await app.model("user.model").findById(userId).lean();
  return { main: round2(u.wallet_balance), bonus: round2(u.bonus_wallet_balance ?? 0) };
};

/** One Striker play with the draw fixed (tenths 1..1000): 1-50 wins on 100, loses on 900. */
const striker = async (token, tenths, amount = 100) => {
  const real = games.striker.draw;
  games.striker.draw = () => ({ tenths, number: tenths / 10 });
  try {
    const r = await app.api("POST", "/arcade/striker/play", { token, body: { amount, from: 1, to: 50 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body.data;
  } finally {
    games.striker.draw = real;
  }
};
const refOf = (id) => `ArcadePlay:${id}`;
const voidIt = (bet, reason = "Game malfunction", userId) => app.api("POST", "/admin/bets/void", { token: admin, body: { bet, reason, userId } });

describe("the statement", () => {
  test("shows every bet entry with its game, debit and credit", async () => {
    const { user, token } = await app.makeUser(1000);
    const won = await striker(token, 100);
    const lost = await striker(token, 900);
    const r = await app.api("GET", "/user/statement?kind=bets", { token });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.total, 3, "two stakes and one win");
    const [win, stake2, stake1] = [r.body.rows[1], r.body.rows[0], r.body.rows[2]];
    assert.deepEqual(
      r.body.rows.map((row) => [row.label, row.game_name, row.debit, row.credit, row.bet]),
      [
        ["Bet", "Striker", 100, 0, refOf(lost._id)],
        ["Win", "Striker", 0, won.payout, refOf(won._id)],
        ["Bet", "Striker", 100, 0, refOf(won._id)],
      ],
    );
    assert.ok(win && stake1 && stake2);
    assert.equal(r.body.totals.debit, 200);
    assert.equal(r.body.totals.credit, won.payout);
    // Every game can be picked; the ones this player has played are marked.
    const { GAMES } = require("../src/modules/games/shared/game-switch");
    const listed = new Set(r.body.games.map((g) => g.key));
    assert.deepEqual(GAMES.map((g) => g.key).filter((key) => !listed.has(key)), []);
    assert.deepEqual(r.body.games.filter((g) => g.played), [{ key: "striker", name: "Striker", played: true }]);
    assert.equal(r.body.rows[0].balance_after, (await wallets(user._id)).main);
  });
});

describe("voiding a bet", () => {
  test("a lost bet: the stake comes back, once, and the statement says so", async () => {
    const { user, token } = await app.makeUser(1000);
    const lost = await striker(token, 900);
    assert.deepEqual(await wallets(user._id), { main: 900, bonus: 0 });

    const preview = await app.api("GET", `/admin/bets/void-preview?bet=${refOf(lost._id)}`, { token: admin });
    assert.deepEqual(preview.body.data.adjustment, { main: 100, bonus: 0 });
    assert.equal(preview.body.data.game_name, "Striker");

    const r = await voidIt(refOf(lost._id), "Wrong odds shown", String(user._id));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.match(r.body.message, /₹100.00 returned/);
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 });
    assert.equal((await voidIt(refOf(lost._id))).status, 409, "only once");
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 });

    const s = await app.api("GET", "/user/statement?kind=all", { token });
    assert.equal(s.body.rows[0].label, "Bet voided");
    assert.equal(s.body.rows[0].credit, 100);
    assert.match(s.body.rows[0].note, /Wrong odds shown/);
    assert.ok(s.body.rows.every((row) => row.voided?.reason === "Wrong odds shown"), "both rows of the bet are marked voided");
    const voids = await app.api("GET", "/user/statement?kind=voids", { token });
    assert.equal(voids.body.total, 1);

    // Plain sentences with the bet's reference id, and Debit/Credit as the type.
    const id = String(lost._id);
    assert.equal(s.body.rows[0].direction, "Credit");
    assert.equal(s.body.rows[0].description, `₹100.00 credited for voiding Striker game bet with reference id ${id}`);
    assert.equal(s.body.rows[1].direction, "Debit");
    assert.equal(s.body.rows[1].description, `₹100.00 debited for Striker game bet with reference id ${id}`);
    const byRef = await app.api("GET", `/user/statement?ref=${id}`, { token });
    assert.equal(byRef.body.total, 2, "the stake and its void");

    // The admin's all-bets list finds it by reference id and by status.
    const found = await app.api("GET", `/admin/bets?ref=${id}`, { token: admin });
    assert.equal(found.status, 200, JSON.stringify(found.body));
    assert.equal(found.body.rows.length, 1);
    assert.equal(found.body.rows[0].result, "voided");
    assert.equal(found.body.rows[0].player.mobile, user.mobile);
    assert.equal(found.body.rows[0].voided.reason, "Wrong odds shown");
    const voidedOnly = await app.api("GET", `/admin/bets?status=voided&player=${user.mobile}`, { token: admin });
    assert.deepEqual(voidedOnly.body.rows.map((r) => r.reference), [id]);
    const activeOnly = await app.api("GET", `/admin/bets?status=active&player=${user.mobile}`, { token: admin });
    assert.equal(activeOnly.body.rows.length, 0);
  });

  test("a won bet: the win above the stake is taken back; refused if the player no longer has it", async () => {
    const { user, token } = await app.makeUser(1000);
    const won = await striker(token, 100);
    const after = round2(900 + won.payout);
    assert.equal((await wallets(user._id)).main, after);
    // Spent it: the void can't take the win back and changes nothing.
    await app.model("user.model").updateOne({ _id: user._id }, { $set: { wallet_balance: 10 } });
    const refused = await voidIt(refOf(won._id));
    assert.equal(refused.status, 409);
    assert.match(refused.body.message, /adjust their balance first/);
    assert.equal((await wallets(user._id)).main, 10);
    assert.equal(await app.model("bet-void.model").countDocuments({ bet: refOf(won._id) }), 0);

    await app.model("user.model").updateOne({ _id: user._id }, { $set: { wallet_balance: after } });
    const r = await voidIt(refOf(won._id));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal((await wallets(user._id)).main, 1000, "as if never placed");
  });

  test("an open game: the stake comes back and the game can never pay it after", async () => {
    const { user, token } = await app.makeUser(1000);
    let r = await app.api("POST", "/arcade/turbomines/start", { token, body: { amount: 100, mines: 3 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const playId = r.body.data._id;
    const row = await app.model("games/arcade/play.model").findById(playId).lean();
    const safe = Array.from({ length: 25 }, (_, i) => i).filter((i) => !row.state.layout.includes(i));
    r = await app.api("POST", "/arcade/turbomines/act", { token, body: { step: 0, tiles: safe.slice(0, 3) } });
    assert.equal(r.status, 200);

    const v = await voidIt(refOf(playId), "Player reported a stuck board");
    assert.equal(v.status, 200, JSON.stringify(v.body));
    assert.equal(v.body.data.was_open, true);
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 });
    r = await app.api("POST", "/arcade/turbomines/collect", { token });
    assert.equal(r.status, 400, "nothing left to collect");
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 });

    // Even a payout already on its way is refused by the wallet.
    const wallet = require(path.join(ROOT, "src/services/wallet.service"));
    const late = await wallet.credit(user._id, 500, "winning_amount", true, { game: "turbomines", bet: refOf(playId) });
    assert.equal(late.skipped, true);
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 });
  });

  test("a stake partly paid from the bonus wallet goes back to both wallets", async () => {
    const { user, token } = await app.makeUser(95);
    await app.model("user.model").updateOne({ _id: user._id }, { $set: { bonus_wallet_balance: 50 } });
    const lost = await striker(token, 900, 100); // 95 main + 5 bonus
    assert.deepEqual(await wallets(user._id), { main: 0, bonus: 45 });
    const r = await voidIt(refOf(lost._id));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.data.adjustment, { main: 95, bonus: 5 });
    assert.deepEqual(await wallets(user._id), { main: 95, bonus: 50 });
  });

  test("a table bet voided while its round is open is never settled or paid", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    const Round = () => app.model("games/table/round.model");
    const latest = () => Round().findOne({ game: "dragontiger" }).sort({ round_no: -1 }).lean();
    const step = async () => {
      engine.refresh("dragontiger");
      await engine.tick();
      await engine.tick();
    };
    let round = await latest();
    for (let i = 0; i < 4 && round?.status !== "betting"; i += 1) {
      if (round) await Round().updateOne({ _id: round._id }, { $set: { next_at: new Date(Date.now() - 10), betting_ends_at: new Date(Date.now() - 10) } });
      await step();
      round = await latest();
    }
    assert.equal(round.status, "betting");

    const { user, token } = await app.makeUser(1000);
    // Bets on both sides: one of them would win.
    for (const key of ["dragon", "tiger"]) assert.equal((await app.api("POST", "/tables/dragontiger/bet", { token, body: { key, amount: 100 } })).status, 200);
    const bets = await app.model("games/table/bet.model").find({ user: user._id }).lean();
    for (const bet of bets) assert.equal((await voidIt(`TableBet:${bet._id}`, "Dealer error")).status, 200);
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 });

    await Round().updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
    await step();
    await step();
    assert.equal((await Round().findById(round._id).lean()).status, "settled");
    assert.deepEqual(await wallets(user._id), { main: 1000, bonus: 0 }, "the settled round paid nothing on voided bets");
    const statuses = (await app.model("games/table/bet.model").find({ user: user._id }).lean()).map((b) => b.status);
    assert.deepEqual(statuses, ["refunded", "refunded"]);
  });

  test("only admins void, with a reason, and never another player's bet by mistake", async () => {
    const { token } = await app.makeUser(1000);
    const other = await app.makeUser(1000);
    const lost = await striker(token, 900);
    const ref = refOf(lost._id);
    assert.equal((await app.api("POST", "/admin/bets/void", { token, body: { bet: ref, reason: "mine now" } })).status, 403);
    assert.equal((await voidIt(ref, "")).status, 400);
    assert.equal((await voidIt("Nope:123")).status, 404);
    assert.equal((await voidIt(ref, "Valid reason", String(other.user._id))).status, 400, "userId guard");
    const statement = await app.api("GET", `/admin/players/${other.user._id}/statement`, { token: admin });
    assert.equal(statement.status, 200);
    assert.equal(statement.body.total, 0);
  });
});

describe("voiding with forfeit (take stake and winnings)", () => {
  const forfeit = (bet, userId) => app.api("POST", "/admin/bets/void", { token: admin, body: { bet, reason: "Bonus abuse", userId, mode: "forfeit" } });

  test("a won bet: everything it paid is taken back and the stake stays lost", async () => {
    const { user, token } = await app.makeUser(1000);
    const won = await striker(token, 100);
    const paid = round2(won.payout);
    assert.ok(paid > 100);
    assert.deepEqual(await wallets(user._id), { main: round2(900 + paid), bonus: 0 });

    const preview = await app.api("GET", `/admin/bets/void-preview?bet=${refOf(won._id)}`, { token: admin });
    assert.deepEqual(preview.body.data.modes.forfeit, { main: -paid, bonus: 0 });
    assert.deepEqual(preview.body.data.modes.refund, { main: round2(100 - paid), bonus: 0 });

    const r = await forfeit(refOf(won._id), String(user._id));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.match(r.body.message, /taken back \(stake and winnings\)/);
    assert.deepEqual(await wallets(user._id), { main: 900, bonus: 0 }, "the stake of 100 stays lost");

    const s = await app.api("GET", `/user/statement?kind=voids`, { token });
    assert.equal(s.body.rows.length, 1);
    assert.equal(s.body.rows[0].direction, "Debit");
    assert.equal(s.body.rows[0].debit, paid);
    assert.match(s.body.rows[0].description, /debited for voiding Striker game bet with reference id [0-9a-f]{24} \(stake and winnings forfeited\)$/);
    assert.equal(s.body.rows[0].voided.mode, "forfeit");

    const again = await voidIt(refOf(won._id));
    assert.equal(again.status, 409);
  });

  test("a lost bet: nothing moves, the bet is marked voided", async () => {
    const { user, token } = await app.makeUser(1000);
    const lost = await striker(token, 900);
    const r = await forfeit(refOf(lost._id), String(user._id));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.data.adjustment, { main: 0, bonus: 0 });
    assert.deepEqual(await wallets(user._id), { main: 900, bonus: 0 });
    const bets = await app.api("GET", `/admin/bets?ref=${lost._id}`, { token: admin });
    assert.equal(bets.body.rows[0].result, "voided");
    assert.equal(bets.body.rows[0].voided.mode, "forfeit");
  });

  test("refused when the player no longer has what the bet paid", async () => {
    const { user, token } = await app.makeUser(100);
    const won = await striker(token, 100);
    await app.model("user.model").updateOne({ _id: user._id }, { wallet_balance: 50 });
    const r = await forfeit(refOf(won._id), String(user._id));
    assert.equal(r.status, 409);
    assert.match(r.body.message, /was paid ₹/);
    assert.deepEqual(await wallets(user._id), { main: 50, bonus: 0 });
  });

  test("an unknown mode is refused", async () => {
    const { user, token } = await app.makeUser(1000);
    const lost = await striker(token, 900);
    const r = await app.api("POST", "/admin/bets/void", { token: admin, body: { bet: refOf(lost._id), reason: "x y z", userId: String(user._id), mode: "double" } });
    assert.equal(r.status, 400);
  });
});
