const mongoose = require("mongoose");

const FakeBetSchema = new mongoose.Schema({
  gameName: String,
  gameAmount: Number,
  roomId: Number,
  uniqueIncrement: Number,
});

module.exports = mongoose.model("ZooFakeBet", FakeBetSchema);
