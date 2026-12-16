const crypto = require("crypto");
const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../core/keyed-lock");
const { hasErrors, rejectForm } = require("../../core/http");
const Room = require("../../models/card-room.model");
const Playcard = require("../../models/playcard.model");
const { credit, debit } = require("../../services/wallet.service");
const { scoreMelds } = require("./meld-rules");

const CARDS_PER_HAND = 13;
const CARD_SNOS = Array.from({ length: 54 }, (_, i) => i + 1);
const GAME_TYPES = ["pool_rummy", "point_rummy"];

const objectId = (id) => new mongoose.Types.ObjectId(id);
const isNumeric = (value) => !Number.isNaN(Number(value));

// Room state as the client sees it, with only the caller's own hand.
const roomView = (room, playerIndex, { includeDeck = true } = {}) => ({
  room_id: room.room_id,
  room_status: room.room_status,
  winner_player: room.winner_player,
  winner_amount: room.winner_amount,
  capacity: room.capacity,
  current_turn: room.current_turn,
  ...(includeDeck && { remaining_deck_cards: room.remaining_deck_cards }),
  meld_by: room.meld_by,
  status: room.status,
  player: room.players[playerIndex],
});

const shuffled = (cards) => {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const playerIndexOf = (room, userId) => room.players.findIndex((player) => player.user_id == userId);

const roomMissing = (res) => rejectForm(res, { room: "Room does not exit." });

const validateRoomParam = (formErrors, room) => {
  if (!room) formErrors.room = "Room is required.";
  else if (!isNumeric(room)) formErrors.room = "Room is not a valid.";
};

const parseMeld = (formErrors, meld_card) => {
  if (!meld_card) formErrors.meld_card = "Meld is not provide.";
  else if (typeof meld_card === "string") formErrors.meld_card = "Meld is not valid.";
  return meld_card;
};

const rooms = async (req, res) => {
  const { capacity, game_type } = req.query;
  const formErrors = {};
  if (!capacity) formErrors.capacity = "Player capacity is required.";
  else if (!isNumeric(capacity)) formErrors.capacity = "Player capacity is not a valid.";
  else if (![2, 6].includes(Number(capacity))) formErrors.capacity = "Only 2 and 6 players are available in the player capacity.";
  if (!game_type) formErrors.game_type = "Game Type is required.";
  else if (!GAME_TYPES.includes(game_type)) formErrors.game_type = "Game Type is not valid.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors, "Validation Error occurs");

  const data = await Room.find({ status: "waiting_for_players", capacity, game_type }).select(
    "room_id room_status capacity status game_type createdAt"
  );
  res.status(StatusCodes.OK).json({ message: "Available Rooms", data, status: true });
};

const createRoom = async (req, res) => {
  const userId = req.user.userId;
  const { amount, capacity } = req.body;

  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (!isNumeric(amount) || Number(amount) <= 0) formErrors.amount = "Amount is not a valid.";
  if (!capacity) formErrors.capacity = "Player capacity is required.";
  else if (!isNumeric(capacity)) formErrors.capacity = "Player capacity is not a valid.";
  else if (capacity != 2) formErrors.capacity = "Player capacity is 2 only.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors, "Validation Error occurs");

  const transaction = await debit(userId, amount, "bet_amount", { game: "card-room" });
  if (!transaction.status) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      message: "Validation Error occurs",
      formErrors: { amount: transaction.message },
      status: false,
      transaction,
    });
  }

  const room = await withLock("card-room:create", async () => {
    const lastRoom = await Room.findOne({}, {}, { sort: { createdAt: -1 } });
    return Room.create({
      room_id: (lastRoom ? lastRoom.room_id : 100000) + 1,
      room_status: false,
      winner_player: null,
      winner_amount: null,
      capacity: Number(capacity),
      players: [{ user_id: objectId(userId), cards: [], amount: Number(amount) }],
      current_turn: null,
      status: "waiting_for_players",
    });
  });

  res.status(StatusCodes.CREATED).json({ data: room, status: true, balance: transaction.balance, message: "Room Create Successfully" });
};

