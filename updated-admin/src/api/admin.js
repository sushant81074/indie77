import { QUIET, http } from "@/api/client";
import { beginHandshake } from "@/lib/secure-channel";

// Every admin endpoint the panel uses, grouped by screen.

export const accountApi = {
  // Exchanges keys for the encrypted channel (lib/secure-channel.js).
  login: async (body) => {
    const handshake = await beginHandshake();
    const res = await http.post("admin/login", { ...body, client_key: handshake.clientKey }, { skipAuth: true });
    if (res?.status && res.server_key && res.sid) await handshake.finish(res);
    return res;
  },
  logout: () => http.post("admin/log-out", {}, QUIET),
  changePassword: (body) => http.put("admin/change-password", body),
};

export const dashboardApi = {
  counts: () => http.get("admin/fetch-dashboard-count"),
  profitLoss: (params) => http.get("admin/fetch-graph-data", params, QUIET),
};

export const requestsApi = {
  deposits: (params) => http.get("admin/fetch-fund-request", params),
  settleDeposit: (body) => http.put("admin/update-fund-request", body),
  withdrawals: (params) => http.get("admin/fetch-withdrawal", params),
  settleWithdrawal: (body) => http.put("admin/update-withdraw-request", body),
};

export const playersApi = {
  list: (params) => http.get("admin/fetch-user-list", params),
  // Owners, admins and managers add players ({ name, mobile, password, email, agent }).
  add: (body) => http.post("admin/players", body),
  winGoBets: (params) => http.get("admin/fetch-user-bettings", params),
  transactions: (params) => http.get("admin/fetch-user-wallet-tranx", params),
  setStatus: (body) => http.patch("admin/update-user-status", body),
  ban: (userId, body) => http.post(`admin/players/${userId}/ban`, body),
  unban: (userId) => http.post(`admin/players/${userId}/unban`),
  bans: (userId, params) => http.get(`admin/players/${userId}/bans`, params),
  statement: (userId, params) => http.get(`admin/players/${userId}/statement`, params),
  voidPreview: (bet) => http.get("admin/bets/void-preview", { bet }),
  voidBet: (body) => http.post("admin/bets/void", body),
  allBets: (params) => http.get("admin/bets", params),
  adjustBalance: (body) => http.post("admin/update-user-balance", body),
  referred: (userId) => http.get("admin/fetch-refer-history", { userId }),
  team: (userId) => http.get("admin/fetch-team-details", { userId }),
  teamBetting: (params) => http.get("admin/fetch-referral-betting-stats", params),
  agents: () => http.get("admin/agents"),
  assignAgent: (userId, agent) => http.put(`admin/players/${userId}/agent`, { agent }),
  levelWise: (params) => http.get("admin/fetch-referral-level-wise", params),
};

export const gamesApi = {
  list: () => http.get("admin/fetch-games"),
  create: (body) => http.post("admin/create-game", body),
  update: (id, body) => http.put(`admin/update-games/${id}`, body),
  createNumberSeries: (body) => http.post("number/create-number-series", body),
  updateNumberSeries: (body) => http.put("number/update-number-series", body),
};

// Round games share the same tools under their own admin prefix.
// Every game's on/off switch; switching one off refunds its open bets at once.
export const gameSwitchApi = {
  list: () => http.get("game-switch/admin", undefined, QUIET),
  set: (game, on, reason) => http.put(`game-switch/admin/${game}`, { on, reason }),
};

// RTP of the older round games and Aviator (fair odds on every bet).
export const fairRtpApi = {
  get: (game) => http.get(`fair-rtp/admin/${game}`, undefined, QUIET),
  update: (game, rtp) => http.put(`fair-rtp/admin/${game}`, { rtp }),
};

export const roundApi = (prefix) => ({
  current: (params) => http.get(`${prefix}/admin/current-room-stats`, params, QUIET),
  rounds: (params) => http.get(`${prefix}/admin/room-details`, params, QUIET),
  bets: (params) => http.get(`${prefix}/admin/bat-details-byRoom`, params, QUIET),
  chooseWinner: (body) => http.post(`${prefix}/admin/choose-winner`, body),
  options: () => http.get(`${prefix}/admin/options`, undefined, QUIET),
});

export const aviatorApi = {
  setting: () => http.get("aviator/admin/fetch-settings", undefined, QUIET),
  live: () => http.get("aviator/admin/plane-handler", undefined, QUIET),
  currentRound: () => http.get("aviator/admin/fetch-current-plane", undefined, QUIET),
  rounds: (params) => http.get("aviator/admin/fetch-aviator-room-records", params),
  roundBets: (params) => http.get("aviator/admin/fetchBettingRecords", params, QUIET),
  setCrashPoint: (endRange) => http.post("aviator/admin/set-plane-range-manually", { endRange }),
  crashNow: () => http.post("aviator/admin/crashPlane", {}),
  windows: () => http.get("aviator/admin/flying-time"),
  addWindow: (body) => http.post("aviator/admin/add-flying-time", body),
  updateWindow: (body) => http.put("aviator/admin/update-flying-time", body),
};

