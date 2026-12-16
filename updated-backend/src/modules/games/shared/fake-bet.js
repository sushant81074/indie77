const { StatusCodes } = require("http-status-codes");

const MAX_SHOWN_AMOUNT = 1000000;
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

/**
 * POST bet-amount: the "total bets" figure shown on a round. It starts at
 * 1000 and grows by a random step on every call, up to 1,000,000.
 */
const fakeBetAmount = (FakeBet, gameName) => async (req, res) => {
  const { roomId } = req.body;
  if (!roomId) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Validation Error" });

  const previous = await FakeBet.findOne({ gameName, roomId }).sort({ gameAmount: -1 });
  const next = Math.min(previous ? previous.gameAmount + randomInt(1, 10000) : 1000, MAX_SHOWN_AMOUNT);
  const fakeBet = await FakeBet.findOneAndUpdate({ gameName, roomId }, { gameAmount: next }, { upsert: true, new: true });
  res.json({ status: true, data: { gameName, gameAmount: fakeBet.gameAmount, roomId } });
};

module.exports = { fakeBetAmount };
