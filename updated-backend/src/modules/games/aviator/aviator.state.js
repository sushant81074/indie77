const { broadcast } = require("../../../core/realtime");
const { getKey, setKey } = require("../../../core/redis");
const AviatorBet = require("../../../models/games/aviator/bet.model");
const AviatorDemoBet = require("../../../models/games/aviator/demo-bet.model");
const AviatorFlyingTime = require("../../../models/games/aviator/flying-time.model");
const AviatorPlay = require("../../../models/games/aviator/play.model");
const AviatorRound = require("../../../models/games/aviator/total-bets.model");
const { randomDisplayName } = require("../../../services/showcase.service");
const { configOf } = require("../../../services/game-config.service");
const { crashPoint } = require("../crash/crash.math");
const wallet = require("../../../services/wallet.service");
const { betRef } = require("../../../services/bets.service");

// Live round state shared through Redis (key names kept for compatibility
// with running deployments and admin tools).
const KEYS = {
  multiplier: "startSequense_LOGO_demo",
  flewAway: "flewAwayCheck_LOGO_demo",
  cashoutAllowed: "isCashoutallow_LOGO_demo",
  stage: "stage_LOGO_demo",
  endRange: "endRange_LOGO_demo",
  gameId: "currentGameId_LOGO_demo",
  // Crash point an admin set (cleared after its flight), and the round it is for.
  manualTarget: "manualEndRange_LOGO_demo",
  manualFor: "manualEndRangeFor_LOGO_demo",
};

const WAITING_SECONDS = 5;
// A target at or below 1x would crash before anyone could cash out.
const MIN_CRASH = 1.2;
const NEXT_ROUND_DELAY_MS = 5000;
// The flight climbs to about 117x in 120s, so fair crash points are capped
// at 100x and a flight may last up to 130s: every crash point is reached.
const MAX_FLIGHT_MS = 130000;
const MAX_FAIR_CRASH = 100;

const asBool = (value) => value === true || value === "true";
const round2 = (value) => Math.round(value * 100) / 100;

const readState = async () => ({
  multiplier: Number(await getKey(KEYS.multiplier)) || 1,
  flewAway: asBool(await getKey(KEYS.flewAway)),
  cashoutAllowed: asBool(await getKey(KEYS.cashoutAllowed)),
  stage: await getKey(KEYS.stage),
  endRange: Number(await getKey(KEYS.endRange)),
  gameId: await getKey(KEYS.gameId),
});

/** A round as players may see it: never its crash point (gameFlyRange) before the crash. */
const publicGame = (game) => {
  if (!game) return game;
  const plain =
    typeof game.toObject === "function" ? game.toObject() : { ...game };
  delete plain.gameFlyRange;
  return plain;
};

/** The current round for a newly connected viewer (or GET play-game). */
const currentGame = async () => {
  const game = await AviatorPlay.findOne();
  if (!game) return { status: false, message: "Game not found" };
  const waited = Math.floor((Date.now() - game.gameTime) / 1000);
  return {
    status: true,
    data: publicGame(game),
    remainingSeconds:
      game.gameStage === "waiting" ? WAITING_SECONDS - waited : "N/A",
  };
};

