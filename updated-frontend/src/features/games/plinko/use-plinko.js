import { voice } from "@/features/games/art/voice";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import soundDrop from "@assets/games/mines/sound-click.mp3";
import soundLand from "@assets/games/mines/sound-coin.mp3";
import { plinkoApi } from "@/api/games";
import { addToWallet } from "@/features/account/profile-query";
import { playSound } from "@/lib/hooks/use-audio";
import { notifyError } from "@/lib/notify";
import { requireOk } from "@/lib/query-ok";

const MAX_IN_FLIGHT = 12;
const RECENT = 14;
const AUTO_GAP_MS = 260;

/**
 * Plinko: the server decides each drop (and pays it) as soon as it is
 * placed; the board then animates the ball along that path. Several balls
 * can fall at once, and Auto drops a number of balls in a row.
 */
export function usePlinko() {
  const queryClient = useQueryClient();
  const { data: config } = useQuery({ queryKey: ["plinko", "config"], queryFn: requireOk(plinkoApi.getConfig, "The game's settings"), select: (res) => res?.data, staleTime: 60_000 });
  const [amount, setAmount] = useState(10);
  const [risk, setRisk] = useState("medium");
  const [rows, setRows] = useState(16);
  const [balls, setBalls] = useState([]);
  const [recent, setRecent] = useState([]);
  const [autoLeft, setAutoLeft] = useState(0);
  const sending = useRef(false);
  const stopAuto = useRef(false);
  const ballId = useRef(0);
  const inFlight = useRef(0);
  const historyTimer = useRef(0);
  inFlight.current = balls.length;

  useEffect(() => {
    if (config) setAmount((current) => Math.max(current, config.min_bet));
  }, [config]);

  const multipliers = config?.tables?.[rows]?.[risk] ?? [];
  const maxWin = multipliers.length ? amount * Math.max(...multipliers) : 0;
  const problem = !config
    ? "Loading…"
    : config.enabled === false
      ? "Plinko is not available right now."
      : !(amount >= config.min_bet)
        ? `Minimum bet is ₹${config.min_bet}.`
        : amount > config.max_bet
          ? `Maximum bet is ₹${config.max_bet}.`
          : maxWin > config.max_payout
            ? `The most a drop can pay is ₹${config.max_payout.toLocaleString("en-IN")}; lower the bet or the risk.`
            : null;

  // true when placed, "busy" when it has to wait, false when refused.
  const dropOne = useCallback(async () => {
    if (sending.current || inFlight.current >= MAX_IN_FLIGHT) return "busy";
    sending.current = true;
    try {
      const res = await plinkoApi.drop({ amount, risk, rows });
      if (!res?.status) return false;
      playSound(soundDrop);
      // The stake leaves the shown wallet now; the win is added when the ball lands.
      addToWallet(-amount);
      ballId.current += 1;
      setBalls((current) => [...current, { id: ballId.current, path: res.path, slot: res.slot, multiplier: res.multiplier, win: res.winAmount, amount, startedAt: performance.now() }]);
      return true;
    } catch {
      // Shown by the API client.
      return false;
    } finally {
      sending.current = false;
    }
  }, [amount, risk, rows]);

  const onLand = useCallback(
    (ball) => {
      if (ball.multiplier >= 1) playSound(soundLand);
      if (ball.multiplier >= 10) voice.result({ win: ball.win, multiplier: ball.multiplier });
      setRecent((current) => [{ id: ball.id, multiplier: ball.multiplier, win: ball.win }, ...current].slice(0, RECENT));
      setBalls((current) => current.filter((item) => item.id !== ball.id));
      addToWallet(ball.win ?? 0);
      // History once the last ball in flight has landed, not after every ball.
      clearTimeout(historyTimer.current);
      historyTimer.current = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["plinko", "history"] }), 1500);
    },
    [queryClient]
  );

  const drop = () => {
    if (problem) notifyError(problem);
    else dropOne();
  };

  // Auto: drops `count` balls one after another until done, stopped or refused.
  const startAuto = async (count) => {
    if (problem) return notifyError(problem);
    stopAuto.current = false;
    for (let left = count; left > 0 && !stopAuto.current; left -= 1) {
      setAutoLeft(left);
      const placed = await dropOne();
      if (placed === false) break;
      if (placed === "busy") {
        // Too many balls in the air: wait and retry this one.
        await new Promise((resolve) => setTimeout(resolve, AUTO_GAP_MS * 2));
        left += 1;
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, AUTO_GAP_MS));
    }
    setAutoLeft(0);
  };
  const stop = () => {
    stopAuto.current = true;
    setAutoLeft(0);
  };

  return {
    config,
    amount,
    setAmount,
    risk,
    setRisk,
    rows,
    setRows,
    multipliers,
    maxWin,
    problem,
    balls,
    recent,
    falling: balls.length > 0,
    autoRunning: autoLeft > 0,
    autoLeft,
    drop,
    startAuto,
    stop,
    onLand,
  };
}
