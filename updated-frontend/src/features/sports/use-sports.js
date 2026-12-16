import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { getStatus, isOnline, on, onStatus, openConnection, request } from "./sports-client";

/** "idle" | "connecting" | "online" | "offline" | "off" */
export const useSportsStatus = () => useSyncExternalStore(onStatus, getStatus);

/** Keeps the shared connection open while the calling screen is mounted. */
export const useSportsConnection = (enabled = true) => {
  useEffect(() => (enabled ? openConnection() : undefined), [enabled]);
};

/**
 * Runs `subscribe` now if connected and again after every reconnect, so the
 * screen always holds a fresh snapshot followed by live pushes.
 */
const useSubscription = (subscribe) => {
  useEffect(() => {
    let live = true;
    const run = () => live && subscribe();
    if (isOnline()) run();
    const off = on("connect", run);
    return () => {
      live = false;
      off();
    };
  }, [subscribe]);
};

const LISTED = ["SCHEDULED", "LIVE"];
/** How many mounted screens watch the match list. */
let lobbyWatchers = 0;
const byStart = (a, b) => Number(b.inPlay) - Number(a.inPlay) || new Date(a.startTime) - new Date(b.startTime);

/**
 * Every match that can be bet on, in-play first, each with its headline market
 * (who wins) and live prices; kept current by push while a screen shows it.
 */
export const useLobby = (enabled = true) => {
  useSportsConnection(enabled);
  const [fixtures, setFixtures] = useState(null);

  const subscribe = useCallback(async () => {
    if (!enabled) return;
    const reply = await request("lobby:subscribe", {});
    if (reply.ok) setFixtures(reply.fixtures);
  }, [enabled]);
  useSubscription(subscribe);

  useEffect(() => {
    if (!enabled) return undefined;
    lobbyWatchers += 1;
    const offFixture = on("fixture", (fixture) =>
      setFixtures((list) => {
        if (!list) return list;
        const known = list.find((f) => f.id === fixture.id);
        const rest = list.filter((f) => f.id !== fixture.id);
        // The row itself carries no prices; they come (and stay current) as "headline" pushes.
        return LISTED.includes(fixture.status) ? [...rest, { ...fixture, headline: known?.headline ?? null, stake: known?.stake ?? null }] : rest;
      }),
    );
    const offHeadline = on("headline", ({ fixtureId, market }) => setFixtures((list) => list?.map((f) => (f.id === fixtureId ? { ...f, headline: market } : f)) ?? list));
    return () => {
      offFixture();
      offHeadline();
      // Several screens may watch the list at once (the home table, the sidebar): the
      // server is told to stop only when the last of them goes.
      lobbyWatchers -= 1;
      if (lobbyWatchers === 0) request("lobby:unsubscribe", {});
    };
  }, [enabled]);

  return { fixtures: fixtures ? [...fixtures].sort(byStart) : null };
};

/** One match with its markets; prices and statuses arrive by push. */
export const useFixture = (fixtureId) => {
  useSportsConnection();
  // `stakes`: the smallest and largest stake this player's client allows, by market type.
  const [state, setState] = useState({ fixture: null, markets: null, stakes: null, missing: false });

  const subscribe = useCallback(async () => {
    const reply = await request("fixture:subscribe", { fixtureId });
    if (reply.ok) setState({ fixture: reply.fixture, markets: reply.markets, stakes: reply.stakes ?? null, missing: false });
    else if (reply.code === "NOT_FOUND" || reply.code === "BAD_REQUEST") setState({ fixture: null, markets: null, stakes: null, missing: true });
  }, [fixtureId]);
  useSubscription(subscribe);

  useEffect(() => {
    const offFixture = on("fixture", (fixture) => fixture.id === fixtureId && setState((s) => ({ ...s, fixture })));
    const offMarkets = on("markets", (update) => {
      if (update.fixtureId !== fixtureId) return;
      setState((s) => {
        if (!s.markets) return s;
        const changed = new Map(update.markets.map((m) => [m.id, m]));
        const known = new Set(s.markets.map((m) => m.id));
        return { ...s, markets: [...s.markets.map((m) => changed.get(m.id) ?? m), ...update.markets.filter((m) => !known.has(m.id))].sort((a, b) => a.sortOrder - b.sortOrder) };
      });
    });
    return () => {
      offFixture();
      offMarkets();
      request("fixture:unsubscribe", { fixtureId });
    };
  }, [fixtureId]);

  return state;
};

/** The player's bets, newest first; each bet's progress (accepted, settled…) arrives by push. */
export const useMyBets = () => {
  useSportsConnection();
  const [bets, setBets] = useState(null);

  const subscribe = useCallback(async () => {
    const reply = await request("bets:list", { limit: 100 });
    if (reply.ok) setBets(reply.bets);
  }, []);
  useSubscription(subscribe);

  useEffect(() => on("bet", (bet) => setBets((list) => (list ? [bet, ...list.filter((b) => b.id !== bet.id)].sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt)) : list))), []);

  return { bets };
};

/** What the player has at risk on open sports bets (the exchange top bar's "Exp"), 0 when there are none. */
export const useExposure = () => {
  const { bets } = useMyBets();
  return (bets ?? []).filter((b) => b.status === "PENDING" || b.status === "ACCEPTED").reduce((sum, b) => sum + Number(b.liability ?? b.stake ?? 0), 0);
};

/** Resolves when the server reports the bet's final answer (ACCEPTED or REJECTED), or null after `timeoutMs`. */
export const betOutcome = (betId, timeoutMs = 30000) =>
  new Promise((resolve) => {
    const off = on("bet", (bet) => {
      if (bet.id !== betId || bet.status === "PENDING") return;
      clearTimeout(timer);
      off();
      resolve(bet);
    });
    const timer = setTimeout(() => {
      off();
      resolve(null);
    }, timeoutMs);
  });

export const placeBet = (slip) => request("bet:place", slip);
