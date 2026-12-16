import { useCallback, useState } from "react";

import { useRoundCalls } from "@/features/games/art/use-round-calls";
import { useGameSocket, useSocketEvent } from "@/features/games/shared/socket";

/**
 * Round clock for the single-room table games. The server broadcasts
 * `roomTimmer` = { secondDetail, betPlaceStatus } every second.
 */
export function useTableTimer(namespace) {
  const socket = useGameSocket(namespace);
  const [tick, setTick] = useState({ seconds: null, betOpen: true });

  useSocketEvent(socket, "roomTimmer", (data) =>
    setTick({ seconds: data?.secondDetail == null ? null : Number(data.secondDetail), betOpen: data?.betPlaceStatus !== false })
  );

  useRoundCalls({ open: tick.betOpen && tick.seconds != null && tick.seconds > 0, left: tick.seconds ?? 0 });

  const reset = useCallback(() => setTick({ seconds: null, betOpen: true }), []);

  return { ...tick, reset };
}
