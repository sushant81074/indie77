import { useLayoutEffect, useRef, useState } from "react";

// A game's controls must be on screen without scrolling, whatever the panel puts above the game
// (each look has its own header height) and however short the window is. Both helpers measure the
// room that is really there, so nothing here depends on a panel's layout.

const GAP = 8;
// The page's own height: unlike the visual viewport it stays put while a phone's keyboard is open or the player pinches in.
const viewportHeight = () => document.documentElement.clientHeight;

const onWindowSize = (fn) => {
  window.addEventListener("resize", fn);
  return () => window.removeEventListener("resize", fn);
};

/**
 * The most height a game's picture may take so that the rest of its card (the element marked
 * `data-game-card`: history, bet slips) still fits in the window under the panel's header.
 * Never less than 210px, or 150px on a computer's short window. Give it to the picture as `max-height`.
 */
export function useStageRoom(ref) {
  const [room, setRoom] = useState(null);
  useLayoutEffect(() => {
    const stage = ref.current;
    const card = stage?.closest("[data-game-card]");
    if (!card) return undefined;
    const measure = () => {
      // Everything but the picture: what is above the card and the card's own other parts.
      const others = card.getBoundingClientRect().bottom + window.scrollY - stage.offsetHeight;
      const min = window.innerWidth < 1024 ? 210 : 150;
      setRoom(Math.max(min, Math.floor(viewportHeight() - others - GAP)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(document.documentElement);
    const off = onWindowSize(measure);
    return () => {
      observer.disconnect();
      off();
    };
  }, [ref]);
  return room;
}

// Below this the writing gets too small to read: the rest is scrolled to.
const SMALLEST = 0.72;
// The whole game is fitted if this is enough; if it has more under its controls (past results, other
// players' bets), only the part down to the last control has to be on screen.
const WHOLE = 0.8;
// Beyond this it isn't one screen at all (a list, a long form): left as it is.
const LONG_PAGE = 0.6;
const PHONE = 768;

/** The bar an element sits in that floats at the foot of the window (a table's chips), if any. */
const floatingBar = (el, card) => {
  for (let at = el; at && at !== card; at = at.parentElement) {
    const { position, bottom } = getComputedStyle(at);
    if (position === "sticky" && bottom !== "auto") return at;
  }
  return null;
};

/** Where the game's last control ends. A floating bar counts under the others: it must not cover a spot. */
const controlsBottom = (card) => {
  let bottom = 0;
  let bar = null;
  for (const el of card.querySelectorAll("button, input")) {
    const floating = floatingBar(el, card);
    if (floating) bar = floating;
    else bottom = Math.max(bottom, el.getBoundingClientRect().bottom);
  }
  return bottom + (bar ? bar.offsetHeight + GAP : 0);
};

/**
 * Computers and tablets: shrinks a table or arcade game that is a little taller than the room under
 * the header, evenly, until it fits. Returns the ref for an element that wraps the game's page; the
 * game is the first column of that page (beside it are the rules and the player's bets).
 */
export function useFitGame(enabled) {
  const wrapper = useRef(null);
  useLayoutEffect(() => {
    const box = wrapper.current;
    if (!box || !enabled) return undefined;
    let card = null;
    const clear = (el) => {
      if (!el) return;
      for (const name of ["zoom", "width", "justify-self"]) el.style.removeProperty(name);
    };
    const observer = new ResizeObserver(() => measure());
    const measure = () => {
      const page = box.firstElementChild;
      const game = page && page.children.length > 1 && getComputedStyle(page).display === "grid" ? page.firstElementChild : page;
      if (game !== card) {
        clear(card);
        if (card) observer.unobserve(card);
        card = game;
        if (card) observer.observe(card);
      }
      if (!card) return;
      clear(card);
      if (window.innerWidth < PHONE) return;
      const width = card.offsetWidth;
      const top = box.getBoundingClientRect().top;
      const room = viewportHeight() - (top + window.scrollY) - GAP;
      let need = room / card.offsetHeight;
      if (need < WHOLE) {
        const bottom = controlsBottom(card);
        if (bottom) need = room / (bottom - top + GAP);
      }
      if (!(need < 0.995) || need < LONG_PAGE) return;
      card.style.setProperty("zoom", String(Math.max(SMALLEST, Math.floor(need * 1000) / 1000)));
      // At its own width: a game that fills its column would otherwise grow back to it.
      card.style.setProperty("width", `${width}px`);
      card.style.setProperty("justify-self", "center");
    };
    measure();
    observer.observe(box);
    const off = onWindowSize(measure);
    return () => {
      observer.disconnect();
      off();
      clear(card);
    };
  }, [enabled]);
  return wrapper;
}

/** Where `el` is inside `host`, in the host's own pixels: right for animating in it even when the game has been shrunk to fit. */
export function rectIn(el, host) {
  const outer = host.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const scale = outer.width / host.offsetWidth || 1;
  return { left: (box.left - outer.left) / scale, top: (box.top - outer.top) / scale, width: box.width / scale, height: box.height / scale };
}
