import { create } from "zustand";

import { env } from "@/config/env";

// Whether the provider has closed this panel (the control panel's switch):
//   admin_locked  the admin panel is closed; the player site carries on
//   suspended     everything is closed
// The full-screen notice (PanelGate) reads this. In control mode the provider
// itself is signed in and its requests pass, so the notice never shows there.
export const usePanelStatus = create(() => ({ level: "active", message: "" }));

/** Called with `panel` from a refused request ({ level, message }). */
export const setPanelStatus = (panel) => {
  if (env.controlMode) return;
  usePanelStatus.setState({ level: panel?.level ?? "suspended", message: panel?.message ?? "" });
};

/** Reads the public status (plain fetch: not sealed, no token). Network errors leave it as it is. */
export async function checkPanelStatus() {
  if (env.controlMode) return;
  try {
    const res = await fetch(`${env.apiBaseUrl}panel-status`, { cache: "no-store" });
    const body = await res.json();
    if (body?.data?.level) setPanelStatus(body.data);
  } catch {
    // Offline or the server is down: the normal error handling covers that.
  }
}

/** The level a refused response stands for, or null. */
export const panelLevelOf = (status, data) => {
  if (data?.code === "PANEL_SUSPENDED") return "suspended";
  if (data?.code === "PANEL_LOCKED") return status === 503 ? "suspended" : "admin_locked";
  return null;
};
