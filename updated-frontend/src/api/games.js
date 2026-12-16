import { http } from "@/api/client";

// Result endpoints are polled until the round is decided.
const SILENT = { silent: true };

// One object per game, mirroring the backend route prefixes.

export const winGoApi = {
  getRoom: ({ type }) => http.get("color/room", { type }),
  placeBet: ({ amount, option, room, room_type }) => http.post("color/betting", { amount, option, room, room_type }),
  getMyBets: (params) => http.get("color/my-games", params),
  getGameHistory: (params) => http.get("color/fetch-game-history", params),
  getRoundResult: ({ room_id, room_type }) => http.get("color/user-specific-bet", { room_id, room_type }, SILENT),
};

export const k3Api = {
  getRoom: ({ type }) => http.get("k3lotre/room", { type }),
  getOptions: () => http.get("k3lotre/options"),
  placeBet: (payload) => http.post("k3lotre/betting", payload),
  getRoundResult: ({ room_id, room_type }) => http.get("k3lotre/fetch-result", { room_id, room_type }, SILENT),
  getMyBets: (params) => http.get("k3lotre/my-games", params),
  getGameHistory: (params) => http.get("k3lotre/history", params),
};

export const fiveDApi = {
  getRoom: ({ type }) => http.get("5d/room", { type }),
  getOptions: () => http.get("5d/options"),
  placeBet: ({ option, amount, room, type }) => http.post("5d/betting", { option, amount, room, type }),
  getRoundResult: ({ room_id, room_type }) => http.get("5d/fetch-result", { room_id, room_type }, SILENT),
  getMyBets: (params) => http.get("5d/my-games", params),
  getGameHistory: (params) => http.get("5d/history", params),
};

export const aviatorApi = {
  placeBet: (payload) => http.post("aviator/betting", payload),
  getPlayHistory: () => http.get("aviator/aviatorPlayHistory"),
  getLatestBets: (params) => http.get("aviator/latestBets", params),
  getTopBets: (params) => http.get("aviator/fetchTopBets", params),
};

export const dragonTigerApi = {
  getRoom: (params) => http.get("dragon-tiger/room", params),
  getOptions: () => http.get("dragon-tiger/options"),
  placeBet: (payload) => http.post("dragon-tiger/betting", payload),
  getRoundResult: (params) => http.get("dragon-tiger/fetch-result", params, SILENT),
  getWinningHistory: (params) => http.get("dragon-tiger/fetch-winning-history", params),
  getMyBets: (params) => http.get("dragon-tiger/my-games", params),
};

export const andarBaharApi = {
  getRoom: (params) => http.get("andar-bahar/room", params),
  getOptions: () => http.get("andar-bahar/options"),
  placeBet: (payload) => http.post("andar-bahar/betting", payload),
  getRoundResult: (params) => http.get("andar-bahar/fetch-result", params, SILENT),
  getWinningHistory: (params) => http.get("andar-bahar/fetch-winning-history", params),
  getMyBets: (params) => http.get("andar-bahar/my-games", params),
};

export const carRouletteApi = {
  getRoom: (params) => http.get("car-roulette/room", params),
  getOptions: () => http.get("car-roulette/options"),
  placeBet: (payload) => http.post("car-roulette/betting", payload),
  getRoundResult: (params) => http.get("car-roulette/winning-detail", params, SILENT),
  getMyBets: (params) => http.get("car-roulette/my-games", params),
};

export const zooRouletteApi = {
  getRoom: (params) => http.get("zoo-roulette/room", params),
  getOptions: () => http.get("zoo-roulette/options"),
  placeBet: (payload) => http.post("zoo-roulette/betting", payload),
  getRoundResult: (params) => http.get("zoo-roulette/fetch-result", params, SILENT),
  getWinningHistory: (params) => http.get("zoo-roulette/fetch-winning-history", params),
  getMyBets: (params) => http.get("zoo-roulette/my-games", params),
};

export const numberRouletteApi = {
  getRoom: (params) => http.get("roulette/room", params),
  placeBet: (payload) => http.post("roulette/betting", payload),
  getRoundResult: (params) => http.get("roulette/fetch-result", params, SILENT),
  getWinningHistory: (params) => http.get("roulette/fetch-winning-history", params),
  getMyBets: (params) => http.get("roulette/my-games", params),
};

export const sevenUpDownApi = {
  getRoom: (params) => http.get("sevenupdown/room", params),
  getOptions: () => http.get("sevenupdown/options"),
  placeBet: (payload) => http.post("sevenupdown/betting", payload),
  getRoundResult: (params) => http.get("sevenupdown/fetch-result", params, SILENT),
};

export const plinkoApi = {
  getConfig: () => http.get("plinko/config"),
  drop: ({ amount, risk, rows }) => http.post("plinko/betting", { amount, risk, rows }),
  getHistory: (params) => http.get("plinko/history", params),
};

