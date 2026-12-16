import { createRoot } from "react-dom/client";

import { SYMBOLS, SlotDefs } from "/src/features/games/slots/symbols.jsx";

// Dev page: every symbol of the listed machines in rows, to look over new art at a glance.
// ?games=a,b,c&cell=<px>
const params = new URLSearchParams(location.search);
const games = (params.get("games") ?? "").split(",").filter(Boolean);
const cell = Number(params.get("cell") || 72);

function Review() {
  return (
    <div style={{ background: "#111827", padding: 8, fontFamily: "sans-serif", color: "#e5e7eb" }}>
      <SlotDefs />
      {games.map((game) => (
        <div key={game} style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 4 }}>
          <div style={{ width: 120, fontSize: 11 }}>{game}</div>
          {Object.entries(SYMBOLS[game] ?? {}).map(([id, Art]) => (
            <div key={id} style={{ width: cell, height: cell, padding: cell * 0.06, boxSizing: "border-box", display: "flex" }}>
              <Art />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<Review />);
