import { Component, useEffect, useSyncExternalStore } from "react";
import { ArrowDownToLine, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

// Updates inside the Android app, the way a desktop editor does it: a new version is fetched
// quietly in the background, then an "Update" button lights up in the top bar; one tap and the app
// is on the new version. No browser, no APK file to find. Does nothing on the website, or in an
// app built without a feed.
//
// The APK pipeline (.github/workflows/apk.yml) publishes, next to the APKs, a small manifest:
//   VITE_UPDATE_FEED → { code, name, files: { <apk>: { path, size, sha256 } },
//                        apps: { <apk>: { native: { since }, web: { code, name, path, size } } } }
// and every release of the site as a live update (web/<code>/<role>.json lists its files; each file
// is stored once under web/f/<sha256>). Two kinds of update:
//   - the site (nearly every release): the live-update plugin (CapacitorUpdater) downloads only the
//     files this phone lacks, and "Update" reloads the app on them in about a second. A site that
//     fails to start is rolled back by the plugin.
//   - the APK itself, only when its native part changed ("since" = the first APK of the current
//     native part; an older APK can't run the current site): the ApkUpdater plugin downloads it
//     inside the app and Android shows its own one-tap "Update" sheet.
// VITE_UPDATE_ASSET is this app's file name (e.g. fairplayexch.club-player.apk). VITE_APP_CODE is
// the version of the site that is running (set by the app's build, so it is right after a live update).
const FEED = import.meta.env.VITE_UPDATE_FEED;
const ASSET = import.meta.env.VITE_UPDATE_ASSET;
const MY_CODE = Number(import.meta.env.VITE_APP_CODE ?? 0);
const CHECK_EVERY = 10 * 60 * 1000; // on start, on every return to the app, and every 10 minutes

const plugins = () => (window.Capacitor?.isNativePlatform?.() ? (window.Capacitor.Plugins ?? {}) : {});

// A running site tells the live-update plugin it started fine; otherwise the plugin puts the
// previous version back. Called as soon as this module loads.
Promise.resolve(plugins().CapacitorUpdater?.notifyAppReady?.()).catch(() => {});

// --- shared state: the runner below fills it, the buttons read it ---------------------------
// phase: idle | fetching | ready | installing | permission
let state = { offer: null, phase: "idle", percent: 0, error: "", asked: false, buttons: 0 };
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
};
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const useUpdate = () => useSyncExternalStore(subscribe, () => state);

// What this phone should get, if anything: { kind: "web" | "apk", code, name, size, … }.
async function findUpdate(build) {
  const res = await fetch(FEED, { cache: "no-store" });
  if (!res.ok) throw new Error(`feed ${res.status}`);
  const manifest = await res.json();
  const base = res.url || FEED;
  const apk = manifest?.files?.[ASSET];
  const app = manifest?.apps?.[ASSET];
  const apkCode = Number(manifest?.code ?? 0);
  const apkOffer = apk?.path && apkCode > build ? { kind: "apk", code: apkCode, name: manifest.name, size: apk.size, sha256: apk.sha256, url: new URL(apk.path, base).href } : null;
  // An older manifest, or an APK too old for the current site: the APK it is.
  if (!app?.web || build < Number(app.native?.since ?? 0)) return apkOffer;
  const web = app.web;
  if (Number(web.code) > MY_CODE && plugins().CapacitorUpdater) {
    return { kind: "web", code: Number(web.code), name: web.name, size: web.size, url: new URL(web.path, base).href, files: new URL("web/f/", base).href };
  }
  return null;
}

// Downloads a site version in the background (only files this phone doesn't have yet).
async function fetchSite(offer) {
  const updater = plugins().CapacitorUpdater;
  const version = String(offer.code);
  const { bundles = [] } = await updater.list().catch(() => ({}));
  const have = bundles.find((b) => b.version === version && (b.status === "success" || b.status === "pending"));
  if (have) return have.id;
  for (const old of bundles.filter((b) => b.version === version)) await updater.delete({ id: old.id }).catch(() => {});
  const res = await fetch(offer.url, { cache: "no-store" });
  if (!res.ok) throw new Error(`site list ${res.status}`);
  const list = await res.json();
  const manifest = list.files.map(([path, hash]) => ({ file_name: path, file_hash: hash, download_url: offer.files + hash }));
  const bundle = await updater.download({ url: offer.url, version, manifest });
  return bundle.id;
}

let running = false;
async function check() {
  const app = plugins().App;
  if (running || !app?.getInfo || !FEED || !ASSET) return;
  if (state.phase !== "idle") return;
  running = true;
  try {
    const info = await app.getInfo();
    const offer = await findUpdate(Number(info?.build ?? 0));
    if (!offer) {
      set({ offer: null });
    } else if (offer.kind === "apk") {
      set({ offer, phase: "ready", error: "" });
    } else {
      set({ offer, phase: "fetching", error: "" });
      const id = await fetchSite(offer);
      set({ offer: { ...offer, id }, phase: "ready" });
    }
  } catch {
    // offline, the feed is down or a download failed: tried again on the next return or check
    if (state.phase === "fetching") set({ phase: "idle", offer: null });
  } finally {
    running = false;
  }
}

async function installApk(offer) {
  const apk = plugins().ApkUpdater;
  if (!apk) {
    // An app from before in-app installs: hand the file to the phone's browser, as before.
    window.location.href = offer.url;
    return;
  }
  const { allowed } = await apk.canInstall();
  if (!allowed) {
    set({ phase: "permission", asked: false });
    return;
  }
  set({ phase: "installing", percent: 0, error: "" });
  try {
    await apk.install({ url: offer.url, sha256: offer.sha256 });
  } catch (err) {
    set({ phase: "ready", error: err?.message || "The update could not be installed. Try again." });
  }
}

