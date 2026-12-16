// The older round games (Win Go, Fortune Wheel, K3, 5D, Dragon Tiger,
// Andar Bahar, 7 Up Down, Car / Zoo / Number Roulette, Aviator): every bet
// returns exactly the game's rtp (93%) of what the player paid, worked out
// by enumerating every outcome; plus settlements against a real database.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

const { startApp, ROOT } = require("./helpers");

const src = (relative) => require(path.join(ROOT, "src", relative));
const seed = (name) => require(path.join(ROOT, "scripts/seed-data", name));
const RTP = 0.93;
const close = (actual, expected, message, eps = 1e-9) => assert.ok(Math.abs(actual - expected) < eps, `${message}: ${actual} vs ${expected}`);

test("Win Go and Fortune Wheel: every option returns exactly rtp", () => {
  const { wheelOdds } = src("modules/games/shared/fair-odds");
  const { NUMBERS } = src("modules/games/shared/color-wheel");
  const numbers = seed("win-go-options").filter((option) => NUMBERS.includes(option.id));
  assert.equal(numbers.length, 10);
  for (const withSizes of [true, false]) {
    const { table, scale } = wheelOdds(numbers, RTP, { withSizes });
    const ev = new Map();
    for (const number of numbers) for (const [id, times] of table(number)) ev.set(id, (ev.get(id) ?? 0) + times / 10);
    assert.equal(ev.size, withSizes ? 15 : 13);
    for (const [id, value] of ev) close(value, RTP, `option ${id}`);
    assert.ok(scale.size > 0);
  }
});

test("K3: every option (and every selection of it) returns exactly rtp", () => {
  const { OUTCOMES, betWins, describe, winChance } = src("modules/games/k3/k3.rules");
  const options = seed("k3-options");
  const ev = (option, selection) =>
    OUTCOMES.reduce((s, outcome) => s + (betWins(option, selection, describe(outcome)) ? RTP / winChance(option) : 0), 0) / OUTCOMES.length;
  const selections = {
    21: [[11], [33], [66]],
    22: [[11, 2], [44, 6], [66, 1]],
    23: [[111], [555]],
    25: [[1, 2, 3], [2, 4, 6]],
    27: [[1, 2], [3, 6]],
  };
  for (const option of options) {
    for (const selection of selections[option.id] ?? [[]]) close(ev(option, selection), RTP, `option ${option.id} ${selection}`);
  }
  // Sum 3 is 1 in 216; big (11-18) is 108 in 216.
  close(RTP / winChance(options.find((o) => o.id === 1)), RTP * 216, "sum 3");
  close(RTP / winChance(options.find((o) => o.id === 17)), RTP * 2, "big");
});

test("5D: every option returns exactly rtp over all 100,000 draws", () => {
  const { optionHit, sumOf, winChance } = src("modules/games/five-d/five-d.rules");
  const options = seed("five-d-options");
  const wins = new Array(options.length).fill(0);
  const digits = [0, 0, 0, 0, 0];
  for (let n = 0; n < 100000; n += 1) {
    let rest = n;
    for (let i = 4; i >= 0; i -= 1) {
      digits[i] = rest % 10;
      rest = Math.floor(rest / 10);
    }
    const total = sumOf(digits);
    options.forEach((option, i) => {
      if (optionHit(option, digits, total)) wins[i] += 1;
    });
  }
  options.forEach((option, i) => close((wins[i] / 100000) * (RTP / winChance(option)), RTP, `option ${option.id}`));
});

