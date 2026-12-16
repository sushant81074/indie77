import { useEffect, useMemo, useRef, useState } from "react";

import { sfx } from "@/features/games/art/sfx";
import { BOARD, CELL, DICE_MS, PAWN, VIEW_H, centerOf, ladderShape, pointOf, snakeCurve } from "@/features/games/board/geometry";

// Tiles in diagonal bands of five soft colours, each in two shades.
const TILES = [
  ["#fff7d6", "#fde68a"],
  ["#ffe4e6", "#fecdd3"],
  ["#dcfce7", "#a7f3d0"],
  ["#e0f2fe", "#bae6fd"],
  ["#f3e8ff", "#ddd6fe"],
];
// Snakes: body, band, edge.
const SNAKES = [
  ["#16a34a", "#86efac", "#052e16"],
  ["#dc2626", "#fda4af", "#450a0a"],
  ["#7c3aed", "#c4b5fd", "#2e1065"],
  ["#ea580c", "#fed7aa", "#431407"],
  ["#0891b2", "#a5f3fc", "#083344"],
  ["#db2777", "#fbcfe8", "#500724"],
];
const HOP_MS = 140;
const SLIDE_MS = 900;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

function Tiles() {
  return (
    <g>
      {Array.from({ length: 100 }, (_, i) => {
        const n = i + 1;
        const { x, y } = centerOf(n);
        const row = Math.floor(i / 10);
        const shade = TILES[(row + (i % 10)) % 5][n % 2];
        return (
          <g key={n}>
            <rect x={x - CELL / 2} y={y - CELL / 2} width={CELL} height={CELL} fill={n === 100 ? "url(#sl-gold)" : shade} />
            <text x={x - CELL / 2 + 8} y={y - CELL / 2 + 24} fontFamily="'Lilita One', sans-serif" fontSize="22" fill="#7c2d12" opacity=".55">
              {n}
            </text>
          </g>
        );
      })}
      {/* The finish: a trophy on square 100. */}
      <g transform={`translate(${centerOf(100).x} ${centerOf(100).y + 6})`}>
        <path d="M-20-22h40v10c0 16-8 26-20 28-12-2-20-12-20-28z" fill="url(#sl-cup)" stroke="#78350f" strokeWidth="3" />
        <path d="M-20-16c-12 0-14 14-2 18M20-16c12 0 14 14 2 18" fill="none" stroke="#78350f" strokeWidth="4" />
        <rect x="-5" y="15" width="10" height="9" fill="#b45309" />
        <rect x="-15" y="24" width="30" height="7" rx="2" fill="#78350f" />
      </g>
    </g>
  );
}

function Ladder({ foot, top }) {
  const { rails, rungs } = ladderShape(foot, top);
  const line = ([a, b], props, key) => <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeLinecap="round" {...props} />;
  return (
    <g style={{ filter: "drop-shadow(0 6px 4px rgba(0,0,0,.35))" }}>
      {rungs.map((r, i) => line(r, { stroke: "#78350f", strokeWidth: 13 }, `ro${i}`))}
      {rungs.map((r, i) => line(r, { stroke: "#d97706", strokeWidth: 8 }, `r${i}`))}
      {rails.map((r, i) => line(r, { stroke: "#5b2a07", strokeWidth: 17 }, `so${i}`))}
      {rails.map((r, i) => line(r, { stroke: "#b45309", strokeWidth: 11 }, `s${i}`))}
      {rails.map((r, i) => line(r, { stroke: "#fcd34d", strokeWidth: 3, opacity: 0.7 }, `h${i}`))}
    </g>
  );
}

