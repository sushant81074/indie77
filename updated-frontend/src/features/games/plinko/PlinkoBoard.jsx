import { useEffect, useMemo, useRef, useState } from "react";

import { sfx } from "@/features/games/art/sfx";
import { WIDTH, ballPoints, ballPosition, fallDuration, formatMultiplier, layout, slotColour } from "@/features/games/plinko/geometry";


/**
 * The board: pegs, payout slots and the balls in flight. Each ball follows
 * the path the server decided and calls `onLand(ball)` once it reaches its
 * slot, which then pulses.
 */
export function PlinkoBoard({ rows, multipliers, balls, onLand }) {
  const geometry = useMemo(() => layout(rows), [rows]);
  const [now, setNow] = useState(() => performance.now());
  const [pulses, setPulses] = useState({});
  const landed = useRef(new Set());
  const paths = useRef(new Map());
  const pegsHit = useRef(new Map());

  // Forget balls that have left the list.
  useEffect(() => {
    const live = new Set(balls.map((ball) => ball.id));
    for (const id of paths.current.keys()) if (!live.has(id)) paths.current.delete(id);
    for (const id of landed.current) if (!live.has(id)) landed.current.delete(id);
  }, [balls]);

  // One animation loop while any ball is falling.
  useEffect(() => {
    if (balls.length === 0) return undefined;
    let frame;
    const tick = () => {
      const time = performance.now();
      setNow(time);
      for (const ball of balls) {
        if (landed.current.has(ball.id)) continue;
        const points = paths.current.get(ball.id);
        // A soft tick as the ball meets each row of pegs.
        if (points) {
          const row = Math.floor(((time - ball.startedAt) / fallDuration(points)) * rows);
          if (row > (pegsHit.current.get(ball.id) ?? -1) && row < rows) {
            pegsHit.current.set(ball.id, row);
            sfx.wheelTick();
          }
        }
        if (points && time - ball.startedAt >= fallDuration(points)) {
          landed.current.add(ball.id);
          setPulses((current) => ({ ...current, [ball.slot]: time }));
          onLand(ball);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [balls, onLand, rows]);

  const pointsOf = (ball) => {
    if (!paths.current.has(ball.id)) paths.current.set(ball.id, ballPoints(geometry, ball.path));
    return paths.current.get(ball.id);
  };

  return (
    <svg viewBox={`0 0 ${WIDTH} ${geometry.height}`} className="mx-auto block h-auto max-h-[calc(100dvh-230px)] w-full max-w-[860px]" role="img" aria-label={`Plinko board with ${rows} rows`}>
      <defs>
        <radialGradient id="plinko-ball" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fffbe8" />
          <stop offset="45%" stopColor="#ffcf4d" />
          <stop offset="100%" stopColor="#c2410c" />
        </radialGradient>
        <radialGradient id="plinko-peg" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#c7d2fe" />
          <stop offset="100%" stopColor="#6366f1" />
        </radialGradient>
        <filter id="plinko-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="plinko-slot-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".45" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".25" />
        </linearGradient>
      </defs>
      {geometry.pegs.map((peg, index) => (
        <g key={index}>
          <circle cx={peg.x} cy={peg.y + geometry.pegRadius * 0.35} r={geometry.pegRadius} fill="#000" opacity=".35" />
          <circle cx={peg.x} cy={peg.y} r={geometry.pegRadius} fill="url(#plinko-peg)" />
        </g>
      ))}
      {geometry.slots.map((slot, k) => {
        const pulsing = now - (pulses[k] ?? -1e9) < 300;
        return (
          <g key={k} transform={`translate(${slot.x} ${slot.y + (pulsing ? 6 : 0)})`}>
            <rect x={-slot.width / 2} y={4} width={slot.width} height={slot.height} rx={9} fill="#000" opacity=".4" />
            <rect x={-slot.width / 2} y={0} width={slot.width} height={slot.height} rx={9} fill={slotColour(k, rows)} opacity={pulsing ? 1 : 0.92} />
            <rect x={-slot.width / 2} y={0} width={slot.width} height={slot.height} rx={9} fill="url(#plinko-slot-shine)" />
            {pulsing && <rect x={-slot.width / 2 - 3} y={-3} width={slot.width + 6} height={slot.height + 6} rx={11} fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />}
            <text
              y={slot.height / 2 + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-950 font-display font-bold"
              style={{ fontSize: Math.min(26, slot.width * (multipliers[k] >= 100 ? 0.3 : 0.36)) }}
            >
              {multipliers[k] != null ? `${formatMultiplier(multipliers[k])}×` : ""}
            </text>
          </g>
        );
      })}
      {balls.map((ball) => {
        if (landed.current.has(ball.id)) return null;
        const elapsed = Math.max(0, now - ball.startedAt);
        const position = ballPosition(pointsOf(ball), elapsed);
        // A short fading trail behind the ball.
        const trail = [45, 90, 135].map((back) => ballPosition(pointsOf(ball), Math.max(0, elapsed - back)));
        return (
          <g key={ball.id}>
            {trail.map((t, i) => (
              <circle key={i} cx={t.x} cy={t.y} r={geometry.ballRadius * (0.85 - i * 0.18)} fill="#fbbf24" opacity={0.28 - i * 0.08} />
            ))}
            <circle cx={position.x} cy={position.y} r={geometry.ballRadius} fill="url(#plinko-ball)" filter="url(#plinko-glow)" />
          </g>
        );
      })}
    </svg>
  );
}

