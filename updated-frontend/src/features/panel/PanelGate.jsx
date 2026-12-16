import { useEffect } from "react";
import { PauseCircle } from "lucide-react";

import { checkPanelStatus, usePanelStatus } from "@/features/panel/panel-status";
import { brand } from "@/config/catalog";

// While suspended, look again every 30 s so the site comes back by itself.
const RECHECK_MS = 30_000;

/** Covers the whole site while the provider has the panel suspended. */
export function PanelGate() {
  const { level, message } = usePanelStatus();
  const suspended = level === "suspended";

  useEffect(() => {
    checkPanelStatus();
  }, []);

  useEffect(() => {
    if (!suspended) return undefined;
    const timer = setInterval(checkPanelStatus, RECHECK_MS);
    const onFocus = () => checkPanelStatus();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [suspended]);

  if (!suspended) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="panel-off-title" className="fixed inset-0 z-[1000] grid place-items-center bg-background p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-primary/15 text-primary ring-1 ring-primary/30">
          <PauseCircle className="size-8" />
        </div>
        <h1 id="panel-off-title" className="font-display text-xl font-semibold">
          {brand.name} is unavailable
        </h1>
        <p className="text-balance text-sm text-muted-foreground">{message || "This site is temporarily unavailable. Please check back later."}</p>
        <p className="text-xs text-muted-foreground/70">Your balance is safe. This page reopens by itself when the site is back.</p>
      </div>
    </div>
  );
}
