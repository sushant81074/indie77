import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";

import { useSoundStore } from "@/stores/sound-store";

import { MusicPlayer } from "./engine";
import { themeFor } from "./themes";

const player = new MusicPlayer();

// Plays the current game's own background music while the music switch is
// on; fades out when the player leaves the game or turns music off.
export function GameMusic() {
  const { pathname } = useLocation();
  const musicOn = useSoundStore((state) => state.musicOn);
  const theme = useMemo(() => themeFor(pathname), [pathname]);

  useEffect(() => {
    if (!theme || !musicOn) return undefined;
    player.play(theme.style, theme.seed);
    return () => player.stop();
  }, [theme, musicOn]);

  return null;
}
