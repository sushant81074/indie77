const mongoose = require("mongoose");

// Default tables added after a game first set up its tables (e.g. Omaha
// beside Hold'em): each is created once, so a table the admin deletes or
// renames isn't created again.
const BoardSeedSchema = new mongoose.Schema({ key: { type: String, required: true, unique: true } }, { timestamps: true });

module.exports = mongoose.model("BoardSeed", BoardSeedSchema);
