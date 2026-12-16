const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const { hasErrors } = require("../../../core/http");
const { pagination } = require("../../../core/list-query");
const { activeRoomFilter } = require("./round-room");

const ROOM_FIELDS = "room_id room_start_time room_close_time room_bet_close_time room_status room_game_slug winner_option";

const selfLink = (req, page, limit, extra = "") => `${req.protocol}://${req.get("host")}${req.baseUrl}?page=${page}&limit=${limit}${extra}`;

/**
 * Admin tools shared by the round games (mounted at /<game>/admin):
 * current-room-stats, room-details, bat-details-byRoom, choose-winner, options.
 *
 * config:
 *   Room, Betting, Option, CustomWinner
 *   rooms, options     collection names for lookups
 *   statsPath          path used in current-room-stats page links
 *   payout             optional `$addFields` producing `winning_amount`
 *   typed              rounds have a room_type (`?game_type=` narrows to one)
 *   multiWinner        winner_option is a list (K3, 5D): settled rounds are
 *                      those with a non-empty list
 *   roomFields         fields returned for the current round
 *   extraStats         optional async (round) => fields merged into the stats response
 *   validateWinner     optional (optionId) => error message
 */
const roundAdmin = (cfg) => {
  const { Room, Betting, Option, CustomWinner } = cfg;

  const currentRoomStats = async (req, res) => {
    const round = await Room.findOne({ ...activeRoomFilter(), ...(cfg.typed && req.query.game_type ? { room_type: req.query.game_type } : {}) }).select(
      cfg.roomFields ?? ROOM_FIELDS
    );
    if (!round) return res.status(StatusCodes.OK).json({ status: true, message: "Room details Not Found" });

    const { page, limit, skip } = pagination(req.query);
    const [bettingDetails, totalBettingDocuments, extra] = await Promise.all([
      Betting.aggregate([
        { $match: { room_id: round._id } },
        { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "UserDetails" } },
        { $unwind: "$UserDetails" },
        { $unset: ["UserDetails.password", "UserDetails.passwordToken", "UserDetails.passwordTokenExpirationDate", "UserDetails.otp", "UserDetails.otp_expire", "UserDetails.verificationToken"] },
        { $lookup: { from: cfg.options, localField: "choose_option_id", foreignField: "id", as: "result" } },
        { $unwind: "$result" },
        ...(cfg.payout ? [{ $addFields: cfg.payout }] : []),
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
      ]),
      Betting.countDocuments({ room_id: round._id }),
      cfg.extraStats ? cfg.extraStats(round) : {},
    ]);

    const totalPages = Math.ceil(totalBettingDocuments / limit);
    const link = (target) => `${config.baseUrl}${cfg.statsPath}?page=${target}&limit=${limit}`;
    res.status(StatusCodes.OK).json({
      status: true,
      message: "Current Room Stats Found Successfully",
      roomDetail: round,
      bettingDetails,
      ...extra,
      pagination: {
        totalBettingDocuments,
        totalPages,
        currentPage: page,
        nextPageLink: page < totalPages ? link(page + 1) : false,
        previousPageLink: page > 1 ? link(page - 1) : false,
      },
    });
  };

  // Settled rounds, newest first, with the winning option as `result`.
  const roomDetails = async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    const roomId = req.query.room_id ? parseInt(req.query.room_id, 10) : null;
    const settled = cfg.multiWinner ? { "winner_option.0": { $exists: true } } : { winner_option: { $ne: 0 } };
    const match = { ...settled, ...(roomId ? { room_id: roomId } : {}) };
    if (cfg.typed && req.query.game_type) match.room_type = req.query.game_type;

    const [totalDocuments, rounds] = await Promise.all([
      Room.countDocuments(match),
      Room.aggregate([
        { $match: match },
        { $lookup: { from: cfg.options, localField: "winner_option", foreignField: "id", as: "result" } },
        ...(cfg.multiWinner ? [] : [{ $unwind: "$result" }]),
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
      ]),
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

  // Every bet on one round (by the round's _id).
  const betsByRoom = async (req, res) => {
    const { roomId } = req.query;
    if (!mongoose.isValidObjectId(roomId)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Data Not Found" });
    const { page, limit, skip } = pagination(req.query);

    const [totalDocuments, data] = await Promise.all([
      Betting.countDocuments({ room_id: roomId }),
      Betting.aggregate([
        { $match: { room_id: new mongoose.Types.ObjectId(roomId) } },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "UserDetails" } },
        { $lookup: { from: cfg.options, localField: "choose_option_id", foreignField: "id", as: "optionDetails" } },
        { $lookup: { from: cfg.rooms, localField: "room_id", foreignField: "_id", as: "roomDetails" } },
        {
          $project: {
            choose_option_id: 1,
            room_id: "$roomDetails.room_id",
            bet_amount: 1,
            createdAt: 1,
            platform_service_amt: 1,
            updatedAt: 1,
            winning_amt: 1,
            "UserDetails.name": 1,
            "UserDetails.email": 1,
            "UserDetails.mobile": 1,
            "optionDetails.id": 1,
            "optionDetails.option_name": 1,
            "optionDetails.option_value": 1,
            ...(cfg.optionProjection ?? {}),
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

  // Forces the next result of a round (by the round's _id).
  const chooseWinner = async (req, res) => {
    const { roomId, optionId } = req.body;
    const formErrors = {};
    if (!roomId) formErrors.roomId = "Room-Id is required.";
    if (!optionId) formErrors.optionId = "Option-Id is required.";
    if (!Number(optionId)) formErrors.optionId = "Invalid Value.";
    else if (cfg.validateWinner?.(Number(optionId))) formErrors.optionId = cfg.validateWinner(Number(optionId));
    if (!formErrors.roomId && !mongoose.isValidObjectId(roomId)) formErrors.roomId = "Room-Id is not valid.";
    if (hasErrors(formErrors)) {
      return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Validation Error occurs.", formErrors });
    }

    const round = await Room.findById(roomId).select("winner_option");
    if (!round) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Room not found" });
    // Multi-winner games store a list (empty until declared), the others an option id (0 until declared).
    const declared = cfg.multiWinner ? round.winner_option?.length > 0 : Boolean(round.winner_option);
    if (declared) {
      return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Room Result Is Already Declared" });
    }
    await CustomWinner.findOneAndUpdate({ room_id: roomId }, { room_id: roomId, option: optionId }, { upsert: true, new: true });
    res.status(StatusCodes.OK).send({ status: true, message: "Winner Choose Successfully" });
  };

  const options = async (req, res) => {
    const data = await Option.find(cfg.optionFilter ?? {}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
    if (data.length === 0) return res.status(StatusCodes.NOT_FOUND).json({ message: "Options are not available", status: false });
    res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
  };

  return { currentRoomStats, roomDetails, betsByRoom, chooseWinner, options };
};

module.exports = { roundAdmin };
