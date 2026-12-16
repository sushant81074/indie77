import { http } from "@/api/client";

// Sports betting runs on its own service (the sportsbook). This API only
// hands a signed-in player the pass for it: `{ token, expires_at, url }`.
// Everything else — matches, prices, bets — travels over that service's socket
// (see features/sports/sports-client.js).
export const sportsApi = {
  session: () => http.post("sports/session", {}, { silent: true }),
  // Guests: a view-only pass (matches and prices; no bets).
  guestSession: () => http.post("sports/guest-session", {}, { silent: true, skipAuth: true }),
};
