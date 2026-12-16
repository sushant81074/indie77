const mongoose = require("mongoose");

const fundBonusSettingSchema = new mongoose.Schema(
    {
        min_amount: {
            type: Number,
            required: true,
        },
        max_amount: {
            type: Number,
            required: true,
        },
        bonus_type: {
            type: String,
            enum: ["fixed", "percentage"],
            default: "fixed",
        },
        bonus_value: {
            type: Number,
            required: true,
        },
        is_active: {
            type: Boolean,
            default: true,
        },
        description: {
            type: String,
            default: "",
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("FundBonusSetting", fundBonusSettingSchema);
