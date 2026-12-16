const mongoose = require('mongoose');

const DragonTigerRoomCommissionSchema = new mongoose.Schema({
    room_id: {
        type: mongoose.Types.ObjectId,
        ref: 'DragonTigerRoom',
        require: [true, 'Room is required.']
    },
    user_id: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        require: [true, 'User is required.']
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

module.exports = mongoose.model('DragonTigerRoomCommission', DragonTigerRoomCommissionSchema);
