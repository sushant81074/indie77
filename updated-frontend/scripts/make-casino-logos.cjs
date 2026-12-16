// Draws the casino clients' logos (src/config/casino-skins.js) and writes them where the sites,
// the APK art and the client folders look for them. Every logo is our own drawing: the client's
// name in lettering of the reference's kind and a small mark of ours, in the client's colours.
//
// Files, per client <key>, in updated-frontend/public/brand, updated-admin/public/brand and <key>/brand:
//   <key>-logo.png        the header logo in dark mode (transparent)
//   <key>-logo-light.png  the same for light mode
//   <key>-mark.png        the mark alone, transparent (APK icon and splash)
//   <key>-icon.png        the mark on the page colour (tab and home-screen icon)
//   <key>-logo.svg, <key>-logo-light.svg  the vectors (system fonts; the PNGs are the reference)
//
// A client with no drawing of its own below gets a plain wordmark (generic()). A client that sent
// its own logo does not use this script: new-casino-client.mjs copies theirs from <key>/brand/source.
//
// Run from the workspace root: node updated-frontend/scripts/make-casino-logos.cjs [key ...]
// PREVIEW=<dir> also writes <dir>/<key>-preview.png (both logos on their headers, and the icon).
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const { chromium } = require(path.join(ROOT, "hyperex69", "updated-app", "node_modules", "playwright-core"));

const H = 160; // logo height in px (rendered at 2x)

// Each logo: `word` the SVG for the lettering (x from 0, baseline at 118), `mark` the mark alone
// in a 160x160 box, `width` of the whole logo, colours per mode.
const LOGOS = {
  parimth: {
    page: "#060606",
    lightPage: "#ffffff",
    width: 620,
    logo: (light) => `
      <g transform="skewX(-12) translate(26 0)">
        <text x="0" y="118" font-family="Arial Black, Arial" font-weight="900" font-size="112" letter-spacing="-3" fill="${light ? "#111111" : "#f8ff13"}">PARIMTH</text>
      </g>
      <path d="M40 138 L600 138 L592 150 L32 150 Z" fill="#f8ff13" ${light ? "" : 'opacity="0"'}/>`,
    mark: () => `
      <rect x="8" y="8" width="144" height="144" rx="22" fill="#151515"/>
      <g transform="skewX(-12) translate(30 0)"><text x="14" y="122" font-family="Arial Black, Arial" font-weight="900" font-size="118" fill="#f8ff13">P</text></g>`,
  },
  jetsetspn: {
    page: "#0a0a0a",
    lightPage: "#ffffff",
    width: 640,
    defs: `<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e2b5"/><stop offset=".5" stop-color="#e0c26e"/><stop offset="1" stop-color="#9c7a3c"/></linearGradient>`,
    logo: (light) => `
      <text x="0" y="128" font-family="Futura, Futura-CondensedMedium, Avenir Next Condensed" font-stretch="condensed" font-weight="300" font-size="132" letter-spacing="6" textLength="610" lengthAdjust="spacingAndGlyphs" fill="${light ? "#6b4c1c" : "url(#gold)"}">JETSETSPN</text>
      <path d="M232 2 L238 20 L256 26 L238 32 L232 50 L226 32 L208 26 L226 20 Z" fill="${light ? "#bf9a58" : "#f3e2b5"}"/>`,
    mark: () => `
      <rect x="8" y="8" width="144" height="144" rx="22" fill="#0a0a0a" stroke="#bf9a58" stroke-width="4"/>
      <text x="80" y="124" text-anchor="middle" font-family="Futura, Avenir Next Condensed" font-weight="300" font-size="112" fill="url(#gold)">J</text>
      <path d="M112 30 L116 42 L128 46 L116 50 L112 62 L108 50 L96 46 L108 42 Z" fill="#f3e2b5"/>`,
  },
  goldenbt: {
    page: "#000000",
    lightPage: "#ffffff",
    width: 600,
    defs: `<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#c97d10"/></linearGradient>`,
    // The mark: a gold coin ring broken at the right, with a bar into it (our G).
    logo: (light) => `
      <g transform="translate(6 18) scale(0.78)">
        <path d="M128 40 A62 62 0 1 0 136 96 L96 96" fill="none" stroke="url(#gold)" stroke-width="18" stroke-linecap="round"/>
        <circle cx="80" cy="80" r="22" fill="none" stroke="url(#gold)" stroke-width="10"/>
      </g>
      <text x="150" y="112" font-family="Avenir Next, Avenir" font-weight="500" font-size="92" letter-spacing="-1" fill="${light ? "#231f20" : "#e6e6e6"}">Goldenbt</text>`,
    mark: () => `
      <rect x="0" y="0" width="160" height="160" rx="28" fill="#000"/>
      <path d="M128 40 A62 62 0 1 0 136 96 L96 96" fill="none" stroke="url(#gold)" stroke-width="18" stroke-linecap="round"/>
      <circle cx="80" cy="80" r="22" fill="none" stroke="url(#gold)" stroke-width="10"/>`,
  },
  rolletto: {
    page: "#001c2d",
    lightPage: "#ffffff",
    width: 560,
    // The mark: a mint R built from a rounded bar and a bowl with its leg.
    logo: (light) => `
      <g transform="translate(4 12) scale(0.85)">
        <path d="M30 20 h52 a40 40 0 0 1 0 80 h-22 l48 50 h-40 l-38 -42 v42 h-30 z" fill="#1ee7a6"/>
        <circle cx="82" cy="60" r="14" fill="${light ? "#ffffff" : "#001c2d"}"/>
      </g>
      <text x="150" y="112" font-family="Avenir Next, Avenir" font-weight="800" font-size="96" letter-spacing="-2" fill="${light ? "#001c2d" : "#ffffff"}">olletto</text>`,
    mark: () => `
      <rect x="0" y="0" width="160" height="160" rx="28" fill="#001c2d"/>
      <g transform="translate(22 6)"><path d="M30 20 h52 a40 40 0 0 1 0 80 h-22 l48 50 h-40 l-38 -42 v42 h-30 z" fill="#1ee7a6"/><circle cx="82" cy="60" r="14" fill="#001c2d"/></g>`,
  },
};

