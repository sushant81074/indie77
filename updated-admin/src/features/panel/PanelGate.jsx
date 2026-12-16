import { useEffect } from "react";
import { Lock, PauseCircle } from "lucide-react";

import { checkPanelStatus, usePanelStatus } from "@/features/panel/panel-status";

// While closed, look again every 30 s so the panel comes back by itself.
const RECHECK_MS = 30_000;

const COPY = {
  admin_locked: { icon: Lock, title: "This panel is locked", fallback: "Your provider has locked the admin panel. Please contact them." },
  suspended: { icon: PauseCircle, title: "This panel is suspended", fallback: "Your provider has suspended this panel. Please contact them." },
};

/** Covers the admin panel while the provider has it locked or suspended. */
export function PanelGate() {
  const { level, message } = usePanelStatus();
  const copy = COPY[level];

  useEffect(() => {
    checkPanelStatus();
  }, []);

  useEffect(() => {
    if (!copy) return undefined;
    const timer = setInterval(checkPanelStatus, RECHECK_MS);
    const onFocus = () => checkPanelStatus();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [copy]);

  if (!copy) return null;
  const Icon = copy.icon;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="panel-off-title" className="fixed inset-0 z-[1000] grid place-items-center bg-background p-6">
      <div className="w-full max-w-sm space-y-4 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-destructive/15 text-destructive ring-1 ring-destructive/30">
          <Icon className="size-8" />
        </div>
        <h1 id="panel-off-title" className="text-xl font-semibold">
          {copy.title}
        </h1>
        <p className="text-balance text-sm text-muted-foreground">{message || copy.fallback}</p>
        <p className="text-xs text-muted-foreground/70">This page reopens by itself when the provider opens the panel again.</p>
      </div>
    </div>
  );
}
