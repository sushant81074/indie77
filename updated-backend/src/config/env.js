const path = require("path");

require("dotenv").config();

const list = (value, fallback) =>
  value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : fallback;

// Origins allowed to call the API with credentials. Override with
// CORS_ORIGINS="https://a.example,https://b.example".
const DEFAULT_CORS_ORIGINS = [
  // Development only: the Vite dev servers and previews, and the Android apps'
  // web view (Capacitor serves the app from http(s)://localhost). Every deployed
  // panel sets CORS_ORIGINS to its own domains (production refuses to start
  // without it), so no client's domain ever belongs in this list.
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5181",
  "http://localhost:5182",
  "http://localhost:4173",
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost",
  "https://localhost",
  "capacitor://localhost",
];

module.exports = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT) || 5000,
  // Address to listen on. Production sets 127.0.0.1 so only nginx on the same machine reaches the API.
  host: process.env.HOST || undefined,
  mongoUrl: process.env.MONGO_URL,
  jwtSecret: process.env.JWT_SECRET,
  baseUrl: process.env.BASE_URL,
  // Static files and uploads (PUBLIC_DIR overrides, e.g. a mounted volume).
  publicDir: process.env.PUBLIC_DIR ? path.resolve(process.env.PUBLIC_DIR) : path.resolve(__dirname, "../../public"),
  // Optional built front ends served by this server (skipped if absent).
  playerAppPath: process.env.PLAYER_APP_PATH ?? "/LOGO",
  playerAppDir: path.resolve(__dirname, "../..", process.env.PLAYER_APP_DIR ?? "LOGO"),
  adminAppDir: path.resolve(__dirname, "../..", process.env.ADMIN_APP_DIR ?? "admin"),
  // The number-market games' schedules (off by default, as before).
  enableNumberMarkets: process.env.ENABLE_NUMBER_MARKETS === "true",
  corsOrigins: list(process.env.CORS_ORIGINS, DEFAULT_CORS_ORIGINS),
  // The site's brand before the control panel sets one (core/brand.js): its
  // name, theme preset ("midnight" or "saffron") and accent colour.
  brand: {
    name: process.env.BRAND_NAME || "LOGO",
    theme: process.env.BRAND_THEME || "midnight",
    primary: process.env.BRAND_PRIMARY || "",
    domain: process.env.BRAND_DOMAIN || "",
  },
  // Timezone of the admin reports' calendar days.
  reportTimezone: process.env.REPORT_TIMEZONE || "Asia/Kolkata",
  // Shared secret for server-to-server endpoints (wallet sync, result
  // triggers). Callers send it in the `x-internal-key` header.
  internalApiKey: process.env.INTERNAL_API_KEY,
  // "redis" when several API instances run behind a load balancer, so
  // messages such as a ban's "drop this player's connections" reach all of
  // them (core/bus.js). Unset for a single instance.
  clusterBus: process.env.CLUSTER_BUS || null,
  // Aviator state store and the cluster bus. Defaults to a local Redis.
  redis: {
    host: process.env.AVIATOR_REDIS_HOST ?? "127.0.0.1",
    port: Number(process.env.AVIATOR_REDIS_PORT) || 6379,
    password: process.env.AVIATOR_REDIS_PASSWORD || undefined,
  },
  // The sportsbook service (sports betting). Unset = no sports section.
  sportsbook: {
    // Where the apps reach it (returned with each sports token). "{host}" stands for the host
    // name the app used to reach this API, for a sportsbook running beside it on another port:
    // a test server is "localhost" to a browser, "10.0.2.2" to an emulator and a LAN address to a phone.
    // "{proto}" likewise stands for how the app reached it (http or https). "{origin}" is the whole
    // address the app used for this API: its sockets are then opened here and forwarded to the
    // service (core/sportsbook-proxy.js), so nothing but this API has to be reachable.
    url: process.env.SPORTSBOOK_URL || null,
    // The path its socket is served under there (a proxy may put it beside this API's own socket).
    socketPath: process.env.SPORTSBOOK_SOCKET_PATH || "/socket.io",
    // Where this server reaches it (defaults to the same address, on this machine for "{host}").
    internalUrl: (process.env.SPORTSBOOK_INTERNAL_URL || process.env.SPORTSBOOK_URL || "").replace("{host}", "127.0.0.1").replace("{proto}", "http").replace(/\/+$/, "") || null,
    // Shared key for the server-to-server calls, in both directions.
    apiKey: process.env.SPORTSBOOK_API_KEY,
    // Signs the sports tokens; known only to this API and the sportsbook. Each client panel has its
    // own (the provisioning generates one), registered on the sportsbook for this panel's tenant
    // together with SPORTSBOOK_API_KEY: the sportsbook verifies a token only with the secret of the
    // tenant it names, so one panel cannot sign tokens for another. Only the `default` tenant (a
    // single-panel install) is verified with the sportsbook's own SPORTS_TOKEN_SECRET.
    tokenSecret: process.env.SPORTS_TOKEN_SECRET,
    // The client (operator) these players and admins belong to in the sportsbook: its tokens carry
    // it as `tid`, and wallet instructions naming another client are refused. On a white-label
    // panel it is the control panel's client code (PLATFORM_CLIENT_CODE), registered in the
    // sportsbook under the same id with this panel's API origin and SPORTSBOOK_API_KEY.
    tenant: process.env.SPORTS_TENANT_ID || "default",
  },
  // The provider's control panel (the super admin), when this panel is
  // managed by one: its code there and the key that signs the control panel's
  // requests (core/platform.js). Unset = a stand-alone panel.
  platform: {
    clientCode: process.env.PLATFORM_CLIENT_CODE || null,
    key: process.env.PLATFORM_KEY || null,
  },
  // Phone verification for sign-up (services/phone-verify.service.js): the Firebase project the
  // player sites send codes through. Unset = the old OTP sign-up. The web settings are public.
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || null,
    apiKey: process.env.FIREBASE_WEB_API_KEY || null,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || null,
    appId: process.env.FIREBASE_APP_ID || null,
  },
  // Uploaded images (payment proofs, QR codes, profile pictures, avatars). With a bucket they go to
  // S3 and are served from publicUrl (CloudFront); without one, to public/uploads on this server.
  uploads: {
    s3Bucket: process.env.UPLOADS_S3_BUCKET || null,
    s3Region: process.env.UPLOADS_S3_REGION || process.env.AWS_REGION || "eu-west-2",
    s3Prefix: (process.env.UPLOADS_S3_PREFIX || "uploads").replace(/^\/+|\/+$/g, ""),
    publicUrl: (process.env.UPLOADS_PUBLIC_URL || "").replace(/\/+$/, "") || null,
  },
  sms: {
    // Limits on paid codes: seconds between two codes to one number, codes per number per hour,
    // and codes per day for the whole panel.
    gapSeconds: Number(process.env.SMS_GAP_SECONDS) || 55,
    perNumberPerHour: Number(process.env.SMS_PER_NUMBER_PER_HOUR) || 5,
    dailyLimit: Number(process.env.SMS_DAILY_LIMIT) || 500,
    merchantKey: process.env.FAZPASS_MERCHANT_KEY,
    gatewayKey: process.env.FAZPASS_GATEWAY_KEY,
    // Numbers that always receive OTP 123456 (QA accounts). Empty by default.
    testNumbers: list(process.env.OTP_TEST_NUMBERS, []),
  },
  payments: {
    transactionUrl: process.env.TRANSACTIONURL,
    seamlessPayApi: process.env.CREATE_SEAMLESS_PAY_API,
    seamlessPayUserId: process.env.SEAMLESS_PAY_USERID,
    seamlessPayPassword: process.env.SEAMLESS_PAY_PASSWORD,
    gatewayId: process.env.GATEWAY_Id,
  },
};
