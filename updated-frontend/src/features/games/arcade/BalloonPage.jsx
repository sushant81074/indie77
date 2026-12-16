import { useEffect, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, CoinBurst, GamePage, Logo, fx } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { useHold } from "@/features/games/art/use-hold";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const COLOURS = [
  ["#ff8a00", "#ffd166", "#c2410c"],
  ["#ff2d75", "#ff9ec3", "#9d174d"],
  ["#2f9bff", "#a7d8ff", "#1e40af"],
  ["#22c55e", "#bbf7d0", "#166534"],
];

function Cloud({ className, style }) {
  return (
    <svg viewBox="0 0 200 80" className={className} style={style} aria-hidden="true">
      <path d="M30 70 C5 70 5 40 30 42 C30 18 70 12 80 34 C92 6 140 8 142 38 C170 30 195 50 175 70 Z" fill="#fff" />
      <path d="M30 70 C14 70 10 56 24 52 C40 60 160 60 176 58 C186 64 180 70 175 70 Z" fill="#dbeafe" opacity=".8" />
    </svg>
  );
}

// The balloon: glossy latex that stretches thinner (paler, shinier, with
// strain marks and a growing tremble) as it inflates, on a curly string.
function BalloonArt({ colour, m, phase, label }) {
  const [base, light, dark] = colour;
  const popped = phase === "lost";
  const flying = phase === "won";
  const live = phase === "live";
  const scale = Math.min(1.7, 0.62 + 0.32 * Math.log(m + 0.6));
  const strain = Math.min(1, Math.log(m) / Math.log(40));
  const tremble = live ? 0.4 + strain * 3.2 : 0;
  return (
    <div
      className={cn("absolute left-1/2 top-[4%] origin-bottom", flying ? "transition-transform duration-[1800ms] ease-in" : "transition-transform duration-150 ease-out")}
      style={{ transform: `translateX(-50%) translateY(${flying ? "-160%" : "0"}) rotate(${flying ? -8 : 0}deg) scale(${scale})`, height: "54%", aspectRatio: "0.78" }}
    >
      {!popped && (
        <div className="h-full w-full" style={{ animation: live ? `bl-tremble ${Math.max(0.06, 0.5 - strain * 0.42)}s linear infinite` : flying ? "ga-float 1.4s ease-in-out infinite" : "ga-float 3s ease-in-out infinite", "--t": `${tremble}px` }}>
          <svg viewBox="0 0 164 250" className="h-full w-full overflow-visible drop-shadow-[0_22px_24px_rgba(0,0,0,.22)]" aria-hidden="true">
            <defs>
              <radialGradient id="bl-body" cx="0.34" cy="0.28" r="0.85">
                <stop offset="0" stopColor={light} />
                <stop offset={0.42 - strain * 0.1} stopColor={base} />
                <stop offset="1" stopColor={dark} />
              </radialGradient>
              <radialGradient id="bl-rim" cx="0.5" cy="0.5" r="0.5">
                <stop offset="0.82" stopColor="#000" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity=".28" />
              </radialGradient>
            </defs>
            {/* Curly string down to the pump */}
            <path d={`M82 186 C ${70 + Math.sin(m * 3) * 6} 200, ${96 - Math.sin(m * 3) * 6} 214, 82 228 S 70 246, 82 252`} stroke="#334155" strokeWidth="1.6" fill="none" opacity={flying ? 1 : 0.8} />
            <path d="M82 4 C132 4 160 42 160 88 C160 136 120 172 90 182 L74 182 C44 172 4 136 4 88 C4 42 32 4 82 4 Z" fill="url(#bl-body)" />
            <path d="M82 4 C132 4 160 42 160 88 C160 136 120 172 90 182 L74 182 C44 172 4 136 4 88 C4 42 32 4 82 4 Z" fill="url(#bl-rim)" />
            {/* Shine: a big window highlight and a small glint */}
            <ellipse cx="50" cy="52" rx={18 + strain * 4} ry={30 + strain * 6} fill="#fff" opacity={0.42 + strain * 0.25} transform="rotate(-26 50 52)" />
            <ellipse cx="40" cy="98" rx="5" ry="9" fill="#fff" opacity=".35" />
            <circle cx="122" cy="44" r="4" fill="#fff" opacity=".5" />
            {/* Strain lines near the knot once it is big */}
            {strain > 0.35 && (
              <g stroke="#fff" strokeOpacity={(strain - 0.35) * 0.9} strokeWidth="1.2" fill="none">
                <path d="M70 172 Q66 150 70 128" />
                <path d="M94 172 Q98 150 94 128" />
                <path d="M82 176 L82 140" />
              </g>
            )}
            <path d="M73 182 L91 182 L86 192 L78 192 Z" fill={dark} />
            <text x="82" y="100" textAnchor="middle" fill="#fff" style={{ font: "400 27px 'Lilita One', sans-serif", paintOrder: "stroke", stroke: "rgba(0,0,0,.3)", strokeWidth: 3 }}>
              {label}
            </text>
          </svg>
        </div>
      )}
      {popped && (
        <>
          <span className="absolute left-1/2 top-[38%] size-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-[6px] border-white/90" style={{ animation: "bl-ring .55s ease-out both" }} />
          {Array.from({ length: 22 }, (_, i) => {
            const a = (i / 22) * Math.PI * 2 + (i % 2) * 0.2;
            const d = 90 + (i % 4) * 34;
            return (
              <span
                key={i}
                className="absolute left-1/2 top-[38%] block"
                style={{
                  width: 10 + (i % 3) * 6,
                  height: 6 + (i % 2) * 5,
                  borderRadius: "40% 60% 50% 30%",
                  background: i % 3 ? base : dark,
                  "--x": `${Math.cos(a) * d}px`,
                  "--y": `${Math.sin(a) * d}px`,
                  "--r": `${(i % 5) * 140 - 280}deg`,
                  animation: `bl-shred .9s cubic-bezier(.15,.7,.35,1) ${(i % 4) * 0.012}s both`,
                }}
              />
            );
          })}
          <p className="ga-pop-in absolute left-1/2 top-[30%] -translate-x-1/2 font-['Lilita_One'] text-[clamp(44px,10vw,92px)] text-white [paint-order:stroke] [-webkit-text-stroke:5px_#be123c] [filter:drop-shadow(0_6px_0_rgba(0,0,0,.25))]">POP!</p>
        </>
      )}
    </div>
  );
}

