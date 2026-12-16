import { create } from "zustand";

import { storage } from "@/lib/storage";

const SOUND_KEY = "soundOn";
const MUSIC_KEY = "musicOn";

// Two switches, each remembered per browser:
// - soundOn: game sound effects (start muted);
// - musicOn: each game's background music (starts on; browsers only let it
//   play once the player has tapped or clicked the page).
export const useSoundStore = create((set) => ({
  soundOn: storage.get(SOUND_KEY) === true,
  musicOn: storage.get(MUSIC_KEY) !== false,
  toggleSound: () =>
    set((state) => {
      storage.set(SOUND_KEY, !state.soundOn);
      return { soundOn: !state.soundOn };
    }),
  toggleMusic: () =>
    set((state) => {
      storage.set(MUSIC_KEY, !state.musicOn);
      return { musicOn: !state.musicOn };
    }),
}));

export const isSoundOn = () => useSoundStore.getState().soundOn;
export const isMusicOn = () => useSoundStore.getState().musicOn;
