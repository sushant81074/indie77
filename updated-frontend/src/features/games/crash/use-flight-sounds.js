import { useEffect, useRef } from "react";

import { loops, sfx } from "@/features/games/art/sfx";
import { useRoundCalls } from "@/features/games/art/use-round-calls";
import { voice } from "@/features/games/art/voice";
import { useSoundStore } from "@/stores/sound-store";

/**
 * Sound for a crash round: the announcer while bets are open, a whoosh at
 * take-off, an engine whose pitch climbs with the multiplier, and a bang
 * with the crash word ("Flew away!") at the end. `engineSound` picks the loop (sfx.js).
 */
export function useFlightSounds({ phase, multiplier, countdown, crashedWord, engineSound = "engine" }) {
  useRoundCalls({ open: phase === "betting" && countdown > 0, left: countdown });
  const engine = useRef(null);
  const last = useRef(phase);
  useEffect(() => {
    const before = last.current;
    last.current = phase;
    if (phase === "flying" && before !== "flying") {
      sfx.whoosh();
      engine.current?.stop();
      engine.current = (loops[engineSound] ?? loops.engine)();
    }
    if (phase !== "flying" && engine.current) {
      engine.current.stop(0.15);
      engine.current = null;
    }
    if (phase === "crashed" && before === "flying") {
      sfx.boom();
      if (crashedWord) voice.call(`${crashedWord.charAt(0)}${crashedWord.slice(1).toLowerCase()}`, { rate: 1.1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, crashedWord]);
  useEffect(() => {
    if (phase === "flying") engine.current?.set(1 + Math.log(Math.max(1, multiplier)) * 0.55);
  }, [phase, multiplier]);
  // The sound switch acts at once: muting stops the engine mid-flight, unmuting starts it.
  const soundOn = useSoundStore((s) => s.soundOn);
  useEffect(() => {
    if (!soundOn && engine.current) {
      engine.current.stop(0.1);
      engine.current = null;
    } else if (soundOn && phase === "flying") {
      // A take-off while muted left a silent stand-in: replace it with the real engine.
      engine.current?.stop();
      engine.current = (loops[engineSound] ?? loops.engine)();
      engine.current?.set(1 + Math.log(Math.max(1, multiplier)) * 0.55);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundOn]);
  useEffect(() => () => engine.current?.stop(0.1), []);
}
