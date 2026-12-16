import { useEffect, useRef } from "react";

import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";

// Spin Strike and Double Roll share one 15-pocket roll: pocket 0 is the
// jackpot colour, 1-7 the first colour and 8-14 the second, laid out in
// this order round the wheel / along the strip.
export const ORDER = [0, 11, 5, 10, 6, 9, 7, 8, 1, 14, 2, 13, 3, 12, 4];
export const N = ORDER.length;
const mod = (a, n) => ((a % n) + n) % n;
const ease = (p) => 1 - (1 - p) ** 4;

/**
 * Where the roll stands, in pockets (pocket ORDER[floor(pos) % 15] is under
 * the pointer). Once a round settles it spins `turns` times and eases onto
 * the result, ticking past each pocket, then calls the result and `onLand`.
 */
export function useRollSpin(view, { colourOf, names, spinMs = 5400, turns = 6, onLand }) {
  const { round, sinceSettle } = view;
  const res = round?.status === "settled" ? round.result : null;
  const rest = useRef(0);
  const plan = useRef(null);
  if (res && plan.current?.no !== round.round_no) {
    const index = ORDER.indexOf(res.pocket);
    // Stop somewhere inside the pocket, not always dead centre.
    const jitter = (((round.round_no * 7919) % 100) / 100) * 0.7 - 0.35;
    const from = rest.current;
    const to = from + turns * N + mod(index + jitter - from, N);
    plan.current = { no: round.round_no, from, to, pocket: res.pocket, landed: false };
  }
  const spin = res ? plan.current : null;
  const p = spin && sinceSettle != null ? Math.min(1, Math.max(0, (sinceSettle - 250) / spinMs)) : 1;
  const pos = spin ? spin.from + (spin.to - spin.from) * ease(p) : rest.current;
  const speed = spin && p < 1 ? ((spin.to - spin.from) * 4 * (1 - p) ** 3) / spinMs : 0; // pockets per ms

  // A tick each time a pocket passes the pointer (at most one per frame-ish).
  const lastPocket = useRef(Math.floor(pos));
  const lastTick = useRef(0);
  useEffect(() => {
    const whole = Math.floor(pos + 0.5);
    if (whole !== lastPocket.current) {
      lastPocket.current = whole;
      const now = performance.now();
      if (spin && p < 1 && now - lastTick.current > 45) {
        lastTick.current = now;
        sfx.wheelTick();
      }
    }
  }, [pos, spin, p]);

  const landRef = useRef(onLand);
  landRef.current = onLand;
  useEffect(() => {
    if (!spin || p < 1 || spin.landed) return;
    spin.landed = true;
    rest.current = mod(spin.to, N);
    // Seen live (not opened after the spin ended): call it.
    if (sinceSettle != null && sinceSettle < spinMs + 2500) {
      sfx.reelStop();
      const colour = colourOf(spin.pocket);
      voice.call(`${names[colour]}!`);
      landRef.current?.(colour, spin.pocket);
    }
  }, [spin, p, sinceSettle, spinMs, colourOf, names]);

  return { pos, speed, spinning: Boolean(spin && p < 1), landed: Boolean(spin && p >= 1), pocket: spin && p >= 1 ? spin.pocket : null };
}
