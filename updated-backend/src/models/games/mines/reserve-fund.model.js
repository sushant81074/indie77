const mongoose = require('mongoose');

const reserveFundDetails = mongoose.Schema({
    betId: {
        type: mongoose.Types.ObjectId,
        ref: 'betDetails',
        required: true,
    },
    betAmount: {
        type: Number,
        default: 0
    },
    beforeBetReserveAmount: {
      type: Number,
      default: 0,
    },
    afterBetReserveAmount: {
        type: Number,
        default: 200,
    }
}, { timestamps: true })
module.exports = mongoose.model('minesReserveFundDetails', reserveFundDetails);
