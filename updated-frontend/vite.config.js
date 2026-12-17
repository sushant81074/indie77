import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

import { brandAssets } from "./scripts/vite-brand-assets.js";
import { fastStart } from "./scripts/vite-fast-start.js";

// Dev only: API_PROXY=<https://host> sends the API's paths (API_PROXY_PATHS, comma-separated) from this
// dev server on to that host, accepting its certificate even when it is self-signed. Set
// VITE_API_ORIGIN to this dev server's own address and the app talks to that host as if it were local.
const proxyTarget = process.env.API_PROXY;
const proxyPaths = (process.env.API_PROXY_PATHS || "/api,/socket.io,/uploads,/playcards").split(",").filter(Boolean);
const proxy = proxyTarget ? Object.fromEntries(proxyPaths.map((p) => [p, { target: proxyTarget, changeOrigin: true, secure: false, ws: true }])) : undefined;

// https://vite.dev/config/
export default defineConfig({
  server: { proxy },
  // A client's build ships only its own logos and game art (scripts/vite-brand-assets.js).
  plugins: [react(), brandAssets({ root: import.meta.dirname }), fastStart({ paths: ["common/brand", "common/site"], entries: ["/src/App.jsx", "/src/features/home/HomePage.jsx"] })],
  resolve: {
    alias: {
      "@assets": path.resolve(import.meta.dirname, "./src/assets"),
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    chunkSizeWarningLimit: 1600,
  },
});
