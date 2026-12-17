import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

import dotsHorizontal from "@assets/games/aviator/dots-horizontal.png";
import dotsVertical from "@assets/games/aviator/dots-vertical.png";
import flewAwayGlow from "@assets/games/aviator/flew-away-glow.png";
import planeImage from "@assets/games/aviator/plane.png";
import sunburst from "@assets/games/aviator/sunburst.svg";
import trailImage from "@assets/games/aviator/trail.png";
import { useAviatorSounds } from "@/features/games/aviator/aviator-sounds";
import { WAITING_SECONDS } from "@/features/games/aviator/use-aviator-feed";
import { AviatorX2Waiting } from "@/features/games/crash/AviatorX2Waiting";
import { useStageRoom } from "@/features/games/shared/fit-window";
import { cn } from "@/lib/utils";

const CLIMB_LIMIT = 1.5;
const WOBBLE_HEIGHTS = [0.1, 0.6];

/**
 * Flight path in abstract units: `rise` is the height, `reach` the distance.
 * While flying the plane climbs each second (reach = 2^rise) until reach hits
 * 1.5, then bobs between two heights. When it flies away it leaves the stage.
 */
function useFlightPath({ flying, flewAway, waiting }) {
  const [path, setPath] = useState({ rise: 0, reach: 0 });

  useEffect(() => {
    if (waiting) setPath({ rise: 0, reach: 0 });
    else if (flewAway) setPath({ rise: 2, reach: 4 });
  }, [waiting, flewAway]);

  useEffect(() => {
    if (!flying) return undefined;
    let step = 0;
    const timer = setInterval(() => {
      setPath((current) => {
        if (current.reach < CLIMB_LIMIT) {
          step += 0.1;
          return { rise: step, reach: 2 ** step };
        }
        return { ...current, rise: WOBBLE_HEIGHTS[Math.floor(Math.random() * WOBBLE_HEIGHTS.length)] };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [flying]);

  return path;
}

/** Seconds left until `endsAt` (ms), ticking ten times a second while there is one. */
function useSecondsLeft(endsAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt ? Math.max(0, (endsAt - now) / 1000) : null;
}

export function FlightStage({ stage, multiplier, flying, flewAway, bettingEndsAt }) {
  const stageRef = useRef(null);
  const planeRef = useRef(null);
  const trailRef = useRef(null);
  const waiting = stage === "waiting";
  const { rise, reach } = useFlightPath({ flying, flewAway, waiting });
  const secondsLeft = useSecondsLeft(waiting ? bettingEndsAt : null);
  useAviatorSounds({ flying, flewAway, multiplier });
  const room = useStageRoom(stageRef);

  useEffect(() => {
    const width = stageRef.current?.clientWidth ?? 1000;
    const unit = width * 0.4;
    // The climb follows the picture's height (which the window may cut), the distance its width.
    const unitUp = (stageRef.current?.clientHeight ?? (width * 9) / 16) * (16 / 9) * 0.4;
    const duration = waiting ? 0 : 4;
    gsap.to(trailRef.current, { duration, overwrite: true, height: rise * unitUp, width: reach * unit });
    gsap.to(planeRef.current, { duration, overwrite: true, ease: "expoScale(1,2,none)", y: -rise * unitUp, x: reach * unit });
  }, [rise, reach, waiting]);

  return (
    <div ref={stageRef} className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border bg-[#101112]" style={room ? { maxHeight: room } : undefined}>
      <img
        src={sunburst}
        alt=""
        className={cn(
          "pointer-events-none absolute left-[-50%] top-[-60%] w-[200%] max-w-none opacity-80",
          flying ? "animate-[aviator-sunburst_10s_linear_infinite]" : "scale-[1.6]"
        )}
      />

      <div className="absolute bottom-3 left-[5%] flex h-[5px] w-full gap-6 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <img key={i} src={dotsHorizontal} alt="" className={cn(flying && "animate-[aviator-dots-x_10s_linear_infinite]")} />
        ))}
      </div>
      <div className="absolute bottom-[5%] left-[1%] flex h-full w-[5px] flex-col gap-10 overflow-hidden">
        {[0, 1].map((i) => (
          <img key={i} src={dotsVertical} alt="" className={cn(flying && "animate-[aviator-dots-y_10s_linear_infinite]")} />
        ))}
      </div>

      <div className="absolute bottom-[8%] left-[3%] right-0 top-0">
        <div ref={trailRef} className="absolute bottom-0 left-0">
          <img src={trailImage} alt="" className="size-full opacity-75" />
        </div>
        <img ref={planeRef} src={planeImage} alt="Plane" className={cn("absolute bottom-0 left-0 w-[11%] min-w-16", waiting && "opacity-0")} />
      </div>

      {waiting && (
        <div className="absolute inset-0 flex items-center justify-center px-4">
          <AviatorX2Waiting name="Aviator" phase={secondsLeft == null ? "waiting" : "betting"} countdown={secondsLeft ?? 0} bettingSeconds={WAITING_SECONDS} />
        </div>
      )}

      {stage === "play" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={cn("flex flex-col items-center rounded-3xl px-10 py-6", flewAway && "bg-cover bg-center bg-no-repeat")}
            style={flewAway ? { backgroundImage: `url(${flewAwayGlow})` } : undefined}
          >
            {flewAway && <p className="font-display text-3xl font-bold uppercase text-white md:text-5xl">Flew Away</p>}
            <p
              className={cn(
                "font-display text-5xl font-bold tabular-nums md:text-7xl",
                flewAway ? "text-[#c94819]" : "text-white drop-shadow-[0_0_24px_rgba(255,255,255,0.35)]"
              )}
            >
              {multiplier}x
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
