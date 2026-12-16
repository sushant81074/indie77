import { cn } from "@/lib/utils";

import { BallChip } from "../parts";

// ---------------------------------------------------------------------------
// The broadcast graphics over the virtual cricket stage: the two-tier scorebug,
// the ball tracker (pitch map, speed, and a wagon wheel once the ball is hit)
// and the call (FOUR, SIX, WICKET…) as a sweeping band.
// All of it reads the score the server sent and the stage's `info` (where the
// ball pitched and where it was hit), which is the same on every screen.
// ---------------------------------------------------------------------------

const ZONE_TONE = { Short: "#f87171", Good: "#facc15", Full: "#4ade80", Yorker: "#38bdf8" };

/** The bottom-of-screen scorebug: score, overs, rates, batters, bowler and this over. */
export function Scorebug({ inn, live, team, color, opponent, opponentColor, need, ballsLeft }) {
  const crr = runRate(inn);
  const rrr = need != null && ballsLeft ? ((need * 6) / ballsLeft).toFixed(2) : null;
  return (
    <div className="vc-bug pointer-events-none absolute inset-x-1.5 bottom-1.5 overflow-hidden rounded-md text-white shadow-[0_6px_24px_rgba(0,0,0,0.55)] sm:inset-x-3 sm:bottom-3">
      {/* Top tier: who bats, the score, overs and rates */}
      <div className="flex items-stretch bg-gradient-to-r from-[#0a1430]/95 via-[#0d1838]/95 to-[#0a1430]/95">
        <div className="w-1.5 shrink-0" style={{ background: color }} />
        <div className="flex items-center gap-1.5 px-2 py-0.5 sm:gap-2 sm:px-3 sm:py-1">
          <span className="text-[11px] font-black uppercase tracking-wider sm:text-sm">{team}</span>
          <span className="text-base font-black tabular-nums leading-none sm:text-2xl">
            {inn.runs}
            <span className="text-white/60">-</span>
            {inn.wickets}
          </span>
        </div>
        <div className="flex items-center gap-1 border-l border-white/10 px-2 sm:flex-col sm:items-start sm:justify-center sm:gap-0 sm:px-3">
          <span className="text-xs font-black tabular-nums leading-none sm:order-2 sm:text-sm">{inn.overs}</span>
          <span className="text-[8px] uppercase tracking-[0.2em] text-white/50 sm:order-1 sm:text-[9px]">
            <span className="sm:hidden">ov</span>
            <span className="hidden sm:inline">Overs</span>
          </span>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3 px-2 text-[10px] font-semibold uppercase tracking-wide sm:px-3 sm:text-xs">
          {need != null ? (
            <>
              <span className="truncate text-amber-200">
                Need <b className="tabular-nums">{need}</b> from <b className="tabular-nums">{ballsLeft}</b>
              </span>
              {rrr && (
                <span className="hidden text-white/70 sm:inline">
                  RRR <b className="tabular-nums text-white">{rrr}</b>
                </span>
              )}
            </>
          ) : null}
          <span className={cn("text-white/70", need != null && "hidden sm:inline")}>
            CRR <b className="tabular-nums text-white">{crr}</b>
          </span>
        </div>
        <div className="flex items-center gap-1 px-2 text-[10px] font-black uppercase sm:px-3 sm:text-xs" style={{ background: `linear-gradient(90deg, transparent, ${opponentColor}55)` }}>
          <span className="text-white/50">v</span>
          <span>{opponent}</span>
        </div>
      </div>
      {/* Bottom tier: batters, bowler, this over */}
      <div className="flex items-center gap-2 bg-[#05091a]/92 px-2 py-0.5 text-[10px] sm:px-3 sm:text-[11px]">
        {live.striker && (
          <span className="min-w-0 truncate font-semibold">
            {live.striker.name}
            <span className="text-amber-300">*</span> <span className="tabular-nums text-white/80">{live.striker.runs}</span>
            <span className="tabular-nums text-white/45"> ({live.striker.balls})</span>
          </span>
        )}
        {live.nonStriker && (
          <span className="hidden min-w-0 truncate text-white/70 sm:inline">
            {live.nonStriker.name} <span className="tabular-nums">{live.nonStriker.runs}</span>
            <span className="tabular-nums text-white/45"> ({live.nonStriker.balls})</span>
          </span>
        )}
        <span className="flex-1" />
        {live.bowler && (
          <span className="hidden min-w-0 truncate text-white/80 md:inline">
            {live.bowler.name} <span className="tabular-nums text-white">{live.bowler.wickets}-{live.bowler.runs}</span>
            <span className="tabular-nums text-white/45"> ({live.bowler.overs})</span>
          </span>
        )}
        <span className="flex shrink-0 gap-0.5">
          {live.recent.map((c, i) => (
            <BallChip key={i} chip={c} size="xs" />
          ))}
        </span>
      </div>
    </div>
  );
}

