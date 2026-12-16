import { useEffect, useRef, useState } from "react";

import { sfx } from "@/features/games/art/sfx";
import { DICE_MS, PAWN } from "@/features/games/board/geometry";
import { HOME, LBOARD, LC, LUDO_COLORS, SAFE, TRACK, YARD, cellCentre, homeColumnCells, startOf, tokenPoint, yardSpot } from "@/features/games/board/ludo-geometry";

const HOP_MS = 150;
const OUT_MS = 300;
const HOME_MS = 300;
const SENT_BACK_MS = 520;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const keyOf = (seat, token) => `${seat}:${token}`;

// Board colours: the strong one for yards, start squares and home columns, a pale one for the yard's spots.
const TINT = {
  red: ["#ef4444", "#fecaca", "#b91c1c"],
  green: ["#22c55e", "#bbf7d0", "#15803d"],
  yellow: ["#facc15", "#fef08a", "#ca8a04"],
  blue: ["#3b82f6", "#bfdbfe", "#1d4ed8"],
};

/** A five-pointed star (the safe squares). */
const starPath = (cx, cy, r) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${i ? "L" : "M"}${cx + Math.cos(a) * rr} ${cy + Math.sin(a) * rr}`;
  }).join("") + "Z";

function Board() {
  const cells = [];
  TRACK.forEach(([r, c], square) => {
    const color = LUDO_COLORS.find((col) => startOf(col) === square);
    cells.push(<rect key={`t${square}`} x={c * LC} y={r * LC} width={LC} height={LC} fill={color ? TINT[color][0] : "#fffdf5"} stroke="#cbd5e1" strokeWidth="1.5" />);
    if (SAFE.has(square) && !color) cells.push(<path key={`s${square}`} d={starPath(c * LC + LC / 2, r * LC + LC / 2, LC * 0.34)} fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />);
    if (color) {
      // An arrow on the start square, the way the colour sets off.
      const { x, y } = cellCentre([r, c]);
      const angle = { red: 0, green: 90, yellow: 180, blue: 270 }[color];
      cells.push(<path key={`a${square}`} d="M-14 -10 L6 0 L-14 10 Z" transform={`translate(${x} ${y}) rotate(${angle})`} fill="#fff" opacity=".9" />);
    }
  });
  for (const color of LUDO_COLORS) {
    homeColumnCells(color).forEach(([r, c], k) => cells.push(<rect key={`h${color}${k}`} x={c * LC} y={r * LC} width={LC} height={LC} fill={TINT[color][0]} stroke="#cbd5e1" strokeWidth="1.5" />));
  }
  const C = 7.5 * LC;
  const lo = 6 * LC;
  const hi = 9 * LC;
  return (
    <g>
      <rect x="0" y="0" width={LBOARD} height={LBOARD} fill="#fffdf5" />
      {cells}
      {/* Yards. */}
      {LUDO_COLORS.map((color) => {
        const [r, c] = YARD[color];
        const [main, pale, dark] = TINT[color];
        return (
          <g key={color}>
            <rect x={c * LC + 3} y={r * LC + 3} width={6 * LC - 6} height={6 * LC - 6} rx="26" fill={main} stroke={dark} strokeWidth="5" />
            <rect x={(c + 0.85) * LC} y={(r + 0.85) * LC} width={4.3 * LC} height={4.3 * LC} rx="22" fill="#fff" stroke={dark} strokeWidth="3" opacity=".96" />
            {[0, 1, 2, 3].map((t) => {
              const s = yardSpot(color, t);
              return <circle key={t} cx={s.x} cy={s.y} r={LC * 0.5} fill={pale} stroke={main} strokeWidth="5" />;
            })}
          </g>
        );
      })}
      {/* Home: a triangle for each colour, a star in the middle. */}
      <polygon points={`${lo},${lo} ${lo},${hi} ${C},${C}`} fill={TINT.red[0]} stroke="#fff" strokeWidth="3" />
      <polygon points={`${lo},${lo} ${hi},${lo} ${C},${C}`} fill={TINT.green[0]} stroke="#fff" strokeWidth="3" />
      <polygon points={`${hi},${lo} ${hi},${hi} ${C},${C}`} fill={TINT.yellow[0]} stroke="#fff" strokeWidth="3" />
      <polygon points={`${lo},${hi} ${hi},${hi} ${C},${C}`} fill={TINT.blue[0]} stroke="#fff" strokeWidth="3" />
      <circle cx={C} cy={C} r={LC * 0.55} fill="url(#lu-gold)" stroke="#92400e" strokeWidth="4" />
      <path d={starPath(C, C, LC * 0.36)} fill="#fff7d6" stroke="#b45309" strokeWidth="2" />
    </g>
  );
}

function Token({ color, x, y, lift = 0, scale = 1, glow, onClick }) {
  const [light, main, dark] = PAWN[color] ?? PAWN.red;
  return (
    <g transform={`translate(${x} ${y - lift}) scale(${scale})`} onClick={onClick} style={onClick ? { cursor: "pointer" } : undefined}>
      <ellipse cx="0" cy={17 + lift / scale} rx={14} ry="5" fill="#000" opacity=".3" />
      {glow && <circle cx="0" cy="0" r="30" fill="none" stroke="#fff" strokeWidth="5" className="sl-pulse" />}
      {glow && <circle cx="0" cy="0" r="25" fill={main} opacity=".25" />}
      <path d="M-13 15c0-10 4-17 8-21h10c4 4 8 11 8 21z" fill={`url(#lu-pawn-${color})`} stroke={dark} strokeWidth="2.5" />
      <ellipse cx="0" cy="15" rx="13" ry="4.5" fill={main} stroke={dark} strokeWidth="2.5" />
      <circle cx="0" cy="-11" r="10.5" fill={`url(#lu-pawn-${color})`} stroke={dark} strokeWidth="2.5" />
      <ellipse cx="-3.5" cy="-14.5" rx="4" ry="2.8" fill={light} opacity=".9" />
      {/* A wide target for fingers. */}
      {onClick && <circle cx="0" cy="-2" r="30" fill="transparent" />}
    </g>
  );
}

