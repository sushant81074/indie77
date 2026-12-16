// The crash games the admin panel controls (the backend's keys).
export const CRASH_GAMES = [
  { key: "aviatorx2", name: "Aviator X2.0" },
  { key: "jetx", name: "JetX" },
  { key: "aviatorx", name: "AviatorX" },
  { key: "blastoff", name: "Blast Off" },
  { key: "crashroyale", name: "Crash Royale" },
  { key: "aviator5x", name: "5X Aviator" },
  { key: "cricketx", name: "Cricket X" },
  { key: "sugardaddy", name: "Sugar Daddy" },
  { key: "crimeempire", name: "Crime Empire" },
  { key: "astronaut", name: "Astronaut" },
  { key: "trainrush", name: "Train Rush" },
  { key: "tropicana", name: "Tropicana" },
  { key: "airjet", name: "Air Jet" },
  { key: "aero", name: "Aero" },
  { key: "rocketqueen", name: "Rocket Queen" },
  { key: "planecrash", name: "Plane Crash" },
  { key: "marketrush", name: "Market Rush" },
];

export const crashGameName = (key) => CRASH_GAMES.find((game) => game.key === key)?.name ?? key;
