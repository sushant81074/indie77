const mongoose = require('mongoose');
const validator = require('validator');

const withdrawRequestSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        required: [true, "User is required."],
    },
    amount: {
        type: Number,
        required: [true, "Amount is required."],
        default: 0,
    },
    sension_amount: {
        type: Number,
        default: null,
    },
    status: {
        type: String,
        enum: ['under_process', 'approved', 'rejected'],
        default: 'under_process',
    },
    remarks: {
        type: String,
        default: '',
    },
    bank_detail: {
        type: Object,
        default: null
    }
}, { timestamps: true })

module.exports = mongoose.model('WithdrawRequest', withdrawRequestSchema);
