import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { dealApi } from "@/api/games";
import {applyWallet, refreshProfile } from "@/features/account/profile-query";
import { useGameSocket, useSocketEvent } from "@/features/games/shared/socket";

/**
 * Live state of the Banker's Deal table from /deal?game=bankersdeal: the
 * round (cases opened so far, the running offer), the table's stakes, recent
 * featured values and the player's own bet.
 */
export function useDealGame() {
  const queryClient = useQueryClient();
  const socket = useGameSocket("deal", { query: { game: "bankersdeal" } });
  const [config, setConfig] = useState(null);
  const [round, setRound] = useState(null);
  const [history, setHistory] = useState([]);
  const [table, setTable] = useState({ amount: 0, players: 0, dealt: 0 });
  const [mine, setMine] = useState([]);
  const offset = useRef(0);

  const apply = useCallback((data, withMine) => {
    if (!data) return;
    offset.current = data.serverTime - Date.now();
    setConfig(data.config);
    setRound(data.round);
    setHistory(data.history ?? []);
    setTable(data.table ?? { amount: 0, players: 0, dealt: 0 });
    if (withMine) setMine(data.mine ?? []);
  }, []);

  const reload = useCallback(async () => {
    try {
      const res = await dealApi.getState();
      if (res?.status) apply(res.data, true);
    } catch {
      // Shown by the API client.
    }
  }, [apply]);

  useEffect(() => {
    reload();
  }, [reload]);

  useSocketEvent(socket, "state", (data) => apply(data, false));
  useSocketEvent(socket, "step", (next) => setRound(next));
  useSocketEvent(socket, "round", (next) => {
    setRound(next);
    if (next?.status === "settled") {
      setHistory((current) => [{ round_no: next.round_no, value: next.featured_value }, ...current.filter((h) => h.round_no !== next.round_no)].slice(0, 20));
      refreshProfile();
      queryClient.invalidateQueries({ queryKey: ["deal", "my-bets"] });
    }
    // A new round (or the end of one): bring stakes and the player's bets up to date.
    reload();
  });
  useSocketEvent(socket, "table", ({ round_no, ...rest }) => {
    setRound((current) => {
      if (current?.round_no === round_no) setTable(rest);
      return current;
    });
  });

  const serverNow = useCallback(() => Date.now() + offset.current, []);

  const placeBet = async (amount) => {
    const res = await dealApi.bet({ amount });
    if (res?.status) {
      setMine((current) => [...current.filter((b) => b._id !== res.data._id), res.data]);
      applyWallet(res);
    }
    return res;
  };
  const clearBet = async () => {
    const res = await dealApi.clear();
    if (res?.status) {
      setMine((current) => current.filter((b) => b.round_no !== round?.round_no));
      applyWallet(res);
    }
    return res;
  };
  const acceptDeal = async () => {
    const res = await dealApi.accept();
    if (res?.status) {
      setMine((current) => current.map((b) => (b._id === res.data._id ? res.data : b)));
      applyWallet(res);
    }
    return res;
  };

  return { config, round, history, table, mine, serverNow, placeBet, clearBet, acceptDeal, reload };
}