const joinRoom = async (req, res) => {
  const userId = req.user.userId;
  const room = req.params.id;
  const { amount } = req.body;

  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (!isNumeric(amount) || amount <= 0) formErrors.amount = "Amount is not a valid.";
  validateRoomParam(formErrors, room);
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  return withLock(`card-room:${room}`, async () => {
    const roomDetail = await Room.findOne({ room_id: room });
    if (!roomDetail) return roomMissing(res);
    if (roomDetail.status !== "waiting_for_players") return rejectForm(res, { room: "Room Capacity has been full." });

    const transaction = await debit(userId, amount, "bet_amount", { game: "card-room" });
    if (!transaction.status) return rejectForm(res, { amount: transaction.message }, "Validation Error occurs");

    roomDetail.players.push({ user_id: objectId(userId), cards: [], amount: Number(amount) });
    if (roomDetail.players.length === roomDetail.capacity) roomDetail.status = "in_progress";
    await roomDetail.save();
    res.status(StatusCodes.OK).json({ message: "Add Player", data: roomDetail, status: true });
  });
};

// Deals 13 cards to each player from two shuffled decks (once per room).
const startGame = async (req, res) => {
  const userId = req.user.userId;
  const room = req.params.id;
  const { turn } = req.body;

  const formErrors = {};
  if (!turn) formErrors.turn = "Choose turn is required.";
  validateRoomParam(formErrors, room);
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  return withLock(`card-room:${room}`, async () => {
    const roomDetail = await Room.findOne({ room_id: room });
    if (!roomDetail) return roomMissing(res);

    const playerIndex = playerIndexOf(roomDetail, userId);
    if (playerIndex === -1) {
      return rejectForm(res, { room: "User does not exit in the game." }, "User does not exit in the game.");
    }
    if (roomDetail.status !== "in_progress") return rejectForm(res, { room: "Room has not been valid." });

    if (!roomDetail.room_status) {
      const cards = await Playcard.find({ sno: { $gt: 0 } }).select("-_id");
      const deck = shuffled(cards.concat(cards));
      roomDetail.players.forEach((player, index) => {
        player.cards = deck.slice(index * CARDS_PER_HAND, (index + 1) * CARDS_PER_HAND);
      });
      roomDetail.current_turn = objectId(turn);
      roomDetail.remaining_deck_cards = { open_cards: [], close_cards: deck.slice(roomDetail.players.length * CARDS_PER_HAND) };
      roomDetail.room_status = true;
      await roomDetail.save();
    }

    res.status(StatusCodes.OK).json({ message: "Card Distributed", data: roomView(roomDetail, playerIndex), status: true });
  });
};

const validateMove = (body, room) => {
  const { pic_type, remove_card } = body;
  const formErrors = {};
  if (!pic_type) formErrors.pic_type = "Pick Type is required.";
  else if (!isNumeric(pic_type)) formErrors.pic_type = "Pick type is not valid.";
  else if (![0, 1].includes(Number(pic_type))) formErrors.pic_type = "Pick type is not valid option.";
  if (!remove_card) formErrors.remove_card = "Remove card is required.";
  else if (!isNumeric(remove_card)) formErrors.remove_card = "Remove card is not valid.";
  else if (!CARD_SNOS.includes(Number(remove_card))) formErrors.remove_card = "Remove card is not valid option.";
  validateRoomParam(formErrors, room);
  return formErrors;
};

// Shared checks for a turn: room playable, caller's turn, card in hand.
// Returns { playerIndex, cardIndex } or sends the error and returns null.
const turnContext = (res, roomDetail, userId, removeCard) => {
  if (roomDetail.status !== "in_progress") return rejectForm(res, { room: "Room has not been valid." }) && null;
  if (!roomDetail.room_status) return rejectForm(res, { room: "Room card distributed not." }) && null;
  if (roomDetail.current_turn?.toString() !== userId) {
    rejectForm(res, { room: "Room Action not valid from this action." }, "Room Action not valid from this action.");
    return null;
  }
  const playerIndex = playerIndexOf(roomDetail, userId);
  if (playerIndex === -1) {
    rejectForm(res, { remove_card: "User does not exit in the game." }, "User does not exit in the game.");
    return null;
  }
  const cardIndex = roomDetail.players[playerIndex].cards.findIndex((card) => card.sno == removeCard);
  if (cardIndex === -1) {
    rejectForm(res, { remove_card: "Remove Card does not exit in the hand." }, "Remove Card does not exit in the hand.");
    return null;
  }
  return { playerIndex, cardIndex };
};

