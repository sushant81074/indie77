import { create } from "zustand";

import { storage } from "@/lib/storage";

export const ACCESS_TOKEN_KEY = "accessToken";
// The 2-day refresh token, traded for a new pair when the 6-hour access token runs out.
export const REFRESH_TOKEN_KEY = "refreshToken";

const readToken = () => storage.get(ACCESS_TOKEN_KEY);

// The token lives in localStorage (JSON-encoded under "accessToken"); this
// store mirrors it so components re-render when it changes.
export const useSessionStore = create((set) => ({
  accessToken: readToken(),
  syncFromStorage: () => set({ accessToken: readToken() }),
}));

storage.subscribe((key) => {
  if (key === ACCESS_TOKEN_KEY || key === null) {
    useSessionStore.getState().syncFromStorage();
  }
});

// Read straight from storage so requests always use the current token.
export const getAccessToken = () => readToken();
export const getRefreshToken = () => storage.get(REFRESH_TOKEN_KEY);

export const useIsAuthenticated = () => useSessionStore((state) => Boolean(state.accessToken));
