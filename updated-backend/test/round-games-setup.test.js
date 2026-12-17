// A new client's database, seeded the way an install seeds it (scripts/seed.js sets only): every
// round game in the lobby must open rounds by itself, take a bet, settle it and pay the winner.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

const src = (relative) => require(path.join(ROOT, "src", relative));
const seed = (name) => require(path.join(ROOT, "scripts/seed-data", name));
const DOZEN = (from) => Array.from({ length: 12 }, (_, i) => from + i);

// Each game's bets cover every result, so exactly one of them has to win.
const GAMES = [
  ...["30sec", "1min", "3min", "5min"].flatMap((length) => [
    { name: `Win Go ${length}`, url: "/color", type: `wingo${length}`, folder: "win-go", bets: (room, t) => [14, 15].map((option) => ({ option, amount: 100, room, room_type: t })) },
    { name: `K3 ${length}`, url: "/k3lotre", type: `k3lotre${length}`, folder: "k3", bets: (room, t) => [17, 18].map((id) => ({ option: [id], select_format: [{ [id]: [] }], amount: 100, room, room_type: t })) },
    { name: `5D ${length}`, url: "/5d", type: `fiveD${length}`, folder: "five-d", bets: (room, t) => [{ option: [13, 14], amount: 200, room, type: t }] },
  ]),
  { name: "Car Roulette", url: "/car-roulette", folder: "car-roulette", bets: (room) => [1, 2, 3, 4, 5, 6, 7, 8].map((option) => ({ option, amount: 100, room })) },
  { name: "Zoo Roulette", url: "/zoo-roulette", folder: "zoo-roulette", bets: (room) => [10, 11].map((option) => ({ option, amount: 100, room })) },
  {
    name: "Number Roulette",
    url: "/roulette",
    folder: "number-roulette",
    bets: (room) => [{ betdetail: [{ straight_up: { option: [0], amount: 100, room } }, ...[1, 13, 25].map((from) => ({ dozens: { option: DOZEN(from), amount: 100, room } }))] }],
  },
];

let app;
let setup;
before(async () => {
  app = await startApp();
  for (const [model, rows] of [
    ["games/win-go/option.model", "win-go-options"],
    ["games/k3/option.model", "k3-options"],
    ["games/five-d/option.model", "five-d-options"],
    ["games/car-roulette/option.model", "car-roulette-options"],
  ]) await app.model(model).insertMany(seed(rows));
  setup = src("modules/games/shared/round-setup");
});
after(async () => {
  await app.stop();
  // The rounds' countdowns run for minutes.
  setImmediate(() => process.exit());
});

test("an empty database gets the games once, and an admin's changes stay", async () => {
  const Game = app.model("game.model");
  assert.equal(await Game.countDocuments(), 0);
  assert.deepEqual(await setup.ensureRoundGames(), { games: 15, options: 13 });
  await Game.updateOne({ game_slug: "car_roulette" }, { $set: { game_status: false, "setting.min_betting_amount": 50 } });
  assert.deepEqual(await setup.ensureRoundGames(), { games: 0, options: 0 });
  const car = await Game.findOne({ game_slug: "car_roulette" }).lean();
  assert.equal(car.game_status, false);
  assert.equal(car.setting.min_betting_amount, 50);
  assert.equal(await Game.countDocuments(), 15);
  await Game.updateOne({ game_slug: "car_roulette" }, { $set: { game_status: true, "setting.min_betting_amount": 10 } });
});

test("every round game opens rounds, takes bets, settles and pays", async () => {
  await src("modules/games/shared/fair-display").syncFairOdds();
  await src("jobs/round-keeper.job").keepRoundsOpen();

  for (const game of GAMES) {
    const Room = app.model(`games/${game.folder}/room.model`);
    const Bet = app.model(`games/${game.folder}/betting.model`);
    const filter = game.type ? { room_type: game.type } : {};
    const round = await Room.findOne(filter).lean();
    assert.ok(round, `${game.name}: the keeper opened a round`);

    const { user, token } = await app.makeUser(10000);
    const shown = await app.api("GET", `${game.url}/room${game.type ? `?type=${game.type}` : ""}`, { token });
    assert.equal(shown.status, 200, `${game.name}: ${JSON.stringify(shown.body)}`);

    for (const body of game.bets(round.room_id, game.type)) {
      const r = await app.api("POST", `${game.url}/betting`, { token, body });
      assert.equal(r.status, 200, `${game.name} bet: ${JSON.stringify(r.body)}`);
    }
    const staked = 10000 - (await app.balance(user._id));
    assert.ok(staked >= 200, `${game.name}: the stakes were taken`);

    const past = Date.now() - 1000;
    await Room.updateOne({ _id: round._id }, { $set: { room_bet_close_time: past, ...(round.result_display_time != null ? { result_display_time: past } : {}) } });
    await src(`modules/games/${game.folder}/${game.folder}.service`).declareResults();

    const bets = await Bet.find({ room_id: round._id }).lean();
    const winners = bets.filter((bet) => bet.winning_amt > 0);
    assert.equal(winners.length, 1, `${game.name}: one of the bets wins`);
    const won = winners[0].winning_amt;
    assert.ok(Math.abs((await app.balance(user._id)) - (10000 - staked + won)) < 0.02, `${game.name}: the win of ${won} is paid`);

    // When the round ends the next one opens.
    await Room.updateOne({ _id: round._id }, { $set: { room_close_time: past } });
    const { rounds } = src(`modules/games/${game.folder}/${game.folder}.service`);
    const next = await rounds.currentRoom(game.type);
    assert.equal(next.room_id, round.room_id + 1, `${game.name}: the next round opens`);
    console.log(`${game.name}: staked ${staked}, won ${won}, next round ${next.room_id}`);
  }
});
