const mongoose = require('mongoose');

const aviatorPlay = new mongoose.Schema({
  gameId: {
    type: String,
    required: true,
    unique: true
  },
  gameStage: {
    type: String,
    enum: ['waiting', 'play'],
    default: 'waiting'
  },
  gameTime: {
    type: Date,
    required: true
  },
  gameFlyRange: {
    type: Number,
    required: true
  },
}, { timestamps: true });

module.exports = mongoose.model(
    "aviatorPlay",
    aviatorPlay
  );
