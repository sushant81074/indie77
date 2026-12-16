// Slots V2 asset packs: one folder per machine under src/assets/slots-v2/<game>/
// with an assets_v2.json. A pack can hold
//   symbols: { sheet, cell, cols, rows, frames: { id: [col, row] } }  — one sheet
//   textures: { key: "file.webp" }  — single files under the keys of
//     SLOTS-V2-PLAN.md (bg_main, bg_bonus, bg_loading, logo, sym_<id>, ...)
// Anything a pack doesn't have falls back to the SVG art.

const manifests = import.meta.glob("/src/assets/slots-v2/*/assets_v2.json", { eager: true, import: "default" });
const files = import.meta.glob("/src/assets/slots-v2/*/*.{webp,png,jpg,jpeg}", { eager: true, import: "default", query: "?url" });

const fileUrl = (game, name) => (name ? files[`/src/assets/slots-v2/${game}/${name}`] : undefined);

const packs = {};
for (const [path, json] of Object.entries(manifests)) {
  const game = path.split("/").at(-2);
  const sheet = json.symbols && fileUrl(game, json.symbols.sheet);
  const textures = Object.fromEntries(
    Object.entries(json.textures ?? {})
      .map(([key, name]) => [key, fileUrl(game, name)])
      .filter(([, url]) => url),
  );
  packs[game] = { game, symbols: sheet ? { ...json.symbols, url: sheet } : null, textures };
}

/** The machine's V2 pack, or null if it has none. */
export const slotPack = (game) => packs[game] ?? null;

/**
 * CSS for one symbol drawn from the pack (a single sym_<id> file first, then
 * the sheet), or null when the pack has no texture for it.
 */
export function symbolStyle(pack, id) {
  if (!pack) return null;
  const own = pack.textures[`sym_${id}`];
  if (own) return { backgroundImage: `url(${own})`, backgroundSize: "100% 100%" };
  const s = pack.symbols;
  const at = s?.frames[id];
  if (!at) return null;
  const [col, row] = at;
  return {
    backgroundImage: `url(${s.url})`,
    backgroundSize: `${s.cols * 100}% ${s.rows * 100}%`,
    backgroundPosition: `${s.cols > 1 ? (col / (s.cols - 1)) * 100 : 0}% ${s.rows > 1 ? (row / (s.rows - 1)) * 100 : 0}%`,
  };
}

/** Every image the pack uses, for the loader to fetch and decode. */
export const packUrls = (pack) => (pack ? [pack.symbols?.url, ...Object.values(pack.textures)].filter(Boolean) : []);

/** Fetches and decodes the urls, calling onStep(done, total) as each one lands. */
export function preloadImages(urls, onStep) {
  let done = 0;
  return Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.src = url;
          const finish = () => {
            done += 1;
            onStep?.(done, urls.length);
            resolve();
          };
          (img.decode ? img.decode() : Promise.reject()).then(finish, () => (img.complete ? finish() : ((img.onload = finish), (img.onerror = finish))));
        }),
    ),
  );
}

/** The themed pop-up look: dark glass inside the machine's own frame. */
export const modalStyle = (theme) => ({
  backgroundImage: `linear-gradient(180deg, rgba(22,18,30,.97), rgba(8,6,12,.97)), ${theme.frame}`,
  backgroundOrigin: "border-box",
  backgroundClip: "padding-box, border-box",
  border: "2px solid transparent",
});
