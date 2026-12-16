const mongoose = require('mongoose');

const rouletteCustomWinnerSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: "ColorRoom",
        require: [true, "Room is required."]
    },
    option: {
        type: Number,
        enum: Array.from({ length: 37 }, (_, pocket) => pocket),
        require: [true, 'Option is required.']
    }
}, { timestamps: true })

module.exports = mongoose.model('rouletteCustomWinner', rouletteCustomWinnerSchema);