// The platform's crash games (keys in features/games/crash/themes.js).
export const crashApi = (game) => ({
  getState: () => http.get(`crash/${game}/state`),
  bet: (body) => http.post(`crash/${game}/bet`, body),
  cancel: (betId) => http.post(`crash/${game}/cancel`, { betId }),
  cashout: (betId) => http.post(`crash/${game}/cashout`, { betId }),
  getMyBets: (params) => http.get(`crash/${game}/my-bets`, params),
});

// The lobby card tables: andarbahar, teenpatti, dtl, dragontiger, baccarat, blackjack.
export const tableApi = (game) => ({
  getState: () => http.get(`tables/${game}/state`),
  bet: ({ key, amount }) => http.post(`tables/${game}/bet`, { key, amount }),
  clear: () => http.post(`tables/${game}/clear`, {}),
  getMyBets: (params) => http.get(`tables/${game}/my-bets`, params),
});

export const linesApi = {
  getConfig: () => http.get("lines/config"),
  bet: ({ amount, targets }) => http.post("lines/bet", { amount, targets }),
  getHistory: (params) => http.get("lines/history", params),
};

export const hiloApi = {
  getConfig: () => http.get("hilo/config"),
  deal: () => http.get("hilo/deal"),
  getActive: () => http.get("hilo/active"),
  start: ({ amount, card }) => http.post("hilo/start", { amount, card }),
  guess: (choice) => http.post("hilo/guess", { choice }),
  skip: () => http.post("hilo/skip", {}),
  collect: () => http.post("hilo/collect", {}),
  getHistory: (params) => http.get("hilo/history", params),
};

export const dealApi = {
  getState: () => http.get("deal/state"),
  bet: ({ amount }) => http.post("deal/bet", { amount }),
  clear: () => http.post("deal/clear", {}),
  accept: () => http.post("deal/accept", {}),
  getMyBets: (params) => http.get("deal/my-bets", params),
};

export const goalApi = {
  getConfig: () => http.get("goal/config"),
  getActive: () => http.get("goal/active"),
  start: ({ amount, difficulty }) => http.post("goal/start", { amount, difficulty }),
  kick: ({ row, column }) => http.post("goal/kick", { row, column }),
  collect: () => http.post("goal/collect", {}),
  getHistory: (params) => http.get("goal/history", params),
};

// The arcade games (Color Prediction, Quick 3D, Coin Flip, Twenty-One...).
export const arcadeApi = (game) => ({
  getConfig: () => http.get(`arcade/${game}/config`),
  play: (body) => http.post(`arcade/${game}/play`, body),
  start: (body) => http.post(`arcade/${game}/start`, body),
  act: (body) => http.post(`arcade/${game}/act`, body),
  collect: () => http.post(`arcade/${game}/collect`, {}),
  getActive: () => http.get(`arcade/${game}/active`, undefined, { silent: true }),
  getHistory: (params) => http.get(`arcade/${game}/history`, params),
});

export const minesApi = {
  placeBet: (payload) => http.post("mines/betting", payload),
  cashOut: (payload) => http.post("mines/do-cashout", payload),
  getOptions: (params) => http.get("mines/option-list", params),
};

