import { useCallback, useEffect, useRef, useState } from "react";

import { refreshProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";

// The multiplayer board pages' state: the live match, the result, banners and the lobby.

/**
 * A match kept live: the socket's updates (older ones ignored), a reload on
 * reconnect and a slow poll beside it, and the server's clock.
 */
export function useLiveMatch(initial, api) {
  const [match, setMatch] = useState(initial);
  const mySeat = useRef(initial.my_seat);
  const offset = useRef((initial.server_time ?? Date.now()) - Date.now());
  const [now, setNow] = useState(Date.now());

  const accept = useCallback((m) => {
    if (!m) return;
    offset.current = (m.server_time ?? Date.now()) - Date.now();
    setMatch((old) => {
      if (old && m.turn_no < old.turn_no && m.status === old.status) return old;
      return { ...m, my_seat: m.my_seat ?? old?.my_seat ?? mySeat.current };
    });
  }, []);

  const socket = useGameSocket("board", { query: { match: initial.id } });
  useSocketEvent(socket, "match", accept);
  useSocketReconnect(socket, () => api.match(initial.id).then((res) => accept(res?.data)).catch(() => {}));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (match.status === "finished" || match.status === "cancelled") return undefined;
    const timer = setInterval(() => api.match(initial.id).then((res) => accept(res?.data)).catch(() => {}), 8000);
    return () => clearInterval(timer);
  }, [match.status, initial.id, accept, api]);

  return { match, accept, serverNow: now + offset.current };
}

/** Shows the result once the last move has played out (not `busy`), with its sound. */
export function useResult(match, busy) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (match.status === "finished" && !busy) {
      const timer = setTimeout(() => {
        setShow(true);
        refreshProfile();
        const mine = match.players[match.my_seat];
        if (mine?.payout > 0) sfx.bigWin();
        else sfx.lose();
      }, 700);
      return () => clearTimeout(timer);
    }
    if (match.status === "cancelled") refreshProfile();
    return undefined;
  }, [match.status, busy, match.players, match.my_seat]);
  return show;
}

/** A short message over the board. */
export function useBanner() {
  const [banner, setBanner] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback((text, tone = "info") => {
    clearTimeout(timer.current);
    setBanner({ text, tone, key: Date.now() });
    timer.current = setTimeout(() => setBanner(null), 1700);
  }, []);
  return [banner, say];
}

/**
 * The page around a game's lobby and match: loads the lobby (and the match
 * the player is in), joins tables, and goes back to the lobby after.
 */
export function useBoardLobby(api, { onJoined } = {}) {
  const [data, setData] = useState(null);
  const [match, setMatch] = useState(null);
  const [joining, setJoining] = useState(null);
  const [history, setHistory] = useState([]);

  const loadLobby = useCallback(async () => {
    const res = await api.lobby().catch(() => null);
    if (!res?.data) return;
    setData(res.data);
    if (res.data.current) setMatch((m) => m ?? res.data.current);
  }, [api]);
  const loadHistory = useCallback(() => api.history().then((res) => setHistory(res?.data ?? [])).catch(() => {}), [api]);
  useEffect(() => {
    loadLobby();
    loadHistory();
  }, [loadLobby, loadHistory]);
  // The lobby's waiting counts stay fresh while nobody is in a match.
  useEffect(() => {
    if (match) return undefined;
    const timer = setInterval(loadLobby, 6000);
    return () => clearInterval(timer);
  }, [match, loadLobby]);

  const join = async (tableId) => {
    setJoining(tableId);
    try {
      const res = await api.join(tableId);
      onJoined?.(res);
      if (res?.data) {
        sfx.chip();
        setMatch(res.data);
      }
    } catch {
      // The API client says why (balance, closed table).
    } finally {
      setJoining(null);
    }
  };
  const exit = () => {
    setMatch(null);
    loadLobby();
    loadHistory();
  };
  const again = (tableId) => {
    setMatch(null);
    loadHistory();
    join(tableId);
  };
  return { data, match, joining, history, join, exit, again };
}

/** The sounds of a match: a swell as it starts, a nudge when it's your turn. */
export function useNudges(match, myTurn, busy, startIn) {
  useEffect(() => {
    if (match.status === "playing" && startIn > 0) sfx.swell();
    // Once, when the match starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.status]);
  useEffect(() => {
    if (myTurn && !busy) sfx.count();
  }, [myTurn, busy, match.turn_no]);
}
