const axios = require("axios");

const config = require("../config/env");

// The sportsbook is a separate service (sports betting against a live odds
// feed). This API is where players sign in and where their money lives, so
// the two talk server to server with a shared key (SPORTSBOOK_API_KEY).

/** True when a sportsbook is configured for this deployment. */
const enabled = () => Boolean(config.sportsbook.internalUrl && config.sportsbook.apiKey && config.sportsbook.tokenSecret);

/**
 * Tells the sportsbook a session is over (logout, signed in elsewhere) or an
 * account is blocked (ban), so it drops that player's live connections at
 * once. Best effort: sports tokens expire on their own if this is missed.
 */
const sessionEnded = ({ sid, userId, reason }) => {
  if (!enabled() || (!sid && !userId)) return;
  axios
    .post(
      `${config.sportsbook.internalUrl}/internal/sessions/revoke`,
      { sid, user_id: userId ? String(userId) : undefined, tenant_id: config.sportsbook.tenant, reason },
      { headers: { "x-sportsbook-key": config.sportsbook.apiKey }, timeout: 5000 },
    )
    .catch((error) => console.error("Sportsbook session notice failed:", error.message));
};

module.exports = { enabled, sessionEnded };
