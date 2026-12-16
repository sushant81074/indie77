import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { settleBeforeLeaving } from "@/features/games/shared/exit-guard";

/**
 * Leaves the game for the lobby: first settles the player's open bets (see
 * exit-guard.js), then navigates. `leaving` is true meanwhile.
 */
export function useLeaveGame() {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const busy = useRef(false);
  const leave = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLeaving(true);
    try {
      await settleBeforeLeaving();
    } finally {
      busy.current = false;
      setLeaving(false);
      navigate("/");
    }
  }, [navigate]);
  return { leave, leaving };
}
