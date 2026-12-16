const mongoose = require('mongoose');

const callbackDetails = mongoose.Schema({
    apiReferenceId: {
        type: String,
        unique: true,
        default: null
    },
    amount: {
        type: String,
        default: null
    },
    transactionCompleteDate: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('paymentCallbackDetails', callbackDetails);