/** A point on the board turned `turns` quarter turns clockwise about the centre. */
const turnPoint = (p, turns) => {
  const c = LBOARD / 2;
  let { x, y } = p;
  for (let k = 0; k < ((turns % 4) + 4) % 4; k += 1) [x, y] = [c - (y - c), c + (x - c)];
  return { ...p, x, y };
};

const placeAll = (players, count) => {
  const out = {};
  players.forEach((p, seat) => p.tokens?.forEach((progress, token) => (out[keyOf(seat, token)] = { ...tokenPoint(p.color, progress, token, count), lift: 0, progress })));
  return out;
};

/**
 * The board and its tokens. Each new step in `match.last` (by its turn
 * number) is played out in order: the die tumbles (`onRoll`), the token comes
 * out or hops square by square, any rival it lands on slides back to its
 * yard; `onMoved` reports the end. `selectable` tokens (the player's, when
 * they have a choice) pulse and are picked with `onPick`.
 */
export function LudoBoard({ match, selectable = [], onPick, onRoll, onMoved, onBusy, turns = 0 }) {
  const players = match.players;
  const count = match.tokens || 4;
  const [shown, setShown] = useState(() => placeAll(players, count));
  const [moving, setMoving] = useState(null);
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

  const setToken = (key, value) => setShown((all) => ({ ...all, [key]: { ...all[key], ...value } }));
  const glide = (key, a, b, ms, arc = 0) =>
    new Promise((resolve) => {
      const start = performance.now();
      const frame = (now) => {
        if (!alive.current) return resolve();
        const k = Math.min(1, (now - start) / ms);
        const e = ease(k);
        setToken(key, { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, lift: Math.sin(Math.PI * k) * arc });
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });

  const playStep = async (step) => {
    const m = live.current.match;
    if (step.rolled) {
      live.current.onRoll?.(step);
      await sleep(DICE_MS);
    }
    if (!alive.current) return;
    if (step.to != null) {
      const color = m.players[step.seat].color;
      const key = keyOf(step.seat, step.token);
      setMoving(key);
      if (step.from === 0) {
        sfx.whoosh();
        await glide(key, yardSpot(color, step.token), tokenPoint(color, 1, step.token, count), OUT_MS, 40);
      } else {
        for (let p = step.from + 1; p <= step.to; p += 1) {
          await glide(key, tokenPoint(color, p - 1, step.token, count), tokenPoint(color, p, step.token, count), p === HOME ? HOME_MS : HOP_MS, 22);
          sfx.tick();
        }
      }
      setToken(key, { ...tokenPoint(color, step.to, step.token, count), lift: 0, progress: step.to });
      setMoving(null);
      if (step.captured?.length) {
        sfx.swoosh();
        await Promise.all(
          step.captured.map((c) => {
            const victim = m.players[c.seat].color;
            const k = keyOf(c.seat, c.token);
            return glide(k, tokenPoint(victim, c.from, c.token, count), yardSpot(victim, c.token), SENT_BACK_MS, 60).then(() => setToken(k, { progress: 0 }));
          })
        );
      }
    }
    live.current.onMoved?.(step);
  };

  const run = async () => {
    if (running.current) return;
    running.current = true;
    live.current.onBusy?.(true);
    while (queue.current.length && alive.current) await playStep(queue.current.shift());
    running.current = false;
    live.current.onBusy?.(false);
    if (!alive.current) return;
    // Whatever was missed (a dropped connection), the tokens end where the match says.
    setShown(placeAll(live.current.match.players, count));
  };

  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no <= seen.current) {
      if (!running.current) setShown(placeAll(match.players, count));
      return;
    }
    seen.current = last.turn_no;
    if (last.die) {
      queue.current.push(last);
      run();
    } else {
      live.current.onMoved?.(last);
      if (!running.current) setShown(placeAll(match.players, count));
    }
    // A new step or a change of state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.turn_no, match.status]);

  // Tokens sharing a square stand apart and a little smaller; the moving one is drawn on top.
  const entries = [];
  players.forEach((p, seat) => {
    if (p.state === "left" || p.state === "removed") return;
    p.tokens?.forEach((_, token) => entries.push({ seat, token, color: p.color, key: keyOf(seat, token) }));
  });
  const groups = {};
  for (const e of entries) {
    const s = shown[e.key];
    if (!s || e.key === moving || s.progress <= 0 || s.progress >= HOME) continue;
    (groups[`${Math.round(s.x)}:${Math.round(s.y)}`] ??= []).push(e.key);
  }
  const spread = (key, s) => {
    const group = groups[`${Math.round(s.x)}:${Math.round(s.y)}`];
    if (!group || group.length < 2 || key === moving) return { ...s, scale: s.progress >= HOME ? 0.7 : 1 };
    const i = group.indexOf(key);
    const angle = (i / group.length) * Math.PI * 2 - Math.PI / 4;
    return { ...s, x: s.x + Math.cos(angle) * 12, y: s.y + Math.sin(angle) * 12, scale: 0.74 };
  };
  const picks = new Set(selectable);
  const order = entries.sort((a, b) => (a.key === moving) - (b.key === moving) || (picks.has(a.token) && a.seat === match.my_seat) - (picks.has(b.token) && b.seat === match.my_seat));

  return (
    <svg viewBox={`0 0 ${LBOARD} ${LBOARD}`} className="h-auto w-full select-none" role="img" aria-label="Ludo board">
      <defs>
        <radialGradient id="lu-gold" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
        {Object.entries(PAWN).map(([name, [light, main, dark]]) => (
          <radialGradient key={name} id={`lu-pawn-${name}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor={light} />
            <stop offset=".55" stopColor={main} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
        ))}
      </defs>
      {/* Turned so the player's own yard is bottom left; tokens keep standing upright. */}
      <g transform={turns ? `rotate(${turns * 90} ${LBOARD / 2} ${LBOARD / 2})` : undefined}>
        <Board />
      </g>
      {order.map((e) => {
        const s = shown[e.key];
        if (!s) return null;
        const p = turnPoint(spread(e.key, s), turns);
        const pick = e.seat === match.my_seat && picks.has(e.token) && !moving;
        return <Token key={e.key} color={e.color} x={p.x} y={p.y} lift={p.lift} scale={p.scale} glow={pick} onClick={pick ? () => onPick?.(e.token) : undefined} />;
      })}
    </svg>
  );
}
