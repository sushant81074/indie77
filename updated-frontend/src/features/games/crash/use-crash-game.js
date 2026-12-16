import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { crashApi } from "@/api/games";
import { refreshProfile, setWallet } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useExitGuard } from "@/features/games/shared/exit-guard";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";
import { multiplierAt } from "@/features/games/crash/crash-math";

const RETRY_MS = 3000;

const HISTORY = 30;

/**
 * Live state of one crash game: the round, recent crash points, everyone's
 * bets on this round and the player's own. The server pushes `round`,
 * `bet`, `cashout`, `cancel` and `crashed` events on /crash?game=…, and
 * `line_crashed` for each line of a two-line game (Market Rush); times are
 * shifted by the server clock offset so the flight lines up with the server.
 */
export function useCrashGame(game) {
  const api = useMemo(() => crashApi(game), [game]);
  const queryClient = useQueryClient();
  const socket = useGameSocket("crash", { query: { game } });
  const [config, setConfig] = useState(null);
  const [round, setRound] = useState(null);
  const [history, setHistory] = useState([]);
  const [bets, setBets] = useState([]);
  const [mine, setMine] = useState([]);
  const offset = useRef(0);

  const apply = useCallback((data, withMine) => {
    if (!data) return;
    offset.current = data.serverTime - Date.now();
    setConfig(data.config);
    setRound(data.round);
    setHistory(data.history ?? []);
    setBets(data.bets ?? []);
    if (withMine) setMine(data.mine ?? []);
  }, []);

  // A load that fails (the server briefly unreachable) is retried every few
  // seconds, so the game never sits without its settings and round.
  const retry = useRef(null);
  const reloadRef = useRef(null);
  const reload = useCallback(async () => {
    clearTimeout(retry.current);
    const again = () => (retry.current = setTimeout(() => reloadRef.current?.(), RETRY_MS));
    try {
      const res = await api.getState();
      if (res?.status) {
        apply(res.data, true);
        // The state carries the wallet: auto cash-outs and refunds show here.
        setWallet(res.wallet);
      } else again();
    } catch {
      // Shown by the API client.
      again();
    }
  }, [api, apply]);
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
    // A new round: its bets (including ones placed during the last flight).
    if (next?.status === "betting") reload();
  });
  useSocketEvent(socket, "bet", (bet) => {
    setBets((current) => (current.some((b) => b._id === bet._id) ? current : [bet, ...current]));
  });
  useSocketEvent(socket, "cancel", ({ betId }) => setBets((current) => current.filter((b) => b._id !== betId)));
  // A "ka-ching" and the announcer once for each of the player's cash-outs.
  const cheered = useRef(new Set());
  const cheer = (betId, at) => {
    if (cheered.current.has(betId)) return;
    cheered.current.add(betId);
    sfx.register();
    if (at >= 10) voice.result({ win: 1, multiplier: at });
    else voice.cashOut();
  };
  useSocketEvent(socket, "cashout", ({ betId, cashout_at, payout }) => {
    const update = (list) => list.map((b) => (b._id === betId ? { ...b, status: "won", cashout_at, payout } : b));
    setBets(update);
    setMine((current) => {
      // The wallet catches up with the next state (on the crash), or with the
      // cash-out reply for a manual one.
      if (current.some((b) => b._id === betId)) cheer(betId, cashout_at);
      return update(current);
    });
  });
  // Two lines: one line is down (its bets are settled), the other may fly on.
  useSocketEvent(socket, "line_crashed", ({ round_no: roundNo, line, crash_point: point, crashed_at: at }) => {
    setRound((current) =>
      current && current.round_no === roundNo ? { ...current, [`${line}_crashed`]: true, [`${line}_crashed_at`]: at, [line === "b" ? "crash_point_b" : "crash_point"]: point } : current,
    );
    const lose = (list) => list.map((b) => (b.round_no === roundNo && b.line === line && b.status === "active" ? { ...b, status: "lost" } : b));
    setBets(lose);
    setMine(lose);
  });
  useSocketEvent(socket, "crashed", (crashed) => {
    const two = crashed.crash_point_b != null ? { crash_point_b: crashed.crash_point_b, a_crashed: true, b_crashed: true } : {};
    setRound((current) => (current && current.round_no === crashed.round_no ? { ...current, status: "crashed", crash_point: crashed.crash_point, ...two } : current));
    setHistory((current) =>
      [{ round_no: crashed.round_no, crash_point: crashed.crash_point, ...(crashed.crash_point_b != null ? { crash_point_b: crashed.crash_point_b } : {}) }, ...current.filter((h) => h.round_no !== crashed.round_no)].slice(
        0,
        HISTORY,
      ),
    );
    // Settled bets (wins on 5X Aviator, losses) and the wallet come back with
    // the next state; my bets are re-read only if I played this round.
    setMine((current) => {
      if (current.some((b) => b.round_no === crashed.round_no)) queryClient.invalidateQueries({ queryKey: ["crash", game, "my-bets"] });
      return current;
    });
    setTimeout(reload, 400);
  });

  // The admin switched the game off: the round is void and open bets were refunded.
  useSocketEvent(socket, "void", (voided) => {
    setRound((current) => (current && current.round_no === voided.round_no ? { ...current, status: "void" } : current));
    queryClient.invalidateQueries({ queryKey: ["game-switch"] });
    queryClient.invalidateQueries({ queryKey: ["crash", game, "my-bets"] });
    setTimeout(reload, 400);
  });

  const serverNow = useCallback(() => Date.now() + offset.current, []);

  const placeBet = async (body) => {
    const res = await api.bet(body);
    if (res?.status) {
      sfx.chip();
      setMine((current) => [...current.filter((b) => b._id !== res.data._id), res.data]);
      if (!setWallet(res.wallet)) refreshProfile();
    }
    return res;
  };
  const cancelBet = async (betId) => {
    const res = await api.cancel(betId);
    if (res?.status) {
      setMine((current) => current.filter((b) => b._id !== betId));
      if (!setWallet(res.wallet)) refreshProfile();
    }
    return res;
  };
  const cashOut = async (betId) => {
    const res = await api.cashout(betId);
    if (res?.status) {
      cheer(betId, res.data.cashout_at);
      setMine((current) => current.map((b) => (b._id === betId ? { ...b, status: "won", cashout_at: res.data.cashout_at, payout: res.data.payout } : b)));
      if (!setWallet(res.wallet)) refreshProfile();
    }
    return res;
  };

  // Leaving with the back button: a bet in the flight in the air is cashed out
  // there (cash-out games); a bet whose flight hasn't taken off is cancelled.
  useExitGuard(async () => {
    const open = mine.filter((bet) => bet.status === "active");
    await Promise.all(
      open.map((bet) => {
        const inTheAir = round?.status === "flying" && bet.round_no === round.round_no;
        if (inTheAir) return config?.mode === "predict" ? null : cashOut(bet._id).catch(() => null);
        if (bet.round_no >= (round?.round_no ?? 0)) return cancelBet(bet._id).catch(() => null);
        return null;
      }),
    );
  });

  return { game, api, config, round, history, bets, mine, serverNow, placeBet, cancelBet, cashOut, reload, multiplierAt };
}

/**
 * The flight clock: re-renders every frame while betting or flying and
 * returns the live multiplier, seconds to take-off and whether it crashed.
 */
export function useFlightClock(round, serverNow, growth) {
  const [now, setNow] = useState(() => serverNow());
  const live = round && (round.status === "betting" || round.status === "flying");
  useEffect(() => {
    if (!live) return undefined;
    let frame;
    const tick = () => {
      setNow(serverNow());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [live, serverNow]);

  if (!round) return { phase: "waiting", multiplier: 1, countdown: 0, progress: 0 };
  if (round.status === "crashed") return { phase: "crashed", multiplier: round.crash_point, countdown: 0, progress: 1 };
  if (round.status === "void") return { phase: "waiting", multiplier: 1, countdown: 0, progress: 0 };
  const takeoff = new Date(round.betting_ends_at).getTime();
  if (round.status === "betting" && now < takeoff) {
    return { phase: "betting", multiplier: 1, countdown: (takeoff - now) / 1000, progress: 0 };
  }
  const started = new Date(round.started_at ?? round.betting_ends_at).getTime();
  const elapsed = Math.max(0, now - started);
  return { phase: "flying", multiplier: multiplierAt(elapsed, growth), countdown: 0, elapsed };
}
