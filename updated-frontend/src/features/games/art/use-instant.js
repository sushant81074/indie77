import { useRef, useState } from "react";

import { setWallet, withoutPayout } from "@/features/account/profile-query";

/**
 * One-click play: sends the bet and returns the settled result (null on a
 * refusal). The stake leaves the shown balance at once; the win (and the
 * game's history row) only once the animation has shown the result, so the
 * balance never gives the result away early.
 */
export function useInstant(game) {
  const [busy, setBusy] = useState(false);
  const last = useRef(null);
  const play = async (body) => {
    if (busy) return null;
    setBusy(true);
    try {
      const res = await game.api.play(body);
      if (!res?.status) return null;
      last.current = res;
      setWallet(withoutPayout(res.wallet, res.data?.payout));
      return res.data;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  };
  // Called once the animation has shown the result: wallet and history catch up.
  const shown = () => {
    game.settled(last.current);
    last.current = null;
  };
  return { busy, play, shown };
}
