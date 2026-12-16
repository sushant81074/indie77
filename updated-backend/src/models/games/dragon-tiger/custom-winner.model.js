const mongoose = require('mongoose');

const DragonTigerCustomWinnerSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: "DragonTigerRoom",
        require: [true, "Room is required."]
    },
    option: {
        type: Number,
        enum: [1, 2, 3],
        require: [true, 'Option is required.']
    }
}, { timestamps: true })

module.exports = mongoose.model('DragonTigerCustomWinner', DragonTigerCustomWinnerSchema);
