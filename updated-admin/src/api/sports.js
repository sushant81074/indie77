import { QUIET, http } from "@/api/client";

// Sports betting runs on its own service (the sportsbook). This API hands a
// signed-in admin the pass for its operator tools: `{ token, expires_at, url }`.
// The tools themselves use that service's socket (features/sports/sports-client.js).
export const sportsApi = {
  session: () => http.post("sports/admin/session", {}, QUIET),
  // Stakes taken, wins and refunds paid, from this API's own wallet records (any reading role).
  money: (params) => http.get("admin/sports/money", params),
};