function Pump({ pumping, strain }) {
  const needle = -120 + Math.min(1, strain) * 240;
  return (
    <svg viewBox="0 0 140 170" className="absolute bottom-[3%] left-1/2 h-[30%] -translate-x-1/2 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="pump-body" x1="0" x2="1">
          <stop offset="0" stopColor="#7f1d1d" />
          <stop offset="0.4" stopColor="#ef4444" />
          <stop offset="0.6" stopColor="#f87171" />
          <stop offset="1" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id="pump-brass" x1="0" x2="1">
          <stop offset="0" stopColor="#92400e" />
          <stop offset="0.5" stopColor="#fde68a" />
          <stop offset="1" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id="pump-metal" x1="0" x2="1">
          <stop offset="0" stopColor="#64748b" />
          <stop offset="0.5" stopColor="#f1f5f9" />
          <stop offset="1" stopColor="#475569" />
        </linearGradient>
      </defs>
      <ellipse cx="70" cy="164" rx="58" ry="7" fill="#000" opacity=".2" />
      <g className={pumping ? "animate-[bl-pump_.42s_ease-in-out_infinite]" : ""}>
        <rect x="66" y="6" width="8" height="56" fill="url(#pump-metal)" />
        <rect x="34" y="0" width="72" height="14" rx="7" fill="#1f2937" />
        <rect x="38" y="2" width="64" height="4" rx="2" fill="#fff" opacity=".15" />
      </g>
      <rect x="42" y="54" width="56" height="96" rx="12" fill="url(#pump-body)" />
      <rect x="49" y="60" width="9" height="84" rx="4.5" fill="#fff" opacity=".22" />
      {[70, 110].map((y) => (
        <rect key={y} x="40" y={y} width="60" height="6" rx="3" fill="url(#pump-brass)" />
      ))}
      {/* Pressure gauge */}
      <circle cx="112" cy="96" r="20" fill="#f8fafc" stroke="url(#pump-brass)" strokeWidth="5" />
      <path d="M97 104 A16 16 0 1 1 127 104" stroke="#e5e7eb" strokeWidth="3" fill="none" />
      <path d="M118 88 A16 16 0 0 1 127 104" stroke="#ef4444" strokeWidth="3" fill="none" />
      <g transform={`rotate(${needle} 112 96)`} style={{ transition: "transform .15s linear" }}>
        <path d="M112 96 L112 80" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <circle cx="112" cy="96" r="2.5" fill="#0f172a" />
      <rect x="26" y="146" width="88" height="18" rx="7" fill="#1f2937" />
    </svg>
  );
}