test("Card, dice, car and zoo games: chances are exact and add up", () => {
  const odds = src("modules/games/shared/fair-odds");
  // Dragon Tiger: every ordered pair of 52 cards.
  let tie = 0;
  let pairs = 0;
  for (let a = 0; a < 52; a += 1) {
    for (let b = 0; b < 52; b += 1) {
      if (a === b) continue;
      pairs += 1;
      if (a % 13 === b % 13) tie += 1;
    }
  }
  close(odds.DT_CHANCES[3], tie / pairs, "tie");
  close(odds.DT_CHANCES[1] + odds.DT_CHANCES[2] + odds.DT_CHANCES[3], 1, "dragon tiger");
  close(odds.DT_CHANCES[1], odds.DT_CHANCES[2], "dragon = tiger");

  // Andar Bahar: the first match falls somewhere among the 51 cards.
  const allPositions = Array.from({ length: 49 }, (_, i) => odds.firstMatchAt(i)).reduce((s, p) => s + p, 0);
  close(allPositions, 1, "first match positions");
  close(odds.AB_CHANCES[1] + odds.AB_CHANCES[2], 1, "andar bahar");
  // A Monte Carlo check of the closed form: 200k shuffles.
  let andar = 0;
  const runs = 200000;
  const deck = Array.from({ length: 51 }, (_, i) => i);
  for (let r = 0; r < runs; r += 1) {
    // three of the 51 cards match the joker; Andar holds the even positions
    let first = 51;
    for (let k = 0; k < 3; k += 1) {
      const j = k + Math.floor(Math.random() * (51 - k));
      [deck[k], deck[j]] = [deck[j], deck[k]];
    }
    for (let k = 0; k < 3; k += 1) first = Math.min(first, deck[k]);
    if (first % 2 === 0) andar += 1;
  }
  close(andar / runs, odds.AB_CHANCES[1], "andar monte carlo", 0.005);

  // 7 Up 7 Down: two dice.
  const sums = { 1: 0, 2: 0, 3: 0 };
  for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) sums[a + b < 7 ? 1 : a + b > 7 ? 2 : 3] += 1;
  for (const id of [1, 2, 3]) close(odds.SEVEN_CHANCES[id], sums[id] / 36, `7 up down ${id}`);

  // Car Roulette: chance 1 / multiplier, pays rtp x multiplier.
  close(Object.values(odds.CAR_MULTIPLIERS).reduce((s, m) => s + 1 / m, 0), 1, "car chances");
  for (const m of Object.values(odds.CAR_MULTIPLIERS)) close((1 / m) * RTP * m, RTP, `car ${m}x`);

  // Zoo Roulette: animals add up to 1, groups to their members.
  close([1, 2, 3, 4, 5, 6, 7, 8, 9].reduce((s, a) => s + odds.ZOO_CHANCES[a], 0), 1, "zoo");
  close(odds.ZOO_CHANCES[10] + odds.ZOO_CHANCES[11], 1, "zoo groups");

  // Number Roulette: a bet on k of 37 numbers.
  for (const k of [1, 2, 3, 4, 6, 12, 18]) close((k / 37) * odds.rouletteMultiplier(RTP, k), RTP, `roulette ${k}`);
});

test("drawWeighted follows the weights and honours a filter", () => {
  const { drawWeighted, DT_CHANCES } = src("modules/games/shared/fair-odds");
  const counts = { 1: 0, 2: 0, 3: 0 };
  const runs = 200000;
  for (let i = 0; i < runs; i += 1) counts[drawWeighted([1, 2, 3], (id) => DT_CHANCES[id])] += 1;
  for (const id of [1, 2, 3]) close(counts[id] / runs, DT_CHANCES[id], `drawn ${id}`, 0.005);
  for (let i = 0; i < 1000; i += 1) assert.equal(drawWeighted([1, 2, 3], () => 1, (id) => id === 2), 2);
});

test("Aviator crash points are fair: P(reach m) = rtp / m up to the 100x cap", () => {
  const { crashPoint } = src("modules/games/crash/crash.math");
  const runs = 400000;
  const points = Array.from({ length: runs }, () => Math.min(100, crashPoint(RTP)));
  for (const m of [1.01, 1.5, 2, 5, 10, 50]) {
    const reached = points.filter((p) => p >= m).length / runs;
    close(reached, RTP / m, `reach ${m}x`, 0.006);
  }
  assert.ok(points.some((p) => p === 1), "a flight can crash at 1.00x");
  assert.ok(points.every((p) => p >= 1 && p <= 100));
});

