const mongoose = require('mongoose');

const cards = mongoose.Schema({
    sno: {
        type: Number,
        unique: true,
        default: null
    },
    rank: {
        type: Number,
        default: null
    },
    value_text: {
        type: String,
        default: null
    },
    value_symbol: {
        type: String,
        default: null
    },
    suit_color: {
        type: String,
        default: null
    },
    unicode_char: {
        type: String,
        default: null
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
module.exports = mongoose.model('Playcard', cards);
