import { create } from "zustand";

import { clearChannel } from "@/lib/secure-channel";
import { storage } from "@/lib/storage";
import { ACCESS_TOKEN_KEY } from "@/stores/session-store";

// The "account suspended" notice. The server bans a player by ending every
// session and dropping every live connection; whichever reaches this device
// first (the account socket's event or a refused request) shows the notice
// and signs the device out, which leaves any game straight away.
export const useBanNotice = create(() => ({ notice: null }));

/** Shows the notice ({ message, reason?, until? }) and signs this device out. */
export const endSessionForBan = (notice) => {
  useBanNotice.setState({
    notice: {
      message: notice?.message || "Your account is suspended.",
      reason: notice?.reason ?? null,
      until: notice?.until ?? null,
    },
  });
  clearChannel();
  // Dropping the token makes protected routes (every game) redirect to /login.
  storage.remove(ACCESS_TOKEN_KEY);
};

export const closeBanNotice = () => useBanNotice.setState({ notice: null });
