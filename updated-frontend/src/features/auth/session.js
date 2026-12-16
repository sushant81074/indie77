import { queryClient } from "@/lib/query-client";
import { clearChannel } from "@/lib/secure-channel";
import { storage } from "@/lib/storage";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, useSessionStore } from "@/stores/session-store";

export const signIn = (accessToken, refreshToken) => {
  if (refreshToken) storage.set(REFRESH_TOKEN_KEY, refreshToken);
  storage.set(ACCESS_TOKEN_KEY, accessToken);
  queryClient.invalidateQueries();
};

// Logging out has always wiped all of localStorage (it also holds per-game
// flags such as Aviator's "betDone").
export const signOut = () => {
  clearChannel();
  storage.clear();
};

// Whenever the token disappears (logout, 401, another tab), drop cached
// user data so nothing from the previous session is shown.
useSessionStore.subscribe((state, previous) => {
  if (previous.accessToken && !state.accessToken) {
    queryClient.removeQueries();
  }
});
