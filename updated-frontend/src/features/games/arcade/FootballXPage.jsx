import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, CoinBurst, GamePage, Logo, fx } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useHold } from "@/features/games/art/use-hold";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";
import { brandWord } from "@/config/brand";

// The players to choose from (all the same odds).
const KITS = [
  { name: "Rossi", shirt: "#dc2626", shirt2: "#fff", shorts: "#fff", socks: "#dc2626", skin: "#e0a97a", hair: "#2b1a10", number: 10 },
  { name: "Silva", shirt: "#facc15", shirt2: "#16a34a", shorts: "#1d4ed8", socks: "#fff", skin: "#8d5a3b", hair: "#111", number: 7 },
  { name: "Kane", shirt: "#1d4ed8", shirt2: "#93c5fd", shorts: "#0f172a", socks: "#1d4ed8", skin: "#f1c7a0", hair: "#c58b3a", number: 9 },
];

function Ball({ className, style }) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id="fx-ball" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.7" stopColor="#e5e7eb" />
          <stop offset="1" stopColor="#9ca3af" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill="url(#fx-ball)" stroke="#111" strokeWidth="1" />
      <path d="M20 11 L27 16 L24.5 24 L15.5 24 L13 16 Z" fill="#111" />
      <path d="M20 11 L20 3 M27 16 L35 13 M24.5 24 L30 31 M15.5 24 L10 31 M13 16 L5 13" stroke="#111" strokeWidth="1.4" />
    </svg>
  );
}

