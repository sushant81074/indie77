import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Sparkles } from "lucide-react";

import { RummyCard } from "@/features/games/board/RummyCard";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// The single-player boards. Cards move by tapping: tap a card (it and the
// cards on it are picked up), then tap where they go. Tapping a picked-up
// single card again sends it to a foundation if it can go.

const GAP = 6;
const cardWidth = (width, cols, max = 84) => Math.max(26, Math.min(max, Math.floor((width - GAP * (cols - 1)) / cols)));

/** An empty spot (pile, cell, foundation), tappable when something can go there. */
function Slot({ w, label, onClick, active, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn("relative flex shrink-0 items-center justify-center rounded-[10%/7%] border-2 border-dashed text-[10px] font-black uppercase text-white/45", active ? "border-amber-300 bg-amber-300/10" : "border-white/25 bg-black/15")}
      style={{ width: w, height: Math.round(w * 1.4) }}
    >
      {children ?? label}
    </button>
  );
}

/** A tableau column: face-down backs, then face-up cards fanned down; tap a face-up card or the column itself. */
function Column({ down = 0, up, w, picked, onCard, onColumn, height }) {
  const h = Math.round(w * 1.4);
  const n = down + up.length;
  // Squeeze the fan to fit the space.
  const room = Math.max(h, (height ?? 520) - h);
  const downStep = Math.min(Math.round(h * 0.16), down ? room / Math.max(1, n) : 0);
  const upStep = Math.min(Math.round(h * 0.3), up.length > 1 ? (room - down * downStep) / (up.length - 1 || 1) : h * 0.3);
  const total = down * downStep + Math.max(0, up.length - 1) * upStep + h;
  return (
    <div className="relative shrink-0" style={{ width: w, height: Math.max(h, total) }} onClick={onColumn} role={onColumn ? "button" : undefined}>
      {!n && <Slot w={w} label="" active={Boolean(onColumn)} onClick={onColumn} />}
      {Array.from({ length: down }, (_, i) => (
        <div key={`d${i}`} className="absolute left-0" style={{ top: i * downStep }}>
          <RummyCard w={w} />
        </div>
      ))}
      {up.map((c, i) => {
        const isPicked = picked != null && i >= up.length - picked;
        return (
          <div key={`${c}-${i}`} className="absolute left-0" style={{ top: down * downStep + i * upStep, zIndex: i + 1 }}>
            <RummyCard
              card={c}
              w={w}
              onClick={(e) => {
                e.stopPropagation();
                onCard?.(i);
              }}
              className={cn(isPicked && "ring-[3px] ring-amber-300 brightness-95")}
            />
          </div>
        );
      })}
    </div>
  );
}

