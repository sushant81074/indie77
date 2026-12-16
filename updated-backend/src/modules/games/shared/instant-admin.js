const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

/**
 * Paged bet records for the instant games (Mines, Plinko), optionally for
 * one player (`?user_id=`), with each bet's player name/email/mobile.
 */
const betRecords = (Bet, { byUser }) => async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  let match = {};
  if (byUser) {
    if (!mongoose.isValidObjectId(req.query.user_id)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Invalid user ID" });
    match = { userId: new mongoose.Types.ObjectId(req.query.user_id) };
  }

  const [totalRecords, bets] = await Promise.all([
    Bet.countDocuments(match),
    Bet.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      {
        $project: {
          _id: 1,
          userId: 1,
          game_option: 1,
          bet_amount: 1,
          multiple_percentage_sequence: 1,
          is_win: 1,
          userName: "$user.name",
          userEmail: "$user.email",
          userMobile: "$user.mobile",
          createdAt: 1,
        },
      },
    ]),
  ]);

  const totalPages = Math.ceil(totalRecords / limit);
  const userParam = byUser ? `user_id=${req.query.user_id}&` : "";
  const link = (target) => `${req.protocol}://${req.get("host")}${req.baseUrl}${req.path}?${userParam}page=${target}&limit=${limit}`;
  res.status(StatusCodes.OK).json({
    status: true,
    bets,
    pagination: {
      totalRecords,
      totalPages,
      currentPage: page,
      nextPage: page < totalPages ? link(page + 1) : null,
      prevPage: page > 1 ? link(page - 1) : null,
    },
  });
};

module.exports = { betRecords };
