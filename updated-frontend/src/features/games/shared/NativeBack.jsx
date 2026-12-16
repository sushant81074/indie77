import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { isGameRoute } from "@/features/games/shared/exit-guard";
import { useLeaveGame } from "@/features/games/shared/use-leave-game";

/**
 * In the Android app: the phone's back button (or back gesture) behaves like
 * the back button on screen. In a game it settles the player's bets and goes
 * to the lobby; elsewhere it goes back a page, and on the lobby it closes
 * the app. Does nothing on the website.
 */
export function NativeBack() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { leave } = useLeaveGame();

  useEffect(() => {
    const app = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.App : null;
    if (!app?.addListener) return undefined;
    const listener = app.addListener("backButton", ({ canGoBack }) => {
      if (isGameRoute(pathname)) leave();
      else if (pathname !== "/" && canGoBack) navigate(-1);
      else app.exitApp?.();
    });
    return () => {
      Promise.resolve(listener).then((handle) => handle?.remove?.());
    };
  }, [pathname, navigate, leave]);

  return null;
}
