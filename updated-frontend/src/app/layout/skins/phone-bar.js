import { useEffect, useLayoutEffect } from "react";

// Things pinned to the foot of a phone screen must not cover each other.
//  - A skin's bottom bar publishes how much of the foot it covers as --phone-bar (0 while it is
//    hidden on wider screens); the bet slips sit that far up (bottom-[var(--phone-bar,0px)]).
//  - An open bet slip marks the page (<html data-slip>), and floating buttons that would sit on
//    the slip's Place Bet button hide meanwhile (class "hide-under-slip", src/index.css).

/** Publishes the bar `ref` points at (its height plus `gap` px below it) as --phone-bar. */
export function usePhoneBar(ref, gap = 0) {
  useLayoutEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el) return undefined;
    const publish = () => root.style.setProperty("--phone-bar", `${el.offsetHeight ? el.offsetHeight + gap : 0}px`);
    publish();
    const watch = new ResizeObserver(publish);
    watch.observe(el);
    window.addEventListener("resize", publish);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", publish);
      root.style.removeProperty("--phone-bar");
    };
  }, [ref, gap]);
}

let openSlips = 0;
/** Marks the page while a bet slip with a bet on it is showing. */
export function useSlipOpen(open) {
  useEffect(() => {
    if (!open) return undefined;
    openSlips += 1;
    document.documentElement.dataset.slip = "";
    return () => {
      openSlips -= 1;
      if (openSlips <= 0) delete document.documentElement.dataset.slip;
    };
  }, [open]);
}
