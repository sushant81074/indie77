// Draws the app icon and splash screens from this site's own brand art (app.env BRAND: the site's
// icon, favicon_url, for the app icon; its logo, logo_url, for the splash) into the Android project
// at every size Android asks for. Uses the installed Chrome (this Mac or the CI runner).
// A missing image stops the build: an app must never ship with an empty icon.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright-core");

const APP = path.join(__dirname, "..");
const RES = path.join(APP, "android", "app", "src", "main", "res");
const WWW = path.join(APP, "www");
const brand = JSON.parse(process.env.BRAND || "{}");
// The splash background: the app's bar colour (app.env BAR_COLOR); the logos are drawn for dark backgrounds.
const SPLASH_BG = process.env.BAR_COLOR || "#000000";
// A word under the logo on the splash, e.g. "ADMIN" (app.env ART_LABEL); none for the player app.
// (Not on the icon: the app's name under the icon says it.)
const LABEL = process.env.ART_LABEL ?? "";

const asset = (url, what) => {
  const rel = String(url || "").replace(/^\/+/, "");
  if (!rel || !fs.existsSync(path.join(WWW, rel))) throw new Error(`make-art: no ${what} (${url || "not set"}) in www: set it in app.env BRAND`);
  return `./${rel}`;
};
const ICON = asset(process.env.ART_ICON || brand.favicon_url, "app icon");
const LOGO = asset(brand.logo_url, "logo");

// The site's fonts, served from the built app.
const fontCss = fs
  .readFileSync(path.join(APP, ".site", "src", "fonts.css"), "utf8")
  .replace(/url\(\/fonts\//g, "url(./fonts/");
// Pages are opened from a file inside www, so the images and fonts load.
const DRAFT = path.join(WWW, "__art.html");
const show = async (tab, html) => {
  fs.writeFileSync(DRAFT, html);
  await tab.goto(`file://${DRAFT}`);
  await tab.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]));
};

// The icon is a rounded tile; its own colour (read from it) fills the round and adaptive icons.
let BG = "#000000";
const page = ({ w, h, scale, shape, logo, bg }) => {
  const side = Math.min(w, h);
  const img = logo
    ? `<img src="${LOGO}" style="width:${Math.round(side * scale * 1.6)}px;height:auto">`
    : `<img src="${ICON}" style="width:${Math.round(side * scale)}px;height:${Math.round(side * scale)}px;flex:none">`;
  const fill = shape === "transparent" ? "transparent" : (bg ?? BG);
  return `<!doctype html><html><head><style>${fontCss}
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}
  .tile{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:${fill};${shape === "round" ? "border-radius:50%;overflow:hidden;" : ""}}
  .stack{display:flex;flex-direction:column;align-items:center;gap:${Math.round(side * scale * 0.08)}px}
  .label{font-family:"Roboto Condensed",Arial,sans-serif;font-weight:700;color:#fff;letter-spacing:.3em;padding-left:.3em;font-size:${Math.round(side * scale * (logo ? 0.18 : 0.14))}px;line-height:1}
</style></head><body><div class="tile"><div class="stack">${img}${LABEL && logo ? `<div class="label">${LABEL}</div>` : ""}</div></div></body></html>`;
};

// Icons are drawn once at 1024 px and scaled down (Chrome can't capture tiny pages).
const MASTERS = {
  // The tile as it is (its own rounded corners).
  ic_launcher: { scale: 0.94, shape: "transparent", omitBackground: true },
  // A circle of the tile's colour; the tile slightly larger so its edge falls outside the circle.
  ic_launcher_round: { scale: 1.2, shape: "round", omitBackground: true },
  // Adaptive icon foreground (on the tile's colour, ic_launcher_background): the visible part of
  // the 108 canvas is the middle 72, so the tile is drawn a little larger than that.
  ic_launcher_foreground: { scale: 0.8, shape: "transparent", omitBackground: true },
};
const ICONS = [["mdpi", 48, 108], ["hdpi", 72, 162], ["xhdpi", 96, 216], ["xxhdpi", 144, 324], ["xxxhdpi", 192, 432]];
const jobs = [];
for (const file of fs.readdirSync(RES).filter((d) => d.startsWith("drawable"))) {
  const splash = path.join(RES, file, "splash.png");
  if (!fs.existsSync(splash)) continue;
  const { w, h } = pngSize(splash);
  jobs.push({ file: `${file}/splash.png`, w, h, scale: 0.42, shape: "square", logo: true, bg: SPLASH_BG });
}

// Scales a big PNG down to px × px with Chrome (works on the Mac and on the Linux CI runner;
// macOS's sips is not there).
async function shrink(tab, big, px, out, transparent) {
  const src = `data:image/png;base64,${fs.readFileSync(big).toString("base64")}`;
  // Chrome can't lay out tiny pages, so the page stays 1024 wide and only the corner is captured.
  await tab.setViewportSize({ width: 1024, height: 1024 });
  await tab.setContent(`<html><body style="margin:0;background:transparent"><img src="${src}" style="display:block;width:${px}px;height:${px}px"></body></html>`);
  await tab.evaluate(() => document.images[0].decode());
  await tab.screenshot({ path: out, omitBackground: transparent, clip: { x: 0, y: 0, width: px, height: px } });
}

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const tab = await browser.newPage();
  // The tile's colour: a pixel inside its left edge, halfway down.
  // (as a data: URL: a file:// image would block reading its pixels)
  const iconData = `data:image/png;base64,${fs.readFileSync(path.join(WWW, ICON)).toString("base64")}`;
  await tab.setContent(`<!doctype html><img src="${iconData}">`);
  await tab.evaluate(() => document.images[0].decode());
  BG = await tab.evaluate(() => {
    const img = document.images[0];
    const c = Object.assign(document.createElement("canvas"), { width: img.naturalWidth, height: img.naturalHeight });
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const [r, gr, b] = g.getImageData(Math.round(c.width * 0.14), Math.round(c.height / 2), 1, 1).data;
    return `#${[r, gr, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  });
  console.log(`App icon ${ICON} on ${BG}; splash ${LOGO} on ${SPLASH_BG}`);
  for (const job of jobs) {
    await tab.setViewportSize({ width: job.w, height: job.h });
    await show(tab, page(job));
    await tab.screenshot({ path: path.join(RES, job.file), omitBackground: Boolean(job.omitBackground) });
  }
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "app-icons-"));
  for (const [name, master] of Object.entries(MASTERS)) {
    await tab.setViewportSize({ width: 1024, height: 1024 });
    await show(tab, page({ w: 1024, h: 1024, ...master }));
    const big = path.join(tmp, `${name}.png`);
    await tab.screenshot({ path: big, omitBackground: Boolean(master.omitBackground) });
    for (const [dir, size, fg] of ICONS) {
      const out = path.join(RES, `mipmap-${dir}`, `${name}.png`);
      const px = name === "ic_launcher_foreground" ? fg : size;
      await shrink(tab, big, px, out, Boolean(master.omitBackground));
      jobs.push(out);
    }
  }
  await browser.close();
  fs.rmSync(DRAFT, { force: true });
  fs.writeFileSync(path.join(RES, "values", "ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);
  console.log(`Icons and splash screens: ${jobs.length} images`);
})();
