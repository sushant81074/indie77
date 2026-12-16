const { Server } = require("socket.io");

const User = require("../models/user.model");
const { publish, subscribe, INSTANCE } = require("./bus");
const sportsbook = require("./sportsbook");
const { seal, sessionOf, touchSession } = require("./secure-channel");
const { readSessionToken } = require("./tokens");

// Socket.IO namespaces and the room each one's clients join on connect.
const NAMESPACES = {
  aviator: { path: "/aviator", room: "aviator_room" },
  color: { path: "/color", room: "color_room" },
  k3: { path: "/k3", room: "k3_room" },
  fived: { path: "/fived", room: "fived_room" },
  dragonTiger: { path: "/dragon_tiger", room: "dragonTiger" },
  andarBahar: { path: "/andar-bhar", room: "andarBhar" },
  carRoulette: { path: "/car-roulette", room: "carRoulette" },
  zooRoulette: { path: "/zoo-roulette", room: "zooRoulette" },
  sevenUpDown: { path: "/sevenUp-down", room: "sevenUpDown" },
  roulette: { path: "/roulette", room: "Roulette" },
};

// Crash games and card tables each share one namespace; viewers join their
// game's room (`/crash?game=jetx` → "crash:jetx", `/tables?game=baccarat`
// → "tables:baccarat", `/deal?game=bankersdeal` → "deal:bankersdeal").
const GAME_ROOM_PATHS = { crash: "/crash", tables: "/tables", deal: "/deal" };

// Rooms a connection may join only if it belongs there: `/board?match=<id>`
// joins "board:<id>" when the player sits at that match.
const LIVE_PATHS = { board: "/board" };

// Every signed-in page keeps one connection here, whatever game it shows,
// so the server can reach the player at once (e.g. to end a banned
// player's session in the middle of a game).
const ACCOUNT_PATH = "/account";

let io;

// Every connection must belong to a signed-in player's current session; its
// messages are sealed with that session's key (core/secure-channel.js).
const authorize = async (socket, next) => {
  try {
    // The provider has suspended the panel (core/platform.js).
    if ((await require("./platform").currentState()).level === "suspended") return next(new Error("PANEL_SUSPENDED"));
    // A game connection belongs to its session (2 days from its latest use), so
    // an access token that ran out a moment ago doesn't drop a live game.
    const { payload } = readSessionToken(String(socket.handshake.auth?.token ?? ""));
    const session = await sessionOf(payload.sid);
    if (!session || session.kind !== "user" || session.account !== String(payload.user?.userId)) return next(new Error("SESSION_ENDED"));
    const account = await User.findById(session.account).select("status ban is_deleted active_session mobile email").lean();
    if (account?.status === false) return next(new Error("ACCOUNT_BANNED"));
    // Required here, not at the top: the blocklist bans through this module.
    if (account && (await require("./blocklist").enforce(account))) return next(new Error("ACCOUNT_BANNED"));
    if (!account || account.is_deleted || account.active_session !== payload.sid) return next(new Error("SESSION_ENDED"));
    await touchSession(payload.sid);
    socket.data.sid = payload.sid;
    socket.data.account = session.account;
    socket.data.key = session.key;
    next();
  } catch {
    next(new Error("SESSION_ENDED"));
  }
};

const pathOf = (namespace) => GAME_ROOM_PATHS[namespace] ?? LIVE_PATHS[namespace] ?? NAMESPACES[namespace].path;
const allPaths = () => [ACCOUNT_PATH, ...Object.values(GAME_ROOM_PATHS), ...Object.values(LIVE_PATHS), ...Object.values(NAMESPACES).map((n) => n.path)];

/** Sends one connection an event, sealed with its own key. */
const sendTo = (socket, event, text) => socket.emit(event, { enc: seal(socket.data.key, text, "socket") });

/** Sends every connection in a room the event (the payload is serialised once). */
const sendToRoom = (path, room, event, payload) => {
  if (!io) return;
  const nsp = io.of(path);
  const members = nsp.adapter.rooms.get(room);
  if (!members?.size) return;
  const text = JSON.stringify(payload ?? null);
  for (const id of members) {
    const socket = nsp.sockets.get(id);
    if (socket?.data.key) sendTo(socket, event, text);
  }
};

/**
 * Attaches Socket.IO to the HTTP server. `onAviatorConnect` returns the
 * current Aviator round, and `gameRooms[namespace].snapshot(game)` a game's
 * state, so new viewers are brought up to date immediately.
 */
