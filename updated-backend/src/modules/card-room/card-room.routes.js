const express = require("express");

const { authenticateUser } = require("../../middleware/authenticate");
const cardRoom = require("./card-room.controller");

const router = express.Router();

router.post("/create", authenticateUser, cardRoom.createRoom);
router.post("/join/:id", authenticateUser, cardRoom.joinRoom);
router.get("/rooms", authenticateUser, cardRoom.rooms);
router.post("/start-game/:id", authenticateUser, cardRoom.startGame);
router.post("/draw-card/:id", authenticateUser, cardRoom.drawCard);
router.post("/meld/:id", authenticateUser, cardRoom.declare);
router.post("/submit-card/:id", authenticateUser, cardRoom.submitMelds);

module.exports = router;
