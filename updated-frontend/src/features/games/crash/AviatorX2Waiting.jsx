import { useEffect, useRef } from "react";

/**
 * The screen between flights for Aviator X2.0 and Aviator: the racer head-on with its propeller
 * turning, faster and faster as take-off nears, over a card with a red bar that runs down to
 * take-off. `phase` "waiting" (no round yet) idles the propeller and sweeps the bar.
 */
export function AviatorX2Waiting({ phase, countdown, bettingSeconds, name = "Aviator X2.0" }) {
  const left = phase === "betting" ? Math.min(1, Math.max(0, countdown / bettingSeconds)) : null;
  return (
    <>
      {/* Darkens the middle of the stage so the plane and card stand clear of the background. */}
      <div className="absolute inset-0 animate-stage-in bg-[radial-gradient(ellipse_55%_70%_at_50%_50%,rgba(2,4,9,0.62),rgba(2,4,9,0.18)_70%,transparent)]" />
      <div className="relative flex w-full animate-stage-in flex-col items-center gap-1.5 sm:gap-4">
        <HeadOnRacer secondsLeft={left == null ? null : countdown} total={bettingSeconds} />
        <div className="w-[min(88%,380px)] rounded-xl border border-white/15 bg-black/70 px-3 py-2 text-center shadow-2xl backdrop-blur-sm sm:rounded-2xl sm:px-7 sm:py-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white sm:text-sm">{left == null ? "Connecting" : "Waiting for the next round"}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10 sm:mt-3 sm:h-2.5">
            {left == null ? (
              <div className="h-full w-1/3 animate-[x2-sweep_1.4s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#7a0d0a] to-[#ff2b1c]" />
            ) : (
              <div className="h-full rounded-full bg-gradient-to-r from-[#7a0d0a] to-[#ff2b1c] transition-[width] duration-100 ease-linear" style={{ width: `${left * 100}%` }} />
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-2 sm:mt-4 sm:gap-3">
            <svg viewBox="0 0 32 32" className="size-5 sm:size-9" aria-hidden="true">
              <defs>
                <linearGradient id="x2-badge" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ff6a55" />
                  <stop offset="1" stopColor="#b3130b" />
                </linearGradient>
              </defs>
              <path d="M16 2 L28 7 V15 C28 23 22.5 28 16 30 C9.5 28 4 23 4 15 V7 Z" fill="url(#x2-badge)" stroke="#ffd6cf" strokeWidth="1.2" />
              <path d="M10.5 11 L21.5 21 M21.5 11 L10.5 21" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <span className="h-5 w-px bg-[#ff2b1c]/70 sm:h-9" />
            <span className="text-left leading-tight">
              <span className="block text-[9px] text-white/70 sm:text-xs">{name}</span>
              <span className="block text-[11px] font-black uppercase tracking-[0.12em] text-[#ff3524] sm:text-xl">Place your bets</span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

// The take-off run: the last APPROACH seconds, ending END seconds before take-off, when the
// plane has passed the camera.
const APPROACH = 2.4;
const END = 0.15;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * The plane seen from the front, ticking over on the runway. Its three-blade propeller winds up
 * as take-off nears, the airframe trembling more as the engine revs. In the last seconds it
 * rolls at the camera: it closes in with steady acceleration and its size follows perspective
 * (one over the distance), so it grows slowly, then fills the stage and lifts over the top.
 * `secondsLeft` (null while there is no round) is followed on a local clock that runs in real
 * time and only drifts gently back to the feed, so a countdown that ticks in steps still moves
 * the plane smoothly.
 */
function HeadOnRacer({ secondsLeft, total }) {
  const plane = useRef(null);
  const prop = useRef(null);
  const disc = useRef(null);
  const feed = useRef({ secondsLeft, total });
  feed.current = { secondsLeft, total };

  useEffect(() => {
    let angle = 0;
    let speed = 0;
    let left = null;
    let clock = 0;
    let last = performance.now();
    let frame;
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      const { secondsLeft: target, total: span } = feed.current;
      // The local countdown: real time, nudged towards the feed, reset if far off.
      if (target == null) left = null;
      else if (left == null || Math.abs(target - left) > 0.6) left = target;
      else {
        // Small differences (server clock re-syncs, 100 ms ticks) are ignored; larger ones are
        // eased out over a few seconds, so the speed never visibly changes.
        left = Math.max(0, left - dt);
        const off = target - left;
        if (Math.abs(off) > 0.12) left += (off - Math.sign(off) * 0.12) * Math.min(1, dt * 0.8);
      }
      const p = left == null ? 0 : clamp01(1 - left / span);
      const run = left == null ? 0 : clamp01((Math.min(APPROACH, span * 0.5) - left) / (Math.min(APPROACH, span * 0.5) - END));

      if (plane.current) {
        // Distance to the camera falls as a constant acceleration would carry it (1 → 0.1).
        const distance = 1 - 0.9 * run * run;
        const scale = (1 + 0.1 * p) / distance;
        // Ticking over: a slow bob, and a tremble that grows with the revs; both settle as it rolls.
        const calm = 1 - smoothstep(0, 0.5, run);
        const rev = clamp01(speed / 11);
        const bob = (Math.sin(clock * 2.1) * 1.6 + Math.sin(clock * 47) * 0.5 * rev) * calm;
        const roll = Math.sin(clock * 1.3) * 1.4 * calm + Math.sin(clock * 53) * 0.35 * rev * calm;
        // It lifts as it nears, so it passes over the camera rather than through it.
        const lift = 34 * (scale - 1) * run;
        plane.current.style.transform = `translateY(${(bob - lift).toFixed(2)}%) rotate(${roll.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        plane.current.style.opacity = (1 - smoothstep(0.82, 1, run)).toFixed(3);
      }

      // Turns per second: about half a turn at the start, about eleven at take-off.
      const wanted = 0.5 + 10.5 * p ** 1.7;
      speed += (wanted - speed) * Math.min(1, dt * 3);
      angle = (angle + speed * 360 * dt) % 360;
      if (prop.current) {
        prop.current.setAttribute("transform", `rotate(${angle.toFixed(2)} 120 73)`);
        prop.current.style.opacity = String(1 - Math.min(0.55, Math.max(0, (speed - 3) / 14)));
      }
      if (disc.current) disc.current.style.opacity = String(Math.min(0.55, Math.max(0, (speed - 2.5) / 12)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <svg ref={plane} viewBox="0 0 240 140" className="relative z-10 w-[clamp(104px,30%,250px)] origin-center" data-racer="" aria-hidden="true">
      <defs>
        <radialGradient id="x2-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#5a0b0a" stopOpacity="0.75" />
          <stop offset="1" stopColor="#5a0b0a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="x2-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a45" />
          <stop offset="0.5" stopColor="#ec2a1d" />
          <stop offset="1" stopColor="#b3130b" />
        </linearGradient>
        <radialGradient id="x2-cowl" cx="0.42" cy="0.38" r="0.65">
          <stop offset="0" stopColor="#ff6a55" />
          <stop offset="0.6" stopColor="#e2261a" />
          <stop offset="1" stopColor="#8f0d07" />
        </radialGradient>
        <linearGradient id="x2-blade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff5a45" />
          <stop offset="1" stopColor="#b3130b" />
        </linearGradient>
        <radialGradient id="x2-blur" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.12" stopColor="#ff4a38" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#d81d12" stopOpacity="0.55" />
          <stop offset="1" stopColor="#d81d12" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="120" cy="72" r="66" fill="url(#x2-halo)" />
      {/* Tail fin and tailplane, behind. */}
      <path d="M115 62 L117 26 Q120 20 123 26 L125 62 Z" fill="url(#x2-red)" stroke="#4a0805" strokeWidth="2" strokeLinejoin="round" />
      <path d="M92 58 L148 58 L146 63 L94 63 Z" fill="#b3130b" stroke="#4a0805" strokeWidth="1.6" strokeLinejoin="round" />
      {/* Wings. */}
      <path d="M18 70 Q12 74 18 78 L96 84 L144 84 L222 78 Q228 74 222 70 L144 63 L96 63 Z" fill="url(#x2-red)" stroke="#4a0805" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M40 70 L44 79 M62 68 L66 81 M178 68 L174 81 M200 70 L196 79" stroke="#7a0d0a" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 72 L94 67 M146 67 L216 72" stroke="#ffb3a8" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
      {/* Cowling. */}
      <circle cx="120" cy="73" r="30" fill="url(#x2-cowl)" stroke="#4a0805" strokeWidth="2.4" />
      <circle cx="120" cy="73" r="21" fill="none" stroke="#7a0d0a" strokeWidth="2" />
      <circle cx="120" cy="73" r="13" fill="#5c0906" stroke="#2a0403" strokeWidth="1.6" />
      <path d="M104 60 A22 22 0 0 1 132 55" fill="none" stroke="#ffd6cf" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
      {/* The blur of the propeller at speed, then the blades. */}
      <circle ref={disc} cx="120" cy="73" r="58" fill="url(#x2-blur)" style={{ opacity: 0 }} />
      <g ref={prop}>
        {[0, 120, 240].map((angle) => (
          <path
            key={angle}
            transform={`rotate(${angle} 120 73)`}
            d="M120 73 C126 60 129 34 124 15 C122 9 118 9 116 15 C111 34 114 60 120 73 Z"
            fill="url(#x2-blade)"
            stroke="#4a0805"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        ))}
      </g>
      <circle cx="120" cy="73" r="7" fill="url(#x2-cowl)" stroke="#4a0805" strokeWidth="1.8" />
      <circle cx="118" cy="71" r="2" fill="#ffe1db" />
    </svg>
  );
}
