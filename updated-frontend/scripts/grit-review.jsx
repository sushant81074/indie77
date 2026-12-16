import { createRoot } from "react-dom/client";

import { GritDefs } from "/src/features/games/slots/grit/kit.jsx";
import { GRIT_SYMBOLS, GRIT_NAMES } from "/src/features/games/slots/grit/index.jsx";

const params = new URLSearchParams(location.search);
const pick = params.get("games")?.split(",") ?? Object.keys(GRIT_SYMBOLS);
const cell = Number(params.get("cell") || 150);

function Row({ game }) {
  const set = GRIT_SYMBOLS[game];
  const ids = Object.keys(set);
  return (
    <div style={{ padding: "10px 14px" }}>
      <div style={{ marginBottom: 6, letterSpacing: 1 }}>{GRIT_NAMES[game] ?? game}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {ids.map((id) => {
          const Art = set[id];
          const extra = id === "C" ? [{}, { label: "5x" }, { label: "50", tag: "major" }] : id === "collector" ? [{}, { label: "120" }] : [{}];
          return extra.map((p, i) => (
            <div key={id + i} style={{ width: cell, height: cell, padding: cell * 0.04, boxSizing: "border-box" }}>
              <Art {...p} />
            </div>
          ));
        })}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <div>
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <GritDefs />
      </defs>
    </svg>
    {pick.map((g) => (
      <Row key={g} game={g} />
    ))}
  </div>,
);
document.fonts.ready.then(() => setTimeout(() => (document.title = "ready"), 400));