const initRealtime = (server, { onAviatorConnect, gameRooms = {}, liveRooms = {} } = {}) => {
  io = new Server(server);
  for (const path of allPaths()) io.of(path).use(authorize);
  // Kicks published by any instance (this one acts on its own straight away).
  subscribe(KICK_TOPIC, ({ account, event, notice, from }) => {
    if (from !== INSTANCE) dropAccount(account, event, notice);
  });
  // gameRooms: { crash: { games: [...], snapshot(game) }, tables: { ... } }
  for (const [namespace, { games, snapshot }] of Object.entries(gameRooms)) {
    io.of(GAME_ROOM_PATHS[namespace]).on("connection", async (socket) => {
      const game = String(socket.handshake.query?.game ?? "");
      if (!games.includes(game)) return socket.disconnect(true);
      socket.join(`${namespace}:${game}`);
      if (snapshot) sendTo(socket, "state", JSON.stringify((await snapshot(game).catch(() => null)) ?? null));
    });
  }
  // liveRooms: { board: { roomOf(socket) → room name or null, snapshot(room, socket) → { event, payload } } }
  for (const [namespace, { roomOf, snapshot }] of Object.entries(liveRooms)) {
    io.of(LIVE_PATHS[namespace]).on("connection", async (socket) => {
      const room = await roomOf(socket).catch(() => null);
      if (!room) return socket.disconnect(true);
      socket.join(room);
      const first = snapshot ? await snapshot(room, socket).catch(() => null) : null;
      if (first) sendTo(socket, first.event, JSON.stringify(first.payload ?? null));
    });
  }
  for (const [key, { path, room }] of Object.entries(NAMESPACES)) {
    io.of(path).on("connection", async (socket) => {
      socket.join(room);
      if (key === "aviator" && onAviatorConnect) {
        const state = await onAviatorConnect();
        sendToRoom(path, room, "initialGame", state);
      }
    });
  }
  return io;
};

// Broadcasts to everyone watching a game.
const broadcast = (namespace, event, payload) => {
  const { path, room } = NAMESPACES[namespace];
  sendToRoom(path, room, event, payload);
};

// Broadcasts to one room of a namespace (the crash games' and tables' per-game rooms).
const broadcastRoom = (namespace, room, event, payload) => sendToRoom(pathOf(namespace), room, event, payload);

/**
 * Sends every connection in a room its own version of the event:
 * `payloadOf(account)` (e.g. a card game where each player sees only their
 * own hand). Built once per account.
 */
const broadcastRoomEach = (namespace, room, event, payloadOf) => {
  if (!io) return;
  const nsp = io.of(pathOf(namespace));
  const members = nsp.adapter.rooms.get(room);
  if (!members?.size) return;
  const texts = new Map();
  for (const id of members) {
    const socket = nsp.sockets.get(id);
    if (!socket?.data.key) continue;
    const account = socket.data.account;
    if (!texts.has(account)) texts.set(account, JSON.stringify(payloadOf(account) ?? null));
    sendTo(socket, event, texts.get(account));
  }
};

/** Drops every live connection of a session (signed in elsewhere, or logged out). */
const disconnectSession = (sid) => {
  // The sportsbook holds its own connections for this session.
  if (sid) sportsbook.sessionEnded({ sid, reason: "SESSION_ENDED" });
  if (!io || !sid) return;
  for (const path of allPaths()) {
    for (const socket of io.of(path).sockets.values()) if (socket.data.sid === sid) socket.disconnect(true);
  }
};

const KICK_TOPIC = "kick-account";

/**
 * Sends each of this instance's live connections of `account` the sealed
 * `event` with `notice`, then drops them. Returns how many were dropped.
 */
const dropAccount = (account, event, notice) => {
  if (!io || !account) return 0;
  const text = JSON.stringify(notice ?? null);
  let dropped = 0;
  for (const path of allPaths()) {
    for (const socket of io.of(path).sockets.values()) {
      if (socket.data.account !== String(account)) continue;
      if (socket.data.key) sendTo(socket, event, text);
      socket.disconnect(true);
      dropped += 1;
    }
  }
  return dropped;
};

/**
 * Ends every live connection of a player on every instance: each page gets
 * `event` (e.g. "account_banned") first, so it can say why and leave the game.
 * Returns the connections dropped on this instance.
 */
const kickAccount = (account, event, notice) => {
  sportsbook.sessionEnded({ userId: account, reason: event === "account_banned" ? "ACCOUNT_BANNED" : "SESSION_ENDED" });
  const dropped = dropAccount(account, event, notice);
  publish(KICK_TOPIC, { account: String(account), event, notice }).catch((error) => console.error("Kick publish failed:", error.message));
  return dropped;
};

/** Sends every live connection on this instance `event` with `notice`, then drops it (a suspended panel). */
const dropEveryone = (event, notice) => {
  if (!io) return 0;
  const text = JSON.stringify(notice ?? null);
  let dropped = 0;
  for (const path of allPaths()) {
    for (const socket of io.of(path).sockets.values()) {
      if (socket.data.key) sendTo(socket, event, text);
      socket.disconnect(true);
      dropped += 1;
    }
  }
  return dropped;
};

module.exports = { dropEveryone, initRealtime, broadcast, broadcastRoom, broadcastRoomEach, disconnectSession, kickAccount, NAMESPACES, ACCOUNT_PATH };
