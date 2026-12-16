// Writes the casino clients' colours (scripts/casino-palettes.mjs) everywhere they are needed:
//   - the CSS variables of each theme, dark and light, into both apps' src/index.css (between the
//     "casino-skins" markers, in @layer base);
//   - the boot script's modes and colours into both index.html (no flash before the stylesheet);
//   - the THEMES block of src/config/casino-skins.js, then that file and casino-colors.js copied
//     to the admin app;
//   - updated-backend/src/core/casino-themes.json (the themes and layouts the control panel accepts).
// Run from updated-frontend:  node scripts/make-casino-skins.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { LAYOUT_BASE, PALETTES } from "./casino-palettes.mjs";
import { casinoVars, derivePalette, swapLight } from "../src/config/casino-colors.js";
import { CASINO_LAYOUTS } from "../src/config/casino-skins.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONT = path.resolve(HERE, "..");
const ADMIN = path.resolve(FRONT, "../updated-admin");
const BACKEND = path.resolve(FRONT, "../updated-backend");

for (const [key, entry] of Object.entries(PALETTES)) {
  const layout = entry.layout ?? key;
  if (!CASINO_LAYOUTS.includes(layout)) throw new Error(`${key}: layout "${layout}" is not one of ${CASINO_LAYOUTS.join(", ")} (src/config/casino-skins.js)`);
  if (!/^[a-z][a-z0-9]*$/.test(key)) throw new Error(`${key}: a theme key is lower-case letters and digits`);
}
const BUILT = Object.fromEntries(Object.entries(PALETTES).map(([key, entry]) => [key, palettesOf(key, entry)]));
// Each theme's entry in src/config/casino-skins.js (and the backend's list).
const THEMES = Object.fromEntries(
  Object.entries(PALETTES).map(([key, entry]) => [
    key,
    { layout: entry.layout ?? key, mode: entry.mode ?? "dark", page: { dark: BUILT[key].dark.page, light: BUILT[key].light.page }, bar: { dark: BUILT[key].dark.bar, light: BUILT[key].light.bar } },
  ]),
);

function palettesOf(key, entry) {
  const base = { ...(LAYOUT_BASE[entry.layout ?? key] ?? {}), ...entry }
  // Colours shared by both modes (`colors`), then each mode's own; casino-colors.js fills the rest.
  const shared = entry.colors ?? {};
  return {
    base,
    dark: derivePalette({ ...shared, ...(entry.dark ?? {}) }, "dark"),
    // A client that starts dark gets the swapped light look (casino-colors.js swapLight); one that
    // starts light keeps its own measured light colours.
    light: (entry.mode ?? "dark") === "light" ? derivePalette({ ...shared, ...(entry.light ?? {}) }, "light") : swapLight(derivePalette({ ...shared, ...(entry.dark ?? {}) }, "dark"), entry.lightOverride ?? {}),
  };
};

function vars(p, mode, base) {
  return Object.entries(casinoVars(p, mode, base))
    .map(([k, val]) => `    ${k}: ${val};`)
    .join("\n");
}

function cssBlock() {
  const parts = ["  /* casino-skins:begin (written by scripts/make-casino-skins.mjs from scripts/casino-palettes.mjs; edit those) */"];
  for (const key of Object.keys(PALETTES)) {
    const { base, dark, light } = BUILT[key];
    parts.push(`  :root[data-theme="${key}"] {\n${vars(dark, "dark", base)}\n    color-scheme: dark;\n  }`);
    parts.push(`  :root[data-theme="${key}"][data-mode="light"] {\n${vars(light, "light", base)}\n    color-scheme: light;\n  }`);
  }
  parts.push("  /* casino-skins:end */");
  return parts.join("\n");
}

function writeCss(file) {
  let css = fs.readFileSync(file, "utf8");
  const block = cssBlock();
  const re = /  \/\* casino-skins:begin[\s\S]*?casino-skins:end \*\//;
  if (re.test(css)) css = css.replace(re, block);
  else {
    const anchor = "  /* Layout presets (config/brand.js sets data-layout).";
    if (!css.includes(anchor)) throw new Error(`no anchor in ${file}`);
    css = css.replace(anchor, `${block}\n\n${anchor}`);
  }
  fs.writeFileSync(file, css);
}

function writeBoot(file) {
  let html = fs.readFileSync(file, "utf8");
  const objOf = (src) => Function(`return (${src})`)();
  html = html.replace(/var d=(\{[^}]*\});/, (_, src) => {
    const d = objOf(src);
    for (const [key, t] of Object.entries(THEMES)) d[key] = t.mode;
    return `var d=${JSON.stringify(d)};`;
  });
  html = html.replace(/var c=(\{.*?\})\[k\]/, (_, src) => {
    const c = objOf(src);
    for (const [key, t] of Object.entries(THEMES))
      for (const mode of ["dark", "light"]) c[`${key}-${mode}`] = [t.bar[mode], t.page[mode], mode];
    return `var c=${JSON.stringify(c)}[k]`;
  });
  fs.writeFileSync(file, html);
}

function writeRegistry(file) {
  let js = fs.readFileSync(file, "utf8");
  const lines = Object.entries(THEMES).map(
    ([key, t]) =>
      `  ${key}: { layout: "${t.layout}", mode: "${t.mode}", page: { dark: "${t.page.dark}", light: "${t.page.light}" }, bar: { dark: "${t.bar.dark}", light: "${t.bar.light}" } },`,
  );
  const block = `// casino-themes:begin (written by scripts/make-casino-skins.mjs; edit scripts/casino-palettes.mjs)\nexport const CASINO_THEMES = {\n${lines.join("\n")}\n};\n// casino-themes:end`;
  const re = /\/\/ casino-themes:begin[\s\S]*?\/\/ casino-themes:end/;
  if (!re.test(js)) throw new Error(`no casino-themes markers in ${file}`);
  fs.writeFileSync(file, js.replace(re, block));
}

writeRegistry(path.join(FRONT, "src/config/casino-skins.js"));
for (const app of [FRONT, ADMIN]) {
  writeCss(path.join(app, "src/index.css"));
  writeBoot(path.join(app, "index.html"));
}
for (const name of ["casino-skins.js", "casino-colors.js"]) fs.copyFileSync(path.join(FRONT, "src/config", name), path.join(ADMIN, "src/config", name));
fs.writeFileSync(
  path.join(BACKEND, "src/core/casino-themes.json"),
  `${JSON.stringify({ note: "Written by updated-frontend/scripts/make-casino-skins.mjs; edit updated-frontend/scripts/casino-palettes.mjs.", layouts: CASINO_LAYOUTS, themes: Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, { layout: t.layout, mode: t.mode }])) }, null, 2)}\n`,
);
// The control panel's Brand tab lists the same themes and layouts (and edits a client's colours).
const PANEL = path.join(FRONT, "../updated-superadmin/web/src/features/clients");
if (fs.existsSync(PANEL)) fs.writeFileSync(
  path.join(PANEL, "casino-themes.json"),
  `${JSON.stringify({ note: "Written by updated-frontend/scripts/make-casino-skins.mjs; edit updated-frontend/scripts/casino-palettes.mjs.", layouts: CASINO_LAYOUTS, themes: Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, { layout: t.layout, mode: t.mode }])) }, null, 2)}\n`,
);
console.log(`casino themes written: ${Object.entries(THEMES).map(([k, t]) => (t.layout === k ? k : `${k} (${t.layout})`)).join(", ")}`);