function Snake({ head, tail, index }) {
  const curve = useMemo(() => snakeCurve(head, tail, index), [head, tail, index]);
  const [body, band, edge] = SNAKES[index % SNAKES.length];
  const N = 40;
  const points = Array.from({ length: N + 1 }, (_, i) => curve.at(i / N));
  const widthAt = (i) => 34 - (24 * i) / N;
  const h = points[0];
  const ahead = points[2];
  const angle = (Math.atan2(h.y - ahead.y, h.x - ahead.x) * 180) / Math.PI;
  return (
    <g style={{ filter: "drop-shadow(0 6px 4px rgba(0,0,0,.35))" }}>
      {points.slice(1).map((p, i) => (
        <line key={`o${i}`} x1={points[i].x} y1={points[i].y} x2={p.x} y2={p.y} stroke={edge} strokeWidth={widthAt(i) + 6} strokeLinecap="round" />
      ))}
      {points.slice(1).map((p, i) => (
        <line key={`b${i}`} x1={points[i].x} y1={points[i].y} x2={p.x} y2={p.y} stroke={Math.floor(i / 3) % 2 ? band : body} strokeWidth={widthAt(i)} strokeLinecap="round" />
      ))}
      {points.slice(1).map((p, i) => (
        <line key={`s${i}`} x1={points[i].x} y1={points[i].y} x2={p.x} y2={p.y} stroke="#fff" strokeOpacity=".22" strokeWidth={widthAt(i) * 0.28} strokeLinecap="round" transform={`translate(${-widthAt(i) * 0.18} ${-widthAt(i) * 0.18})`} />
      ))}
      <g transform={`translate(${h.x} ${h.y}) rotate(${angle})`}>
        <path d="M30 0 l16 -6 m-16 6 l16 6" stroke="#dc2626" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse cx="6" cy="0" rx="30" ry="22" fill={body} stroke={edge} strokeWidth="3.5" />
        <ellipse cx="0" cy="-6" rx="16" ry="7" fill="#fff" opacity=".25" />
        <circle cx="14" cy="-10" r="7" fill="#fff" stroke={edge} strokeWidth="1.5" />
        <circle cx="14" cy="10" r="7" fill="#fff" stroke={edge} strokeWidth="1.5" />
        <circle cx="16.5" cy="-10" r="3.6" fill="#111827" />
        <circle cx="16.5" cy="10" r="3.6" fill="#111827" />
      </g>
    </g>
  );
}

function Pawn({ color, x, y, lift = 0, glow, faded }) {
  const [light, main, dark] = PAWN[color] ?? PAWN.red;
  return (
    <g transform={`translate(${x} ${y - lift})`} opacity={faded ? 0.45 : 1}>
      <ellipse cx="0" cy={24 + lift} rx={20 - lift * 0.15} ry="7" fill="#000" opacity=".3" />
      {glow && <circle cx="0" cy="0" r="38" fill="none" stroke={main} strokeWidth="5" className="sl-pulse" />}
      <path d="M-19 22c0-14 6-24 12-30h14c6 6 12 16 12 30z" fill={`url(#sl-pawn-${color})`} stroke={dark} strokeWidth="3" />
      <ellipse cx="0" cy="22" rx="19" ry="6" fill={main} stroke={dark} strokeWidth="3" />
      <circle cx="0" cy="-16" r="15" fill={`url(#sl-pawn-${color})`} stroke={dark} strokeWidth="3" />
      <ellipse cx="-5" cy="-21" rx="6" ry="4" fill={light} opacity=".9" />
    </g>
  );
}

// Tokens sharing a square stand apart.
const SPREAD = [
  [-20, -16],
  [20, -16],
  [-20, 16],
  [20, 16],
];

/**
 * The board and the tokens. Each new roll in `match.last` (by its turn
 * number) is played out in order: the die tumbles (`onRoll`), the token hops
 * square by square, then rides a ladder up or a snake down; `onMoved` reports
 * the end. A page opened mid-match shows the tokens where they are.
 */
