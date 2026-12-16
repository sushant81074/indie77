const mongoose = require('mongoose');
const { addRoundIndexes } = require('../round-indexes');

const RoomSchema = new mongoose.Schema({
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
        default: 0
    },
    room_game_slug: {
        type: String,
        required: true
    },
    is_declared: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

// Set when the game is switched off mid-round: the round is never settled and its bets are refunded.
RoomSchema.add({ voided: { type: Boolean, default: false } });
addRoundIndexes(RoomSchema);
module.exports = mongoose.model('rouletteRoom', RoomSchema);