// After a crash: wait, then open the next round with a fair crash point.
const openNextRound = async () => {
  const game = await AviatorPlay.findOne();
  if (!game || game.gameStage !== "play") return;
  const gameId = Number(game.gameId) + 1;
  // A fair crash point: P(reaching m) = rtp / m, so cashing out anywhere returns exactly rtp.
  // ...unless the admin set one for this round in the gap after the last crash.
  const manual = Number(await getKey(KEYS.manualTarget));
  const keep = manual > 1 && Number(await getKey(KEYS.manualFor)) === gameId;
  const endRange = keep
    ? manual
    : Math.min(
        MAX_FAIR_CRASH,
        crashPoint((await configOf("fair-aviator")).rtp),
      );
  Object.assign(game, {
    gameId,
    gameTime: new Date(),
    gameStage: "waiting",
    gameFlyRange: endRange,
  });

  await setKey(KEYS.gameId, gameId);
  await setKey(KEYS.endRange, endRange);
  if (!keep) {
    await setKey(KEYS.manualTarget, "");
    await setKey(KEYS.manualFor, "");
  }
  await setKey(KEYS.flewAway, false);
  await setKey(KEYS.multiplier, 1);
  await setKey(KEYS.stage, "waiting");
  await game.save();
  await AviatorRound.create({ gameId });
  broadcast("aviator", "initialGame", { status: true, data: publicGame(game) });
};
// A new client's database has no round yet, and every other step only moves an
// existing round on: without this one Aviator never starts (11xbet, the
// ReddyAnna77 group and Saffron, until 16 Dec 2026).
let openingFirst = false;
const openFirstRound = async () => {
  if (openingFirst) return;
  openingFirst = true;
  try {
    if (await AviatorPlay.exists({})) return;
    const last = await AviatorRound.findOne().sort({ gameId: -1 }).select("gameId").lean();
    const gameId = (Number(last?.gameId) || 0) + 1;
    const endRange = Math.min(MAX_FAIR_CRASH, crashPoint((await configOf("fair-aviator")).rtp));
    await setKey(KEYS.gameId, gameId);
    await setKey(KEYS.endRange, endRange);
    await setKey(KEYS.manualTarget, "");
    await setKey(KEYS.manualFor, "");
    await setKey(KEYS.cashoutAllowed, false);
    await setKey(KEYS.flewAway, false);
    await setKey(KEYS.multiplier, 1);
    await setKey(KEYS.stage, "waiting");
    await AviatorRound.create({ gameId });
    // Last: from here on the game exists, and the next tick takes it over.
    const game = await AviatorPlay.create({ gameId, gameStage: "waiting", gameTime: new Date(), gameFlyRange: endRange });
    console.log(`Aviator: no round in the database, opened round ${gameId}.`);
    broadcast("aviator", "initialGame", { status: true, data: publicGame(game) });
  } finally {
    openingFirst = false;
  }
};

// The next round opens a few seconds after a crash. A failure (the database
// briefly unreachable, say) retries instead of leaving the game stuck.
let nextRoundPending = false;
const scheduleNextRound = () => {
  nextRoundPending = true;
  setTimeout(async () => {
    try {
      await openNextRound();
      nextRoundPending = false;
    } catch (error) {
      console.error("Aviator next round failed, retrying:", error.message);
      nextRoundPending = false;
      scheduleNextRound();
    }
  }, NEXT_ROUND_DELAY_MS).unref(); // the server, not this timer, keeps the process alive
};

let flying = false;
// When the flight last moved: the watchdog in cronTick restarts a flight
// whose loop stopped (an error, or a laptop asleep).
let lastTickAt = 0;
const STALL_MS = 10000;
const RETRY_MS = 1000;
// Each flight loop has an id; a restarted flight retires the older loop.
let flightId = 0;

/**
 * Auto cash-outs of the flight under way, lowest first. Bets are only taken
 * before take-off, so the list is complete once the plane is in the air.
 */
const loadAutos = async () =>
  AviatorBet.find({
    gameId: Number(await getKey(KEYS.gameId)),
    autoCashout: { $ne: null },
    cahsoutBeforeFlewAway: false,
    refunded: { $ne: true },
  })
    .sort({ autoCashout: 1 })
    .lean();

// Pays every auto cash-out the plane has reached (`reached`: the multiplier
// now, or the crash point when it flies away). Each bet is paid once, even
// against a manual cash-out at the same moment.
const payAutos = async (autos, reached) => {
  while (autos.length && autos[0].autoCashout <= reached) {
    const bet = autos.shift();
    const winning = round2(bet.bettingAmount * bet.autoCashout);
    const paid = await AviatorBet.findOneAndUpdate(
      { _id: bet._id, cahsoutBeforeFlewAway: false, refunded: { $ne: true } },
      { $set: { cahsoutBeforeFlewAway: true, multiplyNumber: bet.autoCashout, winingAmount: winning } },
      { new: true },
    );
    if (!paid) continue;
    await AviatorRound.updateOne(
      { gameId: bet.gameId },
      { $inc: { withoutWinnings: -1, totalWinningsAmount: winning, totalAmount: -winning } },
    );
    await wallet.credit(bet.userId, winning, "winning_amount", true, { game: "aviator", bet: betRef(AviatorBet, bet._id) });
  }
};

/**
 * The flight: the multiplier climbs (accelerating, with a little jitter)
 * and is broadcast as `gamePlay` until it reaches the round's end range or
 * the round is forced to end.
 */
