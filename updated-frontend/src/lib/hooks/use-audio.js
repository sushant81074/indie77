import { useEffect, useRef } from "react";

import { isSoundOn, useSoundStore } from "@/stores/sound-store";

// Plays `src` while `playing` is true and sound is on (browsers may refuse
// autoplay until the user has interacted with the page; that is ignored).
// `music: true` makes it follow the music switch instead of the sound one.
export function useAudio(src, { playing = true, loop = false, music = false } = {}) {
  const audioRef = useRef(null);
  const soundOn = useSoundStore((state) => (music ? state.musicOn : state.soundOn));

  useEffect(() => {
    const audio = new Audio(src);
    audio.loop = loop;
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, [src, loop]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing && soundOn) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
      if (!playing) audio.currentTime = 0;
    }
  }, [playing, soundOn]);
}

// Fire-and-forget sound effect (silent while muted).
export const playSound = (src) => {
  const audio = new Audio(src);
  if (isSoundOn()) audio.play().catch(() => {});
  return audio;
};
