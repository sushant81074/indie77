const mongoose = require("mongoose");
const validator = require("validator");

const aviatorDemoData = new mongoose.Schema(
  {
    gameId: {
        type: Number,
        require: true,
    },
    demoDataArr: {
        type: Array,
        default: []
    }

  },
  { timestamps: true }
);

aviatorDemoData.index({ gameId: 1 });

module.exports = mongoose.model(
  "aviatorDemoData",
  aviatorDemoData
);