// The footballer. While juggling, one cycle (`speed` x 3 seconds) is a
// kick, a knee and a header; the ball's keyframes meet each touch.
function Player({ kit, pose, speed }) {
  const cycle = `${speed * 3}s`;
  const juggling = pose === "juggle";
  return (
    <svg viewBox="0 0 200 300" className="h-full w-auto overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="fx-shirt" x1="0" x2="1">
          <stop offset="0" stopColor={kit.shirt} />
          <stop offset="0.55" stopColor={kit.shirt} />
          <stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
        <linearGradient id="fx-skin" x1="0" x2="1">
          <stop offset="0" stopColor={kit.skin} />
          <stop offset="1" stopColor="#000" stopOpacity=".18" />
        </linearGradient>
        <linearGradient id="fx-boot" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#334155" />
          <stop offset="1" stopColor="#020617" />
        </linearGradient>
      </defs>
      {/* Standing leg */}
      <g>
        <rect x="80" y="182" width="17" height="66" rx="7" fill={kit.skin} />
        <rect x="80" y="182" width="17" height="66" rx="7" fill="url(#fx-skin)" />
        <rect x="79" y="226" width="19" height="40" rx="6" fill={kit.socks} />
        <rect x="79" y="230" width="19" height="4" fill="#fff" opacity=".6" />
        <path d="M74 262 h30 a8 8 0 0 1 8 8 v5 h-40 z" fill="url(#fx-boot)" />
        <path d="M78 275 h2 M86 275 h2 M96 275 h2" stroke="#e2e8f0" strokeWidth="2" />
      </g>
      {/* Kicking leg: kicks at the start of each cycle, lifts the knee a third in */}
      <g style={{ transformOrigin: "112px 182px", transform: pose === "cheer" ? "rotate(-10deg)" : undefined, animation: juggling ? `fx-leg ${cycle} ease-in-out infinite` : undefined }}>
        <rect x="104" y="182" width="17" height="66" rx="7" fill={kit.skin} />
        <rect x="104" y="182" width="17" height="66" rx="7" fill="url(#fx-skin)" />
        <rect x="103" y="226" width="19" height="40" rx="6" fill={kit.socks} />
        <rect x="103" y="230" width="19" height="4" fill="#fff" opacity=".6" />
        <path d="M100 262 h32 a8 8 0 0 1 8 8 v5 h-42 z" fill="url(#fx-boot)" />
        <path d="M104 275 h2 M114 275 h2 M126 275 h2" stroke="#e2e8f0" strokeWidth="2" />
      </g>
      {/* Shorts */}
      <path d="M72 166 h56 l5 36 h-30 l-3 -11 l-3 11 h-30 z" fill={kit.shorts} stroke="#0003" />
      <path d="M76 170 v26" stroke={kit.shirt} strokeWidth="3" opacity=".7" />
      {/* Arms (out for balance; up to cheer) */}
      <g style={{ transformOrigin: "70px 100px", transform: pose === "cheer" ? "rotate(150deg)" : pose === "fall" ? "rotate(60deg)" : "rotate(30deg)", transition: "transform .3s" }}>
        <rect x="60" y="96" width="16" height="30" rx="7" fill={kit.shirt} />
        <rect x="61" y="122" width="14" height="32" rx="7" fill={kit.skin} />
        <circle cx="68" cy="158" r="7.5" fill={kit.skin} />
      </g>
      <g style={{ transformOrigin: "130px 100px", transform: pose === "cheer" ? "rotate(-150deg)" : pose === "fall" ? "rotate(-70deg)" : "rotate(-30deg)", transition: "transform .3s" }}>
        <rect x="124" y="96" width="16" height="30" rx="7" fill={kit.shirt} />
        <rect x="125" y="122" width="14" height="32" rx="7" fill={kit.skin} />
        <circle cx="132" cy="158" r="7.5" fill={kit.skin} />
      </g>
      {/* Shirt with collar, stripe and number */}
      <path d="M70 96 Q100 82 130 96 L133 172 L67 172 Z" fill="url(#fx-shirt)" stroke="#0003" />
      <path d="M90 89 L100 101 L110 89" fill="none" stroke={kit.shirt2} strokeWidth="4" strokeLinejoin="round" />
      <rect x="69" y="104" width="63" height="5" fill={kit.shirt2} opacity=".85" />
      <text x="101" y="150" textAnchor="middle" fill={kit.shirt2} style={{ font: "900 30px Outfit, sans-serif" }}>
        {kit.number}
      </text>
      {/* Head nods into the header two thirds into the cycle */}
      <g style={{ transformOrigin: "100px 80px", animation: juggling ? `fx-head ${cycle} ease-in-out infinite` : undefined }}>
        <rect x="93" y="76" width="14" height="14" fill={kit.skin} />
        <circle cx="100" cy="58" r="22" fill={kit.skin} />
        <circle cx="100" cy="58" r="22" fill="url(#fx-skin)" />
        <path d="M77 56 C76 34 92 28 103 29 C118 30 126 41 123 54 C116 45 100 43 87 51 C83 53 80 55 77 56 Z" fill={kit.hair} />
        <ellipse cx="78" cy="61" rx="3" ry="5" fill={kit.skin} />
        <circle cx="93" cy="60" r="2.6" fill="#111" />
        <circle cx="108" cy="60" r="2.6" fill="#111" />
        <circle cx="94" cy="59" r=".9" fill="#fff" />
        <circle cx="109" cy="59" r=".9" fill="#fff" />
        <path d="M89 53 l7 -1 M104 52 l7 1" stroke={kit.hair} strokeWidth="2" strokeLinecap="round" />
        <path d={pose === "fall" ? "M93 73 q7 -5 14 0" : pose === "cheer" ? "M92 68 q8 10 16 0 z" : "M93 69 q7 6 14 0"} stroke="#7c2d12" strokeWidth="2.4" fill={pose === "cheer" ? "#7c2d12" : "none"} strokeLinecap="round" />
      </g>
    </svg>
  );
}

