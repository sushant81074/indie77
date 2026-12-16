// Android blocks plain-http requests. For a test build against this Mac's
// API (http), allow plain http to that one host only; an https build allows
// none. Run after `cap add android` / `cap sync`.
const fs = require("fs");
const path = require("path");

const app = path.join(__dirname, "..", "android", "app", "src", "main");
const api = process.env.LOGO_API_ORIGIN ?? "";
const host = (() => {
  try {
    return new URL(api).hostname;
  } catch {
    return "";
  }
})();
const plain = api.startsWith("http://") && host;
const xml = `<?xml version="1.0" encoding="utf-8"?>
<!-- Written by scripts/android-network.js for API ${api || "(none)"}. -->
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
${plain ? `  <domain-config cleartextTrafficPermitted="true">\n    <domain includeSubdomains="false">${host}</domain>\n    <domain includeSubdomains="false">localhost</domain>\n  </domain-config>\n` : ""}</network-security-config>
`;
fs.mkdirSync(path.join(app, "res", "xml"), { recursive: true });
fs.writeFileSync(path.join(app, "res", "xml", "network_security_config.xml"), xml);

const manifestPath = path.join(app, "AndroidManifest.xml");
let manifest = fs.readFileSync(manifestPath, "utf8");
if (!manifest.includes("android:networkSecurityConfig")) {
  manifest = manifest.replace("<application", '<application\n        android:networkSecurityConfig="@xml/network_security_config"');
  fs.writeFileSync(manifestPath, manifest);
}
console.log(plain ? `Android: plain http allowed only to ${host}` : "Android: https only");

// Android 15 draws apps under the status and navigation bars ("edge to
// edge"), which put the clock over the site's top bar. The app keeps the
// classic layout: the page starts below the status bar, and both bars are
// the app's dark colour.
// The bars take the app's own colour (app.env BAR_COLOR; indie is #1a1a1a).
const BAR = process.env.BAR_COLOR || "#1d4268";
const stylesPath = path.join(app, "res", "values", "styles.xml");
let styles = fs.readFileSync(stylesPath, "utf8");
if (!styles.includes("android:windowLightNavigationBar")) {
  styles = styles.replace(/\s*<item name="android:(windowOptOutEdgeToEdgeEnforcement|statusBarColor|navigationBarColor)">[^<]*<\/item>/g, "");
  styles = styles.replace(
    '<item name="android:background">@null</item>',
    `<item name="android:background">@null</item>
        <item name="android:windowOptOutEdgeToEdgeEnforcement">true</item>
        <item name="android:statusBarColor">${BAR}</item>
        <item name="android:navigationBarColor">${BAR}</item>
        <item name="android:windowBackground">${BAR}</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLightNavigationBar">false</item>`,
  );
  fs.writeFileSync(stylesPath, styles);
}
