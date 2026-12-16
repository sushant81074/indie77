import { useRef, useState } from "react";

import { SOCKET_NAMESPACES } from "@/config/env";
import { useGameSocket, useSocketEvent } from "@/features/games/shared/socket";
import { getAccessToken } from "@/stores/session-store";

/**
 * How long bets are open. The server (aviator.state.js) takes off on its first
 * once-a-second tick after WAITING_SECONDS (5) whole seconds have passed, so
 * the plane leaves 6 to 7 seconds after a round opens; the countdown runs to 6.
 */
export const WAITING_SECONDS = 6;

/**
 * Live Aviator state from the /aviator namespace, exactly as the server sends it:
 *  - initialGame: { data: { gameStage: "waiting" | "play", gameId }, remainingSeconds? }
 *    (on connect with the seconds left to bet, as a round opens, and at take-off)
 *  - gamePlay: { currentFlyRange, flewAwayCheck } (every 20-100 ms in flight; the
 *    last one carries flewAwayCheck: true and the crash point)
 *  - betDataCollection: { data: { demoDataArr: [...] } } (the round's bets list)
 *
 * Besides what the server says, it keeps what the screen needs to draw the
 * round: when betting closes (`bettingEndsAt`), when the plane took off
 * (`takeoffAt`), and the multipliers so far with the time each arrived
 * (`trail`, for the flight path). All times are this device's clock; nothing
 * here changes a multiplier or a result.
 */
export function useAviatorFeed() {
  const socket = useGameSocket(SOCKET_NAMESPACES.aviator, { auth: { token: getAccessToken() } });
  const [round, setRound] = useState(null);
  const [flight, setFlight] = useState(null);
  const [liveBets, setLiveBets] = useState([]);
  const [bettingEndsAt, setBettingEndsAt] = useState(null);
  const [takeoffAt, setTakeoffAt] = useState(null);
  const [crashedAt, setCrashedAt] = useState(null);
  const trail = useRef([]);

  useSocketEvent(socket, "initialGame", (data) => {
    const stage = data?.data?.gameStage;
    if (stage === "waiting") {
      // A new round always starts from the ground.
      setFlight(null);
      setTakeoffAt(null);
      setCrashedAt(null);
      trail.current = [];
      // On connect the server says how many of its 5 seconds are left (whole seconds).
      const left = Number(data?.remainingSeconds);
      setBettingEndsAt(Date.now() + (Number.isFinite(left) ? Math.max(0, left + 1) : WAITING_SECONDS) * 1000);
    } else if (stage === "play") {
      setBettingEndsAt(null);
      // At take-off the plane leaves now. Joining mid-flight (the on-connect
      // message, which carries remainingSeconds), it left at the round's
      // gameTime, kept within the last ten minutes in case the clocks differ.
      const now = Date.now();
      const since = Date.parse(data?.data?.gameTime);
      const joined = data && "remainingSeconds" in data && Number.isFinite(since);
      setTakeoffAt((at) => at ?? (joined ? Math.min(now, Math.max(now - 600_000, since)) : now));
    }
    setRound(data);
  });

  useSocketEvent(socket, "gamePlay", (data) => {
    const now = Date.now();
    setTakeoffAt((at) => at ?? now);
    const m = Number(data?.currentFlyRange) || 1;
    trail.current.push({ at: now, m });
    if (trail.current.length > 4000) trail.current.splice(0, trail.current.length - 4000);
    if (data?.flewAwayCheck) setCrashedAt((at) => at ?? now);
    setFlight({ ...data });
  });

  useSocketEvent(socket, "betDataCollection", (data) => setLiveBets(data?.data?.demoDataArr ?? []));

  const stage = round?.data?.gameStage;
  const activeFlight = stage === "waiting" ? null : flight;

  return {
    connected: round != null,
    stage,
    gameId: round?.data?.gameId,
    multiplier: activeFlight?.currentFlyRange ?? 0,
    flewAway: stage === "play" && Boolean(activeFlight?.flewAwayCheck),
    flying: stage === "play" && activeFlight?.flewAwayCheck === false,
    liveBets,
    bettingEndsAt,
    takeoffAt,
    crashedAt,
    trail,
  };
}
