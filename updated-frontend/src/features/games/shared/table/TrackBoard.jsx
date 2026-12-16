import { cn } from "@/lib/utils";

/**
 * Grid positions of the slots around a `cols` x `rows` board, in track
 * order: down the left side, along the bottom, up the right side and back
 * along the top (2 * (cols + rows) - 4 slots).
 */
export function perimeter(cols, rows) {
  const cells = [];
  for (let r = 1; r <= rows; r += 1) cells.push([1, r]);
  for (let c = 2; c <= cols; c += 1) cells.push([c, rows]);
  for (let r = rows - 1; r >= 1; r -= 1) cells.push([cols, r]);
  for (let c = cols - 1; c >= 2; c -= 1) cells.push([c, 1]);
  return cells;
}

/**
 * A square-celled board: the track runs round the edge (one cell per slot,
 * drawn by `renderSlot`) and `children` fill the middle. It fills its
 * parent; text inside sizes itself in `cqw` of the table stage.
 */
export function TrackBoard({ cols, rows, slots, renderSlot, className, centerClassName, children }) {
  const cells = perimeter(cols, rows);
  return (
    <div
      className={cn("absolute inset-0 grid gap-[0.45cqw] p-[1.2cqw]", className)}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
    >
      {slots.map((slot, index) => (
        <div key={slot.id} className="min-h-0 min-w-0" style={{ gridColumn: cells[index][0], gridRow: cells[index][1] }}>
          {renderSlot(slot)}
        </div>
      ))}
      <div className={cn("min-h-0 min-w-0", centerClassName)} style={{ gridColumn: `2 / ${cols}`, gridRow: `2 / ${rows}` }}>
        {children}
      </div>
    </div>
  );
}

/** The stake the player has on a tile this round, as a small chip. */
export function StakeChip({ amount, className }) {
  if (!amount) return null;
  return (
    <span
      className={cn(
        "absolute right-[0.5cqw] top-[0.5cqw] rounded-full bg-amber-400 px-[0.7cqw] py-[0.15cqw] font-display text-[max(9px,1.25cqw)] font-black tabular-nums text-amber-950 shadow-[0_2px_8px_rgba(0,0,0,.5)]",
        className,
      )}
    >
      ₹{amount}
    </span>
  );
}
