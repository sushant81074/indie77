import axios from "axios";

import { env } from "@/config/env";
import { notifyError } from "@/lib/notify";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, getAccessToken, getRefreshToken } from "@/stores/session-store";
import { clearChannel, forgetChannel, openEnvelope, sealRequest, sessionIdOf, syncClock } from "@/lib/secure-channel";
import { storage } from "@/lib/storage";
import { endSessionForBan } from "@/features/auth/ban-notice";
import { setPanelStatus } from "@/features/panel/panel-status";

// The backend answers with `{ status | success, message, formErrors?, ... }`.
const isSuccessPayload = (data) => data?.status === "success" || data?.success || data?.status;

// A request that gets no answer in 20 s fails like any network error, so a
// button waiting on it (a bet, a cash-out) never stays disabled for good.
const REQUEST_TIMEOUT_MS = 20000;

const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: { "Content-Type": "application/json" },
  timeout: REQUEST_TIMEOUT_MS,
});

// The API path prefix (e.g. "/api/v1"), for the exact path each envelope seals.
const basePath = new URL(env.apiBaseUrl, window.location.origin).pathname.replace(/\/$/, "");

/** Ends the session on this device (the server has already ended it). */
const endSession = (message) => {
  notifyError(message);
  clearChannel();
  // Dropping the token makes protected routes redirect to /login.
  storage.remove(REFRESH_TOKEN_KEY);
  storage.remove(ACCESS_TOKEN_KEY);
};

// Signed-in requests are sealed (lib/secure-channel.js): the body and query
// travel only inside the envelope.
apiClient.interceptors.request.use(async (config) => {
  const token = getAccessToken();
  if (!token || config.skipAuth) return config;
  config.headers.Authorization = `Bearer ${token}`;
  const method = (config.method ?? "get").toUpperCase();
  const [path, inlineQuery = ""] = String(config.url ?? "").split("?");
  const query = { ...Object.fromEntries(new URLSearchParams(inlineQuery)), ...(config.params ?? {}) };
  const isForm = typeof FormData !== "undefined" && config.data instanceof FormData;
  const sealed = await sealRequest({
    method,
    path: `${basePath}/${path.replace(/^\//, "")}`,
    body: isForm ? null : config.data,
    query,
    sid: sessionIdOf(token),
  });
  if (!sealed) {
    endSession("Please log in again.");
    throw new axios.Cancel("No secure session");
  }
  // Kept for a retry after a clock correction.
  config.originalData = config.data;
  config.originalParams = query;
  config.url = path;
  config.params = undefined;
  config.sealedNonce = sealed.nonce;
  if (method === "GET" || method === "DELETE" || isForm) config.headers["x-enc"] = sealed.envelope;
  if (!isForm && method !== "GET" && method !== "DELETE") config.data = { enc: sealed.envelope };
  return config;
});

// The server renews the access token before it runs out (x-access-token);
// keep it, as long as it is for the session this device is using.
const keepRenewedToken = (response) => {
  const renewed = response?.headers?.["x-access-token"];
  const current = getAccessToken();
  if (renewed && current && renewed !== current && sessionIdOf(renewed) === sessionIdOf(current)) storage.set(ACCESS_TOKEN_KEY, renewed);
};

