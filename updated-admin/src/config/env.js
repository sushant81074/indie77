// API origin, e.g. https://api.example.com (no trailing slash).
// `.env.development.local` points dev at the local test server.
//
// Control mode (`npm run build:control`): this build runs inside the
// provider's control panel (the super admin), which opens it as
// /panel-admin/?client=<id> and forwards every request to that client's
// panel, signed with the client's own key. The control panel's sign-in
// (a same-site cookie) stands in for an admin login here.
const controlMode = import.meta.env.VITE_CONTROL_MODE === "1";
// Where the control panel itself is served: "/" or a path such as "/control/" (VITE_CONTROL_BASE).
const controlBase = `/${String(import.meta.env.VITE_CONTROL_BASE ?? "/").replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/");
const controlClient = controlMode ? (new URLSearchParams(window.location.search).get("client") ?? "") : "";
const apiOrigin = controlMode
  ? `${window.location.origin}${controlBase}api/clients/${encodeURIComponent(controlClient)}/panel`
  : (import.meta.env.VITE_API_ORIGIN ?? "https://api.logo.com").replace(/\/+$/, "");

export const env = {
  apiOrigin,
  apiBaseUrl: `${apiOrigin}/api/v1/`,
  controlMode,
  controlClient,
  controlBase,
};

// Absolute URL for files the API serves (uploads, card art).
export const assetUrl = (path) => {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  return `${apiOrigin}/${String(path).replace(/^\/+/, "")}`;
};
