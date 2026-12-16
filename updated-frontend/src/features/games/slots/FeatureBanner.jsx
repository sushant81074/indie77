import { useEffect, useRef } from "react";

import { sfx } from "@/features/games/art/sfx";

/** A banner over the reels for a moment (free spins starting, what they won), then `onDone`. */
export function FeatureBanner({ title, note, amount, ms = 2000, win, onDone }) {
  const finish = useRef(onDone);
  finish.current = onDone;
  useEffect(() => {
    if (amount != null && win) sfx.bigWin();
    else sfx.swell();
    const timer = setTimeout(() => finish.current(), ms);
    return () => clearTimeout(timer);
    // Shows once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="absolute inset-[3px] z-20 flex flex-col items-center justify-center gap-2 overflow-hidden rounded-[13px] bg-black/75 backdrop-blur-[2px]">
      <p className="slot-banner ga-gold-text px-2 text-center font-['Cinzel'] text-[clamp(24px,7vw,46px)] font-black uppercase leading-none">{title}</p>
      {note && <p className="slot-banner rounded-full border border-amber-300/60 bg-black/70 px-4 py-1.5 text-center text-xs font-bold text-amber-100 [animation-delay:.3s] sm:text-sm">{note}</p>}
      {amount != null && <p className="slot-banner font-display text-4xl font-black tabular-nums text-white [animation-delay:.25s] sm:text-5xl">{amount}</p>}
    </div>
  );
}
