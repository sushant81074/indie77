import axios from "axios";

import { env } from "@/config/env";
import { notifyError } from "@/lib/notify";
import { clearChannel, forgetChannel, openEnvelope, sealRequest, sessionIdOf, syncClock } from "@/lib/secure-channel";
import { storage } from "@/lib/storage";
import { panelLevelOf, setPanelStatus } from "@/features/panel/panel-status";
import { ADMIN_REFRESH_KEY, ADMIN_TOKEN_KEY, getRefreshToken, getToken, useSessionStore } from "@/stores/session-store";

// Admin endpoints answer `{ status | success, message | error, formErrors? }`.
const isSuccess = (data) => data?.status === true || data?.success === true;

// A request with no answer in 20 s fails like a network error, so a button
// waiting on it never stays disabled for good.
const client = axios.create({ baseURL: env.apiBaseUrl, timeout: 20000 });

// The API path prefix (e.g. "/api/v1"), for the exact path each envelope seals.
const basePath = new URL(env.apiBaseUrl, window.location.origin).pathname.replace(/\/$/, "");

// Control mode: the control panel's sign-in ended (or this page has no key for it).
const toControlSignIn = () => {
  window.top.location.href = env.controlBase ?? "/";
};

const endSession = (message) => {
  if (getToken() && message) notifyError(message);
  clearChannel();
  useSessionStore.getState().signOut();
};

// Signed-in requests are sealed (lib/secure-channel.js): the body and query
// travel only inside the envelope.
client.interceptors.request.use(async (config) => {
  // Control mode: the control panel signs and forwards the request; it reads
  // its own cookie and wants this header on every call (no other site can set
  // it). The request is sealed with the control panel's own channel key.
  const token = env.controlMode ? null : getToken();
  if (env.controlMode) {
    config.withCredentials = true;
    config.headers["x-sa"] = "1";
  } else {
    if (!token || config.skipAuth) return config;
    config.headers.Authorization = `Bearer ${token}`;
  }
  const method = (config.method ?? "get").toUpperCase();
  const [path, inlineQuery = ""] = String(config.url ?? "").split("?");
  const query = { ...Object.fromEntries(new URLSearchParams(inlineQuery)), ...(config.params ?? {}) };
  const isForm = typeof FormData !== "undefined" && config.data instanceof FormData;
  const fullPath = `${basePath}/${path.replace(/^\//, "")}`;
  const sealed = await sealRequest({
    method,
    // The control panel checks the path from "/api/" on (it may be served under /control/).
    path: env.controlMode ? fullPath.slice(fullPath.indexOf("/api/")) : fullPath,
    body: isForm ? null : config.data,
    query,
    sid: token ? sessionIdOf(token) : undefined,
  });
  if (!sealed) {
    if (env.controlMode) toControlSignIn();
    else endSession("Your admin session has ended. Please log in again.");
    throw new axios.Cancel("No secure session");
  }
  config.originalData = config.data;
  config.originalParams = query;
  config.url = path;
  config.params = undefined;
  config.sealedNonce = sealed.nonce;
  if (method === "GET" || method === "DELETE" || isForm) config.headers["x-enc"] = sealed.envelope;
  if (!isForm && method !== "GET" && method !== "DELETE") config.data = { enc: sealed.envelope };
  return config;
});

const unseal = async (response) => {
  if (response?.data?.enc && response.config?.sealedNonce) {
    response.data = await openEnvelope(response.data.enc, response.config.sealedNonce);
  }
  return response;
};

const messageOf = (data) => data?.formErrors ?? data?.message ?? data?.error ?? data?.errors?.[0]?.msg;

// The server renews the access token before it runs out (x-access-token);
// keep it, as long as it is for this panel's own session.
const keepRenewedToken = (response) => {
  const renewed = response?.headers?.["x-access-token"];
  const current = getToken();
  if (renewed && current && renewed !== current && sessionIdOf(renewed) === sessionIdOf(current)) storage.set(ADMIN_TOKEN_KEY, renewed);
};

