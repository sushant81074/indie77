// Build plugin: a panel built for one client (VITE_BRAND set, e.g. Fairplay's own site or app)
// carries only that client's assets, never another client's logos or game banners.
//
// - public/brand: only files starting with the client's name (fairplay-*, saffronexch-*, …).
// - Game banners (src/assets/lobby/covers-<set>): only the client's own set, through the
//   virtual module "virtual:game-banners" (config/game-art.js).
// - A game's plain picture (src/assets/lobby/covers/<id>.jpg) becomes the client's banner for
//   that game when it has one, so the plain pictures aren't bundled twice.
// - Other clients' named art in src/assets (e.g. auth/fairplay-stadium.svg) becomes an empty
//   picture.
// A build without VITE_BRAND (the LOGO panel, whose look comes from the server) keeps all of it.
// The old demo-1xbet-* files are never shipped.
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

// Theme → the name its files start with, where they differ.
const FILE_PREFIX = { saffron: "saffronexch", hyper: "hyperex69" };
// Every exchange client with its own named files. A client repo keeps only its own files
// (scripts/trim-client-assets.sh), so this list, not the folders on disk, says what is another's.
const KNOWN_CLIENTS = ["saffron", "reddyanna", "royalwin", "onexbt", "fairplay", "hyper"];
const EMPTY_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
const VIRTUAL = "virtual:game-banners";

export function brandAssets({ root, covers = true } = {}) {
  const brand = (() => {
    try {
      return process.env.VITE_BRAND ? JSON.parse(process.env.VITE_BRAND) : null;
    } catch {
      return null;
    }
  })();
  const theme = brand?.theme || null;
  const prefix = theme ? FILE_PREFIX[theme] || theme : null;
  const lobby = path.join(root, "src/assets/lobby");
  const sets = fs.existsSync(lobby)
    ? fs.readdirSync(lobby).filter((d) => d.startsWith("covers-")).map((d) => d.slice("covers-".length))
    : [];
  // The banner set this build ships: all of them without a brand, else the brand's own (if any).
  const shipped = !theme ? sets : sets.includes(theme) ? [theme] : [];
  const own = theme && sets.includes(theme) ? theme : null;
  const otherNames = new Set([...sets, ...KNOWN_CLIENTS, ...Object.values(FILE_PREFIX)].filter((n) => n !== prefix && n !== theme));
  const bannerIds = sets.includes("saffron")
    ? fs.readdirSync(path.join(lobby, "covers-saffron")).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4))
    : [];
  let outDir = "dist";

  return {
    name: "brand-assets",
    enforce: "pre",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    resolveId(source) {
      if (source === VIRTUAL) return `\0${VIRTUAL}`;
      if (!theme) return null;
      // A game's plain picture → the brand's banner for it.
      const plain = covers && own && /lobby\/covers\/([^/?]+)\.(jpe?g|png|webp)$/.exec(source);
      if (plain) {
        const banner = path.join(lobby, `covers-${own}`, `${plain[1]}.svg`);
        if (fs.existsSync(banner)) return banner;
      }
      // Another client's named art.
      const art = /assets\/[^?]*\/([a-z0-9]+)-[^/?]+\.(svg|png|jpe?g|webp)$/.exec(source);
      if (art && otherNames.has(art[1])) return `\0brand-assets-empty:${art[1]}`;
      return null;
    },
    load(id) {
      if (id.startsWith("\0brand-assets-empty:")) return `export default ${JSON.stringify(EMPTY_SVG)};`;
      if (id !== `\0${VIRTUAL}`) return null;
      const lines = shipped.map(
        (set) =>
          `  ${JSON.stringify(set)}: urls(import.meta.glob("/src/assets/lobby/covers-${set}/*.svg", { eager: true, query: "?url", import: "default" })),`,
      );
      return [
        "const urls = (files) => Object.fromEntries(Object.entries(files).map(([p, url]) => [p.slice(p.lastIndexOf(\"/\") + 1, -4), url]));",
        `export const SETS = {\n${lines.join("\n")}\n};`,
        `export const BANNER_IDS = new Set(${JSON.stringify(bannerIds)});`,
      ].join("\n");
    },
    writeBundle() {
      const dir = path.join(outDir, "brand");
      if (!fs.existsSync(dir)) return;
      for (const file of fs.readdirSync(dir)) {
        const keep = !file.startsWith("demo-1xbet") && (!prefix || file.startsWith(`${prefix}-`));
        if (!keep) fs.rmSync(path.join(dir, file), { force: true });
      }
    },
  };
}
