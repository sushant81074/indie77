// Lays out this build's site as a live update, in dist/web (the APK pipeline uploads it):
//   dist/web/f/<sha256>        every file of www, named by its SHA-256 (the same file is stored once,
//                              across every release, and phones only download files they lack)
//   dist/web/<ROLE>.json       { code, name, native, size, files: [[path, sha256, bytes], …] }
// "native" fingerprints what the APK itself is built from (this wrapper, its plugins, the logo art
// and the API address). Phones whose APK has a different fingerprint need a new APK, not just the site.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..");
const WWW = path.join(APP, "www");
const OUT = path.join(APP, "dist", "web");
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

function walk(dir, skip = () => false, base = dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => {
      const full = path.join(dir, e.name);
      const rel = path.relative(base, full).split(path.sep).join("/");
      if (skip(rel, e)) return [];
      return e.isDirectory() ? walk(full, skip, base) : [rel];
    })
    .sort();
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "f"), { recursive: true });

const files = [];
let size = 0;
for (const rel of walk(WWW, (rel, e) => e.name.startsWith("__") || e.name === ".DS_Store")) {
  const buf = fs.readFileSync(path.join(WWW, rel));
  const hash = sha(buf);
  const dest = path.join(OUT, "f", hash);
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
  files.push([rel, hash, buf.length]);
  size += buf.length;
}

const nativeParts = [];
const add = (label, buf) => nativeParts.push(`${label} ${sha(buf)}`);
for (const f of ["package.json", "package-lock.json", "app.env"]) add(f, fs.readFileSync(path.join(APP, f)));
for (const rel of walk(path.join(APP, "scripts"))) add(`scripts/${rel}`, fs.readFileSync(path.join(APP, "scripts", rel)));
const plugins = path.join(APP, "..", "app-plugins");
if (fs.existsSync(plugins)) {
  for (const rel of walk(plugins, (r, e) => e.name === "node_modules" || e.name === "build" || e.name === ".DS_Store")) {
    add(`app-plugins/${rel}`, fs.readFileSync(path.join(plugins, rel)));
  }
}
if (fs.existsSync(path.join(WWW, "brand"))) {
  for (const rel of walk(path.join(WWW, "brand"))) add(`brand/${rel}`, fs.readFileSync(path.join(WWW, "brand", rel)));
}
const fonts = path.join(APP, ".site", "src", "fonts.css");
if (fs.existsSync(fonts)) add("fonts.css", fs.readFileSync(fonts));
add("api", Buffer.from(process.env.LOGO_API_ORIGIN ?? ""));
const native = sha(Buffer.from(nativeParts.join("\n"))).slice(0, 32);

const manifest = {
  code: Number(process.env.VERSION_CODE),
  name: process.env.VERSION_NAME,
  native,
  size,
  files,
};
fs.writeFileSync(path.join(OUT, `${process.env.ROLE || "app"}.json`), JSON.stringify(manifest));
console.log(`Live update: ${files.length} files, ${(size / 1048576).toFixed(1)} MB, native ${native}`);
