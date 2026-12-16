import { create } from "zustand";

import { env } from "@/config/env";

import { clearChannel } from "@/lib/secure-channel";
import { storage } from "@/lib/storage";

export const ADMIN_TOKEN_KEY = "adminToken";
export const ADMIN_PROFILE_KEY = "adminProfile";
// The 2-day refresh token, traded for a new pair when the 6-hour access token runs out.
export const ADMIN_REFRESH_KEY = "adminRefresh";

// In control mode the control panel's sign-in stands in for the admin login.
const CONTROL = { token: "control", profile: { name: "Provider access" } };

export const useSessionStore = create((set) => ({
  token: env.controlMode ? CONTROL.token : storage.get(ADMIN_TOKEN_KEY),
  profile: env.controlMode ? CONTROL.profile : storage.get(ADMIN_PROFILE_KEY),
  signIn: (token, profile, refreshToken) => {
    if (refreshToken) storage.set(ADMIN_REFRESH_KEY, refreshToken);
    storage.set(ADMIN_TOKEN_KEY, token);
    storage.set(ADMIN_PROFILE_KEY, profile);
    set({ token, profile });
  },
  signOut: () => {
    clearChannel();
    storage.remove(ADMIN_TOKEN_KEY);
    storage.remove(ADMIN_REFRESH_KEY);
    storage.remove(ADMIN_PROFILE_KEY);
    set({ token: null, profile: null });
  },
}));

storage.subscribe((key) => {
  if (env.controlMode) return;
  if (key === ADMIN_TOKEN_KEY || key === null) useSessionStore.setState({ token: storage.get(ADMIN_TOKEN_KEY) });
});

export const getToken = () => (env.controlMode ? CONTROL.token : storage.get(ADMIN_TOKEN_KEY));
export const getRefreshToken = () => storage.get(ADMIN_REFRESH_KEY);
