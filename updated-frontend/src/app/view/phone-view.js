import { create } from "zustand";

import { currentBrand, refreshBrand } from "@/config/brand";
import { isGameScreen } from "@/features/games/shared/exit-guard";

// Phone view / full screen (brand layout "indie"). On a wide screen the player picks how the site
// is shown, and the choice is kept on that device:
//
//   phone  the site as a phone-width column in the middle of the page (the start, as on the
//          reference). It really is the phone site: it runs in a same-origin frame of that width,
//          so every page, game and popup uses its phone layout.
//   full   the wide layout over the whole window.
//
// Phones, narrow windows and the Android app never get the frame or the switch.

const KEY = "view:v1";
const FRAME = "phone-view";
/** Narrower windows are phones already. */
const MIN_WIDTH = 768;
const COLUMN = 480;

const native = () => Boolean(window.Capacitor?.isNativePlatform?.());

/** Whether this page is the one inside our own phone column. */
export const inPhoneView = (() => {
  try {
    return window.name === FRAME && window.parent !== window && window.parent.location.origin === window.location.origin;
  } catch {
    return false; // Another site's frame.
  }
})();

const saved = () => {
  try {
    return localStorage.getItem(KEY) === "full" ? "full" : "phone";
  } catch {
    return "phone";
  }
};

/** Whether the switch is offered here (re-renders when the window crosses the width). */
export const useCanSwitchView = create(() => inPhoneView || (!native() && window.innerWidth >= MIN_WIDTH));
if (!inPhoneView) window.addEventListener("resize", () => useCanSwitchView.setState(!native() && window.innerWidth >= MIN_WIDTH, true));

/** Saves the view and shows it. The page stays the same one; an open game is settled first. */
export async function switchView(view, settle) {
  const top = inPhoneView ? window.parent : window;
  if (isGameScreen(top.location.hash.slice(1).split("?")[0])) {
    if (!top.confirm("Switching the view reloads the game. Switch now?")) return;
    await settle?.();
  }
  try {
    localStorage.setItem(KEY, view);
  } catch {
    // Storage is off: the view can't be kept, so it stays as it is.
  }
  top.location.reload();
}

/** Inside the column: keeps the address bar on the page that is open, so a reload or a copied link comes back to it. */
export function tellFrame(path, settle) {
  if (!inPhoneView) return;
  const top = window.parent;
  window.settleGame = settle;
  if (top.location.hash !== `#${path}`) top.history.replaceState(top.history.state, "", `${top.location.pathname}${top.location.search}#${path}`);
}

const CSS = `
.pv{position:fixed;inset:0;display:flex;justify-content:center;background:radial-gradient(60% 50% at 50% 0,hsl(var(--primary)/.14),transparent 70%),#2c2c2c}
:root[data-mode=light] .pv{background:radial-gradient(60% 50% at 50% 0,hsl(var(--primary)/.3),transparent 70%),#d9d5cc}
.pv iframe{width:min(${COLUMN}px,100%);height:100%;border:0;background:hsl(var(--background));box-shadow:0 0 50px rgba(0,0,0,.45)}
.pv-switch{position:absolute;top:16px;right:max(16px,calc((50% - ${COLUMN / 2}px)/2 - 92px));display:flex;gap:4px;padding:4px;border-radius:12px;background:#1a1a1a;border:1px solid #4a4a4a;font:600 13px/1 Inter,system-ui,sans-serif}
.pv-switch button{display:flex;align-items:center;gap:7px;height:36px;padding:0 12px;border:0;border-radius:8px;background:none;color:#e3e3e3;cursor:pointer;white-space:nowrap}
.pv-switch button:hover{background:#303030}
.pv-switch button:focus-visible{outline:2px solid #d1ae52;outline-offset:2px}
.pv-switch button[aria-pressed=true]{background:#d1ae52;color:#472402}
.pv-switch svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@media(max-width:1080px){.pv-switch{right:12px;flex-direction:column}.pv-switch span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media(max-width:${MIN_WIDTH - 1}px){.pv-switch{display:none}}
`;
const ICONS = {
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  full: '<rect x="2" y="3.5" width="20" height="13.5" rx="2"/><path d="M8 21h8M12 17v4"/>',
};

/**
 * Called once at start (main.jsx). Draws the phone column and returns true when this page should
 * only hold it; otherwise returns false and the site starts here as usual.
 */
export function openPhoneView(root) {
  if (currentBrand().layout !== "indie" || inPhoneView || native() || window.innerWidth < MIN_WIDTH || saved() !== "phone") return false;

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);

  const frame = document.createElement("iframe");
  frame.name = FRAME;
  frame.title = currentBrand().name;
  frame.allow = "autoplay; fullscreen; clipboard-read; clipboard-write; web-share; vibrate; screen-wake-lock";
  // Its own address: a browser refuses a frame that shows the very page it is on.
  const query = new URLSearchParams(window.location.search);
  query.set("view", "phone");
  frame.src = `${window.location.pathname}?${query}${window.location.hash}`;
  frame.addEventListener("load", () => frame.contentWindow.focus());

  const bar = document.createElement("div");
  bar.className = "pv-switch";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "View");
  for (const [view, label] of [["phone", "Phone view"], ["full", "Full screen"]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-pressed", String(view === "phone"));
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[view]}</svg><span>${label}</span>`;
    if (view === "full") button.addEventListener("click", () => switchView("full", () => frame.contentWindow.settleGame?.()));
    bar.append(button);
  }

  const page = document.createElement("div");
  page.className = "pv";
  page.append(frame, bar);
  root.append(page);
  // An address typed or a link opened on the outer page goes to the column.
  window.addEventListener("hashchange", () => {
    frame.contentWindow.location.hash = window.location.hash;
  });
  // Light / dark is switched inside; the surround follows it.
  window.addEventListener("storage", (event) => event.key === "mode:v1" && refreshBrand());
  return true;
}
