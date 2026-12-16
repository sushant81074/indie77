const mongoose = require("mongoose");

const SiteSetting = require("../models/site-setting.model");

// Games the code moved to another genre. The admin's saved lobby order (core/site.js) lists
// each genre's games, so it would keep them where they were: once per database, on start,
// each move is applied to the saved order too (the game leaves whatever genre held it and
// joins its new one, first or last). Afterwards admins can arrange them as they like.
const MOVES = [
  {
    marker: "lobby-move-2026-12-07",
    to: "lottery",
    at: "end",
    games: ["colorspin", "dreamwheel", "cricketwheel", "bigsmall", "fishprawncrab", "sevenupdown", "bozo", "magicdice", "rps", "spinstrike", "doubleroll"],
  },
  { marker: "lobby-move-2026-12-07b", to: "instant", at: "start", games: ["bingostar", "keno"] },
];

/** Moves `games` into genre `to` in a saved lobby value; returns the new value. */
const moveIn = (value, { to, at, games }) => {
  const ids = new Set(games);
  const genres = value.genres.map((genre) => ({ ...genre, games: (genre.games ?? []).filter((id) => !ids.has(id)) }));
  const target = genres.find((genre) => genre.id === to);
  // A genre the saved order doesn't mention shows the code's games by itself.
  if (target) target.games = at === "start" ? [...games, ...target.games] : [...target.games, ...games];
  return { ...value, genres };
};

const applyLobbyMoves = async () => {
  const upkeep = mongoose.connection.db.collection("upkeep");
  for (const move of MOVES) {
    if (await upkeep.findOne({ _id: move.marker })) continue;
    const row = await SiteSetting.findOne({ key: "lobby" }).lean();
    const saved = Boolean(row?.value && Array.isArray(row.value.genres));
    if (saved) await SiteSetting.updateOne({ key: "lobby" }, { $set: { value: moveIn(row.value, move) } });
    await upkeep.insertOne({ _id: move.marker, at: new Date(), saved_lobby: saved });
    console.log(`Lobby: ${move.games.length} games moved to "${move.to}"${saved ? " in the saved order" : " (no saved order)"}.`);
  }
};

module.exports = { applyLobbyMoves, moveIn, MOVES };