/**
 * The ball tracker: where the ball pitched (line and length on a pitch seen from the bowler's
 * end, batter at the top), the speed, and once it is hit, the wagon wheel.
 */
export function BallTracker({ info, calling }) {
  if (!info?.pitched) return null;
  if (info.landed && info.sinceLand > 4.5) return null;
  const fading = info.landed && info.sinceLand > 3.8;
  const shot = info.shot;
  return (
    <div className={cn("vc-tracker pointer-events-none absolute right-2 top-12 flex flex-row-reverse items-start gap-1.5 sm:right-3 sm:top-14 sm:flex-col sm:items-end", fading && "vc-tracker-out", calling && "max-sm:hidden")}>
      <div className="rounded-md border border-white/10 bg-[#060b1c]/85 p-1.5 shadow-lg backdrop-blur-sm">
        <PitchMap info={info} />
        <div className="mt-1 flex items-baseline justify-between gap-2 text-white">
          <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: ZONE_TONE[info.zone] }}>
            {info.zone}
          </span>
          <span className="text-[11px] font-black tabular-nums">
            {info.speedKmh.toFixed(1)}
            <span className="ml-0.5 text-[8px] font-semibold text-white/60">km/h</span>
          </span>
        </div>
      </div>
      {shot?.struck && shot.type !== "leave" && (
        <div className="vc-tracker rounded-md border border-white/10 bg-[#060b1c]/85 p-1.5 shadow-lg backdrop-blur-sm">
          <WagonWheel shot={shot} />
        </div>
      )}
    </div>
  );
}

/** Half a pitch from the batter's stumps (top) toward the bowler, 10 m, with the length bands. */
function PitchMap({ info }) {
  const W = 46;
  const H = 72;
  const M = 10; // metres shown
  const halfWidth = 1.6; // metres either side of middle stump
  const y = (dist) => (dist / M) * H;
  const x = (lx) => W / 2 + (lx / halfWidth) * (W / 2);
  // Distance of the bounce from the batter's stumps (the stage's z: batter's stumps at -10.06).
  const dist = 10.06 + info.pitch.z;
  const bands = [
    ["Yorker", 0, 3.26],
    ["Full", 3.26, 4.86],
    ["Good", 4.86, 6.66],
    ["Short", 6.66, M],
  ];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block sm:h-[96px] sm:w-[61px]" aria-label={`Pitched ${info.zone.toLowerCase()}`}>
      <rect x="0" y="0" width={W} height={H} rx="3" fill="#b99a64" />
      {bands.map(([z, a, b]) => (
        <rect key={z} x="0" y={y(a)} width={W} height={y(b) - y(a)} fill={ZONE_TONE[z]} opacity="0.16" />
      ))}
      {/* Crease and stumps at the top */}
      <line x1="0" x2={W} y1={y(1.22)} y2={y(1.22)} stroke="#fff" strokeWidth="0.8" opacity="0.8" />
      {[-0.114, 0, 0.114].map((s) => (
        <rect key={s} x={x(s) - 0.8} y="0.5" width="1.6" height="4" fill="#fff" />
      ))}
      <circle cx={x(info.pitch.x)} cy={y(dist)} r="4.2" fill={ZONE_TONE[info.zone]} opacity="0.35" className="vc-ping" />
      <circle cx={x(info.pitch.x)} cy={y(dist)} r="2.6" fill="#fff" stroke="#111" strokeWidth="0.6" />
    </svg>
  );
}