// The access token ran out (6 hours): trade the refresh token for a new pair,
// once for all the requests that are waiting on it.
let refreshing = null;
const refreshTokens = () => {
  refreshing ??= (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await client.post("auth/refresh", { refresh_token: refreshToken }, { quiet: true, isRefresh: true });
      if (!res?.access_token) return false;
      if (res.referesh_token) storage.set(ADMIN_REFRESH_KEY, res.referesh_token);
      storage.set(ADMIN_TOKEN_KEY, res.access_token);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
};

client.interceptors.response.use(
  async (response) => {
    keepRenewedToken(response);
    await unseal(response);
    if (!isSuccess(response.data) && !response.config.quiet) notifyError(messageOf(response.data));
    return response.data;
  },
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    if (error?.response) {
      try {
        await unseal(error.response);
      } catch {
        // Left as it came.
      }
      const { data, config: sent } = error.response;
      if (data?.code === "BAD_ENVELOPE") {
        const again = (flag) => client.request({ ...sent, [flag]: true, data: sent.originalData, params: sent.originalParams });
        // The device clock was off: correct it and try once more.
        if (data.server_time && !sent.retriedClock) {
          syncClock(data.server_time);
          return again("retriedClock");
        }
        // The key in memory is out of date (e.g. a login in another tab): read the stored one and try again.
        if (!sent.retriedChannel) {
          forgetChannel();
          return again("retriedChannel");
        }
        // Still refused: this device's key no longer matches, so start a fresh login instead of failing every request.
        if (env.controlMode) {
          toControlSignIn();
          return Promise.reject(error);
        }
        endSession("Your admin session is out of date. Please log in again.");
        return Promise.reject(error);
      }
    }
    const { response, config } = error;
    if (!response) {
      if (!config?.quiet) notifyError("Can't reach the server. Check the connection and try again.");
      return Promise.reject(error);
    }
    // The provider has locked or suspended the panel: the full-screen notice says so (no toast).
    const closed = env.controlMode ? null : panelLevelOf(response.status, response.data);
    if (closed) {
      setPanelStatus(response.data.panel ?? { level: closed, message: response.data.message });
      clearChannel();
      useSessionStore.getState().signOut();
      return Promise.reject(error);
    }
    // The access token ran out: refresh, then send the request again (once).
    if (response.status === 401 && response.data?.code === "TOKEN_EXPIRED" && !config?.retriedRefresh && !config?.isRefresh) {
      // Already refreshed since this request left: just send it again.
      if (getToken() && config.headers?.Authorization !== `Bearer ${getToken()}`) return client.request({ ...config, retriedRefresh: true, data: config.originalData, params: config.originalParams });
      if (await refreshTokens()) return client.request({ ...config, retriedRefresh: true, data: config.originalData, params: config.originalParams });
    }
    if (env.controlMode && (response.status === 401 || response.status === 403)) {
      // 401: the control panel's sign-in ended (back to its login); 403: this role may not do that.
      if (response.status === 401) toControlSignIn();
      else if (!config?.quiet) notifyError(messageOf(response.data) ?? "Your role can't do that.");
      return Promise.reject(error);
    }
    // Signed in, but not allowed this (their role, or a ban only the provider may change): say so and stay signed in.
    if (response.status === 403 && ["ROLE_FORBIDDEN", "PLATFORM_BAN"].includes(response.data?.code)) {
      if (!config?.quiet) notifyError(messageOf(response.data) ?? "Your role can't do that.");
      return Promise.reject(error);
    }
    if (response.status === 401 || response.status === 403) {
      // Not (or no longer) an admin session: back to the login screen.
      endSession("Your admin session has ended. Please log in again.");
      return Promise.reject(error);
    }
    if (!config?.quiet) notifyError(messageOf(response.data) ?? `Request failed (${response.status})`);
    return Promise.reject(error);
  },
);

export const http = {
  get: (url, params, config) => client.get(url, { params, ...config }),
  post: (url, body, config) => client.post(url, body, config),
  put: (url, body, config) => client.put(url, body, config),
  patch: (url, body, config) => client.patch(url, body, config),
  delete: (url, config) => client.delete(url, config),
  postForm: (url, form, config) =>
    client.post(url, form, {
      ...config,
      headers: { "Content-Type": "multipart/form-data" },
    }),
};

// Reads that may legitimately be empty (e.g. no round open) stay silent.
export const QUIET = { quiet: true };