const fly = async () => {
  if (flying || (await getKey(KEYS.stage)) !== "play") return;
  flying = true;

  const startedAt = Date.now();
  let previous = Number(await getKey(KEYS.multiplier)) || 1;
  let velocity = 0.1;
  let interval = 100;

  const mine = ++flightId;
  let autos = null;
  const tick = async () => {
    if (mine !== flightId) return; // a newer loop took over
    lastTickAt = Date.now();
    try {
      await step();
    } catch (error) {
      // Keep flying: try the same step again shortly.
      console.error("Aviator flight step failed, retrying:", error.message);
      setTimeout(tick, RETRY_MS).unref();
    }
  };

  const step = async () => {
    const elapsed = Date.now() - startedAt;
    if (elapsed > MAX_FLIGHT_MS) await setKey(KEYS.flewAway, true);

    let endRange = Number(await getKey(KEYS.endRange));
    // A fair crash point can be 1.00x: the plane leaves at once.
    if (!(endRange >= 1)) endRange = 1;
    const forced = asBool(await getKey(KEYS.flewAway));

    velocity += 0.0005 * (interval / 1000);
    const target =
      previous + velocity * (1 + Math.log10(elapsed / 1000 + 1.1) * 0.5);
    previous += 0.1 * (target - previous);
    const multiplier = round2(
      Math.max(1, previous + Math.random() * 0.02 - 0.01),
    );
    if (multiplier > 2) interval = Math.max(20, 100 - multiplier * 5);

    autos ??= await loadAutos();
    if (multiplier >= endRange || forced) {
      // A forced crash ends at what players last saw; otherwise exactly at
      // the target. Stored so the round's record matches the broadcast.
      const crashAt = forced
        ? Number(await getKey(KEYS.multiplier)) || multiplier
        : round2(endRange);
      // Auto cash-outs the plane passed between ticks are still paid.
      await payAutos(autos, crashAt);
      await setKey(KEYS.cashoutAllowed, false);
      await setKey(KEYS.stage, "waiting");
      flying = false;
      await setKey(KEYS.multiplier, crashAt);
      await AviatorRound.updateOne(
        { gameId: await getKey(KEYS.gameId) },
        { flyRange: crashAt },
      );
      broadcast("aviator", "gamePlay", {
        flewAwayCheck: true,
        currentFlyRange: crashAt,
      });
      scheduleNextRound();
      return;
    }

    await payAutos(autos, multiplier);
    await AviatorRound.updateOne(
      { gameId: await getKey(KEYS.gameId) },
      { flyRange: multiplier },
    );
    await setKey(KEYS.multiplier, multiplier);
    broadcast("aviator", "gamePlay", {
      flewAwayCheck: false,
      currentFlyRange: multiplier,
    });
    setTimeout(tick, interval);
  };
  lastTickAt = Date.now();
  setTimeout(tick, interval);
};

/**
 * The admin "flying time" window covering now, if any. Inside one, each
 * flight crashes at a random point within the window's multiplier range,
 * and cash-outs don't bring the crash forward.
 */
const activeWindow = async () => {
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const day = now.toLocaleDateString("en-US", { weekday: "long" });
  const windows = await AviatorFlyingTime.find({
    isActive: true,
    activeDays: day,
  });
  return (
    windows.find(
      (window) =>
        time >= window.timeRange.startTime && time <= window.timeRange.endTime,
    ) ?? null
  );
};

const windowTarget = ({ flyRange }) => {
  const min = Number(flyRange?.minMultiplier) || MIN_CRASH;
  const max = Math.max(min, Number(flyRange?.maxMultiplier) || min);
  return round2(min + Math.random() * (max - min));
};

