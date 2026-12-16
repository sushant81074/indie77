import { useEffect, useRef, useState } from "react";

import { sfx } from "@/features/games/art/sfx";

const FAST_MS = 60;
const SLOW_MS = 120;
const SLOW_AFTER_MS = 12000;
const MIN_SPIN_MS = 3000;
const BRAKE_STEPS = 8;

/**
 * Highlight running around a track of `length` slots (ids 1..length).
 * While `running` it steps backwards around the track; once `targetId` is
 * known (and it has spun for a while) it brakes and stops on that slot,
 * then calls `onArrive`.
 */
export function useTrackSpin({ length, running, targetId, onArrive }) {
  const [activeId, setActiveId] = useState(1);
  const targetRef = useRef(targetId);
  const arriveRef = useRef(onArrive);
  targetRef.current = targetId;
  arriveRef.current = onArrive;

  useEffect(() => {
    if (!running) return undefined;
    let current = activeId;
    let elapsed = 0;
    let delay = FAST_MS;
    let timeout;

    const step = () => {
      current = current <= 1 ? length : current - 1;
      setActiveId(current);
      sfx.wheelTick();
      elapsed += delay;

      const target = targetRef.current;
      if (target && elapsed >= MIN_SPIN_MS) {
        const remaining = (current - target + length) % length;
        if (remaining === 0) {
          sfx.reelStop();
          arriveRef.current?.();
          return;
        }
        delay = remaining <= BRAKE_STEPS ? 170 + (BRAKE_STEPS - remaining) * 30 : FAST_MS;
      } else {
        delay = elapsed > SLOW_AFTER_MS ? SLOW_MS : FAST_MS;
      }
      timeout = setTimeout(step, delay);
    };

    timeout = setTimeout(step, delay);
    return () => clearTimeout(timeout);
    // The spin starts once per round; position carries over between rounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, length]);

  return { activeId, setActiveId };
}
