const config = require("../config/env");

// Settings a production server must not run without. Checked at start-up so
// a missing or weak secret stops the deploy instead of leaving a hole.
const MIN_SECRET_LENGTH = 32;

/** Returns the problems with the production configuration (empty when fine). */
const productionProblems = (env = process.env) => {
  const problems = [];
  if (!env.MONGO_URL) problems.push("MONGO_URL is not set.");
  if (!env.JWT_SECRET || env.JWT_SECRET.length < MIN_SECRET_LENGTH) problems.push(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} random characters.`);
  if (!env.INTERNAL_API_KEY || env.INTERNAL_API_KEY.length < MIN_SECRET_LENGTH) problems.push(`INTERNAL_API_KEY must be at least ${MIN_SECRET_LENGTH} random characters.`);
  if (env.JWT_SECRET && env.JWT_SECRET === env.INTERNAL_API_KEY) problems.push("JWT_SECRET and INTERNAL_API_KEY must differ.");
  // The built-in list includes development and demo origins; production names its own.
  if (!env.CORS_ORIGINS) problems.push("CORS_ORIGINS must list the production site and admin origins.");
  else if (env.CORS_ORIGINS.split(",").some((origin) => origin.trim() && !origin.trim().startsWith("https://"))) {
    problems.push("CORS_ORIGINS must only list https:// origins.");
  }
  // Listed numbers always get OTP 123456: a QA convenience that is a back door in production.
  if (env.OTP_TEST_NUMBERS) problems.push("OTP_TEST_NUMBERS must be empty in production (those numbers skip the real OTP).");
  if (env.SPORTSBOOK_URL) {
    for (const name of ["SPORTSBOOK_API_KEY", "SPORTS_TOKEN_SECRET"]) {
      if (!env[name] || env[name].length < MIN_SECRET_LENGTH) problems.push(`${name} must be at least ${MIN_SECRET_LENGTH} random characters when SPORTSBOOK_URL is set.`);
      else if (env[name] === env.JWT_SECRET || env[name] === env.INTERNAL_API_KEY) problems.push(`${name} must not reuse JWT_SECRET or INTERNAL_API_KEY.`);
    }
    if (env.SPORTSBOOK_API_KEY && env.SPORTSBOOK_API_KEY === env.SPORTS_TOKEN_SECRET) problems.push("SPORTSBOOK_API_KEY and SPORTS_TOKEN_SECRET must differ.");
  }
  if (env.PLATFORM_KEY || env.PLATFORM_CLIENT_CODE) {
    if (!env.PLATFORM_CLIENT_CODE) problems.push("PLATFORM_CLIENT_CODE must be set with PLATFORM_KEY.");
    if (!env.PLATFORM_KEY || env.PLATFORM_KEY.length < MIN_SECRET_LENGTH) problems.push(`PLATFORM_KEY must be at least ${MIN_SECRET_LENGTH} random characters.`);
    else if ([env.JWT_SECRET, env.INTERNAL_API_KEY, env.SPORTSBOOK_API_KEY, env.SPORTS_TOKEN_SECRET].includes(env.PLATFORM_KEY)) problems.push("PLATFORM_KEY must not reuse another secret.");
  }
  if (env.CLUSTER_BUS === "redis" && !env.AVIATOR_REDIS_PASSWORD) problems.push("Set AVIATOR_REDIS_PASSWORD when Redis is shared between servers.");
  return problems;
};

/** Stops a production start whose configuration is unsafe. */
const assertProductionReady = () => {
  if (!config.isProduction) return;
  const problems = productionProblems();
  if (!problems.length) return;
  console.error(`Refusing to start in production:\n - ${problems.join("\n - ")}`);
  process.exit(1);
};

module.exports = { assertProductionReady, productionProblems };
