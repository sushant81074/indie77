import { useCallback, useEffect, useState } from "react";

import { isOnline, on, openConnection, request } from "@/features/sports/sports-client";

// Fantasy runs on the sportsbook's socket, like sports betting: a screen asks
// once for a snapshot and is then kept current by pushes. Nothing polls.

/** Runs `load` now if connected, again after every reconnect, and whenever one of `events` arrives. */
const useSnapshot = (load, events = []) => {
  const key = events.join(",");
  useEffect(() => openConnection(), []);
  useEffect(() => {
    let live = true;
    const run = () => live && load();
    if (isOnline()) run();
    const offs = [on("connect", run), ...(key ? key.split(",").map((event) => on(event, run)) : [])];
    return () => {
      live = false;
      offs.forEach((off) => off());
    };
  }, [load, key]);
};

/** Matches that have contests to join or follow. */
export const useFantasyLobby = () => {
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => {
    const reply = await request("fantasy:lobby", {});
    if (reply.ok) setRows(reply.fixtures);
  }, []);
  // "fantasy:changed": a contest opened, filled, started or finished somewhere.
  useSnapshot(load, ["fantasy:changed"]);
  useEffect(() => () => void request("fantasy:lobby:leave", {}), []);
  return rows;
};

const upsert = (list, item) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]);

/**
 * One match: its rules, players, contests, and the player's own teams and entries.
 * Line-ups, points, spots and the player's entries arrive by push.
 */
export const useFantasyFixture = (fixtureId) => {
  const [state, setState] = useState({ data: null, missing: false });
  const load = useCallback(async () => {
    const reply = await request("fantasy:fixture:subscribe", { fixtureId });
    if (reply.ok) setState({ data: reply, missing: false });
    else if (reply.code === "NOT_FOUND" || reply.code === "BAD_REQUEST") setState({ data: null, missing: true });
  }, [fixtureId]);
  useSnapshot(load);

  useEffect(() => {
    const patch = (change) => setState((s) => (s.data ? { ...s, data: { ...s.data, ...change(s.data) } } : s));
    const offs = [
      on("fixture", (fixture) => fixture.id === fixtureId && patch(() => ({ fixture }))),
      on("fantasy:players", (update) => update.fixtureId === fixtureId && patch(() => ({ players: update.players }))),
      on("fantasy:contests", (update) => update.fixtureId === fixtureId && patch(() => ({ contests: update.contests }))),
      on("fantasy:entry", (entry) => entry.fixtureId === fixtureId && patch((d) => ({ entries: upsert(d.entries, entry) }))),
    ];
    return () => {
      offs.forEach((off) => off());
      request("fantasy:fixture:unsubscribe", { fixtureId });
    };
  }, [fixtureId]);

  const setTeams = useCallback((teams) => setState((s) => (s.data ? { ...s, data: { ...s.data, teams } } : s)), []);
  return { ...state, setTeams, reload: load };
};

/** One contest with its standings, live. */
export const useContest = (contestId) => {
  const [state, setState] = useState({ data: null, missing: false });
  const load = useCallback(async () => {
    const reply = await request("fantasy:contest:subscribe", { contestId });
    if (reply.ok) setState({ data: reply, missing: false });
    else if (reply.code === "NOT_FOUND" || reply.code === "BAD_REQUEST") setState({ data: null, missing: true });
  }, [contestId]);
  useSnapshot(load);

  useEffect(() => {
    const patch = (change) => setState((s) => (s.data ? { ...s, data: { ...s.data, ...change(s.data) } } : s));
    const offs = [
      on("fantasy:leaderboard", (update) => update.contestId === contestId && patch(() => ({ contest: update.contest, leaderboard: update.rows }))),
      on("fantasy:entry", (entry) => entry.contestId === contestId && patch((d) => ({ entries: upsert(d.entries, entry) }))),
      on("fixture", (fixture) => patch((d) => (d.fixture.id === fixture.id ? { fixture } : {}))),
    ];
    return () => {
      offs.forEach((off) => off());
      request("fantasy:contest:unsubscribe", { contestId });
    };
  }, [contestId]);
  return state;
};

/** The player's entries in every contest, newest first. */
export const useMyEntries = () => {
  const [entries, setEntries] = useState(null);
  const load = useCallback(async () => {
    const reply = await request("fantasy:entries:list", {});
    if (reply.ok) setEntries(reply.entries);
  }, []);
  useSnapshot(load);
  useEffect(() => on("fantasy:entry", (entry) => setEntries((list) => (list ? upsert(list, entry) : list))), []);
  return entries;
};

// A fresh id per join: sending it again (a retry) can never take the fee twice.
// (crypto.randomUUID needs https; this also works on a plain-http test site.)
const newRef = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

/**
 * Enters a team in a contest and waits for the wallet's answer.
 * Resolves `{ ok: true, entry }` once joined, or `{ ok: false, message }`.
 */
export const joinContest = async (contestId, teamId) => {
  const reply = await request("fantasy:join", { clientRef: newRef(), contestId, teamId });
  if (!reply.ok) return reply;
  if (reply.entry.status !== "PENDING") return settled(reply.entry);
  return new Promise((resolve) => {
    const off = on("fantasy:entry", (entry) => {
      if (entry.id !== reply.entry.id || entry.status === "PENDING") return;
      clearTimeout(timer);
      off();
      resolve(settled(entry));
    });
    const timer = setTimeout(() => {
      off();
      resolve({ ok: true, entry: reply.entry, waiting: true });
    }, 30000);
  });
};
const settled = (entry) => (entry.status === "REJECTED" ? { ok: false, message: entry.rejectReason ?? "You could not be entered." } : { ok: true, entry });

export const saveTeam = (team) => request("fantasy:team:save", team);
export const deleteTeam = (teamId) => request("fantasy:team:delete", { teamId });
export const viewTeam = (teamId) => request("fantasy:team:get", { teamId });
