// Makes (or refreshes) a casino client from its colours and logo: the theme, the logos, the
// client folder with its two APK wrappers, and the local launch configs.
//
//   node scripts/new-casino-client.mjs <key> [options]          (run from updated-frontend)
//
//   <key>              the client's key: folder name, theme name, file prefix (lower-case, a-z 0-9)
//   --layout <name>    the page structure (src/config/casino-skins.js CASINO_LAYOUTS)      } only when
//   --primary <#hex>   its main colour (buttons, tabs)                                    } the key is not
//   --page <#hex>      its dark page colour (optional; the rest are worked out)           } yet in
//   --alt <#hex>       its second colour (optional: live badges, the second button)       } casino-palettes.mjs
//   --mode light       start in light mode (default dark)
//   --name <text>      the brand name shown on the site (default: the key with a capital)
//   --short <text>     the short name on game art (default: the name in capitals, 12 letters)
//   --from <folder>    the client folder to copy when <key>/ does not exist (default hyperex69)
//
// Logo: put the client's own files in <key>/brand/source/ (logo.png for dark mode, logo-light.png
// for light mode, icon.png square) and they are used as they are; without them a wordmark is drawn
// (make-casino-logos.cjs; a hand-made one there wins).
//
// Example, a client on the winstler layout in its own blue and yellow:
//   node scripts/new-casino-client.mjs spintime --layout winstler --page #0d1030 --primary #ffcc00
// Run it again at any time (e.g. after changing the colours in casino-palettes.mjs): it only
// rewrites what it owns. Nothing is committed, pushed or built.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONT = path.resolve(HERE, "..");
const ROOT = path.resolve(FRONT, "..");
const PALETTES_FILE = path.join(HERE, "casino-palettes.mjs");

const args = process.argv.slice(2);
const key = args[0];
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i > 0 ? args[i + 1] : undefined;
};
if (!key || !/^[a-z][a-z0-9]*$/.test(key)) throw new Error("usage: node scripts/new-casino-client.mjs <key> [--layout L --primary #hex --page #hex] (key: lower-case letters and digits)");
const hex = (name) => {
  const v = opt(name);
  if (v !== undefined && !/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`--${name} must be a colour like #1ee7a6`);
  return v?.toLowerCase();
};

// 1. The theme: add it to casino-palettes.mjs when it is new, then write every theme out.
const { PALETTES } = await import(`${PALETTES_FILE}?t=${Date.now()}`);
const { CASINO_LAYOUTS } = await import(`../src/config/casino-skins.js?t=${Date.now()}`);
if (!PALETTES[key]) {
  const layout = opt("layout");
  const primary = hex("primary");
  if (!layout || !primary) throw new Error(`${key} is not in scripts/casino-palettes.mjs: give --layout and --primary (and --page)`);
  if (!CASINO_LAYOUTS.includes(layout)) throw new Error(`--layout must be one of ${CASINO_LAYOUTS.join(", ")}`);
  const colors = Object.entries({ primary, alt: hex("alt") }).filter(([, v]) => v);
  const dark = hex("page") ? `, dark: { page: "${hex("page")}" }` : "";
  const mode = opt("mode") === "light" ? `, mode: "light"` : "";
  const line = `  // Added by new-casino-client.mjs (${new Date().toISOString().slice(0, 10)}); adjust any colour here.\n  ${key}: { layout: "${layout}"${mode}, colors: { ${colors.map(([k, v]) => `${k}: "${v}"`).join(", ")} }${dark} },\n`;
  const src = fs.readFileSync(PALETTES_FILE, "utf8");
  const end = src.lastIndexOf("};");
  fs.writeFileSync(PALETTES_FILE, src.slice(0, end) + line + src.slice(end));
  console.log(`theme ${key} added to scripts/casino-palettes.mjs`);
}
execFileSync(process.execPath, [path.join(HERE, "make-casino-skins.mjs")], { stdio: "inherit", cwd: FRONT });

const { CASINO_THEMES } = await import(`../src/config/casino-skins.js?t=${Date.now() + 1}`);
const { PALETTES: P2 } = await import(`${PALETTES_FILE}?t=${Date.now() + 1}`);
const { derivePalette } = await import("../src/config/casino-colors.js");
const theme = CASINO_THEMES[key];
const entry = P2[key];
const dark = derivePalette({ ...(entry.colors ?? {}), ...(entry.dark ?? {}) }, "dark");
const light = derivePalette({ ...(entry.colors ?? {}), ...(entry.light ?? {}) }, "light");

