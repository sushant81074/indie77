import { useEffect, useMemo, useRef, useState } from "react";
import { Zap } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { ActionButton, BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { WIDTH, ballPoints, ballPosition, fallDuration, formatMultiplier, layout } from "@/features/games/plinko/geometry";
import { cn, formatINR } from "@/lib/utils";

const GAP_MS = 190; // between balls of one drop
const BIG_WIN = 10;

// A prize's colour by how much it pays: cool below the bet, hot far above it.
const prizeColour = (m) => {
  if (m < 1) return "#475569";
  const heat = Math.min(1, Math.log10(m) / 2.4);
  return `hsl(${200 - 200 * heat} 85% ${52 + 6 * heat}%)`;
};

function Choice({ label, options, value, onChange, disabled, format = (v) => v }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-11 shrink-0 text-[10px] font-black uppercase tracking-wider text-indigo-200/70">{label}</span>
      <div className="grid flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            disabled={disabled}
            onClick={() => (sfx.click(), onChange(option))}
            className={cn(
              "ga-btn-3d h-9 rounded-lg text-xs font-black capitalize",
              value === option ? "bg-gradient-to-b from-amber-200 to-orange-500 text-amber-950" : "bg-gradient-to-b from-[#2b347a] to-[#141a48] text-indigo-100",
            )}
          >
            {format(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The pegs, the prize slots and the balls in flight (each on the path the server drew). */
function Board({ rows, table, balls, onLand }) {
  const geometry = useMemo(() => layout(rows), [rows]);
  const [now, setNow] = useState(() => performance.now());
  const [hits, setHits] = useState({}); // slot -> when it was last hit
  const landed = useRef(new Set());
  const rowsHit = useRef(new Map());
  const points = useRef(new Map());
  const land = useRef(onLand);
  land.current = onLand;

  const pathOf = (ball) => {
    if (!points.current.has(ball.id)) points.current.set(ball.id, ballPoints(geometry, ball.path));
    return points.current.get(ball.id);
  };

  useEffect(() => {
    landed.current = new Set();
    rowsHit.current = new Map();
    points.current = new Map();
  }, [geometry]);

  useEffect(() => {
    if (!balls.length) return undefined;
    let frame;
    const tick = () => {
      const time = performance.now();
      setNow(time);
      for (const ball of balls) {
        if (landed.current.has(ball.id) || time < ball.startedAt) continue;
        const path = pathOf(ball);
        const row = Math.floor(((time - ball.startedAt) / fallDuration(path)) * rows);
        if (row > (rowsHit.current.get(ball.id) ?? -1) && row < rows) {
          rowsHit.current.set(ball.id, row);
          sfx.wheelTick();
        }
        if (time - ball.startedAt >= fallDuration(path)) {
          landed.current.add(ball.id);
          setHits((all) => ({ ...all, [ball.slot]: time }));
          land.current(ball);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [balls, rows]);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${geometry.height}`} className="mx-auto block h-auto max-h-[calc(100dvh-480px)] min-h-[230px] w-full" role="img" aria-label={`Plinko board with ${rows} rows`}>
      <defs>
        <radialGradient id="np-peg" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".6" stopColor="#c7d2fe" />
          <stop offset="1" stopColor="#6366f1" />
        </radialGradient>
        <radialGradient id="np-ball" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".5" stopColor="#67e8f9" />
          <stop offset="1" stopColor="#0e7490" />
        </radialGradient>
        <radialGradient id="np-nova" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".4" stopColor="#fde047" />
          <stop offset="1" stopColor="#ea580c" />
        </radialGradient>
        <linearGradient id="np-gloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".45" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
        <filter id="np-glow" x="-120%" y="-120%" width="340%" height="340%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {geometry.pegs.map((peg, i) => (
        <circle key={i} cx={peg.x} cy={peg.y} r={geometry.pegRadius} fill="url(#np-peg)" />
      ))}
      {geometry.slots.map((slot, k) => {
        const lit = now - (hits[k] ?? -1e9) < 320;
        const m = table?.[k];
        return (
          <g key={k} transform={`translate(${slot.x} ${slot.y + (lit ? 7 : 0)})`}>
            <rect x={-slot.width / 2} y={4} width={slot.width} height={slot.height} rx={9} fill="#000" opacity=".45" />
            <rect x={-slot.width / 2} y={0} width={slot.width} height={slot.height} rx={9} fill={m != null ? prizeColour(m) : "#334155"} />
            <rect x={-slot.width / 2} y={0} width={slot.width} height={slot.height} rx={9} fill="url(#np-gloss)" />
            {lit && <rect x={-slot.width / 2 - 3} y={-3} width={slot.width + 6} height={slot.height + 6} rx={11} fill="none" stroke="#fff" strokeWidth="3" />}
            <text y={slot.height / 2 + 1} textAnchor="middle" dominantBaseline="middle" className="fill-white font-display font-bold" style={{ fontSize: Math.min(27, (slot.width * 1.55) / Math.max(3, String(formatMultiplier(m ?? 0)).length)), paintOrder: "stroke", stroke: "rgba(0,0,0,.45)", strokeWidth: 3 }}>
              {m != null ? formatMultiplier(m) : ""}
            </text>
          </g>
        );
      })}
      {balls.map((ball) => {
        if (landed.current.has(ball.id) || now < ball.startedAt) return null;
        const path = pathOf(ball);
        const elapsed = now - ball.startedAt;
        const at = ballPosition(path, elapsed);
        const r = geometry.ballRadius * (ball.nova ? 1.25 : 1);
        return (
          <g key={ball.id}>
            {[50, 100, 150].map((back, i) => {
              const t = ballPosition(path, Math.max(0, elapsed - back));
              return <circle key={back} cx={t.x} cy={t.y} r={r * (0.85 - i * 0.18)} fill={ball.nova ? "#fde047" : "#67e8f9"} opacity={0.3 - i * 0.08} />;
            })}
            <circle cx={at.x} cy={at.y} r={r} fill={ball.nova ? "url(#np-nova)" : "url(#np-ball)"} filter="url(#np-glow)" />
            {ball.nova && <path d={`M${at.x} ${at.y - r * 0.7}l${r * 0.2} ${r * 0.5} ${r * 0.5} ${r * 0.2}-${r * 0.5} ${r * 0.2}-${r * 0.2} ${r * 0.5}-${r * 0.2}-${r * 0.5}-${r * 0.5}-${r * 0.2} ${r * 0.5}-${r * 0.2}z`} fill="#fff" opacity=".9" />}
          </g>
        );
      })}
    </svg>
  );
}

// Nova Plinko: 1 to 10 balls a drop, 8 to 16 rows, three risk levels; one
// ball in twenty is a Nova ball that pays double.
export default function NovaPlinkoPage() {
  const game = useArcade("novaplinko");
  const instant = useInstant(game);
  const info = game.config?.info;
  const [amount, setAmount] = useState(10);
  const [rows, setRows] = useState(12);
  const [risk, setRisk] = useState("medium");
  const [count, setCount] = useState(1);
  const [balls, setBalls] = useState([]);
  const [recent, setRecent] = useState([]);
  const [dropping, setDropping] = useState(false);
  const [auto, setAuto] = useState(false);
  const [result, showResult] = useFlash(2400);
  const drop = useRef(null); // the drop in flight: { left, payout, stake }
  const autoRef = useRef(false);
  const nextId = useRef(1);
  const again = useRef(null);

  const table = info?.tables?.[rows]?.[risk];
  const top = table ? Math.max(...table) * (info.nova.times ?? 2) : 1;
  const limits = useMemo(
    () => (game.config ? { ...game.config, max_bet: Math.max(game.config.min_bet, Math.min(game.config.max_bet, Math.floor(game.config.max_win / top))) } : null),
    [game.config, top],
  );
  useEffect(() => {
    if (limits) setAmount((a) => Math.min(limits.max_bet, Math.max(a, limits.min_bet)));
  }, [limits]);
  useEffect(
    () => () => {
      autoRef.current = false;
      if (drop.current) instant.shown();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const play = async () => {
    if (dropping || instant.busy || !table) return;
    setDropping(true);
    const data = await instant.play({ amount, rows, risk, balls: count });
    if (!data) {
      setDropping(false);
      autoRef.current = false;
      setAuto(false);
      return;
    }
    const start = performance.now() + 60;
    drop.current = { left: data.balls.length, payout: data.payout, stake: data.stake };
    setBalls(data.balls.map((ball, i) => ({ ...ball, id: nextId.current++, startedAt: start + i * GAP_MS })));
  };
  again.current = play;

  const onLand = (ball) => {
    if (ball.nova) sfx.gem();
    else if (ball.multiplier >= 1) sfx.coin();
    else sfx.ball();
    setRecent((list) => [{ id: ball.id, m: ball.multiplier, nova: ball.nova }, ...list].slice(0, 14));
    const current = drop.current;
    if (!current) return;
    current.left -= 1;
    if (current.left > 0) return;
    drop.current = null;
    const multiplier = current.payout / current.stake;
    if (multiplier >= BIG_WIN) showResult({ win: current.payout, multiplier });
    else if (current.payout > current.stake) sfx.win();
    instant.shown();
    setTimeout(
      () => {
        setBalls([]);
        setDropping(false);
        if (autoRef.current) setTimeout(() => autoRef.current && again.current?.(), 120);
      },
      multiplier >= BIG_WIN ? 1500 : 250,
    );
  };

  const toggleAuto = () => {
    autoRef.current = !autoRef.current;
    setAuto(autoRef.current);
    if (autoRef.current && !dropping) play();
  };

  const cabinet = (
    <Cabinet theme="neon">
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,#3730a3_0%,#161454_45%,#06051a_100%)]" />
      <div className="relative px-3 pb-4 sm:px-5 sm:pb-5">
        <TopStrip />
        <Logo font="orbitron" finish="silver" className="mt-1 text-[clamp(22px,min(6.4vw,5vh),46px)] [filter:drop-shadow(0_0_14px_rgba(129,140,248,.9))]">
          Nova Plinko
        </Logo>

        {/* The last balls' prizes, newest first. */}
        <div className="mx-auto mt-2 flex h-8 max-w-[760px] items-center gap-1 overflow-hidden rounded-full border border-indigo-300/20 bg-black/35 px-2">
          {recent.length === 0 ? (
            <span className="w-full text-center text-[11px] font-semibold tracking-wider text-indigo-200/60">One ball in twenty is a Nova ball: it pays double</span>
          ) : (
            recent.map((item, i) => (
              <span key={item.id} className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums text-white", i === 0 && "ga-pop-in", item.nova && "ring-2 ring-amber-300")} style={{ background: prizeColour(item.m) }}>
                {formatMultiplier(item.m)}×
              </span>
            ))
          )}
        </div>

        <div className="relative mx-auto mt-1 max-w-[760px]">
          <Board rows={rows} table={table} balls={balls} onLand={onLand} />
          <ResultPlate result={result} />
        </div>

        <div className="mx-auto mt-2 grid max-w-[760px] gap-2 md:grid-cols-2">
          <div className="space-y-1.5 rounded-2xl border border-indigo-300/20 bg-black/30 p-2">
            <Choice label="Risk" options={info?.risks ?? ["low", "medium", "high"]} value={risk} onChange={setRisk} disabled={dropping || auto} />
            <Choice label="Rows" options={info?.rows ?? [8, 10, 12, 14, 16]} value={rows} onChange={setRows} disabled={dropping || auto} />
            <Choice label="Balls" options={info?.balls ?? [1, 3, 5, 10]} value={count} onChange={setCount} disabled={dropping || auto} />
          </div>
          <div className="flex flex-col justify-between gap-2">
            <BetConsole amount={amount} setAmount={setAmount} config={limits} disabled={dropping || auto} compact />
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <ActionButton tone="green" onClick={play} disabled={dropping || auto || !game.config?.enabled || !table} loading={instant.busy}>
                <span className="truncate text-sm sm:text-base">
                  Drop{count > 1 ? ` ${count}` : ""} · {formatINR(amount)}
                </span>
              </ActionButton>
              <button
                type="button"
                onClick={toggleAuto}
                aria-pressed={auto}
                disabled={!game.config?.enabled || !table}
                className={cn("ga-btn-3d flex h-12 w-16 flex-col items-center justify-center rounded-2xl text-[10px] font-black uppercase sm:h-14", auto ? "bg-gradient-to-b from-rose-400 to-red-700 text-white" : "bg-gradient-to-b from-sky-400 to-indigo-700 text-white")}
              >
                <Zap className="size-4" />
                {auto ? "Stop" : "Auto"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      describe={(row) => `${row.params?.balls ?? 1} ball${row.params?.balls > 1 ? "s" : ""} · ${row.params?.rows} rows · ${row.params?.risk} · ${fx(row.multiplier ?? 0)}`}
      rules={
        <>
          <p>Choose the risk, the number of rows and how many balls to drop (1, 3, 5 or 10), set your bet and press Drop. The bet is shared equally between the balls.</p>
          <p>Each ball bounces left or right at every peg and pays the prize of the slot it lands in, as a multiple of its share of the bet. Higher risk and more rows put bigger prizes at the edges and smaller ones in the middle.</p>
          <p>One ball in twenty is a golden Nova ball, which pays double its slot. Auto keeps dropping until you stop it.</p>
        </>
      }
    />
  );
}