test("settlements pay paidIn x rtp / chance; the start-up sync shows fair odds", async (t) => {
  const app = await startApp();
  t.after(() => app.stop());
  const model = app.model;
  const odds = src("modules/games/shared/fair-odds");

  await model("playcard.model").insertMany(seed("playcards"));
  await model("games/car-roulette/option.model").insertMany(seed("car-roulette-options"));
  await model("games/k3/option.model").insertMany(seed("k3-options"));
  await model("games/zoo-roulette/option.model").insertMany(
    ["pegeon", "parrot", "eagle", "peacock", "monkey", "rabbit", "tiger", "panda", "shark", "beast", "bird"].map((name, i) => ({
      id: i + 1,
      option_name: name,
      option_value: name,
      times: 8,
    })),
  );

  await src("modules/games/shared/fair-display").syncFairOdds();
  const timesOf = async (path, id) => (await model(path).findOne({ id })).times;
  assert.equal(await timesOf("games/car-roulette/option.model", 5), 18.6);
  assert.equal(await timesOf("games/car-roulette/option.model", 3), 4.65);
  assert.equal(await timesOf("games/k3/option.model", 1), 200.88);
  assert.equal(await timesOf("games/zoo-roulette/option.model", 9), 23.25);
  assert.equal(await timesOf("games/zoo-roulette/option.model", 1), 7.75);

  // Dragon Tiger: an admin-picked tie; bets of 98 + 2 fee.
  const { user } = await app.makeUser(0);
  const now = Date.now();
  const Room = model("games/dragon-tiger/room.model");
  const room = await Room.create({ room_id: 1, room_start_time: now - 30000, room_close_time: now + 5000, room_bet_close_time: now - 1000 });
  const Bet = model("games/dragon-tiger/betting.model");
  await Bet.create([
    { room_id: room._id, user_id: user._id, choose_option_id: 3, bet_amount: 98, platform_service_amt: 2 },
    { room_id: room._id, user_id: user._id, choose_option_id: 1, bet_amount: 98, platform_service_amt: 2 },
  ]);
  await model("games/dragon-tiger/custom-winner.model").create({ room_id: room._id, option: 3 });
  await src("modules/games/dragon-tiger/dragon-tiger.service").declareResults();
  const settled = await Room.findById(room._id);
  assert.equal(settled.winner_option, 3);
  assert.equal(settled.winner_cards[0].rank, settled.winner_cards[1].rank);
  const tieWin = Math.round(100 * (RTP / odds.DT_CHANCES[3]) * 100) / 100;
  assert.equal((await Bet.findOne({ choose_option_id: 3 })).winning_amt, tieWin);
  assert.equal((await Bet.findOne({ choose_option_id: 1 })).winning_amt, 0);
  assert.equal(await app.balance(user._id), tieWin);

  // Car Roulette: a fair draw; whichever car wins pays rtp x its multiplier.
  const CarRoom = model("games/car-roulette/room.model");
  const carRoom = await CarRoom.create({ room_id: 1, room_start_time: now - 30000, room_close_time: now + 5000, room_bet_close_time: now - 2000, result_display_time: now - 1000 });
  const CarBet = model("games/car-roulette/betting.model");
  const { user: carPlayer } = await app.makeUser(0);
  await CarBet.create([1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ room_id: carRoom._id, user_id: carPlayer._id, choose_option_id: id, bet_amount: 49, platform_service_amt: 1 })));
  await src("modules/games/car-roulette/car-roulette.service").declareResults();
  const carWinner = (await CarRoom.findById(carRoom._id)).winner_option;
  assert.ok(odds.CAR_MULTIPLIERS[carWinner]);
  assert.equal(await app.balance(carPlayer._id), Math.round(50 * RTP * odds.CAR_MULTIPLIERS[carWinner] * 100) / 100);
});