export function SnakesBoard({ match, board, focusSeat, onRoll, onMoved, onBusy }) {
  const players = match.players;
  const [shown, setShown] = useState(() => players.map((p, seat) => ({ pos: p.pos, ...pointOf(p.pos, seat), lift: 0 })));
  const [moving, setMoving] = useState(-1);
  const seen = useRef(match.last?.turn_no ?? 0);
  const queue = useRef([]);
  const running = useRef(false);
  const live = useRef({});
  live.current = { match, onRoll, onMoved, onBusy };
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const setSeat = (seat, value) => setShown((all) => all.map((s, i) => (i === seat ? { ...s, ...value } : s)));

  // Animates one token from a to b over ms (a hop arcs up).
  const glide = (seat, a, b, ms, arc = 0) =>
    new Promise((resolve) => {
      const start = performance.now();
      const frame = (now) => {
        if (!alive.current) return resolve();
        const k = Math.min(1, (now - start) / ms);
        const e = ease(k);
        setSeat(seat, { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, lift: Math.sin(Math.PI * k) * arc });
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  const follow = (seat, at, ms) =>
    new Promise((resolve) => {
      const start = performance.now();
      const frame = (now) => {
        if (!alive.current) return resolve();
        const k = Math.min(1, (now - start) / ms);
        setSeat(seat, { ...at(ease(k)), lift: 0 });
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });

  const playMove = async (move) => {
    const { seat } = move;
    live.current.onRoll?.(move);
    await sleep(DICE_MS);
    if (!alive.current) return;
    if (!move.wasted && move.die) {
      setMoving(seat);
      for (let s = move.from + 1; s <= move.to; s += 1) {
        await glide(seat, pointOf(s - 1, seat), centerOf(s), HOP_MS, 26);
        sfx.tick();
      }
      if (move.via === "ladder") {
        sfx.whoosh();
        const a = centerOf(move.to);
        const b = centerOf(move.end);
        await glide(seat, a, b, SLIDE_MS, 0);
      } else if (move.via === "snake") {
        sfx.swoosh();
        const curve = snakeCurve(move.to, move.end, Object.keys(board.snakes).indexOf(String(move.to)));
        await follow(seat, curve.at, SLIDE_MS);
      }
      setSeat(seat, { pos: move.end, ...centerOf(move.end), lift: 0 });
      setMoving(-1);
    }
    live.current.onMoved?.(move);
  };

  const run = async () => {
    if (running.current) return;
    running.current = true;
    live.current.onBusy?.(true);
    while (queue.current.length && alive.current) await playMove(queue.current.shift());
    running.current = false;
    live.current.onBusy?.(false);
    if (!alive.current) return;
    // Whatever was missed (a dropped connection), the tokens end where the match says.
    setShown(live.current.match.players.map((p, seat) => ({ pos: p.pos, ...pointOf(p.pos, seat), lift: 0 })));
  };

  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no <= seen.current) {
      if (!running.current) setShown(match.players.map((p, seat) => ({ pos: p.pos, ...pointOf(p.pos, seat), lift: 0 })));
      return;
    }
    seen.current = last.turn_no;
    if (last.die) {
      queue.current.push(last);
      run();
    } else {
      live.current.onMoved?.(last);
      // No roll to play (a player left or was put out): the tokens stand where the match says.
      if (!running.current) setShown(match.players.map((p, seat) => ({ pos: p.pos, ...pointOf(p.pos, seat), lift: 0 })));
    }
    // A new roll or a change of state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.turn_no, match.status]);

  // Tokens on one square spread out; the moving one is drawn last (on top).
  const groups = {};
  shown.forEach((s, seat) => {
    if (seat !== moving) (groups[s.pos] ??= []).push(seat);
  });
  const placed = shown.map((s, seat) => {
    const group = groups[s.pos];
    if (seat === moving || !group || group.length < 2 || s.pos === 0) return s;
    const [dx, dy] = SPREAD[group.indexOf(seat)] ?? [0, 0];
    return { ...s, x: s.x + dx * 0.9, y: s.y + dy * 0.9 };
  });
  const order = players.map((_, seat) => seat).sort((a, b) => (a === moving) - (b === moving));

  return (
    <svg viewBox={`0 0 ${BOARD} ${VIEW_H}`} className="h-auto w-full select-none" role="img" aria-label="Snakes and ladders board">
      <defs>
        <linearGradient id="sl-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id="sl-cup" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
        {Object.entries(PAWN).map(([name, [light, main, dark]]) => (
          <radialGradient key={name} id={`sl-pawn-${name}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor={light} />
            <stop offset=".55" stopColor={main} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
      </defs>
      <rect x="0" y="0" width={BOARD} height={BOARD} fill="#fff" />
      <Tiles />
      {Object.entries(board.ladders).map(([foot, top]) => (
        <Ladder key={`l${foot}`} foot={foot} top={top} />
      ))}
      {Object.entries(board.snakes).map(([head, tail], i) => (
        <Snake key={`s${head}`} head={head} tail={tail} index={i} />
      ))}
      {/* The start pad. */}
      <rect x="0" y={BOARD} width={BOARD} height={VIEW_H - BOARD} fill="#1e293b" />
      <text x={BOARD - 24} y={BOARD + 62} textAnchor="end" fontFamily="'Lilita One', sans-serif" fontSize="40" fill="#fde68a" opacity=".85">
        START
      </text>
      {order.map((seat) => {
        const p = players[seat];
        const s = placed[seat];
        return <Pawn key={seat} color={p.color} x={s.x} y={s.y} lift={s.lift} glow={seat === focusSeat && moving < 0 && p.state === "active"} faded={p.state === "left" || p.state === "removed"} />;
      })}
    </svg>
  );
}
