const mongoose = require('mongoose');
const { addRoundIndexes } = require('../round-indexes');

const DragonTigerRoomSchema = new mongoose.Schema({
    room_id: {
        type: Number,
        unique: true,
        required: [true, 'Room id not valid.'],
        minlength: 6,
        maxlength: 12,
    },
    room_start_time: {
        type: Number,
        require: [true, 'Room start timing is required.']
    },
    room_close_time: {
        type: Number,
        require: [true, 'Room close timing is required.']
    },
    room_bet_close_time: {
        type: Number,
        require: [true, 'Room bet close timing is required.']
    },
    room_status: {
        type: Boolean,
        default: false
    },
    winner_option: {
        type: Number,
        enum: [0, 1, 2, 3],
        default: 0
    },
    winner_cards: {
        type: Array,
        default: []
    }
}, { timestamps: true });

// Set when the game is switched off mid-round: the round is never settled and its bets are refunded.
DragonTigerRoomSchema.add({ voided: { type: Boolean, default: false } });
addRoundIndexes(DragonTigerRoomSchema);
module.exports = mongoose.model('DragonTigerRoom', DragonTigerRoomSchema);
