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
        type: Array,
        default: []
    },
    color_values: {
        type: Array,
        default: []
    },
    option_type: {
        type: String,
        default: ""
    },
    color_img: {
        type: String,
        default: ""
    }
}, { timestamps: true })
module.exports = mongoose.model('FortuneWheelOption', optionSchema);