// The access token ran out (6 hours): trade the refresh token for a new pair,
// once for all the requests that are waiting on it.
let refreshing = null;
const refreshTokens = () => {
  refreshing ??= (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await apiClient.post("auth/refresh", { refresh_token: refreshToken }, { silent: true, isRefresh: true });
      if (!res?.access_token) return false;
      if (res.referesh_token) storage.set(REFRESH_TOKEN_KEY, res.referesh_token);
      storage.set(ACCESS_TOKEN_KEY, res.access_token);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
};

// Opens a sealed reply in place (errors too); plain replies pass through.
const unseal = async (response) => {
  if (response?.data?.enc && response.config?.sealedNonce) {
    response.data = await openEnvelope(response.data.enc, response.config.sealedNonce);
  }
  return response;
};

apiClient.interceptors.response.use(
  async (response) => {
    keepRenewedToken(response);
    await unseal(response);
    const data = response.data;
    if (!isSuccessPayload(data) && !response.config.silent) {
      notifyError(data?.formErrors ?? data?.message ?? data?.error);
    }
    return data;
  },
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    if (error?.response) {
      try {
        await unseal(error.response);
      } catch {
        // Left as it came.
      }
      const { data, config } = error.response;
      if (data?.code === "BAD_ENVELOPE") {
        const again = (flag) => apiClient.request({ ...config, [flag]: true, data: config.originalData, params: config.originalParams });
        // The device clock was off: correct it and try once more.
        if (data.server_time && !config.retriedClock) {
          syncClock(data.server_time);
          return again("retriedClock");
        }
        // The key in memory is out of date (e.g. a login in another tab): read the stored one and try again.
        if (!config.retriedChannel) {
          forgetChannel();
          return again("retriedChannel");
        }
        // Still refused: this device's key no longer matches, so start a fresh login instead of failing every request.
        endSession("Your secure session is out of date. Please log in again.");
        return Promise.reject(error);
      }
    }

    const response = error?.response;
    if (!response) {
      if (error.config?.silent) return Promise.reject(error);
      notifyError("Unable to reach the server. Check your connection and try again.");
      return Promise.reject(error);
    }

    const { status, data } = response;
    // The provider has switched this site off: the full-screen notice says so (no toast).
    if (data?.code === "PANEL_SUSPENDED") {
      setPanelStatus(data.panel ?? { level: "suspended", message: data.message });
      return Promise.reject(error);
    }
    // The access token ran out: refresh, then send the request again (once).
    if (status === 401 && data?.code === "TOKEN_EXPIRED" && !error.config?.retriedRefresh && !error.config?.isRefresh) {
      const sent = error.config;
      const again = () => apiClient.request({ ...sent, retriedRefresh: true, data: sent.originalData, params: sent.originalParams });
      // Already refreshed since this request left: just send it again.
      if (getAccessToken() && sent.headers?.Authorization !== `Bearer ${getAccessToken()}`) return again();
      if (await refreshTokens()) return apiClient.request({ ...sent, retriedRefresh: true, data: sent.originalData, params: sent.originalParams });
      endSession("Your session has ended. Please log in again.");
      return Promise.reject(error);
    }
    // Banned (a refused request, or a login): say why and sign this device out.
    if (data?.code === "ACCOUNT_BANNED") {
      endSessionForBan({ ...data.ban, message: data.message });
      return Promise.reject(error);
    }
    // A game the admin just switched off: show its notice straight away.
    if (data?.code === "GAME_OFF") import("@/lib/query-client").then(({ queryClient }) => queryClient.invalidateQueries({ queryKey: ["game-switch"] }));
    // Polling requests expect "not ready yet" errors; stay quiet unless the session is gone.
    if (error.config?.silent && status !== 401) return Promise.reject(error);
    if (status === 401) {
      endSession(
        data?.code === "SESSION_REPLACED"
          ? "You signed in on another device, so you were signed out here."
          : (data?.message ?? data?.msg ?? "Your session has expired. Please log in again."),
      );
      return Promise.reject(error);
    }

    if (data?.formErrors) {
      notifyError(data.formErrors);
    } else if (typeof data?.message === "string" || typeof data?.error === "string") {
      notifyError(data.message ?? data.error);
    }
    return Promise.reject(error);
  },
);

// Thin verbs that resolve to the response body.
export const http = {
  get: (url, params, config) => apiClient.get(url, { params, ...config }),
  post: (url, body, config) => apiClient.post(url, body, config),
  put: (url, body, config) => apiClient.put(url, body, config),
  patch: (url, body, config) => apiClient.patch(url, body, config),
  delete: (url, config) => apiClient.delete(url, config),
  postForm: (url, formData, config) =>
    apiClient.post(url, formData, {
      ...config,
      headers: { ...config?.headers, "Content-Type": "multipart/form-data" },
    }),
  patchForm: (url, formData, config) =>
    apiClient.patch(url, formData, {
      ...config,
      headers: { ...config?.headers, "Content-Type": "multipart/form-data" },
    }),
};
