const mongoose = require("mongoose");

const Game = mongoose.Schema(
  {
    game_name: {
      type: String,
      required: [true, "Game name is required."],
    },
    game_status: {
      type: Boolean,
      default: false,
    },
    game_slug: {
      type: String,
      enum: [
        "color_game",
        "rummy",
        "poker",
        "teenpatti",
        "dragon_tiger",
        "andar_bahar",
        "car_roulette",
        "fortune_wheel_game",
        "seven_up_and_down",
        "zoo_roulette",
        "roulette_game",
        "fourtune_wheel",
        "fived",
        "k3lotre",
        // Number markets (their rounds can't be configured without these).
        "gaziyabaad_number",
        "faridabad_number",
        "gali_number",
        "desaver_number",
        "city_club_number",
        "night_club_number",
        "dubai_diamond_number",
        "mumbai_city_number",
        "double_shot_number",
        "money_dubai_number",
      ],
    },
    setting: {
      type: Object,
      default: {},
    },
    game_type: {
      type: String,
      defualt: null,
    },
  },
  { timestamps: true }
);
// Win Go, K3 and 5D have one document per room type under the same slug.
Game.index({ game_slug: 1, game_type: 1 }, { unique: true });
module.exports = mongoose.model("Game", Game);
