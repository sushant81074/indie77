// Writes capacitor.config.json for the API the app is built for. A test
// server on plain http (this Mac) needs the app's own pages on http too, or
// Android blocks the requests as mixed content; a real https API keeps
// everything on https.
const fs = require("fs");
const path = require("path");

const api = process.env.LOGO_API_ORIGIN ?? "";
const secure = api.startsWith("https://");
// ngrok's free plan answers browser-like requests with a warning page
// instead of the API; an app User-Agent goes straight through.
const viaNgrok = /\.ngrok(-free)?\.(app|dev|io)$/.test((() => { try { return new URL(api).hostname; } catch { return ""; } })());
// The splash and status bar take the app's own colour (app.env BAR_COLOR), as scripts/android-network.js does.
const BAR = process.env.BAR_COLOR || "#000000";
const config = {
  appId: process.env.APP_ID,
  appName: process.env.APP_NAME,
  webDir: "www",
  ...(viaNgrok ? { overrideUserAgent: `ClientApp/1.0 (Android; ${process.env.APP_ID})` } : {}),
  server: {
    androidScheme: secure ? "https" : "http",
    // The app's pages run as https://<the site's domain> (still served from inside the app), not
    // https://localhost: Firebase refuses phone-code checks made from localhost in the app
    // (auth/invalid-app-credential), and the site's domain is already an authorised domain.
    ...(secure && process.env.DOMAIN ? { hostname: process.env.DOMAIN } : {}),
    ...(secure ? {} : { cleartext: true }),
  },
  android: {
    allowMixedContent: false,
    backgroundColor: BAR,
  },
  plugins: {
    SplashScreen: { launchShowDuration: 900, backgroundColor: BAR, showSpinner: false },
    StatusBar: { style: "DARK", backgroundColor: BAR, overlaysWebView: false },
    // Live updates of the site inside the app (src/app/AppUpdate.jsx decides when): no automatic
    // checks, and nothing is reported to anyone (stats and channel addresses empty). A new site
    // that does not start properly within 20 s is rolled back to the previous one; a newer APK
    // drops downloaded sites and starts from its own.
    CapacitorUpdater: {
      autoUpdate: false,
      updateUrl: "",
      statsUrl: "",
      channelUrl: "",
      appReadyTimeout: 20000,
      resetWhenUpdate: true,
      autoDeleteFailed: true,
      autoDeletePrevious: true,
      keepUrlPathAfterReload: true,
      shakeMenu: false,
      ...(process.env.VERSION_CODE ? { version: String(process.env.VERSION_CODE) } : {}),
    },
  },
};
fs.writeFileSync(path.join(__dirname, "..", "capacitor.config.json"), `${JSON.stringify(config, null, 2)}\n`);
console.log(`capacitor.config.json: pages on ${config.server.androidScheme}://${config.server.hostname ?? "localhost"}, API ${api || "(not set)"}`);