// Football X: press and hold while the footballer juggles; let go before
// he loses the ball. One press places the bet. Up to x100.
export default function FootballXPage() {
  const game = useArcade("footballx");
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(10);
  const [kitIndex, setKitIndex] = useState(0);
  const [history, setHistory] = useState([]);
  const [burst, setBurst] = useState(0);
  const hold = useHold(game, {
    onEnd: (data) => {
      const won = data.status === "collected" && data.payout > 0;
      if (won) {
        sfx.win();
        setBurst((b) => b + 1);
      } else sfx.crash();
      setHistory((h) => [{ m: won ? data.multiplier : data.crash, won }, ...h].slice(0, 16));
      setTimeout(() => hold.reset(), 1900);
    },
  });
  const kit = KITS[kitIndex];
  const m = hold.multiplier;
  // Juggling speeds up in steps (a steady rhythm between them, no jumps).
  const speed = m < 1.5 ? 0.72 : m < 3 ? 0.58 : m < 6 ? 0.47 : m < 15 ? 0.38 : 0.3;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const pose = hold.phase === "lost" ? "fall" : hold.phase === "won" ? "cheer" : hold.phase === "live" || hold.phase === "collecting" ? "juggle" : "idle";

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  // A touch (kick, knee or header) every `speed` seconds while juggling.
  const [touches, setTouches] = useState(0);
  useEffect(() => {
    if (hold.phase !== "live") return undefined;
    let timer;
    const touch = () => {
      sfx.kick();
      setTouches((n) => n + 1);
      timer = setTimeout(touch, speedRef.current * 1000);
    };
    timer = setTimeout(touch, speedRef.current * 1000);
    return () => clearTimeout(timer);
  }, [hold.phase]);
  useEffect(() => {
    if (hold.phase === "starting") setTouches(0);
    if (hold.phase === "lost") sfx.crowd?.(0.35);
  }, [hold.phase]);

  const down = (e) => {
    e.preventDefault();
    if (hold.phase === "idle") hold.press(amount);
  };
  const up = () => hold.release();

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border-2 border-emerald-400/40 bg-[#06122a] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      <style>{`
        @keyframes fx-leg { 0%, 100% { transform: rotate(-36deg) } 10% { transform: rotate(0) } 28% { transform: rotate(0) } 33% { transform: rotate(-62deg) translateY(-6px) } 42% { transform: rotate(0) } }
        @keyframes fx-head { 0%, 58% { transform: rotate(0) } 66% { transform: rotate(-12deg) translateY(4px) } 74%, 100% { transform: rotate(0) } }
        @keyframes fx-juggle {
          0% { transform: translate(0, 0) rotate(0deg); animation-timing-function: cubic-bezier(.2,.7,.4,1) }
          16% { transform: translate(-30%, -280%) rotate(240deg); animation-timing-function: cubic-bezier(.6,0,.8,.3) }
          33% { transform: translate(-60%, -170%) rotate(420deg); animation-timing-function: cubic-bezier(.2,.7,.4,1) }
          49% { transform: translate(-70%, -520%) rotate(640deg); animation-timing-function: cubic-bezier(.6,0,.8,.3) }
          66% { transform: translate(-95%, -470%) rotate(820deg); animation-timing-function: cubic-bezier(.2,.7,.4,1) }
          82% { transform: translate(-40%, -560%) rotate(1000deg); animation-timing-function: cubic-bezier(.6,0,.8,.3) }
          100% { transform: translate(0, 0) rotate(1080deg) }
        }
        @keyframes fx-shadow { 0%, 100% { transform: translateX(-50%) scale(1); opacity: .45 } 16%, 49%, 82% { transform: translateX(-50%) scale(.45); opacity: .18 } 33%, 66% { transform: translateX(-50%) scale(.7); opacity: .3 } }
        @keyframes fx-roll { to { transform: translate(380%, 30%) rotate(900deg) } }
        @keyframes fx-fall { 0% { transform: translateX(-50%) rotate(0) } 40% { transform: translateX(-50%) rotate(12deg) } 100% { transform: translateX(-50%) rotate(-82deg) translate(-8%, 18%) } }
        @keyframes fx-flash { 0%, 92%, 100% { opacity: 0 } 94% { opacity: 1 } }
        @keyframes fx-beam { 0%, 100% { transform: rotate(-8deg) } 50% { transform: rotate(8deg) } }
      `}</style>
      <div className="relative w-full overflow-hidden" style={{ aspectRatio: "16 / 9", maxHeight: "calc(100dvh - 330px)", minHeight: 240 }}>
        {/* Night sky, stands and floodlights. */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#020617_0%,#0b1f4d_40%,#13306b_52%)]" />
        <div
          className="absolute inset-x-0 top-[14%] h-[32%] bg-[#0d1a3a]"
          style={{
            backgroundImage:
              "radial-gradient(circle, #f87171 0 1.6px, transparent 2px), radial-gradient(circle, #fbbf24 0 1.6px, transparent 2px), radial-gradient(circle, #60a5fa 0 1.6px, transparent 2px), radial-gradient(circle, #e5e7eb 0 1.6px, transparent 2px)",
            backgroundSize: "11px 9px, 13px 10px, 9px 11px, 15px 8px",
            backgroundPosition: "0 0, 4px 3px, 7px 5px, 2px 6px",
            opacity: 0.8,
          }}
        />
        {[12, 88].map((x) => (
          <div key={x} className="absolute top-[3%]" style={{ left: `${x}%` }}>
            <div className="size-16 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,255,240,.95)_0%,rgba(255,255,220,.35)_30%,transparent_70%)] ga-glow" />
          </div>
        ))}
        {/* Floodlight beams sweeping the pitch */}
        {[12, 88].map((x, i) => (
          <div
            key={`b${x}`}
            className="pointer-events-none absolute top-[6%] h-[80%] w-[26%] origin-top bg-[linear-gradient(180deg,rgba(255,255,230,.28),rgba(255,255,230,0))] [clip-path:polygon(45%_0,55%_0,100%_100%,0_100%)]"
            style={{ left: `${x}%`, translate: "-50% 0", animation: `fx-beam ${7 + i * 2}s ease-in-out infinite` }}
          />
        ))}
        {/* Camera flashes in the crowd, more of them as the run goes on */}
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={`f${i}`}
            className="absolute size-1.5 rounded-full bg-white shadow-[0_0_8px_4px_rgba(255,255,255,.8)]"
            style={{ left: `${(i * 53) % 100}%`, top: `${15 + ((i * 29) % 28)}%`, opacity: 0, animation: hold.phase === "live" && i < 6 + m * 2 ? `fx-flash ${1.2 + (i % 5) * 0.4}s linear ${(i % 7) * 0.3}s infinite` : undefined }}
          />
        ))}
        {/* LED boards */}
        <div className="absolute inset-x-0 top-[46%] flex h-[6%] items-center overflow-hidden bg-[#0a0a0a]">
          <div className="flex w-[200%] animate-[ga-drift_14s_linear_infinite] gap-10 whitespace-nowrap font-['Orbitron'] text-[clamp(9px,1.6vw,14px)] font-black tracking-[0.3em] text-emerald-300 [text-shadow:0_0_8px_#34d399]">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i}>{brandWord()} ★ FOOTBALL X ★</span>
            ))}
          </div>
        </div>
        {/* Pitch with mown stripes in perspective. */}
        <div className="absolute inset-x-0 bottom-0 top-[52%] bg-[repeating-linear-gradient(90deg,#15803d_0_8%,#16a34a_8%_16%)] [transform:perspective(400px)_rotateX(28deg)] [transform-origin:top]" />
        <div className="absolute inset-x-0 bottom-0 top-[52%] bg-[linear-gradient(180deg,rgba(0,0,0,.35),transparent_40%)]" />
        {/* The goal behind, and the centre circle */}
        <svg viewBox="0 0 200 60" className="absolute left-1/2 top-[50%] w-[44%] -translate-x-1/2" aria-hidden="true">
          <rect x="20" y="6" width="160" height="44" fill="none" stroke="#f8fafc" strokeWidth="3" />
          <g stroke="#e2e8f0" strokeOpacity=".35" strokeWidth=".8">
            {Array.from({ length: 16 }, (_, i) => (
              <path key={i} d={`M${30 + i * 10} 6 V50`} />
            ))}
            {Array.from({ length: 4 }, (_, i) => (
              <path key={`h${i}`} d={`M20 ${14 + i * 10} H180`} />
            ))}
          </g>
        </svg>
        <div className="absolute bottom-[-30%] left-1/2 h-[60%] w-[70%] -translate-x-1/2 rounded-[50%] border-2 border-white/30" />

        <div className="absolute left-3 top-3">
          <Logo font="orbitron" finish="silver" className="text-[clamp(20px,4vw,32px)] italic [filter:drop-shadow(0_0_10px_rgba(52,211,153,.8))]">
            Football X
          </Logo>
        </div>
        <div className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-bold text-emerald-100">
          Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
        </div>

        {/* The player and the ball. */}
        <div className="absolute bottom-[6%] left-1/2 h-[58%]" style={pose === "fall" ? { animation: "fx-fall .6s ease-in forwards", transformOrigin: "50% 95%" } : { transform: "translateX(-50%)" }}>
          <Player kit={kit} pose={pose} speed={speed} />
        </div>
        {/* The ball's shadow on the grass */}
        <div
          className="absolute bottom-[5%] left-[54%] h-[2.2%] w-[6%] min-w-[24px] -translate-x-1/2 rounded-[50%] bg-black/45 blur-[1px]"
          style={pose === "juggle" ? { animation: `fx-shadow ${speed * 3}s linear infinite` } : pose === "fall" || pose === "cheer" ? { opacity: 0, transition: "opacity .3s" } : undefined}
        />
        <div
          className="absolute bottom-[9%] left-[55%] z-20 w-[6%] min-w-[24px]"
          style={
            pose === "juggle"
              ? { animation: `fx-juggle ${speed * 3}s linear infinite` }
              : pose === "fall"
                ? { animation: "fx-roll 1.1s cubic-bezier(.2,.6,.3,1) forwards" }
                : pose === "cheer"
                  ? { transform: "translate(-120%, -560%)", transition: "transform .5s cubic-bezier(.2,.8,.3,1.2)" }
                  : undefined
          }
        >
          <Ball className="w-full drop-shadow-[0_6px_6px_rgba(0,0,0,.5)]" />
        </div>
        {(hold.phase === "live" || hold.phase === "collecting") && (
          <span className="absolute bottom-[3%] right-3 rounded-full bg-black/55 px-3 py-1 font-['Orbitron'] text-[11px] font-black text-emerald-300">Keepy-uppies {touches}</span>
        )}

        <div className="pointer-events-none absolute inset-x-0 top-[17%] flex flex-col items-center">
          <p
            className="font-['Orbitron'] text-[clamp(40px,9vw,92px)] font-black italic leading-none tabular-nums"
            style={{ color: hold.phase === "lost" ? "#fb7185" : hold.phase === "won" ? "#4ade80" : "#fff", textShadow: "0 0 26px rgba(0,0,0,.6), 0 4px 0 rgba(0,0,0,.4)" }}
          >
            {fx(m)}
          </p>
          {hold.phase === "lost" && <p className="ga-pop-in mt-1 rounded-full bg-rose-600 px-4 py-1 text-xs font-black uppercase tracking-[0.3em] text-white">Lost the ball</p>}
          {hold.phase === "won" && <p className="ga-pop-in mt-1 rounded-full bg-emerald-500 px-4 py-1 text-sm font-black text-emerald-950">You win {formatINR(hold.run?.payout)}</p>}
          
        </div>
        <CoinBurst fire={burst} />
      </div>

      <div className="flex gap-1 overflow-hidden bg-black/50 px-3 py-1.5">
        {history.map((h, i) => (
          <span key={i} className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums", h.won ? "bg-emerald-400 text-emerald-950" : "bg-rose-500/80 text-white")}>
            {fx(h.m)}
          </span>
        ))}
        {history.length === 0 && <span className="text-[11px] text-white/60">Press & hold Play · let go to take the win · up to x100</span>}
      </div>
      <div className="grid grid-cols-1 items-center gap-3 bg-gradient-to-b from-[#0b1f4d] to-[#06122a] p-3 sm:p-4 md:grid-cols-[auto_1fr_auto]">
        <div className="flex justify-center gap-1.5">
          {KITS.map((k, i) => (
            <button
              key={k.name}
              type="button"
              disabled={hold.phase !== "idle"}
              onClick={() => setKitIndex(i)}
              aria-pressed={kitIndex === i}
              className={cn("flex h-12 w-11 flex-col items-center justify-center rounded-xl border-2 text-[10px] font-bold text-white", kitIndex === i ? "border-emerald-300 bg-white/15" : "border-white/10 bg-white/5")}
            >
              <span className="flex size-6 items-center justify-center rounded-md text-[11px] font-black" style={{ background: k.shirt, color: k.shirt2 }}>
                {k.number}
              </span>
              {k.name}
            </button>
          ))}
        </div>
        <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={hold.phase !== "idle"} label="Bet" />
        <button
          type="button"
          onPointerDown={down}
          onPointerUp={up}
          onPointerLeave={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
          disabled={!game.config?.enabled || hold.phase === "won" || hold.phase === "lost"}
          className={cn("ga-btn-3d relative mx-auto flex h-14 w-full touch-none select-none items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-lime-300 via-green-500 to-green-700 px-6 font-['Orbitron'] text-base font-black uppercase text-white md:w-52", hold.holding && "brightness-110")}
        >
          {hold.phase === "live" && <span className="absolute inset-0 rounded-2xl border-4 border-white/70" style={{ animation: "ga-pulse-ring 0.9s ease-out infinite" }} />}
          {hold.phase === "live" ? `Let go · ${formatINR(amount * m)}` : "Hold to play"}
        </button>
      </div>
    </section>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <p>
          Pick your player and bet, then press and hold Play: the bet is placed and the footballer starts juggling while the multiplier climbs. Let go before he
          loses the ball to win your bet times the multiplier. At x100 the win is paid at once. Every player has the same odds.
        </p>
      }
      describe={(row) => (row.status === "collected" ? `Let go at ${fx(row.multiplier)}` : `Lost the ball at ${fx(row.result?.crash ?? 1)}`)}
    />
  );
}