// Draw from the closed (1) or open (0) pile, discard, pass the turn on, and
// recycle the open pile once the closed pile runs out.
const playTurn = (roomDetail, { playerIndex, cardIndex }, pickType) => {
  const deck = roomDetail.remaining_deck_cards;
  const player = roomDetail.players[playerIndex];
  const drawn = pickType == "1" ? deck.close_cards.pop() : deck.open_cards.pop();
  player.cards.push(drawn);
  player.count_move += 1;
  deck.open_cards.push(player.cards.splice(cardIndex, 1)[0]);

  const next = playerIndex === roomDetail.players.length - 1 ? 0 : playerIndex + 1;
  roomDetail.current_turn = roomDetail.players[next].user_id;
  if (deck.close_cards.length === 0) {
    deck.close_cards = deck.open_cards.reverse();
    deck.open_cards = [];
  }
};

const drawCard = async (req, res) => {
  const userId = req.user.userId;
  const room = req.params.id;
  const formErrors = validateMove(req.body, room);
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  return withLock(`card-room:${room}`, async () => {
    const roomDetail = await Room.findOne({ room_id: room });
    if (!roomDetail) return roomMissing(res);
    const context = turnContext(res, roomDetail, userId, req.body.remove_card);
    if (!context) return undefined;

    playTurn(roomDetail, context, req.body.pic_type);
    await roomDetail.save();
    res.status(StatusCodes.OK).json({ message: "save move successfully", data: roomView(roomDetail, context.playerIndex), status: true });
  });
};

// Final move of a hand: plays the turn and declares the caller's melds.
const declare = async (req, res) => {
  const userId = req.user.userId;
  const room = req.params.id;
  const formErrors = validateMove(req.body, room);
  const meld = parseMeld(formErrors, req.body.meld_card);
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  return withLock(`card-room:${room}`, async () => {
    const roomDetail = await Room.findOne({ room_id: room });
    if (!roomDetail) return roomMissing(res);
    if (roomDetail.meld_by !== null) return rejectForm(res, { room: "Room in meld condition." });
    const context = turnContext(res, roomDetail, userId, req.body.remove_card);
    if (!context) return undefined;

    playTurn(roomDetail, context, req.body.pic_type);
    roomDetail.meld_by = objectId(userId);
    roomDetail.players[context.playerIndex].meld_cards = meld;
    await roomDetail.save();
    res.status(StatusCodes.OK).json({
      message: "save move successfully",
      data: roomView(roomDetail, context.playerIndex, { includeDeck: false }),
      status: true,
    });
  });
};

// Every player submits melds after a declaration; once all have, the
// lowest score wins the whole pot (paid exactly once).
const submitMelds = async (req, res) => {
  const userId = req.user.userId;
  const room = req.params.id;
  const formErrors = {};
  const meld = parseMeld(formErrors, req.body.meld_card);
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  return withLock(`card-room:${room}`, async () => {
    const roomDetail = await Room.findOne({ room_id: room });
    if (!roomDetail) return roomMissing(res);
    if (roomDetail.meld_by === null) return rejectForm(res, { room: "Room is not in meld condition." });
    const playerIndex = playerIndexOf(roomDetail, userId);
    if (playerIndex === -1) return rejectForm(res, { room: "User does not exit in the game." }, "User does not exit in the game.");

    roomDetail.players[playerIndex].meld_cards = meld;
    const everyoneMelded = roomDetail.players.every((player) => player.meld_cards.length !== 0);

    if (everyoneMelded && !roomDetail.winner_player) {
      let winner = null;
      roomDetail.players.forEach((player, index) => {
        const declaration = player.meld_cards;
        const isDeclarer = roomDetail.meld_by.toString() === declaration.user_id;
        declaration.point = scoreMelds(declaration, isDeclarer).point;
        if (!winner || declaration.point < winner.point) winner = { position: index, user_id: player.user_id, point: declaration.point };
      });
      roomDetail.players[winner.position].point = 0;

      const pot = roomDetail.players.reduce((sum, player) => sum + player.amount, 0);
      roomDetail.winner_player = objectId(winner.user_id);
      roomDetail.winner_amount = pot;
      await roomDetail.save();
      await credit(winner.user_id, pot, "winning_amount", true, { game: "card-room" });
    } else {
      await roomDetail.save();
    }

    res.status(StatusCodes.OK).json({ message: "save move successfully", data: roomView(roomDetail, playerIndex), status: true });
  });
};

module.exports = { rooms, createRoom, joinRoom, startGame, drawCard, declare, submitMelds };
