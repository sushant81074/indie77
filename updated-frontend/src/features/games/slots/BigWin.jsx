import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";

import { sfx } from "@/features/games/art/sfx";
import { Particles } from "@/features/games/slots/particles";
import { formatINR } from "@/lib/utils";

// Big, mega and epic wins: at these multiples of the bet.
export const WIN_TIERS = [
  { at: 10, key: "win_big", title: "Big win", colors: ["#fff7c2", "#fbbf24", "#b45309"] },
  { at: 25, key: "win_mega", title: "Mega win", colors: ["#e0f2fe", "#38bdf8", "#4338ca"] },
  { at: 50, key: "win_epic", title: "Epic win", colors: ["#fce7f3", "#f472b6", "#7e22ce"] },
];
const tierFor = (multiplier) => WIN_TIERS.reduce((at, tier, i) => (multiplier >= tier.at ? i : at), -1);

/**
 * The big-win show over the cabinet: the amount rolls up from zero, the title
 * climbs big → mega → epic as it passes each tier, coins fly. A tap skips to
 * the end, a second tap (or the timer) closes it and calls onDone.
 */
export function BigWin({ win, theme, pack, turbo, onDone }) {
  const top = tierFor(win.multiplier);
  const [tier, setTier] = useState(0);
  const [value, setValue] = useState(0);
  const [counting, setCounting] = useState(true);
  const rootRef = useRef(null);
  const titleRef = useRef(null);
  const canvasRef = useRef(null);
  const particles = useRef(null);
  const tween = useRef(null);
  const closing = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    gsap.to(rootRef.current, { opacity: 0, duration: 0.3, onComplete: () => done.current?.() });
  };

  useLayoutEffect(() => {
    particles.current = new Particles(canvasRef.current, { coin: pack?.textures.fx_coin });
    particles.current.fountain(46);
    sfx.bigWin?.();
    gsap.fromTo(rootRef.current, { opacity: 0 }, { opacity: 1, duration: 0.25 });
    const state = { v: 0, tier: 0 };
    const seconds = (turbo ? 0.55 : 1) * [2.4, 3.6, 4.8][Math.max(0, top)];
    tween.current = gsap.to(state, {
      v: win.amount,
      duration: seconds,
      ease: "power1.inOut",
      onUpdate: () => {
        setValue(state.v);
        const reached = tierFor((state.v / win.amount) * win.multiplier);
        if (reached > state.tier) {
          state.tier = reached;
          setTier(reached);
          particles.current?.fountain(36);
          sfx.coin?.();
        }
      },
      onComplete: () => {
        setValue(win.amount);
        setCounting(false);
      },
    });
    const ro = new ResizeObserver(() => particles.current?.fit());
    ro.observe(canvasRef.current);
    return () => {
      tween.current?.kill();
      particles.current?.destroy();
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The title punches in at each new tier.
  useEffect(() => {
    gsap.fromTo(titleRef.current, { scale: 1.6, opacity: 0.2 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.6)" });
  }, [tier]);

  // Close a little after the count ends.
  useEffect(() => {
    if (counting) return undefined;
    particles.current?.rain(26);
    const timer = setTimeout(close, turbo ? 700 : 1600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counting]);

  const look = WIN_TIERS[tier];
  const banner = pack?.textures[look.key];
  const tap = () => {
    if (counting) tween.current?.progress(1);
    else close();
  };

  return (
    <button type="button" ref={rootRef} onClick={tap} aria-label={`${look.title}: tap to skip`} className="absolute inset-0 z-40 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[inherit] bg-[radial-gradient(circle_at_50%_45%,rgba(0,0,0,.35),rgba(0,0,0,.82)_70%)] outline-none" style={{ containerType: "size" }}>
      <div className="slot-bigwin-rays pointer-events-none absolute left-1/2 top-[45%] aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2" style={{ "--ray": `${look.colors[1]}3a` }} />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" />
      <div ref={titleRef} className="relative">
        {banner ? (
          <img src={banner} alt={look.title} className="w-[min(78cqw,520px)]" />
        ) : (
          <p
            className="slot-bigwin-title text-center uppercase leading-none"
            style={{ fontFamily: theme.font, backgroundImage: `linear-gradient(180deg, ${look.colors[0]} 10%, ${look.colors[1]} 55%, ${look.colors[2]} 100%)`, filter: `drop-shadow(0 0 24px ${look.colors[1]}aa) drop-shadow(0 4px 0 rgba(0,0,0,.65))` }}
          >
            {look.title}
          </p>
        )}
      </div>
      <p className="slot-bigwin-amount relative mt-2 tabular-nums">{formatINR(Math.floor(value * 100) / 100)}</p>
      <p className="relative mt-3 text-[11px] font-bold uppercase tracking-[.3em] text-white/60">{counting ? "Tap to skip" : `${Math.floor(win.multiplier)}x your bet`}</p>
    </button>
  );
}
