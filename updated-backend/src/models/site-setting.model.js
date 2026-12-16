const mongoose = require("mongoose");

// Settings of the player site that the panel's admins set (core/site.js): one document per
// key ("notice", "lobby", "signup"), its value as the admin last saved it.
const SiteSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    by: { type: String, default: null },
  },
  { timestamps: true, minimize: false },
);

module.exports = mongoose.model("SiteSetting", SiteSettingSchema);
