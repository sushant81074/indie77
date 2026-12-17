import { env } from "@/config/env";

/**
 * A public API path read at start, as JSON: the reply the page already asked for before the app's
 * code arrived (scripts/vite-fast-start.js), or a new request. Each early reply is used once.
 */
export function early(path) {
  const reply = window.__early?.[path];
  if (!reply) {
    // A panel with several player sites (VITE_SITE) keeps settings for each.
    const site = path === "common/site" ? import.meta.env.VITE_SITE : "";
    return fetch(`${env.apiBaseUrl}${path}`, { cache: "no-cache", headers: site ? { "x-site": site } : {} }).then((res) => res.json());
  }
  delete window.__early[path];
  return reply;
}