export const minesApi = {
  settings: () => http.get("mines/admin/game-setting"),
  updateSetting: (id, body) => http.post(`mines/admin/update-game-setting/${id}`, body),
  latestBets: (params) => http.get("mines/admin/fetch-latest-betting-records", params),
  playerBets: (params) => http.get("mines/admin/fetch-betting-records", params),
};

export const plinkoApi = {
  settings: () => http.get("plinko/admin/game-setting"),
  updateSetting: (id, body) => http.post(`plinko/admin/update-game-setting/${id}`, body),
  bets: (params) => http.get("plinko/admin/fetch-betting-records", params),
};

// The platform's crash games (features/crash/games.js).
export const crashAdminApi = {
  overview: () => http.get("crash/admin/overview", undefined, QUIET),
  updateConfig: (game, body) => http.put(`crash/admin/${game}/config`, body),
  // `line`: a two-line game's "a" (Back) or "b" (Lay).
  nextCrash: (game, crashPoint, line) => http.post(`crash/admin/${game}/next-crash`, { crashPoint, ...(line ? { line } : {}) }),
  crashNow: (game, line) => http.post(`crash/admin/${game}/crash-now`, line ? { line } : {}),
  rounds: (game, params) => http.get(`crash/admin/${game}/rounds`, params),
  roundBets: (game, roundNo) => http.get(`crash/admin/${game}/rounds/${roundNo}/bets`),
};

// The lobby card tables (andarbahar, teenpatti, dtl, dragontiger, baccarat, blackjack).
export const tableAdminApi = {
  overview: () => http.get("tables/admin/overview", undefined, QUIET),
  updateConfig: (game, body) => http.put(`tables/admin/${game}/config`, body),
  setResult: (game, outcome) => http.post(`tables/admin/${game}/result`, { outcome }),
  rounds: (game, params) => http.get(`tables/admin/${game}/rounds`, params),
  roundBets: (game, roundNo) => http.get(`tables/admin/${game}/rounds/${roundNo}/bets`),
};

// Lines, Hi-Lo and Goal: settings and every bet.
export const ownGameAdminApi = (key) => ({
  config: () => http.get(`${key}/admin/config`),
  updateConfig: (body) => http.put(`${key}/admin/config`, body),
  bets: (params) => http.get(`${key}/admin/${key === "lines" ? "bets" : "games"}`, params),
});

// The arcade games (Color Prediction, Quick 3D, Coin Flip, Twenty-One...): settings and every play.
export const arcadeAdminApi = (game) => ({
  config: () => http.get(`arcade/admin/${game}/config`),
  updateConfig: (body) => http.put(`arcade/admin/${game}/config`, body),
  plays: (params) => http.get(`arcade/admin/${game}/plays`, params),
});

export const dealAdminApi = {
  overview: () => http.get("deal/admin/overview", undefined, QUIET),
  updateConfig: (body) => http.put("deal/admin/config", body),
  setResult: (value) => http.post("deal/admin/result", { value }),
  rounds: (params) => http.get("deal/admin/rounds", params),
  roundBets: (roundNo) => http.get(`deal/admin/rounds/${roundNo}/bets`),
};

export const bankApi = {
  list: () => http.get("admin/fetch-bank-details"),
  add: (form) => http.postForm("admin/add-bank-details", form),
  update: (body) => http.put("admin/update-bank-details", body),
};

export const settingsApi = {
  payment: () => http.get("admin/get-payment-setting"),
  updatePayment: (body) => http.put("admin/update-payment-setting", body),
  commissionSettings: () => http.get("admin/fetch-commission-setting", undefined, QUIET),
  updateCommissionSetting: (body) => http.put("admin/update-referal-setting", body),
  commissionLevels: () => http.get("admin/fetch-commission-level"),
  createCommissionLevel: (body) => http.post("admin/create-commission-level", body),
  updateCommissionLevel: (id, body) => http.put(`admin/update-commision-level/${id}`, body),
  bonusRules: () => http.get("admin/fund-bonus"),
  saveBonusRule: (body) => http.post("admin/fund-bonus", body),
  deleteBonusRule: (id) => http.delete(`admin/fund-bonus/${id}`),
};

