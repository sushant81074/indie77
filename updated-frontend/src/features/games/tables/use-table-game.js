import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { tableApi } from "@/api/games";
import { refreshProfile, setWallet } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";
import { useExitGuard } from "@/features/games/shared/exit-guard";

const RETRY_MS = 3000;

const HISTORY = 24;

/**
 * Live state of a card table: the round, its stakes, recent results and the
 * player's own bets, from /tables?game=… (`round`, `stakes`, `result`).
 */
export function useTableGame(game) {
  const api = useMemo(() => tableApi(game), [game]);
  const queryClient = useQueryClient();
  const socket = useGameSocket("tables", { query: { game } });
  const [config, setConfig] = useState(null);
  const [round, setRound] = useState(null);
  const [history, setHistory] = useState([]);
  const [stakes, setStakes] = useState({});
  const [mine, setMine] = useState([]);
  // A table dealt from a real shoe (Baccarat Live): where the shoe stands and its roads.
  const [shoe, setShoe] = useState(null);
  const offset = useRef(0);
  // Until a settled round's reveal has played, its result stays out of the
  // history strip and its winnings out of the shown balance.
  const revealEnd = useRef(0);
  const timers = useRef([]);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, Math.max(0, ms)));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const serverMs = () => Date.now() + offset.current;
  const revealEndOf = (r) => (r?.status === "settled" && r.settled_at ? new Date(r.settled_at).getTime() + (r.reveal_ms ?? 0) : 0);

  const showHistory = useCallback((list, r) => {
    const end = revealEndOf(r);
    const wait = end - serverMs();
    if (wait > 0 && r) {
      setHistory(list.filter((h) => h.round_no !== r.round_no));
      later(() => setHistory(list), wait);
    } else setHistory(list);
     
  }, []);

  const apply = useCallback(
    (data, withMine) => {
      if (!data) return;
      offset.current = data.serverTime - Date.now();
      setConfig(data.config);
      setRound(data.round);
      showHistory(data.history ?? [], data.round);
      revealEnd.current = Math.max(revealEnd.current, revealEndOf(data.round));
      setStakes(data.stakes ?? {});
      if (data.shoe !== undefined) setShoe(data.shoe);
      if (withMine) setMine(data.mine ?? []);
    },
     
    [showHistory],
  );

  // A first load that fails (the server briefly unreachable) is retried every
  // few seconds, so the table never sits without its settings and round.
  const retry = useRef(null);
  const reload = useCallback(async () => {
    clearTimeout(retry.current);
    const again = () => (retry.current = setTimeout(() => reloadRef.current?.(), RETRY_MS));
    try {
      const res = await api.getState();
      if (!res?.status) return again();
      apply(res.data, true);
      // The wallet (with this round's winnings) once its reveal is over.
      const wait = revealEnd.current - serverMs();
      if (wait > 0) later(() => setWallet(res.wallet), wait);
      else setWallet(res.wallet);
    } catch {
      // Shown by the API client.
      again();
    }
  }, [api, apply]);
  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  useEffect(() => {
    reload();
    return () => clearTimeout(retry.current);
  }, [reload]);

  useSocketEvent(socket, "state", (data) => apply(data, false));
  // Back after a dropped connection: catch up on anything missed.
  useSocketReconnect(socket, reload);
  useSocketEvent(socket, "round", (next) => {
    setRound(next);
    setStakes({});
    reload();
  });
  useSocketEvent(socket, "stakes", ({ round_no, stakes: next }) => {
    setRound((current) => {
      if (current?.round_no === round_no) setStakes(next);
      return current;
    });
  });
  useSocketEvent(socket, "result", (settled) => {
    setRound(settled);
    revealEnd.current = Math.max(revealEnd.current, revealEndOf(settled));
    const wait = revealEndOf(settled) - serverMs();
    // Into the history strip only once the reveal has played.
    later(
      () =>
        setHistory((current) =>
          [{ round_no: settled.round_no, winner: settled.result?.winner, price: settled.result?.price, at: settled.settled_at }, ...current.filter((h) => h.round_no !== settled.round_no)].slice(0, HISTORY),
        ),
      wait,
    );
    // Payouts are known now; the page shows them once the cards are revealed.
    reload();
    setMine((current) => {
      // My bets list: re-read after the reveal, and only if I played this round.
      if (current.some((b) => b.round_no === settled.round_no)) later(() => queryClient.invalidateQueries({ queryKey: ["tables", game, "my-bets"] }), wait);
      return current;
    });
  });

  const serverNow = useCallback(() => Date.now() + offset.current, []);

  const placeBet = async (key, amount) => {
    const res = await api.bet({ key, amount });
    if (res?.status) {
      sfx.chip();
      setMine((current) => {
        const others = current.filter((b) => !(b.key === key && b.round_no === res.data.round_no));
        return [...others, { ...res.data, status: "active", payout: 0 }];
      });
      if (!setWallet(res.wallet)) refreshProfile();
    }
    return res;
  };
  const clearBets = async () => {
    const res = await api.clear();
    if (res?.status) {
      setMine((current) => current.filter((b) => b.round_no !== round?.round_no));
      if (!setWallet(res.wallet)) refreshProfile();
    }
    return res;
  };

  // Leaving with the back button while this round still takes bets: the
  // player's bets on it are taken back (refunded). Once betting has closed,
  // the round settles as usual.
  useExitGuard(async () => {
    const takingBets = round?.status === "betting" && serverMs() < new Date(round.betting_ends_at).getTime();
    const placed = mine.some((bet) => bet.round_no === round?.round_no && bet.status === "active");
    if (takingBets && placed) await clearBets().catch(() => null);
  });

  return { game, api, config, round, history, stakes, mine, shoe, setShoe, serverNow, placeBet, clearBets, reload };
}

/** Re-renders every animation frame while `active`, returning the server time. */
export function useServerClock(active, serverNow) {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!active) return undefined;
    let frame;
    const loop = () => {
      setNow(serverNow());
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active, serverNow]);
  return active ? now : serverNow();
}
