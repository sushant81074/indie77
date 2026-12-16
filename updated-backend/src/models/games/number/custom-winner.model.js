const mongoose = require('mongoose');

const NumberCustomWinnerSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: "ColorRoom",
        require: [true, "Room is required."]
    },
    option: {
        type: Number,
        enum: Array.from({ length: 100 }, (_, i) => i + 1),
        require: [true, 'Option is required.']
    }
}, { timestamps: true })

module.exports = mongoose.model('NumberCustomWinner', NumberCustomWinnerSchema);
