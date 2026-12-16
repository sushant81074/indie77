import { useEffect, useRef } from "react";

import { sfx } from "@/features/games/art/sfx";
import { cn } from "@/lib/utils";

/** Where a covered-dice round is: covered, shaking, lifting the lid, or showing the dice. */
export function useCupPhase(v, { shakeMs = 1800, liftMs = 600, onShow } = {}) {
  const res = v.round?.status === "settled" ? v.round.result : null;
  const since = v.sinceSettle ?? Infinity;
  const phase = res ? (since < shakeMs ? "shake" : since < shakeMs + liftMs ? "lift" : "show") : "cover";
  const called = useRef(null);
  const showRef = useRef(onShow);
  showRef.current = onShow;
  useEffect(() => {
    const no = v.round?.round_no;
    if (phase === "shake" && called.current !== `s${no}`) {
      called.current = `s${no}`;
      sfx.shuffle();
    }
    if (phase === "show" && called.current !== `d${no}` && since < shakeMs + liftMs + 2500) {
      called.current = `d${no}`;
      sfx.thud();
      showRef.current?.(res);
    }
  }, [phase, since, res, v.round?.round_no, shakeMs, liftMs]);
  return { phase, res: phase === "show" || phase === "lift" ? res : null, shown: phase === "show" ? res : null };
}

/** A dome lid over a plate: shakes, lifts away, and the dice (children) show. */
export function CupStage({ phase, children, lid = ["#fca5a5", "#b91c1c", "#7f1d1d"], plate = "#f8fafc", className }) {
  return (
    <div className={cn("relative mx-auto h-[clamp(150px,26dvh,220px)] w-full max-w-[520px]", className)}>
      {/* The plate */}
      <div className="absolute left-1/2 top-[62%] h-[34%] w-[min(78%,340px)] -translate-x-1/2 rounded-[50%] shadow-[0_14px_20px_rgba(0,0,0,.5)]" style={{ background: `radial-gradient(60% 60% at 50% 40%, ${plate}, #94a3b8)` }} />
      <div className="absolute left-1/2 top-[50%] flex -translate-x-1/2 -translate-y-1/2 gap-[clamp(6px,2vw,14px)]">{(phase === "lift" || phase === "show") && children}</div>
      <div
        className={cn("absolute left-1/2 top-[8%] h-[72%] w-[min(64%,280px)] transition-all duration-500 ease-out", phase === "shake" && "ck-shake", (phase === "lift" || phase === "show") && "opacity-0")}
        style={{ transform: `translate(-50%, ${phase === "lift" || phase === "show" ? "-90%" : "0"})` }}
      >
        <svg viewBox="0 0 200 130" className="h-full w-full drop-shadow-[0_14px_14px_rgba(0,0,0,.55)]" aria-hidden="true">
          <defs>
            <linearGradient id="ck-lid" x1="0" x2="1">
              <stop offset="0" stopColor={lid[2]} />
              <stop offset=".35" stopColor={lid[0]} />
              <stop offset=".6" stopColor={lid[1]} />
              <stop offset="1" stopColor={lid[2]} />
            </linearGradient>
          </defs>
          <path d="M10 122 Q10 20 100 14 Q190 20 190 122 Z" fill="url(#ck-lid)" stroke="#1f2937" strokeWidth="2" />
          <ellipse cx="100" cy="122" rx="90" ry="8" fill={lid[2]} />
          <path d="M40 40 Q60 26 84 22" stroke="#fff" strokeOpacity=".55" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M18 92 H182" stroke="#fde68a" strokeWidth="4" />
          <rect x="86" y="2" width="28" height="16" rx="8" fill="#fde68a" stroke="#92400e" strokeWidth="2" />
        </svg>
      </div>
      <style>{`@keyframes ck-shake{0%,100%{rotate:0deg;translate:0 0}20%{rotate:-8deg;translate:-6px -4px}40%{rotate:7deg;translate:6px -8px}60%{rotate:-6deg;translate:-4px -2px}80%{rotate:5deg;translate:4px -6px}} .ck-shake{animation:ck-shake .3s ease-in-out infinite}`}</style>
    </div>
  );
}
