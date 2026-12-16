import { useEffect, useRef } from "react";

import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";

/**
 * The announcer for any timed round: "Place your bets" as bets open, a beep
 * for each of the last three seconds, then a bell and "No more bets" as
 * they close. `open` is whether bets are being taken, `left` the seconds
 * left to bet.
 */
export function useRoundCalls({ open, left }) {
  const was = useRef(null);
  const beeped = useRef(null);
  useEffect(() => {
    const before = was.current;
    was.current = open;
    if (open && before !== true) {
      beeped.current = null;
      if (before !== null && left > 4) voice.placeBets();
    } else if (!open && before === true) {
      sfx.closed();
      voice.noMoreBets();
    }
  }, [open, left]);
  useEffect(() => {
    if (!open) return;
    const whole = Math.ceil(left);
    if (whole >= 1 && whole <= 3 && left > 0 && beeped.current !== whole) {
      beeped.current = whole;
      sfx.count();
    }
  }, [open, left]);
}
