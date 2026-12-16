const mongoose = require('mongoose');

const ColorCustomWinnerSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: "ColorRoom",
        require: [true, "Room is required."]
    },
    option: {
        type: Number,
        enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        require: [true, 'Option is required.']
    }
}, { timestamps: true })

module.exports = mongoose.model('ColorCustomWinner', ColorCustomWinnerSchema);
