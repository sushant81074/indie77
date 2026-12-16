import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import { socketUrl } from "@/config/env";
import { refreshProfile } from "@/features/account/profile-query";
import { checkPanelStatus } from "@/features/panel/panel-status";
import { orderedOpener } from "@/lib/secure-channel";
import { getAccessToken } from "@/stores/session-store";

// One connection per namespace (and query, e.g. a crash game's `?game=`),
// shared by every component that needs it and closed when the last one
// unmounts.
const connections = new Map();
const RETRY_MS = 2000;

// One connection per namespace, query and session token.
const keyOf = (namespace, options) => `${namespace}?${new URLSearchParams(options?.query ?? {})}#${getAccessToken() ?? ""}`;

// Connections sign in with the session token; the server seals every
// message with the session's key, opened here in arrival order. If the
// server drops the connection (signed in on another device), a profile
// check makes the API client sign this device out.
function acquire(key, namespace, options) {
  let entry = connections.get(key);
  if (!entry) {
    const socket = io(socketUrl(namespace), { transports: ["websocket"], ...options, auth: { token: getAccessToken() } });
    socket.openInOrder = orderedOpener();
    socket.on("disconnect", async (reason) => {
      if (reason !== "io server disconnect") return;
      // The profile check signs this device out if its session really ended;
      // if the session is still good, the connection comes back.
      const token = getAccessToken();
      await refreshProfile().catch(() => {});
      if (token && getAccessToken() === token) {
        setTimeout(() => {
          if (connections.get(key)?.socket === socket && !socket.connected && !socket.active) socket.connect();
        }, RETRY_MS);
      }
    });
    socket.on("connect_error", (error) => {
      // The profile request then signs this device out and says why.
      if (error?.message === "SESSION_ENDED" || error?.message === "ACCOUNT_BANNED") {
        refreshProfile();
        return;
      }
      // The provider has switched the site off: the notice covers it; try now and then.
      const suspended = error?.message === "PANEL_SUSPENDED";
      if (suspended) checkPanelStatus();
      // A connection the server refused (e.g. while it was starting up) is
      // not retried by socket.io itself: try again shortly, or the game
      // would never hear of new rounds until the app is reopened.
      if (!socket.active) {
        setTimeout(() => {
          if (connections.get(key)?.socket === socket && !socket.connected && !socket.active) socket.connect();
        }, suspended ? 30_000 : RETRY_MS);
      }
    });
    entry = { socket, refs: 0 };
    connections.set(key, entry);
  } else if (!entry.socket.connected && !entry.socket.active) {
    // A shared connection that gave up: bring it back for the new page.
    entry.socket.connect();
  }
  entry.refs += 1;
  return entry.socket;
}

function release(key) {
  const entry = connections.get(key);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs <= 0) {
    entry.socket.disconnect();
    connections.delete(key);
  }
}

export function useGameSocket(namespace, options) {
  const [socket, setSocket] = useState(null);
  const optionsRef = useRef(options);
  const key = keyOf(namespace, options);
  useEffect(() => {
    const instance = acquire(key, namespace, optionsRef.current);
    setSocket(instance);
    return () => release(key);
  }, [key, namespace]);
  return socket;
}

// Subscribes `handler` to `event`; the latest handler is always used.
export function useSocketEvent(socket, event, handler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!socket || !event) return undefined;
    const listener = (payload) => socket.openInOrder(payload, (data) => handlerRef.current(data));
    socket.on(event, listener);
    return () => socket.off(event, listener);
  }, [socket, event]);
}

// While a page's connection is down it reloads its state this often, so a
// round never runs on (a crash multiplier climbing forever) without events.
const OFFLINE_POLL_MS = 3000;

/**
 * Calls `handler` each time the connection comes back after a drop (not on
 * the first connect), so a page can reload what it may have missed, and
 * every few seconds while the connection is down.
 */
export function useSocketReconnect(socket, handler) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    if (!socket) return undefined;
    let first = !socket.connected;
    const listener = () => {
      if (first) {
        first = false;
        return;
      }
      handlerRef.current();
    };
    socket.on("connect", listener);
    const poll = setInterval(() => {
      if (!socket.connected) handlerRef.current();
    }, OFFLINE_POLL_MS);
    return () => {
      clearInterval(poll);
      socket.off("connect", listener);
    };
  }, [socket]);
}