// Balloon: press and hold to pump the balloon; let go before it pops to
// win what it shows. One press places the bet.
export default function BalloonPage() {
  const game = useArcade("balloonx");
  const { data: profile } = useBalancePolling();
  const [amount, setAmount] = useState(20);
  const [colour, setColour] = useState(0);
  const [history, setHistory] = useState([]);
  const [burst, setBurst] = useState(0);
  const hold = useHold(game, {
    onEnd: (data) => {
      const won = data.status === "collected" && data.payout > 0;
      if (won) {
        sfx.win();
        setBurst((b) => b + 1);
      } else sfx.pop();
      setHistory((h) => [{ m: won ? data.multiplier : data.crash, won }, ...h].slice(0, 16));
      setTimeout(() => {
        hold.reset();
        setColour((c) => (c + 1) % COLOURS.length);
      }, 1800);
    },
  });

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);

  // A pump sound every so often while held.
  useEffect(() => {
    if (hold.phase !== "live") return undefined;
    const t = setInterval(() => sfx.pump(), 450);
    return () => clearInterval(t);
  }, [hold.phase]);

  const m = hold.multiplier;
  const value = amount * m;
  const down = (e) => {
    e.preventDefault();
    if (hold.phase === "idle") hold.press(amount);
  };
  const up = () => hold.release();

  useEffect(() => {
    const kd = (e) => {
      if (e.code === "Space" && !e.repeat && hold.phase === "idle" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        hold.press(amount);
      }
    };
    const ku = (e) => e.code === "Space" && hold.release();
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [hold, amount]);

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border-4 border-white/80 bg-sky-300 shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)]">
      <style>{`
        @keyframes bl-shred { 0% { opacity: 1; transform: translate(-50%,-50%) scale(.6) } 70% { opacity: 1 } 100% { opacity: 0; transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + 60px)) rotate(var(--r)) scale(1) } }
        @keyframes bl-ring { 0% { opacity: 1; transform: translate(-50%,-50%) scale(.3) } 100% { opacity: 0; transform: translate(-50%,-50%) scale(1.9) } }
        @keyframes bl-pump { 50% { transform: translateY(36px) } }
        @keyframes bl-tremble { 0%,100% { transform: translate(0,0) } 25% { transform: translate(var(--t), calc(var(--t) * -.5)) } 50% { transform: translate(calc(var(--t) * -1), 0) } 75% { transform: translate(calc(var(--t) * .5), var(--t)) } }
        @keyframes bl-puff { 0% { opacity: .9; transform: translate(-50%, 0) scale(.4) } 100% { opacity: 0; transform: translate(-50%, -70px) scale(1.4) } }
        @keyframes bl-shake { 0%,100% { transform: translate(0,0) } 20% { transform: translate(-6px,4px) } 40% { transform: translate(6px,-4px) } 60% { transform: translate(-4px,-3px) } 80% { transform: translate(3px,3px) } }
        @keyframes bl-bird { from { transform: translateX(110%) } to { transform: translateX(-110%) } }
        @keyframes bl-flap { 0%,100% { d: path("M0 6 Q6 0 12 6 Q18 0 24 6") } 50% { d: path("M0 2 Q6 8 12 6 Q18 8 24 2") } }
      `}</style>
      {/* The sky. */}
      <div
        className="relative w-full overflow-hidden bg-[linear-gradient(180deg,#1d9bf0_0%,#62c3ff_45%,#c7ecff_80%,#eaf8ff_100%)]"
        style={{ aspectRatio: "16 / 10", maxHeight: "calc(100dvh - 330px)", minHeight: 280, animation: hold.phase === "lost" ? "bl-shake .45s ease-out" : undefined }}
      >
        {/* Sun with slowly turning rays */}
        <div className="absolute right-[6%] top-[3%] size-[22%] ga-rays rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,rgba(255,244,190,.5)_8deg,transparent_16deg,transparent_30deg,rgba(255,244,190,.5)_38deg,transparent_46deg,transparent_60deg,rgba(255,244,190,.5)_68deg,transparent_76deg,transparent_90deg)] [mask-image:radial-gradient(circle,black_25%,transparent_70%)]" />
        <div className="absolute right-[12%] top-[9%] size-[10%] rounded-full bg-[radial-gradient(circle,#fffbe6_0%,#ffe58a_45%,rgba(255,229,138,0)_72%)]" />
        {/* Birds gliding past */}
        {[0, 1].map((i) => (
          <svg key={i} viewBox="0 0 24 10" className="absolute w-6 text-slate-700/70" style={{ top: `${18 + i * 9}%`, left: 0, right: 0, margin: "0 auto", animation: `bl-bird ${22 + i * 9}s linear ${-i * 8}s infinite` }} aria-hidden="true">
            <path d="M0 6 Q6 0 12 6 Q18 0 24 6" stroke="currentColor" strokeWidth="1.6" fill="none" style={{ animation: "bl-flap .6s ease-in-out infinite" }} />
          </svg>
        ))}
        <div className="absolute inset-x-0 top-[6%] flex w-[200%]" style={{ animation: `ga-drift ${hold.phase === "live" ? 14 : 60}s linear infinite` }}>
          {[0, 1].map((k) => (
            <div key={k} className="relative h-28 w-1/2">
              <Cloud className="absolute left-[6%] top-0 w-[16%] opacity-90" />
              <Cloud className="absolute left-[42%] top-10 w-[11%] opacity-80" />
              <Cloud className="absolute left-[72%] top-2 w-[19%] opacity-95" />
            </div>
          ))}
        </div>
        <svg viewBox="0 0 400 90" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[24%] w-full" aria-hidden="true">
          <path d="M0 40 C50 18 110 34 160 24 C220 12 270 30 320 20 C360 12 385 22 400 18 L400 90 L0 90 Z" fill="#86c5a4" opacity=".8" />
          <path d="M0 56 C60 36 120 62 200 44 C280 26 340 54 400 40 L400 90 L0 90 Z" fill="#4ade80" />
          <path d="M0 70 C80 54 160 80 240 64 C320 48 360 70 400 60 L400 90 L0 90 Z" fill="#22a24a" />
          {Array.from({ length: 26 }, (_, i) => (
            <circle key={i} cx={8 + i * 15.3} cy={74 + (i % 3) * 5} r="1.8" fill={["#fde047", "#f9a8d4", "#ffffff"][i % 3]} />
          ))}
        </svg>

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <Logo font="lilita" className="!bg-none text-[clamp(26px,5vw,44px)] !text-white [filter:drop-shadow(0_3px_0_#1e3a8a)] [-webkit-text-stroke:2px_#1e40af]">
            Balloon
          </Logo>
        </div>
        <div className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-sky-900 shadow">
          Balance <span className="tabular-nums">{formatINR(profile?.user?.wallet_balance)}</span>
        </div>

        <BalloonArt colour={COLOURS[colour]} m={m} phase={hold.phase} label={formatINR(value).replace("₹", "")} />
        {/* The hose from pump to balloon, with puffs of air going up it */}
        {hold.phase !== "won" && hold.phase !== "lost" && <div className="absolute left-1/2 top-[58%] h-[12%] w-2 -translate-x-1/2 rounded-full bg-gradient-to-r from-slate-900 via-slate-600 to-slate-900" />}
        {hold.phase === "live" &&
          [0, 1, 2].map((i) => (
            <span key={i} className="absolute left-1/2 top-[66%] size-4 rounded-full bg-white/70 blur-[2px]" style={{ animation: `bl-puff .9s ease-out ${i * 0.3}s infinite` }} />
          ))}
        <Pump pumping={hold.phase === "live"} strain={Math.log(Math.max(1, m)) / Math.log(40)} />

        <div className="pointer-events-none absolute bottom-[10%] left-[4%] flex sm:left-[8%]">
          {hold.phase === "won" && <p className="ga-pop-in rounded-full bg-emerald-500 px-5 py-1.5 font-['Lilita_One'] text-2xl text-white shadow-lg">You win {formatINR(hold.run?.payout)}</p>}
          {hold.phase !== "won" && hold.phase !== "lost" && <p className="rounded-full bg-white/85 px-4 py-1 font-['Lilita_One'] text-xl tabular-nums text-sky-900 shadow">{fx(m)}</p>}
        </div>
        <CoinBurst fire={burst} />
      </div>

      <div className="flex gap-1 overflow-hidden bg-sky-900/90 px-3 py-1.5">
        {history.length === 0 && <span className="text-[11px] text-sky-100/70">Hold the pump to inflate · let go to win</span>}
        {history.map((h, i) => (
          <span key={i} className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums", h.won ? "bg-emerald-400 text-emerald-950" : "bg-rose-500/80 text-white")}>
            {fx(h.m)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-1 items-center gap-3 bg-gradient-to-b from-sky-800 to-sky-950 p-3 sm:p-4 md:grid-cols-[1fr_auto]">
        <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={hold.phase !== "idle"} label="Bet" />
        <button
          type="button"
          onPointerDown={down}
          onPointerUp={up}
          onPointerLeave={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
          disabled={!game.config?.enabled || hold.phase === "won" || hold.phase === "lost"}
          className={cn(
            "ga-btn-3d relative mx-auto flex size-24 touch-none select-none flex-col items-center justify-center rounded-full bg-gradient-to-b from-pink-400 via-rose-500 to-rose-700 font-['Lilita_One'] text-white sm:size-28",
            hold.holding && "scale-95",
          )}
        >
          {hold.phase === "live" && <span className="absolute inset-0 rounded-full border-4 border-white/70" style={{ animation: "ga-pulse-ring 0.9s ease-out infinite" }} />}
          <svg viewBox="0 0 24 24" className="size-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8" />
            <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
          </svg>
          <span className="text-sm leading-none">{hold.phase === "live" ? "Let go!" : "Hold"}</span>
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
          Set your bet, then press and hold the pump button (or the space bar): the bet is placed and the balloon grows, and so does what it pays. Let go before it
          pops to win the amount on the balloon. It can pop at any moment; the longer you hold, the bigger the prize and the risk. Up to x5000.
        </p>
      }
      describe={(row) => (row.status === "collected" ? `Let go at ${fx(row.multiplier)}` : `Popped at ${fx(row.result?.crash ?? 1)}`)}
    />
  );
}