// Multiplayer board games: the lobby's tables, a seat at one, and the match.
const boardGameApi = (game) => ({
  lobby: () => http.get(`board/${game}/lobby`),
  join: (table) => http.post(`board/${game}/join`, { table }),
  match: (id) => http.get(`board/${game}/match/${id}`, undefined, SILENT),
  roll: (id) => http.post(`board/${game}/match/${id}/roll`, {}),
  leave: (id) => http.post(`board/${game}/match/${id}/leave`, {}),
  history: () => http.get(`board/${game}/history`, { limit: 15 }, SILENT),
});
export const boardApi = boardGameApi("snakes");
export const ludoApi = { ...boardGameApi("ludo"), move: (id, token) => http.post(`board/ludo/match/${id}/move`, { token }) };
export const rummyApi = {
  ...boardGameApi("rummy"),
  draw: (id, from) => http.post(`board/rummy/match/${id}/draw`, { from }),
  discard: (id, card) => http.post(`board/rummy/match/${id}/discard`, { card }),
  declare: (id, card) => http.post(`board/rummy/match/${id}/declare`, { card }),
  drop: (id) => http.post(`board/rummy/match/${id}/drop`, {}),
};
export const pokerSngApi = { ...boardGameApi("pokersng"), move: (id, body) => http.post(`board/pokersng/match/${id}/move`, body) };
// Poker cash tables (seats and buy-ins; not matches).
export const pokerCashApi = {
  tables: () => http.get("board/pokercash/tables", undefined, SILENT),
  table: (id) => http.get(`board/pokercash/table/${id}`, undefined, SILENT),
  sit: (id, buyin) => http.post(`board/pokercash/table/${id}/sit`, { buyin }),
  leave: (id) => http.post(`board/pokercash/table/${id}/leave`, {}),
  topup: (id, amount) => http.post(`board/pokercash/table/${id}/topup`, { amount }),
  sitIn: (id) => http.post(`board/pokercash/table/${id}/sitin`, {}),
  move: (id, body) => http.post(`board/pokercash/table/${id}/move`, body),
  history: () => http.get("board/pokercash/history", undefined, SILENT),
};
// Chemin de fer tables (players hold the bank in turn; stakes per coup, no buy-in).
export const chemmyApi = {
  tables: () => http.get("board/chemmy/tables", undefined, SILENT),
  table: (id) => http.get(`board/chemmy/table/${id}`, undefined, SILENT),
  sit: (id) => http.post(`board/chemmy/table/${id}/sit`, {}),
  leave: (id) => http.post(`board/chemmy/table/${id}/leave`, {}),
  move: (id, body) => http.post(`board/chemmy/table/${id}/move`, body),
  history: () => http.get("board/chemmy/history", undefined, SILENT),
};
export const rummyTourApi = {
  ...boardGameApi("rummytour"),
  draw: (id, from) => http.post(`board/rummytour/match/${id}/draw`, { from }),
  discard: (id, card) => http.post(`board/rummytour/match/${id}/discard`, { card }),
  declare: (id, card) => http.post(`board/rummytour/match/${id}/declare`, { card }),
  drop: (id) => http.post(`board/rummytour/match/${id}/drop`, {}),
};
// Blackjack tables (seats; a bet per round; no buy-in).
export const bjTableApi = {
  tables: () => http.get("board/blackjack/tables", undefined, SILENT),
  table: (id) => http.get(`board/blackjack/table/${id}`, undefined, SILENT),
  sit: (id, seat) => http.post(`board/blackjack/table/${id}/sit`, { seat }),
  leave: (id) => http.post(`board/blackjack/table/${id}/leave`, {}),
  bet: (id, amount) => http.post(`board/blackjack/table/${id}/bet`, { amount }),
  clear: (id) => http.post(`board/blackjack/table/${id}/clear`, {}),
  insure: (id, take) => http.post(`board/blackjack/table/${id}/insure`, { take }),
  decide: (id, action) => http.post(`board/blackjack/table/${id}/decide`, { action }),
  history: () => http.get("board/blackjack/history", undefined, SILENT),
};
// Casino tables against the dealer (one API for every game).
export const dealerApi = {
  tables: (game) => http.get(`board/dealer/${game}/tables`, undefined, SILENT),
  table: (game, id) => http.get(`board/dealer/${game}/table/${id}`, undefined, SILENT),
  sit: (game, id, seat) => http.post(`board/dealer/${game}/table/${id}/sit`, { seat }),
  leave: (game, id) => http.post(`board/dealer/${game}/table/${id}/leave`, {}),
  bet: (game, id, spot, amount) => http.post(`board/dealer/${game}/table/${id}/bet`, { spot, amount }),
  clear: (game, id) => http.post(`board/dealer/${game}/table/${id}/clear`, {}),
  decide: (game, id, choice) => http.post(`board/dealer/${game}/table/${id}/decide`, { choice }),
  history: (game) => http.get(`board/dealer/${game}/history`, undefined, SILENT),
};
export const carromApi = { ...boardGameApi("carrom"), move: (id, body) => http.post(`board/carrom/match/${id}/move`, body) };
/** A turn-based card game on the shared card engine (Gin Rummy, Canasta, …). */
export const cardGameApi = (game) => ({ ...boardGameApi(game), move: (id, body) => http.post(`board/${game}/match/${id}/move`, body) });
export const callbreakApi = { ...boardGameApi("callbreak"), move: (id, body) => http.post(`board/callbreak/match/${id}/move`, body) };
export const clashApi = { ...boardGameApi("clash"), move: (id, body) => http.post(`board/clash/match/${id}/move`, body) };
export const teenPattiApi = {
  ...boardGameApi("teenpatti"),
  see: (id) => http.post(`board/teenpatti/match/${id}/see`, {}),
  bet: (id, raise) => http.post(`board/teenpatti/match/${id}/bet`, { raise }),
  pack: (id) => http.post(`board/teenpatti/match/${id}/pack`, {}),
  show: (id) => http.post(`board/teenpatti/match/${id}/show`, {}),
  sideshow: (id) => http.post(`board/teenpatti/match/${id}/sideshow`, {}),
  answer: (id, accept) => http.post(`board/teenpatti/match/${id}/answer`, { accept }),
};
