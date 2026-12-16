// The crash games: each runs its own flights. `mode` is "cashout" (players
// cash out while it flies), "predict" (5X Aviator: over/under a target) or
// "dual" (Market Rush: two lines, Back and Lay, rising together from 1.00x,
// each crashing at its own point; players back either or both and collect
// each bet on its own). `maxCrash` caps a game's crash points.
const CRASH_GAMES = {
  aviatorx2: { name: "Aviator X2.0", mode: "cashout" },
  jetx: { name: "JetX", mode: "cashout" },
  aviatorx: { name: "AviatorX", mode: "cashout" },
  blastoff: { name: "Blast Off", mode: "cashout" },
  crashroyale: { name: "Crash Royale", mode: "cashout" },
  aviator5x: { name: "5X Aviator", mode: "predict" },
  cricketx: { name: "Cricket X", mode: "cashout" },
  sugardaddy: { name: "Sugar Daddy", mode: "cashout" },
  crimeempire: { name: "Crime Empire", mode: "cashout" },
  astronaut: { name: "Astronaut", mode: "cashout" },
  trainrush: { name: "Train Rush", mode: "cashout" },
  tropicana: { name: "Tropicana", mode: "cashout" },
  airjet: { name: "Air Jet", mode: "cashout" },
  aero: { name: "Aero", mode: "cashout" },
  rocketqueen: { name: "Rocket Queen", mode: "cashout" },
  planecrash: { name: "Plane Crash", mode: "cashout" },
  // Two lines, Back and Lay, each with its own crash point (crash.engine.js).
  marketrush: { name: "Market Rush", mode: "dual", maxCrash: 1000 },
};

module.exports = { CRASH_GAMES };