const name = opt("name") ?? key.charAt(0).toUpperCase() + key.slice(1);
const short = (opt("short") ?? name.toUpperCase()).slice(0, 12);
const domain = `${key}.club`;
const bar = theme.bar[theme.mode];

// 2. The logos, into both apps' public/brand and <key>/brand.
const dir = path.join(ROOT, key);
const source = path.join(dir, "brand", "source");
const outs = [path.join(FRONT, "public", "brand"), path.join(ROOT, "updated-admin", "public", "brand"), path.join(dir, "brand")];
if (fs.existsSync(path.join(source, "logo.png"))) {
  const pick = (...names) => names.map((n) => path.join(source, n)).find((f) => fs.existsSync(f));
  const files = { logo: pick("logo.png"), "logo-light": pick("logo-light.png", "logo.png"), icon: pick("icon.png", "logo.png"), mark: pick("mark.png", "icon.png", "logo.png") };
  for (const out of outs) {
    fs.mkdirSync(out, { recursive: true });
    for (const [n, f] of Object.entries(files)) fs.copyFileSync(f, path.join(out, `${key}-${n}.png`));
  }
  console.log(`logos: the client's own (${source})`);
} else {
  fs.mkdirSync(path.join(dir, "brand"), { recursive: true });
  execFileSync(process.execPath, [path.join(HERE, "make-casino-logos.cjs"), key], {
    stdio: "inherit",
    cwd: ROOT,
    env: { ...process.env, LOGO_NAME: name, LOGO_PRIMARY: dark.primary, LOGO_PAGE: dark.page, LOGO_INK: light.heading },
  });
}

// 3. The client folder: a copy of --from (without its builds), then its two APK wrappers rebranded.
if (!fs.existsSync(path.join(dir, "updated-app"))) {
  const from = path.join(ROOT, opt("from") ?? "hyperex69");
  const skip = ["node_modules", ".git", "dist", "www", ".site", "android", "brand", "preview"].flatMap((x) => ["--exclude", x]);
  execFileSync("rsync", ["-a", ...skip, `${from}/`, `${dir}/`], { stdio: "inherit" });
  fs.mkdirSync(path.join(dir, "preview"), { recursive: true });
  // The newest wrapper scripts (signing, update feed, bar colour) are Fairplay's.
  for (const app of ["updated-app", "updated-admin-app"]) execFileSync("rsync", ["-a", path.join(ROOT, "fairplay", app, "scripts") + "/", path.join(dir, app, "scripts") + "/"]);
  console.log(`folder ${key}/ copied from ${path.basename(from)}`);
}
const brandJson = () =>
  JSON.stringify({
    name,
    short_name: short,
    theme: key,
    layout: theme.layout,
    domain,
    primary: null,
    logo_url: `/brand/${key}-logo.png`,
    logo_light_url: `/brand/${key}-logo-light.png`,
    favicon_url: `/brand/${key}-icon.png`,
  });
