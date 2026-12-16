const mongoose = require('mongoose');

const ColorRoomCommissionSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: 'ColorRoom',
        require: [true, 'Room is required.']
    },
    user_id: {
        type: String,
    },
    level: {
        type: Number,
        require: [true, 'Level is required.']
    },
    commission_amount: {
        type: Number,
        require: [true, 'Commission amount is required.']
    }
}, { timestamps: true });

module.exports = mongoose.model('ColorRoomCommission', ColorRoomCommissionSchema);
