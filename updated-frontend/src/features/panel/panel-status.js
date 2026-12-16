import { create } from "zustand";

import { env } from "@/config/env";

// Whether the provider has this panel switched off (the control panel's kill
// switch). The server refuses every request while it is "suspended"; this
// store is what the full-screen notice reads. "admin_locked" only closes the
// admin panel, so the player site carries on as normal.
export const usePanelStatus = create(() => ({ level: "active", message: "" }));

/** Called with `panel` from a refused request ({ level, message }). */
export const setPanelStatus = (panel) => usePanelStatus.setState({ level: panel?.level ?? "suspended", message: panel?.message ?? "" });

/** Reads the public status (plain fetch: not sealed, no token). Network errors leave it as it is. */
export async function checkPanelStatus() {
  try {
    const res = await fetch(`${env.apiBaseUrl}panel-status`, { cache: "no-store" });
    const body = await res.json();
    if (body?.data?.level) setPanelStatus(body.data);
  } catch {
    // Offline or the server is down: the normal error handling covers that.
  }
}
