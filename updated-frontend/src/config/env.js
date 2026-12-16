// Single source of truth for backend locations. Override per environment
// with VITE_API_ORIGIN (e.g. http://localhost:5000) in a .env.local file.
const apiOrigin = (import.meta.env.VITE_API_ORIGIN ?? "https://api.logo.com").replace(/\/+$/, "");

export const env = {
  apiOrigin,
  apiBaseUrl: `${apiOrigin}/api/v1/`,
  socketOrigin: apiOrigin.replace(/^http/, "ws"),
};

// Socket.IO namespaces served by the backend (see backend socket.js)
export const SOCKET_NAMESPACES = {
  aviator: "aviator",
  color: "color",
  k3: "k3",
  fived: "fived",
  dragonTiger: "dragon_tiger",
  andarBahar: "andar-bhar",
  carRoulette: "car-roulette",
  zooRoulette: "zoo-roulette",
  roulette: "roulette",
  sevenUpDown: "sevenUp-down",
};

export const socketUrl = (namespace) => `${env.socketOrigin}/${namespace}`;

// Resolves a server-relative asset path (e.g. "/uploads/x.png") to a URL
export const assetUrl = (path) => {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path)) return path;
  return `${apiOrigin}/${String(path).replace(/^\/+/, "")}`;
};

// A file from the site's public folder (e.g. "/sounds/beep.wav"), under the
// path the site is served from (/ in the app, /player/ on the web server).
export const publicUrl = (path) => `${import.meta.env.BASE_URL}${String(path).replace(/^\/+/, "")}`;
