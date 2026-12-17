import { useEffect, useLayoutEffect, useRef, useState } from "react";

// The scoreboard page the odds source gives for a match in play (`scoreboard.scorecard`), in a frame.
// It is someone else's page: it runs shut off from ours and can open no window or other page, and while
// it is loading, or when it draws nothing, the match's own lines (the children) show instead.

const EDGE = 8; // the page's own margin, cut off so the scoreboard fills its box
const USUAL_HEIGHT = 178; // what the closed scoreboard takes: kept free from the start, so the prices below don't jump
const DRAWN = 100; // shorter than this, the page has drawn nothing yet
const TALLEST = 900;
const NARROWEST = 300; // under about 280 px the page leaves the team names out: drawn this wide, then shrunk to fit
const GIVE_UP_MS = 20_000;

/** The scoreboard page's address for a match in play, or null. */
const scorecardOf = (fixture) => {
  const link = fixture?.inPlay ? fixture.scoreboard?.scorecard : null;
  return typeof link === "string" && link.startsWith("https://") ? link : null;
};

export function MatchScorecard({ fixture, children = null }) {
  const link = scorecardOf(fixture);
  if (!link) return children;
  return (
    <Scorecard key={link} link={link} title={`Score: ${fixture.home} v ${fixture.away}`}>
      {children}
    </Scorecard>
  );
}

function Scorecard({ link, title, children }) {
  const holder = useRef(null);
  const frame = useRef(null);
  const [room, setRoom] = useState(0);
  const [height, setHeight] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);

  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return undefined;
    const measure = () => setRoom(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The page says how tall its scoreboard is (without its margin), when it has drawn and each time a player opens or closes it.
  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== frame.current?.contentWindow) return;
      const told = Number(event.data?.height);
      if (told >= DRAWN) setHeight(Math.min(told, TALLEST));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (height) return undefined;
    const timer = setTimeout(() => setGaveUp(true), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [height]);

  if (gaveUp && !height) return children;
  const drawn = height || USUAL_HEIGHT;
  const wide = Math.max(room, NARROWEST);
  const scale = room ? room / wide : 1;
  return (
    <div ref={holder} className="relative overflow-hidden" style={{ height: drawn * scale }}>
      {!height && <div className="absolute inset-0">{children}</div>}
      <iframe
        ref={frame}
        src={link}
        title={title}
        sandbox="allow-scripts allow-same-origin"
        scrolling="no"
        className="absolute border-0"
        // Not `hidden`: the page draws nothing while it is not shown.
        style={{
          top: -EDGE * scale,
          left: -EDGE * scale,
          width: wide + 2 * EDGE,
          maxWidth: "none",
          height: drawn + 2 * EDGE,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: "0 0",
          opacity: height ? 1 : 0,
          colorScheme: "light",
        }}
      />
    </div>
  );
}
