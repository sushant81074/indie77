import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

import { floor2, formatX } from "@/features/games/crash/crash-math";
import { CrashRenderer } from "@/features/games/crash/stage/engine";
import { createScene } from "@/features/games/crash/stage/scenes";
import { useFlightSounds } from "@/features/games/crash/use-flight-sounds";
import { useStageRoom } from "@/features/games/shared/fit-window";
import { cn, formatINR } from "@/lib/utils";

// The multiplier's colour as it climbs.
const tierColour = (m, accent) => (m >= 10 ? "#fde047" : m >= 2 ? accent : "#ffffff");

/**
 * The flight: an HD canvas (backdrop, curve, craft, effects) with the
 * countdown, live multiplier and crash shown on top.
 */
export function CrashStage({ theme, clock, growth, bets = [], roundNo, markers, bettingSeconds = 10, compact }) {
  const boxRef = useRef(null);
  const room = useStageRoom(boxRef);
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const stateRef = useRef(null);
  stateRef.current = { ...clock, growth, markers };

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = new CrashRenderer(canvas, createScene(theme.stage));
    rendererRef.current = renderer;
    let frame;
    const loop = () => {
      renderer.render(stateRef.current);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const observer = new ResizeObserver(() => renderer.resize());
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      rendererRef.current = null;
    };
  }, [theme.stage]);

  // A popup over the flight for each cash-out on this round.
  const seen = useRef(new Set());
  useEffect(() => {
    seen.current = new Set();
  }, [roundNo]);
  useEffect(() => {
    for (const bet of bets) {
      if (bet.status !== "won" || !bet.cashout_at || seen.current.has(bet._id)) continue;
      seen.current.add(bet._id);
      if (clock.phase === "flying") rendererRef.current?.popup(`${bet.player} · ${floor2(bet.cashout_at).toFixed(2)}x · ${formatINR(bet.payout)}`);
    }
  }, [bets, clock.phase]);

  const { phase, multiplier, countdown } = clock;
  useFlightSounds({ phase, multiplier, countdown, crashedWord: theme.crashed, engineSound: theme.engineSound });
  const staked = bets.reduce((sum, bet) => sum + bet.amount, 0);
  const colour = theme.multiplierColor ?? tierColour(multiplier, theme.accent);
  // A theme may bring its own screen for the wait between flights.
  const Waiting = theme.Waiting;
  const ownWait = Waiting && (phase === "betting" || phase === "waiting");

  return (
    <div
      ref={boxRef}
      style={room ? { maxHeight: room } : undefined}
      className={cn(
        "relative aspect-[16/9] w-full select-none overflow-hidden rounded-2xl border border-white/10 bg-black shadow-[0_24px_60px_-24px_rgba(0,0,0,0.8)]",
        compact ? "max-h-[max(200px,calc(100dvh-540px))]" : "max-h-[max(210px,calc(100dvh-500px))]",
      )}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4">
        {ownWait && <Waiting key={`wait-${roundNo}`} phase={phase} countdown={countdown} bettingSeconds={bettingSeconds} />}
        {phase === "betting" && !ownWait && (
          <div
            key={`bet-${roundNo}`}
            className="flex animate-stage-in flex-col items-center gap-2 rounded-2xl border border-white/10 bg-black/45 px-6 py-4 shadow-2xl backdrop-blur-md sm:px-10 sm:py-5"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-white/70">Take-off in</p>
            <p className="font-display text-5xl font-black tabular-nums text-white sm:text-6xl">
              {Math.max(0, countdown).toFixed(1)}
              <span className="ml-1 text-2xl text-white/60">s</span>
            </p>
            <div className="h-1.5 w-44 overflow-hidden rounded-full bg-white/15 sm:w-56">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${clamp01(countdown / bettingSeconds) * 100}%`,
                  background: theme.accent,
                  boxShadow: `0 0 12px ${theme.accent}`,
                }}
              />
            </div>
            <p className="text-xs font-semibold text-white/60">Place your bets</p>
          </div>
        )}
        {phase === "flying" && (
          <p
            className={cn("text-[clamp(44px,10vw,120px)] font-black leading-none tabular-nums transition-colors duration-500", theme.multiplierFont ?? "font-display")}
            style={{ color: colour, textShadow: `0 0 36px ${colour}66, 0 6px 26px rgba(0,0,0,0.65)` }}
          >
            {formatX(multiplier)}
          </p>
        )}
        {phase === "crashed" && (
          <div key={`crash-${roundNo}`} className="flex animate-crash-hit flex-col items-center">
            <p className="rounded-full bg-rose-600/90 px-4 py-1 text-xs font-black uppercase tracking-[0.3em] text-white shadow-lg sm:text-sm">
              {theme.crashed}
            </p>
            <p
              className="mt-2 font-display text-[clamp(44px,10vw,120px)] font-black leading-none tabular-nums text-rose-500"
              style={{ textShadow: "0 0 40px rgba(244,63,94,0.55), 0 6px 26px rgba(0,0,0,0.7)" }}
            >
              {floor2(multiplier).toFixed(2)}x
            </p>
          </div>
        )}
        {phase === "waiting" && !ownWait && <p className="rounded-full bg-black/50 px-4 py-2 text-sm text-white/80 backdrop-blur">Connecting to the next round…</p>}
      </div>

      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
        {roundNo != null && (
          <span className="rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white/80 backdrop-blur">Round #{roundNo}</span>
        )}
      </div>
      <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white/85 backdrop-blur">
          <Users className="size-3.5" /> {bets.length}
        </span>
        {staked > 0 && (
          <span className={cn("rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white/85 backdrop-blur")}>{formatINR(staked)}</span>
        )}
      </div>
    </div>
  );
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));
