import { useEffect, useRef, useState } from "react";
import { publicUrl } from "@/config/env";

import wheelCenter from "@assets/games/number-roulette/wheel-center.png";
import wheelImage from "@assets/games/number-roulette/wheel.png";
import { WHEEL_SLOTS } from "@/features/games/number-roulette/layout";
import { useAudio } from "@/lib/hooks/use-audio";
import { cn } from "@/lib/utils";

const BALL_STEP_MS = 30;

/**
 * The ball circles the wheel while bets are closed and stops on
 * `winningNumber` once it is known; `onSettled` fires when it lands.
 */
export function RouletteWheel({ spinning, winningNumber, onSettled }) {
  const [ballIndex, setBallIndex] = useState(0);
  const [landed, setLanded] = useState(false);
  const winnerRef = useRef(winningNumber);
  const settledRef = useRef(onSettled);
  winnerRef.current = winningNumber;
  settledRef.current = onSettled;

  useAudio(publicUrl("/sounds/roulette-wheel.mp3"), { loop: true, playing: spinning && !landed });

  useEffect(() => {
    if (!spinning) {
      setLanded(false);
      return undefined;
    }
    let index = 0;
    const timer = setInterval(() => {
      index = (index + 1) % WHEEL_SLOTS.length;
      setBallIndex(index);
      const winner = winnerRef.current;
      if (winner != null && String(WHEEL_SLOTS[index].num) === String(winner)) {
        clearInterval(timer);
        setLanded(true);
        settledRef.current?.();
      }
    }, BALL_STEP_MS);
    return () => clearInterval(timer);
  }, [spinning]);

  const ball = WHEEL_SLOTS[ballIndex];

  return (
    <div className="relative aspect-square w-full">
      <img
        src={wheelImage}
        alt="Roulette wheel"
        className={cn("size-full", spinning && !landed && "animate-[spinner_5s_cubic-bezier(0.2,0.6,0.3,1)_1]")}
      />
      {spinning && ball && (
        <span
          className="absolute size-[5%] -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_2px_rgba(255,255,255,0.8)]"
          style={{ left: ball.left, right: ball.right, top: ball.top }}
        />
      )}
      {landed && (
        <div className="absolute inset-[24%] flex items-center justify-center">
          <img src={wheelCenter} alt="" className="absolute inset-0 size-full" />
          <span className="relative font-serif text-[4cqw] font-bold text-white">{winningNumber}</span>
        </div>
      )}
    </div>
  );
}
