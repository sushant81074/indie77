// Draws the INDIE77 logo set (our own letters, no font) and writes it where the sites look for it:
//   indie-logo.png        white "INDIE" + gold "77", transparent (the dark bars, the app's splash)
//   indie-logo-light.png  the same in black and brown (light mode's gold and cream bars)
//   indie-mark.png        512  the gold 77 tile, transparent corners
//   indie-icon.png        512  the same tile (tab icon, app icon)
// into both sites' public/brand here, plus a copy in this folder and any folder in OUT_DIR (comma-separated).
// Run from the repo (after npm ci in updated-app):  node brand/make-logo.mjs
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const sharp = createRequire(process.env.SHARP_FROM || path.join(ROOT, "updated-app/package.json"))("sharp");
const OUT = [path.join(ROOT, "updated-frontend/public/brand"), path.join(ROOT, "updated-admin/public/brand"), import.meta.dirname, ...(process.env.OUT_DIR ?? "").split(",").filter(Boolean)];

// Letters on a 100-high box: [width, path].
const L = {
  I: [27, "M0 0H27V100H0Z"],
  N: [88, "M0 100V0H27L61 55V0H88V100H62L27 45V100Z"],
  D: [84, "M0 0H50Q84 0 84 34V66Q84 100 50 100H0ZM27 24V76H45Q57 76 57 63V37Q57 24 45 24Z"],
  E: [68, "M0 0H68V23H27V39H61V61H27V77H68V100H0Z"],
};
const SEVEN = "M0 0H84V23L46 100H13L50 26H0Z"; // 84 wide
const GAP = 11;

const gold = `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe9ae"/><stop offset=".48" stop-color="#e0bb5c"/><stop offset=".52" stop-color="#c79a38"/><stop offset="1" stop-color="#e8c873"/></linearGradient>`;

function wordmark(ink, seven) {
  let x = 0;
  const letters = [..."INDIE"].map((c) => {
    const [w, d] = L[c];
    const out = `<path transform="translate(${x} 0)" fill="${ink}" fill-rule="evenodd" d="${d}"/>`;
    x += w + GAP;
    return out;
  });
  const end = x - GAP;
  // The sevens are a third taller and hang below the line; a tapered bar under the word ties them in.
  const s = 1.34;
  const at = end + 13;
  const second = at + 84 * s + 9;
  const body = `${letters.join("")}
    <path fill="${seven}" d="M0 134L10 115H${end + 4}L${end - 2} 134Z"/>
    <path transform="translate(${at} 0) scale(${s})" fill="${seven}" d="${SEVEN}"/>
    <path transform="translate(${second} 0) scale(${s})" fill="${seven}" d="${SEVEN}"/>`;
  const slant = 0.17;
  const w = second + 84 * s + 134 * slant + 6;
  return { w, h: 142, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 142"><defs>${gold}</defs><g transform="translate(${134 * slant + 3} 4) skewX(${(-Math.atan(slant) * 180) / Math.PI})">${body}</g></svg>` };
}

const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${gold}
  <radialGradient id="b" cx=".7" cy=".15" r="1"><stop offset="0" stop-color="#4a320c"/><stop offset=".55" stop-color="#1a1a1a"/><stop offset="1" stop-color="#0a0a0a"/></radialGradient></defs>
  <rect x="8" y="8" width="496" height="496" rx="112" fill="url(#b)"/>
  <rect x="17" y="17" width="478" height="478" rx="103" fill="none" stroke="url(#g)" stroke-width="10"/>
  <g transform="translate(92 98) skewX(-9.6)">
    <path transform="translate(8 0) scale(2.5)" fill="url(#g)" d="${SEVEN}"/>
    <path transform="translate(168 62) scale(2.5)" fill="url(#g)" stroke="#141210" stroke-width="7" paint-order="stroke" d="${SEVEN}"/>
  </g></svg>`;

const png = (svg, opts) => sharp(Buffer.from(svg), { density: 400 }).resize(opts).png({ compressionLevel: 9 }).toBuffer();
const dark = wordmark("#ffffff", "url(#g)");
const light = wordmark("#141414", "#5a2e05");
const icon = await png(tile, { width: 512, height: 512 });
const files = {
  "indie-logo.png": await png(dark.svg, { height: 220 }),
  "indie-logo-light.png": await png(light.svg, { height: 220 }),
  "indie-mark.png": icon,
  "indie-icon.png": icon,
};
for (const dir of OUT) for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), data);
console.log(Object.entries(files).map(([n, d]) => `${n} ${(d.length / 1024).toFixed(1)} KB`).join(", "), "→", OUT.length, "folders");
