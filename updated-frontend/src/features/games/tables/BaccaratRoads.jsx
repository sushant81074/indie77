import { cn } from "@/lib/utils";

// The scoreboards of a baccarat shoe, drawn from its coups in order
// ({ w: "p" | "b" | "t", pp, bp, n }): the bead plate (every coup, six to a
// column) and the big road (a column per streak of Banker or Player wins,
// ties marked on the coup before them; a streak longer than six turns right).
const COLOUR = { p: "#2563eb", b: "#dc2626", t: "#16a34a" };
const LETTER = { p: "P", b: "B", t: "T" };
const ROWS = 6;

/** Big road cells: { col, row, w, ties, pp, bp }. */
const bigRoad = (road) => {
  const cells = [];
  const taken = new Set();
  let last = null;
  let col = -1;
  let row = 0;
  let startCol = -1;
  let leading = 0; // ties before the first Player or Banker
  for (const c of road) {
    if (c.w === "t") {
      if (last) last.ties += 1;
      else leading += 1;
      continue;
    }
    if (!last || last.w !== c.w) {
      startCol += 1;
      col = startCol;
      row = 0;
    } else if (row + 1 < ROWS && !taken.has(`${col},${row + 1}`)) row += 1;
    else col += 1; // the dragon's tail: along the bottom
    while (taken.has(`${col},${row}`)) col += 1;
    taken.add(`${col},${row}`);
    last = { col, row, w: c.w, ties: leading, pp: c.pp, bp: c.bp };
    leading = 0;
    cells.push(last);
  }
  return cells;
};

export function BaccaratRoads({ shoe, road }) {
  const list = road ?? [];
  const counts = list.reduce((m, c) => ({ ...m, [c.w]: (m[c.w] ?? 0) + 1 }), {});
  const beadCols = Math.max(12, Math.ceil(list.length / ROWS));
  const big = bigRoad(list);
  const bigCols = Math.max(20, ...big.map((c) => c.col + 1));
  const cell = 18;
  return (
    <section className="space-y-2 rounded-2xl border bg-[#f8fafc] p-2.5 text-slate-900 shadow-inner">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
        <span className="text-slate-500">
          Shoe {shoe?.no ?? "—"} · coup {list.length}
          {shoe?.left != null && ` · ${shoe.left} cards left`}
          {shoe?.last && <span className="ml-1 rounded bg-amber-400 px-1 text-amber-950">LAST COUP</span>}
        </span>
        <span className="flex gap-2">
          {["b", "p", "t"].map((w) => (
            <span key={w} className="flex items-center gap-1">
              <span className="flex size-4 items-center justify-center rounded-full text-[9px] text-white" style={{ background: COLOUR[w] }}>
                {LETTER[w]}
              </span>
              {counts[w] ?? 0}
            </span>
          ))}
        </span>
      </div>
      {shoe?.size ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200" title="Cards left in the shoe">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(0, Math.min(100, (shoe.left / shoe.size) * 100))}%` }} />
        </div>
      ) : null}
      <div className="grid gap-2 lg:grid-cols-[auto_minmax(0,1fr)]">
        {/* Bead plate. */}
        <div className="overflow-x-auto">
          <div className="grid w-max gap-px rounded bg-slate-200 p-px" style={{ gridTemplateRows: `repeat(${ROWS}, ${cell}px)`, gridAutoFlow: "column", gridAutoColumns: `${cell}px` }}>
            {Array.from({ length: beadCols * ROWS }, (_, i) => {
              const c = list[i];
              return (
                <span key={i} className="relative flex items-center justify-center bg-white">
                  {c && (
                    <span className="flex size-[15px] items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: COLOUR[c.w] }}>
                      {LETTER[c.w]}
                    </span>
                  )}
                  {c?.bp && <span className="absolute left-0 top-0 size-1.5 rounded-full bg-red-600" />}
                  {c?.pp && <span className="absolute bottom-0 right-0 size-1.5 rounded-full bg-blue-600" />}
                </span>
              );
            })}
          </div>
        </div>
        {/* Big road. */}
        <div className="overflow-x-auto">
          <div className="relative rounded bg-slate-200 p-px" style={{ width: bigCols * (cell + 1) + 1, height: ROWS * (cell + 1) + 1 }}>
            {Array.from({ length: bigCols * ROWS }, (_, i) => (
              <span key={i} className="absolute bg-white" style={{ left: 1 + Math.floor(i / ROWS) * (cell + 1), top: 1 + (i % ROWS) * (cell + 1), width: cell, height: cell }} />
            ))}
            {big.map((c, i) => (
              <span
                key={i}
                className={cn("absolute flex items-center justify-center rounded-full border-[3px] bg-white text-[9px] font-black")}
                style={{ left: 1 + c.col * (cell + 1) + 1, top: 1 + c.row * (cell + 1) + 1, width: cell - 2, height: cell - 2, borderColor: COLOUR[c.w], color: "#16a34a" }}
              >
                {c.ties > 0 ? (c.ties > 1 ? c.ties : "/") : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
