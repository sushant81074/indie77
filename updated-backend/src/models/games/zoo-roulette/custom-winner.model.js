const mongoose = require('mongoose');

const ZooRouletteCustomWinnerSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: "CarRouletteRoom",
        require: [true, "Room is required."]
    },
    option: {
        type: Number,
        enum: [1, 2, 3, 4, 5, 6, 7, 8, 9],
        require: [true, 'Option is required.']
    }
}, { timestamps: true })

module.exports = mongoose.model('ZooRouletteCustomWinner', ZooRouletteCustomWinnerSchema);
