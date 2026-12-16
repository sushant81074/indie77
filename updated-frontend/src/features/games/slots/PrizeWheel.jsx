import { useEffect, useRef, useState } from "react";

import { sleep } from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";

const HUES = ["#10b981", "#06b6d4", "#6366f1", "#a855f7", "#ec4899", "#f59e0b", "#14b8a6", "#8b5cf6"];
const at = (r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
};

/**
 * A wheel over the reels that spins and stops on segment `index` (what the
 * server drew): the prize wheel, or the multiplier wheel. `labels` are the
 * segments, clockwise from the top; `plate` is shown once it has stopped.
 */
export function WheelOverlay({ title, labels, index, plate, turbo, onDone }) {
  const step = 360 / labels.length;
  const wheel = useRef(null);
  const [won, setWon] = useState(false);
  const finish = useRef(onDone);
  finish.current = onDone;

  useEffect(() => {
    let alive = true;
    let anim;
    (async () => {
      sfx.swell();
      await sleep(turbo ? 350 : 900);
      if (!alive) return;
      const whir = loops.whir();
      const to = 360 * (turbo ? 3 : 6) - (index + 0.5) * step;
      const ms = turbo ? 2200 : 4600;
      anim = wheel.current?.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${to}deg)` }], { duration: ms, easing: "cubic-bezier(.12,.6,.08,1)", fill: "forwards" });
      let last = null;
      const ticker = setInterval(() => {
        if (!wheel.current) return;
        const m = new DOMMatrixReadOnly(getComputedStyle(wheel.current).transform);
        const k = Math.floor(((Math.atan2(m.b, m.a) * 180) / Math.PI + 360) / step);
        if (k !== last) {
          last = k;
          sfx.wheelTick();
        }
      }, 30);
      await (anim?.finished.catch(() => {}) ?? sleep(ms));
      clearInterval(ticker);
      whir.stop?.(0.3);
      if (!alive) return;
      setWon(true);
      sfx.bigWin();
      await sleep(turbo ? 1200 : 2200);
      if (alive) finish.current();
    })();
    return () => {
      alive = false;
      anim?.cancel();
    };
    // Spins once for the spin it was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-[3px] z-20 flex flex-col items-center justify-center overflow-hidden rounded-[13px] bg-black/80 backdrop-blur-sm">
      <p className="slot-banner mb-1 bg-gradient-to-r from-emerald-300 via-cyan-300 to-violet-300 bg-clip-text font-['Cinzel'] text-[clamp(16px,4.6vw,26px)] font-black uppercase text-transparent">
        {title}
      </p>
      <div className="relative aspect-square h-[78%] max-h-[340px]">
        <svg viewBox="0 0 200 200" className="size-full drop-shadow-[0_0_24px_rgba(52,211,153,.55)]">
          <g ref={wheel} style={{ transformOrigin: "100px 100px" }}>
            {labels.map((label, i) => {
              const [x0, y0] = at(94, i * step);
              const [x1, y1] = at(94, (i + 1) * step);
              const [tx, ty] = at(64, (i + 0.5) * step);
              return (
                <g key={i}>
                  <path d={`M100 100L${x0} ${y0}A94 94 0 0 1 ${x1} ${y1}Z`} fill={HUES[i % HUES.length]} stroke="#0b1020" strokeWidth="1.5" />
                  <text x={tx} y={ty} transform={`rotate(${(i + 0.5) * step} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="middle" fontFamily="'Lilita One', sans-serif" fontSize="15" fill="#fff" stroke="#0b1020" strokeWidth="2.5" paintOrder="stroke">
                    {label}
                  </text>
                </g>
              );
            })}
          </g>
          <circle cx="100" cy="100" r="96" fill="none" stroke="url(#sg-aurora)" strokeWidth="5" />
          <circle cx="100" cy="100" r="16" fill="url(#sg-orb)" stroke="#a7f3d0" strokeWidth="2.5" />
          <path d="M100 18 90 0h20z" fill="#fde047" stroke="#713f12" strokeWidth="2" />
        </svg>
        {won && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="ga-plate ga-pop-in rounded-2xl px-6 py-2 text-center">
              <p className="text-[11px] font-black uppercase tracking-[0.25em] text-amber-200/80">{plate.label}</p>
              <p className="font-display text-3xl font-black tabular-nums text-white">{plate.value}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
