import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Keeps a game on one screen: the game is laid out at its natural size and,
// when that is taller than the space left below it in the window (phones in
// portrait, short laptop windows), shrunk evenly to fit, so nothing of the
// table, board or controls is ever off-screen. It re-fits whenever the game
// or the window changes size (rotation, the on-screen keyboard, a resize).
// Taps and clicks keep working on the shrunk game (a CSS scale).
//
// Full-screen overlays (results, notices) must not sit inside a shrunk game:
// render them through <OnTop>, which puts them at the top of the page.

/** A full-screen overlay, rendered at the top of the page whatever it sits in. */
export function OnTop({ children }) {
  if (typeof document === "undefined") return children;
  return createPortal(children, document.body);
}

const MIN_SCALE = 0.45;

export function FitScreen({ children, className }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const [fit, setFit] = useState({ scale: 1, height: null });

  useLayoutEffect(() => {
    const measure = () => {
      const o = outer.current;
      const i = inner.current;
      if (!o || !i) return;
      // The game's own height (a scale doesn't change it) and the room under its top edge.
      const natural = i.offsetHeight;
      const top = o.getBoundingClientRect().top + window.scrollY;
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      const room = viewport - top - 8;
      const scale = natural > 0 && room > 0 ? Math.max(MIN_SCALE, Math.min(1, room / natural)) : 1;
      const height = scale < 1 ? Math.ceil(natural * scale) : null;
      setFit((f) => (Math.abs(f.scale - scale) < 0.002 && f.height === height ? f : { scale, height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner.current);
    ro.observe(document.documentElement);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div ref={outer} className={className} style={fit.height ? { height: fit.height, overflow: "hidden" } : undefined}>
      <div ref={inner} style={fit.scale < 1 ? { transform: `scale(${fit.scale})`, transformOrigin: "top center" } : undefined}>
        {children}
      </div>
    </div>
  );
}
