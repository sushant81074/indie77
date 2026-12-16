import "/src/index.css";

import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { VirtualStage } from "/src/features/vcricket/stage/VirtualStage.jsx";

// A made-up match: a ball every 12 s (run-up 4 s), outcomes cycling through every kind.
const BALLS = [
  ["4", 4, "four"],
  ["0", 0, "dot"],
  ["1", 1, "run"],
  ["6", 6, "six"],
  ["W", 0, "wicket", "CAUGHT"],
  ["wd", 1, "extra"],
  ["2", 2, "run"],
  ["W", 0, "wicket", "BOWLED"],
  ["nb+4", 5, "extra"],
  ["0", 0, "dot"],
];
const chase = new URLSearchParams(location.search).has("chase");
const t0 = Date.now() + 1500;

function fixtureAt(now) {
  const k = Math.floor((now - t0) / 12000);
  const startAt = t0 + Math.max(k, 0) * 12000;
  const landed = now >= startAt + 4000 ? k + 1 : k;
  const done = BALLS.slice(0, 0);
  for (let i = 0; i < Math.max(landed, 0); i++) done.push(BALLS[i % BALLS.length]);
  const runs = 87 + done.reduce((a, b) => a + b[1], 0);
  const wickets = 3 + done.filter((b) => b[2] === "wicket").length;
  const legal = 74 + done.filter((b) => !/wd|nb/.test(b[0])).length;
  const chip = ([label, r, kind]) => ({ label, runs: r, wicket: kind === "wicket", kind });
  const last = done[done.length - 1];
  return {
    id: "preview-1",
    home: "Mumbai Mavericks",
    away: "Delhi Dynamos",
    status: "LIVE",
    startTime: new Date(t0 - 3600_000).toISOString(),
    now,
    clock: { format: "T20", ballStartAt: startAt, ballRevealAt: startAt + 4000, revealMs: 4000 },
    live: {
      phase: "INNINGS",
      batting: chase ? "away" : "home",
      innings: [
        ...(chase ? [{ no: 1, side: "home", runs: 182, wickets: 6, overs: "20.0", target: null, closed: true, last: [] }] : []),
        { no: chase ? 2 : 1, side: chase ? "away" : "home", runs, wickets, overs: `${Math.floor(legal / 6)}.${legal % 6}`, target: chase ? 183 : null, closed: false, last: [] },
      ],
      striker: { name: "R. Kale", runs: 41 + done.length, balls: 29 + done.length },
      nonStriker: { name: "S. Iyer", runs: 18, balls: 15 },
      bowler: { name: "A. Mehra", overs: "2.3", runs: 24, wickets: 1 },
      recent: done.slice(-6).map(chip),
      deliveries: 80 + Math.max(landed, 0),
      lastBall: last ? { chip: chip(last), dismissal: last[3] ?? null, batter: last[3] ? "R. Kale" : null } : null,
      commentary: null,
      toss: null,
      result: null,
    },
  };
}

function App() {
  const [fx, setFx] = useState(() => fixtureAt(Date.now()));
  useEffect(() => {
    const id = setInterval(() => setFx(fixtureAt(Date.now())), 250);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <VirtualStage fixture={fx} />
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
