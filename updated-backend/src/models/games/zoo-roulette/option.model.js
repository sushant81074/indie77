const mongoose = require('mongoose');

const optionSchema = mongoose.Schema({
    id: {
        type: Number,
        unique: true,
        default: null
    },
    option_name: {
        type: String,
        default: "",
    },
    option_value: {
        type: String,
        default: ""
    },
    image: {
        type: String,
        default: ""
    },
    times: {
        type: Number,
        default: 1
    }
}, { timestamps: true })
module.exports = mongoose.model('ZooRouletteOption', optionSchema);
