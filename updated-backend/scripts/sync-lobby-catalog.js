// Copies the player site's game catalog (genres and games, ids and names only) into
// src/data/lobby-catalog.json, which the admin panel's lobby editor lists from.
//   node scripts/sync-lobby-catalog.js [path to updated-frontend/src/config/catalog.js]
// Run it after adding or renaming games on the player site. A game missing from the copy
// still shows on the site (at the end of its genre); it just can't be moved from the admin.
const fs = require("fs");
const path = require("path");

const source = path.resolve(process.argv[2] ?? path.join(__dirname, "../../updated-frontend/src/config/catalog.js"));
const out = path.join(__dirname, "../src/data/lobby-catalog.json");
const text = fs.readFileSync(source, "utf8");
const body = text.slice(text.indexOf("export const gameCategories = ["));

const genres = [];
let current = null;
for (const line of body.split("\n")) {
  const genre = line.match(/^ {4}id: "([^"]+)",$/);
  if (genre) {
    current = { id: genre[1], title: "", games: [] };
    genres.push(current);
    continue;
  }
  const title = line.match(/^ {4}title: "([^"]+)",$/);
  if (title && current) current.title = title[1];
  const game = line.match(/^ {6}\{ id: "([^"]+)", name: "([^"]+)"(.*)\},?$/);
  if (game && current) current.games.push({ id: game[1], name: game[2], ...(/comingSoon: true/.test(game[3]) ? { coming_soon: true } : {}) });
}
if (!genres.length || genres.some((g) => !g.title)) throw new Error(`Could not read the genres from ${source}.`);
fs.writeFileSync(out, `${JSON.stringify(genres, null, 2)}\n`);
console.log(`${genres.length} genres, ${genres.reduce((n, g) => n + g.games.length, 0)} games -> ${path.relative(process.cwd(), out)}`);
