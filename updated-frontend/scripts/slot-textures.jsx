import { createRoot } from "react-dom/client";

import { SYMBOLS, SlotDefs } from "/src/features/games/slots/symbols.jsx";

// ?game=<key>&cell=<px>  draws the sheet.  ?list=1  prints the machine keys.
const params = new URLSearchParams(location.search);
const game = params.get("game");
const cell = Number(params.get("cell") || 320);
const set = SYMBOLS[game] ?? {};
const ids = Object.keys(set);
const cols = Math.max(1, Math.ceil(Math.sqrt(ids.length)));
const rows = Math.max(1, Math.ceil(ids.length / cols));
const meta = params.get("list")
  ? Object.keys(SYMBOLS)
  : { game, cell, cols, rows, width: cols * cell, height: rows * cell, frames: Object.fromEntries(ids.map((id, i) => [id, [i % cols, Math.floor(i / cols)]])) };

function Sheet() {
  return (
    <div style={{ position: "relative", width: cols * cell, height: rows * cell }}>
      <SlotDefs />
      {ids.map((id, i) => {
        const Art = set[id];
        return (
          <div
            key={id}
            style={{ position: "absolute", left: (i % cols) * cell, top: Math.floor(i / cols) * cell, width: cell, height: cell, padding: cell * 0.07, boxSizing: "border-box", display: "flex", overflow: "hidden" }}
          >
            <Art />
          </div>
        );
      })}
      <pre id="meta" style={{ display: "none" }}>
        {JSON.stringify(meta)}
      </pre>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<Sheet />);
document.fonts.ready.then(() => setTimeout(() => (document.title = "ready"), 300));
