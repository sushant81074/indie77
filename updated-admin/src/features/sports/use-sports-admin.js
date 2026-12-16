import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { getStatus, isOnline, on, onStatus, openConnection, request } from "./sports-client";

/** "idle" | "connecting" | "online" | "offline" | "off" */
export const useSportsStatus = () => useSyncExternalStore(onStatus, getStatus);

/**
 * `load()` once connected and again after every reconnect; `events` name the
 * pushes after which the data is asked for again (a push says "this changed",
 * the screen then reads the new picture — nothing runs on a timer).
 */
export const useLive = (load, events = []) => {
  const [data, setData] = useState(null);
  const pending = useRef(false);
  const key = events.join(",");

  const run = useCallback(async () => {
    // Bets arrive in bursts; one read answers all of them.
    if (pending.current) return;
    pending.current = true;
    await new Promise((resolve) => setTimeout(resolve, 150));
    pending.current = false;
    const reply = await load();
    if (reply?.ok) setData(reply);
  }, [load]);

  useEffect(() => openConnection(), []);
  useEffect(() => {
    if (isOnline()) run();
    const offs = [on("connect", run), ...(key ? key.split(",").map((event) => on(event, run)) : [])];
    return () => offs.forEach((off) => off());
  }, [run, key]);

  // `patch` lets a screen apply a push that already carries the new state, without asking again.
  return { data, reload: run, patch: setData };
};

/** The newest bets, kept current by push. */
export const useBetFeed = (filter) => {
  const [bets, setBets] = useState(null);
  const query = JSON.stringify(filter ?? {});

  useEffect(() => openConnection(), []);
  useEffect(() => {
    let live = true;
    const wanted = JSON.parse(query);
    const load = async () => {
      const reply = await request("bets:list", { limit: 100, ...wanted });
      if (live && reply.ok) setBets(reply.bets);
    };
    if (isOnline()) load();
    const offConnect = on("connect", load);
    const offBet = on("bet", (bet) => {
      if (wanted.fixtureId && bet.fixtureId !== wanted.fixtureId) return;
      if (wanted.sport && bet.sport !== wanted.sport) return;
      if (wanted.inPlay !== undefined && Boolean(bet.inPlay) !== wanted.inPlay) return;
      setBets((list) => (list ? [bet, ...list.filter((b) => b.id !== bet.id)].sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt)).slice(0, 200) : list));
    });
    return () => {
      live = false;
      offConnect();
      offBet();
    };
  }, [query]);

  return bets;
};

export { on, request };
