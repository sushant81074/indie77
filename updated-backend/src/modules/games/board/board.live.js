const mongoose = require("mongoose");

const BoardMatch = require("../../../models/games/board/match.model");
const PokerCashTable = require("../../../models/games/board/cash-table.model");
const pokercash = require("./pokercash.engine");
const ChemmyTable = require("../../../models/games/board/chemmy-table.model");
const chemmy = require("./chemmy.engine");
const BjTable = require("../../../models/games/board/bj-table.model");
const bjtable = require("./blackjack.engine");
const DealerTable = require("../../../models/games/dealer/table.model");
const dealerTables = require("../dealer/dealer.engine");
const { viewFor } = require("./board.games");

// The /board socket namespace: a player joins their match's room
// (`?match=<id>`) and is sent the match at once; every change after that
// arrives as a "match" event (match-engine.js). A poker cash table
// (`?table=<id>`) sends "table" events (pokercash.engine.js).
const liveRoom = {
  roomOf: async (socket) => {
    // A poker cash table: anyone signed in may watch (only their own cards are ever sent to them).
    const tableId = String(socket.handshake.query?.table ?? "");
    if (tableId) {
      if (!mongoose.isValidObjectId(tableId)) return null;
      if (await PokerCashTable.exists({ _id: tableId })) return pokercash.room(tableId);
      // A Chemin de fer table: likewise (a hand's hidden cards go only to who may see them).
      if (await ChemmyTable.exists({ _id: tableId })) return chemmy.room(tableId);
      if (await BjTable.exists({ _id: tableId })) return bjtable.room(tableId);
      return (await DealerTable.exists({ _id: tableId })) ? dealerTables.room(tableId) : null;
    }
    const id = String(socket.handshake.query?.match ?? "");
    if (!mongoose.isValidObjectId(id)) return null;
    const seated = await BoardMatch.exists({ _id: id, "players.user": socket.data.account });
    return seated ? `board:${id}` : null;
  },
  snapshot: async (room, socket) =>
    room.startsWith("dealer:")
      ? { event: "table", payload: dealerTables.viewFor(await dealerTables.load(room.slice("dealer:".length)), socket.data.account) }
      : room.startsWith("bjtable:")
      ? { event: "table", payload: bjtable.viewFor(await bjtable.load(room.slice("bjtable:".length)), socket.data.account) }
      : room.startsWith("chemmy:")
      ? { event: "table", payload: chemmy.viewFor(await chemmy.load(room.slice("chemmy:".length)), socket.data.account) }
      : room.startsWith("pokercash:")
      ? { event: "table", payload: pokercash.viewFor(await pokercash.load(room.slice("pokercash:".length)), socket.data.account) }
      : { event: "match", payload: viewFor(await BoardMatch.findById(room.slice("board:".length)).lean(), socket.data.account) },
};

module.exports = { liveRoom };