// Poker cash tables: the tables (blinds, buy-ins, rake), their hand logs and players' sessions.
export const pokerCashAdminApi = {
  tables: () => http.get("board/admin/pokercash/tables"),
  createTable: (body) => http.post("board/admin/pokercash/tables", body),
  updateTable: (id, body) => http.put(`board/admin/pokercash/tables/${id}`, body),
  log: (id) => http.get(`board/admin/pokercash/tables/${id}/log`),
  sessions: (params) => http.get("board/admin/pokercash/sessions", params),
};

// Chemin de fer tables: the tables (banks, stakes, commission), their coup logs and every stake.
export const chemmyAdminApi = {
  tables: () => http.get("board/admin/chemmy/tables"),
  createTable: (body) => http.post("board/admin/chemmy/tables", body),
  updateTable: (id, body) => http.put(`board/admin/chemmy/tables/${id}`, body),
  log: (id) => http.get(`board/admin/chemmy/tables/${id}/log`),
  stakes: (params) => http.get("board/admin/chemmy/stakes", params),
};

// Blackjack tables: the tables (limits, timers), their round logs and every bet.
export const bjAdminApi = {
  tables: () => http.get("board/admin/blackjack/tables"),
  createTable: (body) => http.post("board/admin/blackjack/tables", body),
  updateTable: (id, body) => http.put(`board/admin/blackjack/tables/${id}`, body),
  log: (id) => http.get(`board/admin/blackjack/tables/${id}/log`),
  bets: (params) => http.get("board/admin/blackjack/bets", params),
};

// Casino tables against the dealer: every game's tables, round logs and bets.
export const dealerAdminApi = {
  tables: (params) => http.get("board/admin/dealer/tables", params),
  createTable: (body) => http.post("board/admin/dealer/tables", body),
  updateTable: (id, body) => http.put(`board/admin/dealer/tables/${id}`, body),
  log: (id) => http.get(`board/admin/dealer/tables/${id}/log`),
  bets: (params) => http.get("board/admin/dealer/bets", params),
};

// Multiplayer board games (snakes, ludo): tables (lobby tiers) and matches.
export const boardAdminApi = (game) => ({
  tables: () => http.get(`board/admin/${game}/tables`),
  createTable: (body) => http.post(`board/admin/${game}/tables`, body),
  updateTable: (id, body) => http.put(`board/admin/${game}/tables/${id}`, body),
  matches: (params) => http.get(`board/admin/${game}/matches`, params),
  match: (id) => http.get(`board/admin/${game}/matches/${id}`),
  cancel: (id) => http.post(`board/admin/${game}/matches/${id}/cancel`, {}),
});

// An agent's own players (agents only).
export const agentApi = {
  summary: () => http.get("admin/agent/summary"),
  players: (params) => http.get("admin/agent/players", params),
  player: (id) => http.get(`admin/agent/players/${id}`),
  statement: (id, params) => http.get(`admin/agent/players/${id}/statement`, params),
  // An agent makes a player ID; it is always their own ({ name, mobile, password, email }).
  addPlayer: (body) => http.post("admin/agent/players", body),
};

// Commissions of managers and agents: statements for a period, closing periods into invoices,
// marking invoices paid, and the panel's share (services/commission.service.js on the API).
export const commissionsApi = {
  overview: (params) => http.get("admin/commissions", params),
  statement: (params) => http.get("admin/commissions/statement", params),
  saveSettings: (body) => http.put("admin/commissions/settings", body),
  close: (body) => http.post("admin/commissions/close", body),
  reopen: (body) => http.post("admin/commissions/reopen", body),
  invoices: (params) => http.get("admin/commissions/invoices", params),
  setPaid: (id, body) => http.patch(`admin/commissions/invoices/${id}`, body),
  // An agent's own commission: this period so far, and its invoices.
  mine: () => http.get("admin/agent/commissions"),
};

// The signed-in admin's role, and the panel's own admins (owners only).
export const teamApi = {
  me: () => http.get("admin/me", undefined, QUIET),
  list: () => http.get("admin/team"),
  add: (body) => http.post("admin/team", body),
  update: (id, body) => http.patch(`admin/team/${id}`, body),
};

// The player site's notice, lobby order and sign-up switch (owners and admins).
export const siteApi = {
  get: () => http.get("admin/site"),
  saveNotice: (body) => http.put("admin/site/notice", body),
  saveLobby: (body) => http.put("admin/site/lobby", body),
  saveSignup: (open) => http.put("admin/site/signup", { open }),
  saveHelp: (whatsapp) => http.put("admin/site/help", { whatsapp }),
  // Home banners: images go to S3; the list's order, titles, links and on/off are saved together.
  addBanner: (form) => http.postForm("admin/site/banners", form),
  saveBanners: (items) => http.put("admin/site/banners", { items }),
  removeBanner: (id) => http.delete(`admin/site/banners/${id}`),
};