async function startUpdate() {
  const { offer, phase } = state;
  if (!offer || phase === "installing" || phase === "fetching") return;
  if (offer.kind === "web") {
    set({ phase: "installing" });
    try {
      await plugins().CapacitorUpdater.set({ id: offer.id }); // reloads the app on the new version
    } catch {
      set({ phase: "idle", offer: null });
      check();
    }
    return;
  }
  await installApk(offer);
}

// --- UI ------------------------------------------------------------------------------------

// The top bar's button. Shows only while an update is ready (or installing).
// A top bar's button counts itself in state.buttons, so AppUpdate knows not to add its own.
// AppUpdate's floating button must not count: it would hide itself, which un-counts it, which
// shows it again, forever. React stops that loop by unmounting the whole app (a black screen in
// the app as soon as an update was offered on a page without a top-bar button, 14 Dec 2026).
export function UpdateButton({ className, floating = false }) {
  const { offer, phase, percent } = useUpdate();
  useEffect(() => {
    if (floating) return undefined;
    set({ buttons: state.buttons + 1 });
    return () => set({ buttons: state.buttons - 1 });
  }, [floating]);
  if (!offer || !["ready", "installing", "permission"].includes(phase)) return null;
  const busy = phase === "installing";
  const label = !busy ? "Update" : offer.kind === "apk" && percent < 100 ? `${percent}%` : "Updating";
  return (
    <button
      type="button"
      onClick={startUpdate}
      disabled={busy}
      title={`Update to ${offer.name}`}
      aria-label={label}
      className={cn(
        "relative inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-2 text-xs font-bold uppercase text-white shadow-sm hover:brightness-110 disabled:opacity-80 sm:px-3",
        busy && "px-3",
        className,
      )}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowDownToLine className="size-4" />}
      {/* Narrow phones: just the icon (with a dot), so the bar's other buttons keep their room. */}
      <span className={cn(!busy && "hidden sm:inline")}>{label}</span>
      {!busy && <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-red-500 sm:hidden" />}
    </button>
  );
}

// Whatever goes wrong in the update banner, the app itself keeps running: this part draws nothing.
class Guard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.error("AppUpdate failed; the app keeps running without it", err);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function AppUpdate() {
  return (
    <Guard>
      <UpdateBanner />
    </Guard>
  );
}

function UpdateBanner() {
  const { offer, phase, percent, error, asked, buttons } = useUpdate();

  useEffect(() => {
    const { App, ApkUpdater } = plugins();
    if (!App?.getInfo || !FEED || !ASSET) return undefined;
    let last = 0;
    const onResume = () => {
      if (state.phase === "permission" && state.asked) {
        // Back from the "Install unknown apps" switch: carry on if it's now on.
        set({ phase: "ready" });
        startUpdate();
        return;
      }
      if (Date.now() - last < CHECK_EVERY) return;
      last = Date.now();
      check();
    };
    onResume();
    const handles = [
      App.addListener?.("resume", onResume),
      ApkUpdater?.addListener?.("progress", ({ percent }) => set({ percent })),
      ApkUpdater?.addListener?.("status", ({ status, message }) => {
        if (status === "failed") set({ phase: "ready", error: message || "Android could not install the update." });
        if (status === "cancelled") set({ phase: "ready" });
      }),
    ];
    const timer = setInterval(onResume, CHECK_EVERY);
    return () => {
      clearInterval(timer);
      handles.forEach((h) => Promise.resolve(h).then((x) => x?.remove?.()));
    };
  }, []);

  if (!offer) return null;
  return (
    <>
      {/* No top bar with a button on this page (e.g. the sign-in page): a small one of its own. */}
      {buttons === 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[300] flex justify-center pt-[max(env(safe-area-inset-top),8px)]">
          <UpdateButton floating className="pointer-events-auto shadow-lg" />
        </div>
      )}
      {phase === "installing" && offer.kind === "apk" && (
        // Android closes the app to put the new version in and can't reopen it by itself.
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[300] flex justify-center p-4 pb-[max(env(safe-area-inset-bottom),16px)]" role="status">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-4 text-sm text-card-foreground shadow-2xl">
            <p className="font-bold">{percent < 100 ? `Downloading the update… ${percent}%` : "Installing the update…"}</p>
            <p className="mt-1 text-muted-foreground">The app closes for a moment to finish. Then open it again from your home screen.</p>
          </div>
        </div>
      )}
      {phase === "permission" && !asked && (
        <Notice
          title="Allow app updates"
          text="Android asks this once: turn on “Allow from this source”, then come back. The update carries on by itself."
          action="Open settings"
          onAction={() => {
            set({ asked: true });
            plugins().ApkUpdater?.openInstallSettings?.();
          }}
          onClose={() => set({ phase: "ready" })}
        />
      )}
      {error && phase === "ready" && (
        <Notice
          title="Update not installed"
          text={error}
          action="Try again"
          onAction={() => {
            set({ error: "" });
            startUpdate();
          }}
          onClose={() => set({ error: "" })}
        />
      )}
    </>
  );
}

function Notice({ title, text, action, onAction, onClose }) {
  return (
    // pointer-events-auto: another dialog open underneath turns taps off on the rest of the page.
    <div className="pointer-events-auto fixed inset-0 z-[300] flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="app-update-title">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xl">
        <h2 id="app-update-title" className="text-lg font-bold">
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-10 flex-1 rounded-lg bg-secondary text-sm font-semibold text-secondary-foreground" onClick={onClose}>
            Later
          </button>
          <button type="button" className="h-10 flex-1 rounded-lg bg-primary text-sm font-semibold text-primary-foreground" onClick={onAction}>
            {action}
          </button>
        </div>
      </div>
    </div>
  );
}