// Every second: take off once a round has waited long enough, and keep the
// game moving: resume a flight whose loop stopped, or open the next round
// if a crash wasn't followed by one.
const cronTick = async () => {
  const game = await AviatorPlay.findOne();
  if (!game) return openFirstRound();
  if (game.gameStage === "play") {
    const stage = await getKey(KEYS.stage);
    if (stage === "play" && (!flying || Date.now() - lastTickAt > STALL_MS)) {
      console.error("Aviator flight had stalled; resuming it.");
      flying = false;
      fly();
    } else if (stage !== "play" && !nextRoundPending) {
      scheduleNextRound();
    }
    return;
  }
  if (flying || game.gameStage !== "waiting") return;
  if (Math.floor((Date.now() - game.gameTime) / 1000) <= WAITING_SECONDS)
    return;
  // Switched off by the admin: no take-off until it is back on.
  if ((await configOf("fair-aviator")).enabled === false) return;

  game.gameTime = new Date();
  game.gameStage = "play";
  await setKey(KEYS.cashoutAllowed, true);
  await setKey(KEYS.flewAway, false);
  await setKey(KEYS.multiplier, 1);
  await setKey(KEYS.stage, "play");
  const set = Number(await getKey(KEYS.manualTarget));
  const manual =
    set > 1 && Number(await getKey(KEYS.manualFor)) === Number(game.gameId)
      ? set
      : 0;
  const window = manual > 1 ? null : await activeWindow();
  if (manual > 1) await setKey(KEYS.endRange, manual);
  else if (window) await setKey(KEYS.endRange, windowTarget(window));
  await game.save();
  broadcast("aviator", "initialGame", { status: true, data: publicGame(game) });
  fly();
};

// On boot an interrupted flight can't resume: reset the round to waiting.
const resetOnBoot = async () => {
  const game = await AviatorPlay.findOne();
  if (!game) return;
  game.gameStage = "waiting";
  await game.save();
  await setKey(KEYS.stage, "waiting");
};

// ---- Showcase feed: simulated players shown as "live bets" ----------------

const randomBetAmount = () =>
  10 + Math.floor(Math.random() * ((10000 - 10) / 5 + 1)) * 5;

/**
 * Adds a simulated bet while the round is waiting, or a simulated cash-out
 * at `multiplier` while it flies, and broadcasts the round's list as
 * `betDataCollection`.
 */
const updateShowcase = async (stage, gameId, multiplier) => {
  if (!gameId || !stage)
    return broadcast("aviator", "betDataCollection", { status: false });
  if (stage === "waiting") {
    const name = randomDisplayName();
    const doc =
      (await AviatorDemoBet.findOne({ gameId })) ??
      new AviatorDemoBet({ gameId, demoDataArr: [] });
    if (!doc.demoDataArr.some((entry) => entry.name === name))
      doc.demoDataArr.push({ name, betAmount: randomBetAmount() });
    doc.markModified("demoDataArr");
    return broadcast("aviator", "betDataCollection", {
      status: true,
      data: await doc.save(),
    });
  }
  if (stage === "play") {
    if (!multiplier)
      return broadcast("aviator", "betDataCollection", {
        status: false,
        message: "Required Parameters Are Missing!!..",
      });
    const doc = await AviatorDemoBet.findOne({ gameId });
    if (!doc) return undefined;
    const open = doc.demoDataArr
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => !("multiplyNumber" in entry));
    if (open.length > 0) {
      const { index } = open[Math.floor(Math.random() * open.length)];
      const entries = [...doc.demoDataArr];
      entries[index] = {
        ...entries[index],
        multiplyNumber: multiplier,
        winingAmount: multiplier * entries[index].betAmount,
      };
      doc.demoDataArr = entries;
      await doc.save();
    }
    return broadcast("aviator", "betDataCollection", {
      status: true,
      data: doc,
    });
  }
  return broadcast("aviator", "betDataCollection", {
    status: false,
    mesage: "Uff!.. State Type Is Not Understandable!!",
  });
};

let showcaseTimer;

// Keeps the showcase feed moving: frequent bets while waiting, a
// cash-out every 1-2 seconds while flying.
const runShowcase = async () => {
  try {
    const stage = await getKey(KEYS.stage);
    const gameId = await getKey(KEYS.gameId);
    if (stage === "play")
      await updateShowcase(
        "play",
        gameId,
        Number(await getKey(KEYS.multiplier)),
      );
    else if (stage === "waiting") await updateShowcase("waiting", gameId);
    const delay =
      stage === "play"
        ? 1000 + Math.random() * 1000
        : stage === "waiting"
          ? 25 + Math.random() * 25
          : 1000;
    showcaseTimer = setTimeout(runShowcase, delay);
  } catch (error) {
    console.error("Aviator showcase feed stopped:", error.message);
    showcaseTimer = setTimeout(runShowcase, 5000);
  }
};

const startShowcase = () => {
  if (!showcaseTimer) runShowcase();
};

module.exports = {
  KEYS,
  readState,
  publicGame,
  currentGame,
  cronTick,
  openNextRound,
  resetOnBoot,
  updateShowcase,
  startShowcase,
  activeWindow,
  round2,
};