// ---- Klondike ----
export function KlondikeBoard({ run, send, sending, width }) {
  const [pick, setPick] = useState(null);
  useEffect(() => setPick(null), [run.moves]);
  const w = cardWidth(width, 7);
  const h = Math.round(w * 1.4);
  const go = (to) => {
    if (!pick || sending) return;
    send({ type: "move", from: pick.from, to, count: pick.count ?? 1 });
    setPick(null);
  };
  const tapPicked = (from, count) => {
    if (pick?.from === from && (pick.count ?? 1) === count) {
      // Again: home if it can go.
      if (count === 1 && !sending) send({ type: "move", from, to: "f" });
      setPick(null);
      return;
    }
    if (pick && pick.from !== from && from.startsWith("t")) return go(from);
    setPick({ from, count });
  };
  const waste = run.waste ?? [];
  return (
    <div className="select-none">
      <div className="flex items-start" style={{ gap: GAP }}>
        <button type="button" disabled={sending} onClick={() => !sending && send({ type: "draw" })} className="relative shrink-0" style={{ width: w, height: h }} aria-label={run.stock ? "Draw" : "Take the waste back"}>
          {run.stock ? <RummyCard w={w} /> : <Slot w={w}>{run.waste_size ? <RotateCcw className="size-5 text-white/70" /> : ""}</Slot>}
          {run.stock > 0 && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-1.5 text-[10px] font-bold">{run.stock}</span>}
        </button>
        <div className="relative shrink-0" style={{ width: w * (run.draw === 3 ? 1.6 : 1), height: h }}>
          {waste.length ? (
            waste.map((c, i) => {
              const top = i === waste.length - 1;
              return (
                <div key={`${c}-${i}`} className="absolute top-0" style={{ left: run.draw === 3 ? i * w * 0.3 : 0 }}>
                  <RummyCard card={c} w={w} onClick={top ? () => tapPicked("w", 1) : undefined} className={cn(top && pick?.from === "w" && "ring-[3px] ring-amber-300")} />
                </div>
              );
            })
          ) : (
            <Slot w={w} label="" />
          )}
        </div>
        <div className="flex-1" />
        {run.foundations.map((c, i) => (
          <div key={i} className="shrink-0">
            {c ? <RummyCard card={c} w={w} onClick={() => (pick ? go("f") : setPick({ from: `f${i}` }))} className={cn(pick?.from === `f${i}` && "ring-[3px] ring-amber-300")} /> : <Slot w={w} label="A" active={Boolean(pick)} onClick={pick ? () => go("f") : undefined} />}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-start" style={{ gap: GAP }}>
        {run.tableau.map((p, i) => (
          <Column
            key={i}
            down={p.down}
            up={p.up}
            w={w}
            height={460}
            picked={pick?.from === `t${i}` ? pick.count : null}
            onCard={(k) => tapPicked(`t${i}`, p.up.length - k)}
            onColumn={pick && pick.from !== `t${i}` ? () => go(`t${i}`) : undefined}
          />
        ))}
      </div>
      {run.can_auto && (
        <div className="mt-2 flex justify-center">
          <Button disabled={sending} onClick={() => send({ type: "auto" })}>
            <Sparkles className="size-4" /> Finish: send every card home
          </Button>
        </div>
      )}
    </div>
  );
}

// ---- FreeCell ----
export function FreeCellBoard({ run, send, sending, width }) {
  const [pick, setPick] = useState(null);
  useEffect(() => setPick(null), [run.moves]);
  const w = cardWidth(width, 8);
  const go = (to) => {
    if (!pick || sending) return;
    send({ type: "move", from: pick.from, to, count: pick.count ?? 1 });
    setPick(null);
  };
  const tap = (from, count) => {
    if (pick?.from === from && (pick.count ?? 1) === count) {
      if (count === 1 && !sending) send({ type: "move", from, to: "f" });
      setPick(null);
      return;
    }
    if (pick && pick.from !== from && from.startsWith("t")) return go(from);
    setPick({ from, count });
  };
  return (
    <div className="select-none">
      <div className="flex items-start" style={{ gap: GAP }}>
        {run.cells.map((c, i) => (
          <div key={`c${i}`} className="shrink-0">
            {c ? <RummyCard card={c} w={w} onClick={() => tap(`c${i}`, 1)} className={cn(pick?.from === `c${i}` && "ring-[3px] ring-amber-300")} /> : <Slot w={w} label="Free" active={Boolean(pick)} onClick={pick && (pick.count ?? 1) === 1 ? () => go(`c${i}`) : undefined} />}
          </div>
        ))}
        {run.foundations.map((c, i) => (
          <div key={`f${i}`} className="shrink-0">
            {c ? <RummyCard card={c} w={w} onClick={pick ? () => go("f") : undefined} /> : <Slot w={w} label="A" active={Boolean(pick)} onClick={pick ? () => go("f") : undefined} />}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-start" style={{ gap: GAP }}>
        {run.tableau.map((p, i) => (
          <Column key={i} up={p} w={w} height={480} picked={pick?.from === `t${i}` ? pick.count : null} onCard={(k) => tap(`t${i}`, p.length - k)} onColumn={pick && pick.from !== `t${i}` ? () => go(`t${i}`) : undefined} />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-center gap-3 text-xs text-white/75">
        <span>
          You can move {run.max_move} card{run.max_move === 1 ? "" : "s"} at once
        </span>
        <Button size="sm" variant="secondary" disabled={sending} onClick={() => send({ type: "auto" })}>
          <Sparkles className="size-4" /> Send home
        </Button>
      </div>
    </div>
  );
}

// ---- Spider ----
export function SpiderBoard({ run, send, sending, width }) {
  const [pick, setPick] = useState(null);
  useEffect(() => setPick(null), [run.moves]);
  const w = cardWidth(width, 10, 70);
  const go = (to) => {
    if (!pick || sending) return;
    send({ type: "move", from: pick.from, to, count: pick.count });
    setPick(null);
  };
  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={cn("flex size-6 items-center justify-center rounded-md text-xs font-black", run.cleared[i] ? "bg-amber-300 text-amber-950" : "border border-dashed border-white/30 text-white/30")}>
              {run.cleared[i] ? (run.cleared[i] === "H" ? "♥" : "♠") : "K"}
            </span>
          ))}
        </div>
        <Button size="sm" disabled={sending || !run.stock} onClick={() => send({ type: "deal" })}>
          Deal ({run.deals_left} left)
        </Button>
      </div>
      <div className="flex items-start" style={{ gap: GAP }}>
        {run.tableau.map((p, i) => (
          <Column
            key={i}
            down={p.down}
            up={p.up}
            w={w}
            height={520}
            picked={pick?.from === i ? pick.count : null}
            onCard={(k) => {
              if (pick && pick.from !== i) return go(i);
              const count = p.up.length - k;
              setPick(pick?.from === i && pick.count === count ? null : { from: i, count });
            }}
            onColumn={pick && pick.from !== i ? () => go(i) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

// ---- Twin Tiles ----
const TILE = {
  2: "from-sky-200 to-sky-300 text-sky-900",
  4: "from-teal-200 to-teal-400 text-teal-950",
  8: "from-emerald-300 to-emerald-500 text-emerald-950",
  16: "from-lime-300 to-lime-500 text-lime-950",
  32: "from-amber-300 to-amber-500 text-amber-950",
  64: "from-orange-400 to-orange-600 text-white",
  128: "from-rose-400 to-rose-600 text-white",
  256: "from-pink-500 to-fuchsia-600 text-white",
  512: "from-violet-500 to-purple-700 text-white",
  1024: "from-indigo-500 to-blue-700 text-white",
};
export function TwinTilesBoard({ run, send, sending, width }) {
  const size = Math.min(width, 400);
  const touch = useRef(null);
  const slide = (dir) => !sending && send({ type: "slide", dir });
  useEffect(() => {
    const onKey = (e) => {
      const dir = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key];
      if (!dir) return;
      e.preventDefault();
      slide(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <div
        className="grid touch-none gap-2 rounded-2xl bg-black/35 p-2"
        style={{ width: size, height: size, gridTemplateColumns: `repeat(${run.size}, 1fr)`, gridTemplateRows: `repeat(${run.size}, 1fr)` }}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const dx = e.changedTouches[0].clientX - touch.current.x;
          const dy = e.changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        }}
      >
        {run.grid.map((v, i) => (
          <div key={i} className={cn("flex items-center justify-center rounded-xl font-['Lilita_One'] shadow-inner", v ? `bg-gradient-to-br ${TILE[v] ?? "from-yellow-300 to-amber-600 text-white"}` : "bg-white/5")} style={{ fontSize: v >= 1000 ? size * 0.07 : size * 0.09 }}>
            {v || ""}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <span />
        <Button size="icon" variant="secondary" disabled={sending} onClick={() => slide("up")} aria-label="Slide up">
          <ArrowUp className="size-5" />
        </Button>
        <span />
        <Button size="icon" variant="secondary" disabled={sending} onClick={() => slide("left")} aria-label="Slide left">
          <ArrowLeft className="size-5" />
        </Button>
        <Button size="icon" variant="secondary" disabled={sending} onClick={() => slide("down")} aria-label="Slide down">
          <ArrowDown className="size-5" />
        </Button>
        <Button size="icon" variant="secondary" disabled={sending} onClick={() => slide("right")} aria-label="Slide right">
          <ArrowRight className="size-5" />
        </Button>
      </div>
      <p className="text-xs text-white/70">Swipe, use the arrow keys, or tap the arrows. Best tile: {run.best}</p>
    </div>
  );
}
