import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

// "App version 2026.12.10-2038": the version the app is running, so a player (or support) can
// tell which build they have and that an update went in. That is the site's own version (set by
// the app's build; it changes with every live update), else the APK's. Only inside the Android
// app; shows nothing on the website.
const RUNNING = import.meta.env.VITE_APP_NAME;
export function AppVersion({ className }) {
  const [version, setVersion] = useState(null);
  useEffect(() => {
    const app = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.App : null;
    if (!app?.getInfo) return undefined;
    let live = true;
    app
      .getInfo()
      .then((info) => live && setVersion(RUNNING || info?.version || null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  if (!version) return null;
  return <p className={cn("px-2 py-3 text-center text-xs opacity-60", className)}>App version {version}</p>;
}
