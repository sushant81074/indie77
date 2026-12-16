const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const { pagination } = require("../../../core/list-query");
const RouletteBetting = require("../../../models/games/number-roulette/betting.model");
const RouletteCustomWinner = require("../../../models/games/number-roulette/custom-winner.model");
const RouletteRoom = require("../../../models/games/number-roulette/room.model");
const { activeRoomFilter } = require("../shared/round-room");
const { winningsFor, POCKETS } = require("./number-roulette.service");

const ROOM_FIELDS = "room_id room_start_time room_close_time room_bet_close_time room_status room_game_slug winner_option";
const selfLink = (req, page, limit, extra = "") => `${req.protocol}://${req.get("host")}${req.baseUrl}?page=${page}&limit=${limit}${extra}`;

const currentRoomStats = async (req, res) => {
  const round = await RouletteRoom.findOne(activeRoomFilter()).select(ROOM_FIELDS);
  if (!round) return res.status(StatusCodes.OK).json({ status: true, message: "Room details Not Found" });

  const { page, limit, skip } = pagination(req.query);
  const [rows, totalBettingDocuments] = await Promise.all([
    RouletteBetting.aggregate([
      { $match: { room_id: round._id } },
      { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "UserDetails" } },
      { $unwind: "$UserDetails" },
      { $unset: ["UserDetails.password", "UserDetails.passwordToken", "UserDetails.passwordTokenExpirationDate", "UserDetails.otp", "UserDetails.otp_expire", "UserDetails.verificationToken"] },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
    ]),
    RouletteBetting.countDocuments({ room_id: round._id }),
  ]);
  const totalPages = Math.ceil(totalBettingDocuments / limit);
  const link = (target) => `${config.baseUrl}admin/room-details?page=${target}&limit=${limit}`;
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Current Room Stats Found Successfully",
    roomDetail: round,
    bettingDetails: rows.map((row) => ({ ...row, winning_amount: winningsFor(row) })),
    pagination: {
      totalBettingDocuments,
      totalPages,
      currentPage: page,
      nextPageLink: page < totalPages ? link(page + 1) : false,
      previousPageLink: page > 1 ? link(page - 1) : false,
    },
  });
};

const roomDetails = async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const roomId = req.query.room_id ? Number(req.query.room_id) : null;
  const query = { is_declared: true, ...(roomId ? { room_id: roomId } : {}) };
  const [totalDocuments, rounds] = await Promise.all([
    RouletteRoom.countDocuments(query),
    RouletteRoom.find(query).select(ROOM_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);
  if (rounds.length === 0) return res.status(StatusCodes.OK).json({ status: false, message: "Room details Not Found" });

  const totalPages = Math.ceil(totalDocuments / limit);
  const roomParam = roomId ? `&room_id=${roomId}` : "";
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Room Details Found Successfully",
    roomDetails: rounds,
    pagination: {
      totalDocuments,
      totalPages,
      currentPage: page,
      nextPageLink: page < totalPages ? selfLink(req, page + 1, limit, roomParam) : false,
      previousPageLink: page > 1 ? selfLink(req, page - 1, limit, roomParam) : false,
    },
  });
};

const betsByRoom = async (req, res) => {
  const { roomId } = req.query;
  if (!mongoose.isValidObjectId(roomId)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Data Not Found" });
  const { page, limit, skip } = pagination(req.query);
  const [totalDocuments, data] = await Promise.all([
    RouletteBetting.countDocuments({ room_id: roomId }),
    RouletteBetting.aggregate([
      { $match: { room_id: new mongoose.Types.ObjectId(roomId) } },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "UserDetails" } },
      {
        $project: {
          choose_option_id: 1,
          room_id: 1,
          bet_amount: 1,
          createdAt: 1,
          platform_service_amt: 1,
          updatedAt: 1,
          winning_amt: 1,
          "UserDetails.name": 1,
          "UserDetails.email": 1,
          "UserDetails.mobile": 1,
        },
      },
    ]),
  ]);
  if (data.length === 0) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Data Not Found" });
  const totalPages = Math.ceil(totalDocuments / limit);
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Data Found Successfully",
    data,
    pagination: {
      totalDocuments,
      totalPages,
      currentPage: page,
      nextPageLink: page < totalPages ? selfLink(req, page + 1, limit) : false,
      previousPageLink: page > 1 ? selfLink(req, page - 1, limit) : false,
    },
  });
};

// Forces a round's pocket (0-36).
const chooseWinner = async (req, res) => {
  const { roomId, optionId } = req.body;
  const formErrors = {};
  if (!roomId) formErrors.roomId = "Room-Id is required.";
  else if (!mongoose.isValidObjectId(roomId)) formErrors.roomId = "Room-Id is not valid.";
  if (!POCKETS.includes(Number(optionId))) formErrors.optionId = "Invalid Value.";
  if (Object.keys(formErrors).length > 0) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Validation Error occurs.", formErrors });
  }
  if (await RouletteRoom.exists({ _id: roomId, is_declared: true })) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Room Result Is Already Declared" });
  }
  await RouletteCustomWinner.findOneAndUpdate({ room_id: roomId }, { room_id: roomId, option: Number(optionId) }, { upsert: true, new: true });
  res.status(StatusCodes.OK).send({ status: true, message: "Winner Choose Successfully" });
};

module.exports = { currentRoomStats, roomDetails, betsByRoom, chooseWinner };
