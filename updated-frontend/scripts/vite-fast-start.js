// Build plugin: the page itself starts what the app is going to need, so a first visit doesn't
// load one thing after another (each a trip to the server):
//
// - The brand and the site's settings are asked for by the page's first script, while the app's
//   own code is still downloading (`window.__early`, read by early() in src/config/early.js).
// - The files behind the app's first screen (`entries`, with everything they import) are
//   downloaded along with the main one. They are only fetched early, not run early: the app still
//   starts after the site's settings are in.
import process from "node:process";

/** `paths`: API paths to ask for early; `entries`: source files whose chunks are fetched early. */
export function fastStart({ paths = [], entries = [] } = {}) {
  let base = "/";
  return {
    name: "fast-start",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle }) {
        const tags = [];
        const origin = (process.env.VITE_API_ORIGIN ?? "").replace(/\/+$/, "");
        if (/^https?:\/\//.test(origin) && paths.length) {
          // A panel with several player sites (VITE_SITE) keeps settings for each.
          const site = JSON.stringify(process.env.VITE_SITE || "");
          const code = `(function(){var e=window.__early={},s=${site};${JSON.stringify(paths)}.forEach(function(p){e[p]=fetch(${JSON.stringify(`${origin}/api/v1/`)}+p,{cache:"no-cache",headers:s&&p=="common/site"?{"x-site":s}:{}}).then(function(r){return r.json()});e[p].catch(function(){})})})()`;
          tags.push({ tag: "script", children: code, injectTo: "head-prepend" });
        }
        const files = new Set();
        const take = (name) => {
          const chunk = bundle?.[name];
          if (!chunk || chunk.type !== "chunk" || files.has(name)) return;
          files.add(name);
          chunk.imports.forEach(take);
        };
        for (const chunk of Object.values(bundle ?? {})) {
          if (chunk.type === "chunk" && entries.some((entry) => chunk.facadeModuleId?.split("?")[0].endsWith(entry))) take(chunk.fileName);
        }
        for (const file of files) {
          if (!html.includes(file)) tags.push({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: `${base}${file}` }, injectTo: "head" });
        }
        return tags;
      },
    },
  };
}
