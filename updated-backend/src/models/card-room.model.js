const mongoose = require('mongoose');
const validator = require('validator');

const cards = mongoose.Schema({
    sno: {
        type: Number,
        required: [true, 'not valid card.'],
    },
    rank: {
        type: Number,
        default: null
    },
    value_text: {
        type: String,
        required: [true, 'not valid text'],
    },
    value_symbol: {
        type: String,
        required: [true, 'not valid']
    },
    suit_color: {
        type: String,
        required: [true, 'not valid']
    },
    unicode_char: {
        type: String,
        required: [true, 'not valid']
    },
    suit_text: {
        type: String,
        default: null
    },
    suit_symbol: {
        type: String,
        default: null
    }
})

const playerSchema = mongoose.Schema({
    user_id: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    amount: { type: Number, required: true },
    cards: {
        type: [cards],
        default: []
    },
    count_move: {
        type: Number,
        default: 0
    },
    player_status: {
        type: String,
        enum: ['consecutive_miss_drop', 'first_drop', 'middle_drop', 'playing', 'game_finish'],
        default: 'playing',
    },
    meld_cards: {
        type: [Object],
        default: []
    },
    points: {
        type: Number,
        default: null
    }
});

const remaindeckSchema = new mongoose.Schema({
    open_cards: {
        type: [cards],
        default: []
    },
    close_cards: {
        type: [cards],
        default: []
    }
})

const RoomSchema = new mongoose.Schema({
    room_id: {
        type: Number,
        unique: true,
        required: [true, 'Room id not valid.'],
        minlength: 6,
        maxlength: 12,
    },
    room_status: {
        type: Boolean,
        default: false
    },
    winner_player: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        default: null
    },
    winner_amount: {
        type: Number,
        default: null
    },
    capacity: {
        type: Number,
        default: 2
    },
    players: {
        type: [playerSchema],
        default: []
    },
    current_turn: {
        type: Object,
        default: null
    },
    meld_by: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        default: null
    },
    status: {
        type: String,
        enum: ['waiting_for_players', 'in_progress', 'finished'],
        default: 'waiting_for_players',
    },
    remaining_deck_cards: {
        type: remaindeckSchema,
        default: {}
    },
    game_type: {
        type: String,
        enum: ['pool_rummy', 'point_rummy'],
        default: "pool_rummy"
    }
}, { timestamps: true });

module.exports = mongoose.model('Room', RoomSchema);