for (const [app, role, site] of [
  ["updated-app", "player", "../../updated-frontend"],
  ["updated-admin-app", "admin", "../../updated-admin"],
]) {
  const appDir = path.join(dir, app);
  const envFile = path.join(appDir, "app.env");
  const old = fs.existsSync(envFile) ? fs.readFileSync(envFile, "utf8") : "";
  const keepFeed = /^UPDATE_FEED=.*$/m.exec(old)?.[0];
  fs.writeFileSync(
    envFile,
    [
      "# The app this folder builds (read by scripts/env.sh). Written by",
      "# updated-frontend/scripts/new-casino-client.mjs: the main app with this client's brand pinned",
      "# (BRAND below), so it shows this client whatever server it talks to.",
      `SITE=${site}`,
      `APP_ID=com.${key}.${role}`,
      `APP_NAME=${JSON.stringify(role === "admin" ? `${name} Admin` : name)}`,
      `APK_NAME=${key}-${role}`,
      `ART_LABEL=${role === "admin" ? "ADMIN" : ""}`,
      "# The APK file is named {DOMAIN}-{ROLE}.apk; the server's address never appears in it.",
      `# ${domain} is a placeholder until the client gives their domain.`,
      `DOMAIN=${domain}`,
      `ROLE=${role}`,
      `BAR_COLOR=${bar}`,
      `BRAND='${brandJson()}'`,
      ...(keepFeed ? [keepFeed] : []),
      "",
    ].join("\n"),
  );
  const capFile = path.join(appDir, "capacitor.config.json");
  const cap = JSON.parse(fs.readFileSync(capFile, "utf8"));
  cap.appId = `com.${key}.${role}`;
  cap.appName = role === "admin" ? `${name} Admin` : name;
  cap.android.backgroundColor = bar;
  cap.plugins.SplashScreen.backgroundColor = bar;
  cap.plugins.StatusBar.backgroundColor = bar;
  cap.plugins.StatusBar.style = theme.mode === "light" ? "LIGHT" : "DARK";
  fs.writeFileSync(capFile, `${JSON.stringify(cap, null, 2)}\n`);
  // The APK icon and splash: this client's mark and logo on its bar colour.
  const artFile = path.join(appDir, "scripts", "make-art.js");
  let art = fs.readFileSync(artFile, "utf8");
  art = art
    .replace(/const BG = "#[0-9a-fA-F]{6}";/, `const BG = process.env.BAR_COLOR || "${bar}";`)
    .replace(/const LOGO = "\.\/brand\/[^"]+";/, `const LOGO = "./brand/${key}-logo.png";`)
    .replace(/const MARK = "\.\/brand\/[^"]+";/, `const MARK = "./brand/${key}-mark.png";`)
    .replace(/"[a-z0-9]+-icons-"/, `"${key}-icons-"`);
  fs.writeFileSync(artFile, art);
}
fs.writeFileSync(
  path.join(dir, "README.md"),
  `# ${key}

The ${name} client, a casino-family skin (made with \`updated-frontend/scripts/new-casino-client.mjs\`).

- **Look:** theme \`${key}\` on layout \`${theme.layout}\` in the main apps (player and admin), light and dark (starts in ${theme.mode}).
  - Colours: \`updated-frontend/scripts/casino-palettes.mjs\` (entry \`${key}\`); main colour \`${dark.primary}\`, dark page \`${dark.page}\`, light page \`${light.page}\`.
  - The layout's shell, home and sign-in are shared by every client on \`${theme.layout}\` (\`updated-frontend/src/app/layout/skins\`, \`src/features/home\`).
  - The control panel can lay other colours over these at any time (brand field \`colors\`).
- **Logo:** \`brand/${key}-{logo,logo-light,icon,mark}.png\` (copies in both apps' \`public/brand/\`). The client's own files go in \`brand/source/\` (logo.png, logo-light.png, icon.png); run the script again to use them.
- **Name:** ${name} (short name \`${short}\` on game art). Only colours and layout follow the reference site; no logo, picture or text of theirs is used.
- **APKs:** \`updated-app\` (\`com.${key}.player\`) and \`updated-admin-app\` (\`com.${key}.admin\`) build the main apps with the brand pinned in \`app.env\`. Output: \`${domain}-player.apk\` / \`${domain}-admin.apk\` (\`${domain}\` is a placeholder until the client gives theirs). Bars and splash \`${bar}\`. Build only when asked.
- **Locally:** launch configs \`${key}-web\` and \`${key}-admin\` (\`.claude/launch.json\`) run against the test server through the Vite proxy.
- \`updated-frontend/\` and \`updated-admin/\` here are the stale site fork copied with the folder (see \`RETIRED.md\`). They are not used.
`,
);

// 4. Local launch configs (player and admin) on the next free ports.
const launchFile = path.join(ROOT, ".claude", "launch.json");
const launch = JSON.parse(fs.readFileSync(launchFile, "utf8"));
const base = launch.configurations.find((c) => c.name === "hyperex69-web-server");
let port = Math.max(...launch.configurations.map((c) => c.port ?? 0)) + 1;
for (const [role, appDir] of [
  ["web", path.join(ROOT, "updated-frontend")],
  ["admin", path.join(ROOT, "updated-admin")],
]) {
  const cfgName = `${key}-${role}`;
  const brand = brandJson();
  const existing = launch.configurations.find((c) => c.name === cfgName);
  const usePort = existing?.port ?? port++;
  const runtimeArgs = base.runtimeArgs.map((a) =>
    a.startsWith("VITE_API_ORIGIN=") ? `VITE_API_ORIGIN=http://localhost:${usePort}` : a.startsWith("VITE_BRAND=") ? `VITE_BRAND=${brand}` : a === path.join(ROOT, "updated-frontend") ? appDir : /^\d{4}$/.test(a) ? String(usePort) : a,
  );
  const cfg = { name: cfgName, runtimeExecutable: base.runtimeExecutable, runtimeArgs, port: usePort };
  if (existing) Object.assign(existing, cfg);
  else launch.configurations.push(cfg);
}
fs.writeFileSync(launchFile, `${JSON.stringify(launch, null, 2)}\n`);

console.log(`\n${name} (${key}) is ready: theme ${key}, layout ${theme.layout}, folder ${key}/, launch configs ${key}-web and ${key}-admin.`);
console.log("Not done here: commit, deploy, or APK builds (only when asked).");
