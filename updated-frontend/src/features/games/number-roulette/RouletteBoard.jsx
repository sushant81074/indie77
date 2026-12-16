import { useState } from "react";

import { NUMBER_CELLS, OUTSIDE_BETS, ZERO_CELLS } from "@/features/games/number-roulette/layout";
import { cn } from "@/lib/utils";

const FIRST_ROW = OUTSIDE_BETS["1st"];
const HOVER = "#61EB86";

// Invisible hit-areas on a cell's edges and corners for split/street/corner bets.
const SPOTS = {
  topLeftCorner: "-left-[0.8cqw] -top-[0.8cqw]",
  bottomLeftcorner: "-bottom-[0.8cqw] -left-[0.8cqw]",
  topCenter: "left-1/2 -top-[0.8cqw] -translate-x-1/2",
  bottomCenter: "-bottom-[0.8cqw] left-1/2 -translate-x-1/2",
  leftCenter: "-left-[0.8cqw] top-1/2 -translate-y-1/2",
};

function Chip({ image }) {
  return image ? <img src={image} alt="" className="pointer-events-none absolute inset-0 m-auto size-[2cqw] drop-shadow" /> : null;
}

function Spot({ id, numbers, className, chipFor, onBet, onHover }) {
  return (
    <button
      type="button"
      onClick={() => onBet(id, numbers)}
      onMouseEnter={() => onHover(numbers)}
      onMouseLeave={() => onHover([])}
      className={cn("absolute z-10 size-[1.6cqw] rounded-full hover:bg-white/30", className)}
      aria-label={`Bet on ${numbers.join(", ")}`}
    >
      <Chip image={chipFor(id)} />
    </button>
  );
}

/**
 * Betting layout. `onBet(spotId, numbers)` places a bet; `chipFor(spotId)`
 * returns the chip image last placed on that spot (if any).
 */
export function RouletteBoard({ onBet, chipFor, disabled }) {
  const [hovered, setHovered] = useState([]);
  const highlight = (value) => hovered.some((n) => String(n) === String(value));
  const spotProps = { chipFor, onBet, onHover: setHovered };

  const outside = (key, label, className, style) => (
    <button
      type="button"
      onClick={() => onBet(`outside:${key}`, OUTSIDE_BETS[key])}
      onMouseEnter={() => setHovered(OUTSIDE_BETS[key])}
      onMouseLeave={() => setHovered([])}
      className={cn("relative flex items-center justify-center border border-white/80 text-[1.2cqw] font-semibold text-white hover:bg-white/10", className)}
      style={style}
    >
      {label}
      <Chip image={chipFor(`outside:${key}`)} />
    </button>
  );

  return (
    <div className={cn("space-y-[0.6cqw]", disabled && "pointer-events-none")}>
      <div className="grid grid-cols-[1fr_10fr_1fr]">
        <div className="grid grid-rows-2 border border-white/80">
          {ZERO_CELLS.map((cell) => (
            <div
              key={cell.num}
              className="relative flex items-center justify-center border border-white/80 text-[1.3cqw] font-bold text-white"
              style={{ background: highlight(cell.num) ? HOVER : undefined }}
            >
              <button
                type="button"
                className="absolute inset-0"
                onClick={() => onBet(`zero:${cell.num}:main`, cell.mainCenter)}
                onMouseEnter={() => setHovered(cell.mainCenter)}
                onMouseLeave={() => setHovered([])}
              >
                {cell.num}
              </button>
              <Chip image={chipFor(`zero:${cell.num}:main`)} />
              <Spot id={`zero:${cell.num}:top`} numbers={cell.topCenter} className={SPOTS.topCenter} {...spotProps} />
              {cell.bottomCenter && (
                <Spot id={`zero:${cell.num}:bottom`} numbers={cell.bottomCenter} className={SPOTS.bottomCenter} {...spotProps} />
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 border border-white/80">
          {NUMBER_CELLS.map((cell) => (
            <div
              key={cell.num}
              className="relative aspect-square border border-white/80"
              style={{ background: highlight(cell.num) ? HOVER : cell.color }}
            >
              <button
                type="button"
                className="absolute inset-0 text-[1.2cqw] font-semibold text-white"
                onClick={() => onBet(`cell:${cell.num}:main`, cell.mainCenter)}
                onMouseEnter={() => setHovered(cell.mainCenter)}
                onMouseLeave={() => setHovered([])}
              >
                {cell.num}
              </button>
              <Chip image={chipFor(`cell:${cell.num}:main`)} />
              <Spot id={`cell:${cell.num}:corner`} numbers={cell.topLeftCorner} className={SPOTS.topLeftCorner} {...spotProps} />
              <Spot id={`cell:${cell.num}:top`} numbers={cell.topCenter} className={SPOTS.topCenter} {...spotProps} />
              <Spot id={`cell:${cell.num}:left`} numbers={cell.leftCenter} className={SPOTS.leftCenter} {...spotProps} />
              {FIRST_ROW.includes(cell.num) && (
                <>
                  <Spot id={`cell:${cell.num}:bottom-corner`} numbers={cell.bottomLeftcorner} className={SPOTS.bottomLeftcorner} {...spotProps} />
                  <Spot id={`cell:${cell.num}:bottom`} numbers={cell.bottomCenter} className={SPOTS.bottomCenter} {...spotProps} />
                </>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-rows-3">
          {outside("3rd", "3rd")}
          {outside("2nd", "2nd")}
          {outside("1st", "1st")}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_10fr_1fr]">
        <span />
        <div className="grid grid-cols-3">
          {outside("1-12", "1-12", "h-[3.2cqw]")}
          {outside("13-24", "13-24", "h-[3.2cqw]")}
          {outside("25-36", "25-36", "h-[3.2cqw]")}
        </div>
      </div>
      <div className="grid grid-cols-[1fr_10fr_1fr]">
        <span />
        <div className="grid grid-cols-6">
          {outside("1-18", "1-18", "h-[3.2cqw]")}
          {outside("even", "Even", "h-[3.2cqw]")}
          {outside("red", "", "h-[3.2cqw]", { background: "red" })}
          {outside("black", "", "h-[3.2cqw]", { background: "black" })}
          {outside("odd", "Odd", "h-[3.2cqw]")}
          {outside("19-36", "19-36", "h-[3.2cqw]")}
        </div>
      </div>
    </div>
  );
}