// Any other client: its name as a heavy wordmark with the first letter in its primary colour, and
// that letter on a rounded tile as the mark. Colours and name come from the environment
// (new-casino-client.mjs sets them): LOGO_NAME, LOGO_PRIMARY, LOGO_PAGE, LOGO_INK (light-mode text).
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function generic(key) {
  const name = process.env.LOGO_NAME || key;
  const primary = process.env.LOGO_PRIMARY || "#f5b400";
  const page = process.env.LOGO_PAGE || "#0c0d10";
  const ink = process.env.LOGO_INK || "#111111";
  const first = esc(name.slice(0, 1).toUpperCase());
  const rest = esc(name);
  const width = Math.round(150 + Math.max(4, name.length) * 62);
  return {
    page,
    lightPage: "#ffffff",
    width,
    logo: (light) => `
      <rect x="6" y="14" width="132" height="132" rx="30" fill="${primary}"/>
      <text x="72" y="118" text-anchor="middle" font-family="Avenir Next, Avenir, Arial" font-weight="900" font-size="104" fill="${page}">${first}</text>
      <text x="158" y="114" font-family="Avenir Next, Avenir, Arial" font-weight="800" font-size="92" letter-spacing="-2" textLength="${width - 170}" lengthAdjust="spacingAndGlyphs" fill="${light ? ink : "#ffffff"}">${rest}</text>`,
    mark: () => `
      <rect x="0" y="0" width="160" height="160" rx="34" fill="${primary}"/>
      <text x="80" y="124" text-anchor="middle" font-family="Avenir Next, Avenir, Arial" font-weight="900" font-size="124" fill="${page}">${first}</text>`,
  };
}

const svg = (w, h, body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

async function shoot(page, markup, w, h, out, bg = "transparent") {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:${bg}">${markup}</body></html>`);
  await page.screenshot({ path: out, omitBackground: bg === "transparent", clip: { x: 0, y: 0, width: w, height: h } });
}

(async () => {
  const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LOGOS);
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  for (const key of keys) {
    const L = LOGOS[key] ?? generic(key);
    const outs = [path.join(ROOT, "updated-frontend", "public", "brand"), path.join(ROOT, "updated-admin", "public", "brand"), path.join(ROOT, key, "brand")];
    outs.forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
    const dark = svg(L.width, H, L.logo(false), L.defs);
    const light = svg(L.width, H, L.logo(true), L.defs);
    const mark = svg(160, 160, L.mark(), L.defs);
    const tmp = path.join(ROOT, key, "brand");
    await shoot(page, dark, L.width, H, path.join(tmp, `${key}-logo.png`));
    await shoot(page, light, L.width, H, path.join(tmp, `${key}-logo-light.png`));
    await shoot(page, mark, 160, 160, path.join(tmp, `${key}-mark.png`));
    await shoot(page, mark, 160, 160, path.join(tmp, `${key}-icon.png`), L.page);
    fs.writeFileSync(path.join(tmp, `${key}-logo.svg`), dark);
    fs.writeFileSync(path.join(tmp, `${key}-logo-light.svg`), light);
    for (const dir of outs.slice(0, 2))
      for (const f of ["logo.png", "logo-light.png", "icon.png", "mark.png"]) fs.copyFileSync(path.join(tmp, `${key}-${f}`), path.join(dir, `${key}-${f}`));
    if (process.env.PREVIEW) {
      const prev = `<div style="display:flex;flex-direction:column;gap:16px;padding:16px;background:#888">
        <div style="background:${L.page};padding:16px"><img src="data:image/svg+xml;base64,${Buffer.from(dark).toString("base64")}" style="height:48px"></div>
        <div style="background:${L.lightPage};padding:16px"><img src="data:image/svg+xml;base64,${Buffer.from(light).toString("base64")}" style="height:48px"></div>
        <div style="display:flex;gap:16px"><img src="data:image/svg+xml;base64,${Buffer.from(mark).toString("base64")}" style="height:96px"></div></div>`;
      await shoot(page, prev, 700, 330, path.join(process.env.PREVIEW, `${key}-preview.png`), "#888");
    }
    console.log(`${key}: logos written`);
  }
  await browser.close();
})();