/** Where the shot went: a ray from the batter, to the rope for a four, over it for a six. */
function WagonWheel({ shot }) {
  const S = 58;
  const c = S / 2;
  const r = S / 2 - 3;
  const reach = shot.runs >= 4 ? r : shot.type === "block" ? r * 0.25 : r * (0.45 + Math.min(shot.runs, 3) * 0.12);
  // Bowler toward the top, off side on the right (as from behind the batter).
  const ex = c - Math.sin(shot.dir) * reach;
  const ey = c - Math.cos(shot.dir) * reach;
  const tone = shot.runs === 6 ? "#fbbf24" : shot.runs === 4 ? "#22d3ee" : shot.runs > 0 ? "#f8fafc" : "#94a3b8";
  return (
    <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} className="block sm:h-[72px] sm:w-[72px]" aria-label="Wagon wheel">
      <circle cx={c} cy={c} r={r} fill="#14532d" stroke="#fff" strokeOpacity="0.5" strokeWidth="0.8" />
      <circle cx={c} cy={c} r={r * 0.45} fill="none" stroke="#fff" strokeOpacity="0.25" strokeDasharray="2 2" strokeWidth="0.6" />
      <rect x={c - 1.5} y={c - 9} width="3" height="18" fill="#c8a873" />
      <text x="4" y={S - 3} fontSize="6" fill="#fff" opacity="0.6">
        LEG
      </text>
      <text x={S - 15} y={S - 3} fontSize="6" fill="#fff" opacity="0.6">
        OFF
      </text>
      {shot.runs === 6 ? (
        <line x1={c} y1={c + 6} x2={ex} y2={ey} stroke={tone} strokeWidth="2" strokeLinecap="round" pathLength="1" strokeDasharray="0.07 0.05" />
      ) : (
        <line x1={c} y1={c + 6} x2={ex} y2={ey} stroke={tone} strokeWidth="2" strokeLinecap="round" pathLength="1" strokeDasharray="1 1" className="vc-ray" />
      )}
      <circle cx={ex} cy={ey} r="2.2" fill={tone} />
    </svg>
  );
}

/** FOUR, SIX, WICKET…: a slanted band that sweeps in, holds, and wipes out. */
export function CallWipe({ call }) {
  if (!call) return null;
  const band = call.tone === "wicket" ? "from-rose-700 via-rose-500 to-rose-700" : call.tone === "six" ? "from-amber-600 via-amber-400 to-amber-600" : call.tone === "four" ? "from-cyan-700 via-sky-500 to-cyan-700" : "from-slate-700 via-slate-500 to-slate-700";
  return (
    <div key={call.key} className="pointer-events-none absolute inset-x-0 top-[28%] flex flex-col items-center">
      <div className={cn("vc-wipe relative flex items-center justify-center bg-gradient-to-r px-10 py-1 sm:px-16 sm:py-2", band)}>
        <span className="vc-wipe-text text-4xl font-black italic tracking-tight text-white sm:text-6xl">{call.text}</span>
      </div>
      {call.sub && <span className="vc-wipe-sub mt-1.5 rounded bg-black/70 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.3em] text-white sm:text-xs">{call.sub}</span>}
    </div>
  );
}

function runRate(inn) {
  const [o, b] = inn.overs.split(".").map(Number);
  const balls = o * 6 + (b || 0);
  return balls ? ((inn.runs * 6) / balls).toFixed(2) : "0.00";
}
