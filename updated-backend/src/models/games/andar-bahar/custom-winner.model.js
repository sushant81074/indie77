const mongoose = require('mongoose');

const AndarBaharCustomWinnerSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: "AndarBaharRoom",
        require: [true, "Room is required."]
    },
    option: {
        type: Number,
        enum: [1, 2],
        require: [true, 'Option is required.']
    }
}, { timestamps: true })

module.exports = mongoose.model('AndarBaharCustomWinner', AndarBaharCustomWinnerSchema);
