import { io } from "socket.io-client";

import { sportsApi } from "@/api/sports";
import { getAccessToken, useSessionStore } from "@/stores/session-store";
import { refreshProfile, setWallet } from "@/features/account/profile-query";

// One live connection to the sportsbook, shared by every sports screen.
//
// The server pushes everything (matches, prices, the player's bets, the
// balance); this module never asks twice. A screen asks once — `request()`
// returns the server's acknowledgement — and then listens with `on()`.
//
// The connection is opened with a sports token from the main API. When that
// token runs out the server says so and closes; a new token is fetched and the
// connection reopened, after which every screen re-subscribes ("connect").

/** idle → connecting → online ⇄ offline, or "off" when sports is not available. */
let status = "idle";
let socket = null;
let opening = null;
let users = 0;
let closeTimer = null;
const statusListeners = new Set();
const handlers = new Map(); // event -> Set(handler)

const setStatus = (next) => {
  if (status === next) return;
  status = next;
  statusListeners.forEach((fn) => fn(next));
};

const dispatch = (event, data) => handlers.get(event)?.forEach((fn) => fn(data));

// Guests watch with a view-only pass (no bets); a signed-in player gets their own player pass.
const isRealAccount = () => Boolean(getAccessToken());

const freshToken = async () => {
  const fail = (code, message) => Object.assign(new Error(message ?? "Sports is not available right now."), { code });
  let res;
  try {
    res = await (isRealAccount() ? sportsApi.session() : sportsApi.guestSession());
  } catch (error) {
    // 503: sports is switched off on this server. 404: a server from before sports existed.
    // Anything else (no network, a server error) is a failure to reach it, not "off".
    const http = error?.response?.status;
    throw fail(http === 503 || http === 404 ? "SPORTS_OFF" : "UNREACHABLE", error?.response?.data?.message);
  }
  if (!res?.status || !res.data?.token) throw fail(res?.code ?? "SPORTS_OFF", res?.message);
  return res.data;
};

/** Token ran out (or was never valid here): get a new one and carry on. */
const reconnectWithNewToken = async () => {
  if (!socket) return;
  try {
    const { token } = await freshToken();
    if (!socket) return;
    socket.auth = { token };
    socket.connect();
  } catch {
    setStatus("offline");
    // The session itself may be over: the profile request finds out and signs out if so.
    refreshProfile();
  }
};

const open = async () => {
  setStatus("connecting");
  let pass;
  try {
    pass = await freshToken();
  } catch (error) {
    setStatus(error.code === "SPORTS_OFF" ? "off" : "offline");
    throw error;
  }
  // `path` is where the sportsbook's socket is served on that host (it may sit beside the API's own).
  // A dev site run against a remote server (VITE_SPORTS_VIA_PROXY) connects to itself and lets
  // its dev proxy carry the socket on, as the server's own address may not be reachable directly.
  const origin = import.meta.env.DEV && import.meta.env.VITE_SPORTS_VIA_PROXY ? window.location.origin : String(pass.url);
  const next = io(`${origin.replace(/\/+$/, "")}/sports`, { path: pass.path ?? "/socket.io", auth: { token: pass.token }, transports: ["websocket"] });
  socket = next;
  next.on("connect", () => {
    setStatus("online");
    dispatch("connect");
  });
  next.on("disconnect", (reason) => {
    setStatus("offline");
    // The server closed it on purpose (token expired, session ended): the automatic retry does not apply.
    if (reason === "io server disconnect") reconnectWithNewToken();
  });
  next.on("connect_error", (error) => {
    setStatus("offline");
    if (error.message === "TOKEN_EXPIRED" || error.message === "TOKEN_INVALID") reconnectWithNewToken();
    else if (error.message === "SESSION_ENDED") refreshProfile();
    // Anything else is the network: socket.io keeps retrying by itself.
  });
  // The wallet lives on the main API; the sportsbook reports the balance after each bet or payout.
  next.on("balance", ({ balance }) => setWallet({ wallet_balance: balance }));
  next.onAny((event, data) => dispatch(event, data));
};

const close = () => {
  socket?.close();
  socket = null;
  opening = null;
  setStatus("idle");
};

/** A screen starts using the connection. Returns the function that ends its use. */
export const openConnection = () => {
  users += 1;
  clearTimeout(closeTimer);
  if (!socket && !opening) opening = open().catch(() => (opening = null));
  return () => {
    users -= 1;
    // Moving between sports screens keeps the connection; leaving the section closes it.
    if (users <= 0) closeTimer = setTimeout(() => users <= 0 && close(), 3000);
  };
};

/** Ask the server once; resolves with its acknowledgement `{ ok, ... }`. */
export const request = (event, payload) =>
  new Promise((resolve) => {
    if (!socket?.connected) return resolve({ ok: false, code: "OFFLINE", message: "Not connected. Please try again in a moment." });
    socket.timeout(15000).emit(event, payload, (error, reply) => resolve(error ? { ok: false, code: "TIMEOUT", message: "The server did not answer. Please try again." } : reply));
  });

/** Listen for a pushed event ("connect", "fixture", "markets", "bet", "session"). Returns the unsubscribe. */
export const on = (event, handler) => {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event).add(handler);
  return () => handlers.get(event)?.delete(handler);
};

export const onStatus = (handler) => {
  statusListeners.add(handler);
  return () => statusListeners.delete(handler);
};
export const getStatus = () => status;

// Signing in, out, or into or out of a demo changes which pass the connection needs: reopen it.
let passKind = isRealAccount();
useSessionStore.subscribe(() => {
  const next = isRealAccount();
  if (next === passKind) return;
  passKind = next;
  if (socket) {
    close();
    if (users > 0) opening = open().catch(() => (opening = null));
  }
});
export const isOnline = () => Boolean(socket?.connected);
