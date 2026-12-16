const mongoose = require('mongoose');

const ongoingTransaction = mongoose.Schema({
    userTrasnactionId: {
        type: String,
        unique: true,
        default: null
    },
    pinWalletTransactionId: {
        type: String,
        default: null
    },
    qr: {
        type: String,
        default: null
    },
    user_id: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        required: [true, "User is required."],
    },
    status: {
        type: String,
        default: "under_process"
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('ongoingTransaction', ongoingTransaction);
