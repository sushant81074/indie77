import { useEffect, useRef, useState } from "react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { GamePage, ResultPlate, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { voice } from "@/features/games/art/voice";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const LEVELS = {
  easy: { tiles: 24, hit: 1 / 25 },
  medium: { tiles: 22, hit: 3 / 25 },
  hard: { tiles: 20, hit: 5 / 25 },
  hardcore: { tiles: 12, hit: 10 / 25 },
};
const CHIPS = [10, 100, 200, 500];
const STEP = 110;
const START = 130;
const WALK_MS = 620;

/** The hero: a cartoon zombie in a fedora and a dark suit, gun in hand. */
function Zombie({ walking, blown }) {
  return (
    <svg viewBox="0 0 110 130" className={cn("h-full w-full overflow-visible", blown && "zr-blown")} aria-hidden="true">
      <defs>
        <radialGradient id="zr-skin" cx=".38" cy=".32" r=".75">
          <stop offset="0" stopColor="#8fd3d0" />
          <stop offset=".65" stopColor="#4fa3a5" />
          <stop offset="1" stopColor="#2c6f74" />
        </radialGradient>
        <linearGradient id="zr-suit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2f3d" />
          <stop offset="1" stopColor="#12151d" />
        </linearGradient>
      </defs>
      <ellipse cx="52" cy="126" rx="30" ry="5" fill="#000" opacity=".45" />
      {/* Legs */}
      <g className={walking ? "zr-legA" : undefined} style={{ transformOrigin: "46px 92px" }}>
        <path d="M46 92 L42 120" stroke="url(#zr-suit)" strokeWidth="11" strokeLinecap="round" />
        <path d="M34 122 h14" stroke="#0b0d12" strokeWidth="7" strokeLinecap="round" />
      </g>
      <g className={walking ? "zr-legB" : undefined} style={{ transformOrigin: "58px 92px" }}>
        <path d="M58 92 L62 120" stroke="url(#zr-suit)" strokeWidth="11" strokeLinecap="round" />
        <path d="M56 122 h14" stroke="#0b0d12" strokeWidth="7" strokeLinecap="round" />
      </g>
      {/* Body: jacket, shirt, red tie */}
      <path d="M30 62 Q52 52 74 62 L76 96 L28 96 Z" fill="url(#zr-suit)" stroke="#05060a" strokeWidth="2" />
      <path d="M40 60 L52 76 L64 60" fill="#e5e7eb" />
      <path d="M50 66 L54 66 L56 86 L52 90 L48 86 Z" fill="#dc2626" />
      {[36, 44, 60, 68].map((x) => (
        <path key={x} d={`M${x} 66 L${x - 1} 94`} stroke="#3a4152" strokeWidth="1" />
      ))}
      {/* Back arm */}
      <path d="M32 66 Q22 78 26 90" stroke="url(#zr-suit)" strokeWidth="10" strokeLinecap="round" fill="none" />
      <circle cx="26" cy="92" r="5.5" fill="url(#zr-skin)" />
      {/* Head: big, round, teal, with stitches */}
      <g className={walking ? "zr-bob" : undefined}>
        <ellipse cx="52" cy="40" rx="27" ry="24" fill="url(#zr-skin)" stroke="#1d4f53" strokeWidth="2" />
        <path d="M30 42 Q24 44 26 50" stroke="#1d4f53" strokeWidth="2" fill="none" />
        {/* Eyes: one big, one small */}
        <circle cx="46" cy="40" r="10" fill="#fffbeb" stroke="#1d4f53" strokeWidth="1.5" />
        <circle cx="66" cy="38" r="7" fill="#fffbeb" stroke="#1d4f53" strokeWidth="1.5" />
        <circle cx={blown ? 46 : 49} cy="41" r="3" fill="#111827" />
        <circle cx={blown ? 66 : 68} cy="39" r="2.4" fill="#111827" />
        <path d="M34 30 Q46 26 56 31" stroke="#1d4f53" strokeWidth="2.4" fill="none" />
        {/* Stitched grin */}
        <path d="M44 54 Q56 60 70 52" stroke="#3b1d1d" strokeWidth="2.4" fill="none" />
        {[48, 54, 60, 66].map((x) => (
          <path key={x} d={`M${x} ${53 + (x === 54 || x === 60 ? 2 : 0)} l0 5`} stroke="#3b1d1d" strokeWidth="1.4" />
        ))}
        <path d="M74 44 l6 2 M73 48 l6 3" stroke="#1d4f53" strokeWidth="1.5" />
        {/* Fedora */}
        <ellipse cx="50" cy="22" rx="34" ry="7" fill="#0b0d12" />
        <path d="M30 22 Q32 2 52 2 Q72 2 72 22 Z" fill="#191d26" stroke="#05060a" strokeWidth="2" />
        <path d="M31 17 Q52 22 71 17 L71 21 Q52 26 31 21 Z" fill="#b91c1c" />
        <path d="M44 4 Q52 10 60 4" stroke="#05060a" strokeWidth="2" fill="none" />
      </g>
      {/* Front arm holding a red gun */}
      <path d="M70 66 Q82 74 90 72" stroke="url(#zr-suit)" strokeWidth="10" strokeLinecap="round" fill="none" />
      <g transform="translate(86 64)">
        <rect x="0" y="0" width="26" height="9" rx="2" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
        <rect x="24" y="2" width="8" height="4" fill="#4b5563" />
        <path d="M4 9 L2 18 L9 18 L11 9 Z" fill="#7f1d1d" />
        <rect x="12" y="9" width="5" height="7" rx="1" fill="#4b5563" />
      </g>
      <circle cx="90" cy="73" r="5.5" fill="url(#zr-skin)" />
    </svg>
  );
}

/** A mystery crate on its glowing pad: closed, opened with a coin, or blown open. */
function Crate({ state, label, next }) {
  const open = state === "open";
  const bomb = state === "bomb";
  return (
    <div className="relative flex w-[92px] flex-col items-center">
      <div className="relative h-[92px] w-[92px]">
        {/* Pad glow */}
        <div className={cn("absolute bottom-0 left-1/2 h-5 w-[88px] -translate-x-1/2 rounded-[50%] blur-[2px]", bomb ? "bg-red-500/70" : open ? "bg-emerald-400/70" : next ? "bg-sky-300/90" : "bg-sky-400/55")} />
        <div className={cn("absolute bottom-1 left-1/2 h-3 w-[76px] -translate-x-1/2 rounded-[50%] border-2", bomb ? "border-red-300" : open ? "border-emerald-200" : "border-sky-200")} />
        <svg viewBox="0 0 90 90" className={cn("absolute inset-x-1 bottom-2 h-[80px] w-[84px] overflow-visible", !open && !bomb && "zr-float", next && "zr-next")} aria-hidden="true">
          <defs>
            <linearGradient id="zr-wood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f0a35b" />
              <stop offset="1" stopColor="#a8541f" />
            </linearGradient>
          </defs>
          {bomb ? (
            <g>
              <circle cx="45" cy="52" r="34" fill="#f97316" className="zr-boom" />
              <circle cx="45" cy="52" r="22" fill="#fde047" className="zr-boom" />
              <circle cx="45" cy="56" r="16" fill="#1f2937" stroke="#030712" strokeWidth="2" />
              <path d="M45 40 q4 -8 10 -8" stroke="#78350f" strokeWidth="3" fill="none" />
              <circle cx="40" cy="51" r="4" fill="#fff" opacity=".35" />
            </g>
          ) : open ? (
            <g>
              {/* Opened crate with a gold coin popping out */}
              <path d="M12 46 L78 46 L74 82 L16 82 Z" fill="url(#zr-wood)" stroke="#6b2f0c" strokeWidth="2.5" />
              <path d="M10 46 L45 30 L80 46" fill="#7c3a12" opacity=".6" />
              <circle cx="45" cy="26" r="14" fill="#fbbf24" stroke="#92400e" strokeWidth="2.5" className="ga-pop-in" />
              <text x="45" y="31" textAnchor="middle" fontSize="14" fontWeight="900" fill="#92400e">
                ₹
              </text>
            </g>
          ) : (
            <g transform="rotate(-8 45 50)">
              <rect x="12" y="18" width="66" height="62" rx="5" fill="url(#zr-wood)" stroke="#6b2f0c" strokeWidth="2.5" />
              <path d="M12 30 h66 M12 68 h66" stroke="#6b2f0c" strokeWidth="2" opacity=".6" />
              <text x="45" y="62" textAnchor="middle" fontSize="38" fontWeight="900" fill="#fde047" stroke="#92400e" strokeWidth="2.5" style={{ paintOrder: "stroke" }}>
                ?
              </text>
            </g>
          )}
        </svg>
      </div>
      <span className={cn("mt-1 rounded-md px-1.5 text-[13px] font-black tabular-nums", open ? "bg-emerald-500 text-emerald-950" : bomb ? "bg-red-600 text-white" : next ? "bg-sky-300 text-sky-950" : "text-sky-100")}>{label}</span>
    </div>
  );
}

function Bat({ style }) {
  return (
    <svg viewBox="0 0 80 40" className="zr-bat absolute h-8 w-16" style={style} aria-hidden="true">
      <path d="M40 18 Q30 2 4 8 Q14 14 12 22 Q22 18 30 26 Q36 20 40 26 Q44 20 50 26 Q58 18 68 22 Q66 14 76 8 Q50 2 40 18 Z" fill="#6b21a8" stroke="#3b0764" strokeWidth="1.5" />
      <circle cx="36" cy="18" r="2" fill="#fde047" />
      <circle cx="44" cy="18" r="2" fill="#fde047" />
    </svg>
  );
}

// Zombie Run: pick a difficulty and walk your zombie from crate to crate;
// each crate opened raises the win, a bomb ends the run. Cash out any time.
export default function ZombieRunPage() {
  const game = useArcade("zombierun");
  const { data: profile } = useBalancePolling();
  const step = useStepGame(game, (p) => (p?.tile ?? 0) + (p?.hit ? 1 : 0), { defer: true });
  // What the corridor shows: the play as of the end of the last animation.
  const [play, setShown] = useState(null);
  const [moving, setMoving] = useState(null);
  const [amount, setAmount] = useState(10);
  const [level, setLevel] = useState("easy");
  const [walking, setWalking] = useState(false);
  const [blown, setBlown] = useState(null);
  const [result, showResult] = useFlash(2400);
  const view = useRef(null);
  const [width, setWidth] = useState(400);
  const active = walking || play?.status === "active";
  const lv = play?.level ?? level;
  const info = game.config?.info?.levels?.[lv];
  const tiles = info?.tiles ?? LEVELS[lv].tiles;
  const ladder = info?.ladder ?? Array.from({ length: tiles }, (_, i) => (game.config?.rtp ?? 0.93) / (1 - LEVELS[lv].hit) ** (i + 1));
  const tile = play ? (play.status === "lost" ? play.hit : play.tile) : 0;
  const min = game.config?.min_bet ?? 10;
  const max = game.config?.max_bet ?? 20000;
  const lost = play?.status === "lost";

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    if (step.play?.status === "active" && !play) setShown(step.play);
  }, [step.play, play]);
  useEffect(() => {
    const el = view.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The zombie stands just before the crate it walks to, beside it once opened.
  const at = moving ?? tile;
  const heroX = at === 0 ? START * 0.45 : START + (at - 1) * STEP + STEP / 2 - 62;
  const worldW = START + tiles * STEP + 200;
  const camX = Math.min(0, Math.max(width - worldW, width * 0.3 - heroX));

  const startGame = async () => {
    sfx.click();
    setBlown(null);
    const data = await step.start({ amount, level });
    step.release();
    if (data) {
      setShown(data);
      voice.goodLuck();
    }
  };

  const go = async () => {
    if (!active || step.busy || walking) return;
    setWalking(true);
    const data = await step.act({});
    if (!data) {
      setWalking(false);
      return;
    }
    // Walk to the crate, then open it.
    setMoving(data.status === "lost" ? data.hit : data.tile);
    sfx.swoosh();
    await sleep(WALK_MS);
    setWalking(false);
    setShown(data);
    setMoving(null);
    step.release();
    if (data.status === "lost") {
      setBlown(data.hit);
      sfx.boom();
      voice.call("Boom!");
      showResult({ win: 0, label: "A bomb in the crate" });
    } else {
      sfx.coin();
      if (data.status !== "active") {
        voice.call("Made it!");
        showResult({ win: data.payout, multiplier: data.multiplier });
      }
    }
  };

  const cashOut = async () => {
    sfx.register();
    const data = await step.collect();
    step.release();
    if (data) setShown(data);
    if (data && data.status !== "active") {
      voice.cashOut();
      showResult({ win: data.payout, multiplier: data.multiplier });
    }
  };

  const lamps = Array.from({ length: Math.ceil(worldW / 260) }, (_, i) => 90 + i * 260);

  return (
    <GamePage
      game={game}
      describe={(row) => `${row.params?.level ?? ""} · ${row.result?.hit ? `bomb in crate ${row.result.hit}` : `${row.result?.tile ?? 0} crates`}`}
      rules={
        <p>
          Pick your stake and a difficulty, then press Play. Press Go and your zombie walks to the next mystery crate and opens it: a coin raises your win to the
          multiplier under that crate, a bomb ends the run and the bet is lost. Easy has 24 crates with a bomb chance of 1 in 25 each, Medium 22 at 3 in 25, Hard 20 at
          5 in 25 and Hardcore 12 at 10 in 25. Cash out whenever you like; opening the last crate cashes out on its own.
        </p>
      }
      cabinet={
        <section className="overflow-hidden rounded-[22px] border border-white/10 bg-[#1c2128] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
          <header className="flex items-center justify-between gap-2 bg-[#14181e] px-3 py-2">
            <h1 className="select-none font-['Lilita_One'] text-[clamp(20px,4.5vw,28px)] leading-none text-white [text-shadow:0_2px_0_#000]">ZOMBIE RUN</h1>
            <span className="whitespace-nowrap rounded-md bg-black/60 px-3 py-1 font-display text-sm font-black tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </header>
          <div ref={view} className="relative h-[clamp(280px,46dvh,400px)] overflow-hidden bg-[#2d3a33]">
            <div className="absolute inset-y-0 left-0 transition-transform duration-500 ease-out" style={{ width: worldW, transform: `translateX(${camX}px)` }}>
              {/* Lab wall: tiled panels, a hazard band, pipes, vents and lamps */}
              <div className="absolute inset-x-0 top-0 h-[62%] bg-[linear-gradient(180deg,#3f5a4c_0%,#4f6f5d_55%,#3b5547_100%)]" />
              <div className="absolute inset-x-0 top-0 h-[62%] opacity-30 [background-image:linear-gradient(#24352c_2px,transparent_2px),linear-gradient(90deg,#24352c_2px,transparent_2px)] [background-size:56px_40px]" />
              <div className="absolute inset-x-0 top-[38%] h-3 bg-[repeating-linear-gradient(135deg,#facc15_0_14px,#1f2937_14px_28px)] opacity-90" />
              <div className="absolute inset-x-0 top-[8%] h-3 rounded bg-[#5b6b73] shadow-[0_3px_0_#2b3338]" />
              <div className="absolute inset-x-0 top-[13%] h-2 rounded bg-[#46545b]" />
              {lamps.map((x, i) => (
                <div key={x} className="absolute top-0" style={{ left: x }}>
                  <div className="mx-auto h-8 w-0.5 bg-[#1f2937]" />
                  <div className="h-3 w-10 -translate-x-[19px] rounded-t-full bg-[#374151]" />
                  <div className="h-28 w-28 -translate-x-[54px] bg-[radial-gradient(50%_100%_at_50%_0%,rgba(254,249,195,.35),transparent)] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)]" />
                  {i % 2 === 0 && <div className="absolute left-12 top-14 h-24 w-14 rounded border-4 border-[#22302a] bg-[repeating-linear-gradient(45deg,#2b3a32_0_6px,#3c5045_6px_12px)]" />}
                  {i % 3 === 1 && <div className="absolute -left-24 top-12 h-36 w-5 rounded-full bg-gradient-to-r from-[#475569] via-[#94a3b8] to-[#475569]" />}
                  {i % 3 === 2 && <span className="absolute left-16 top-16 rounded bg-emerald-500 px-1.5 text-[10px] font-black text-emerald-950 shadow-[0_0_10px_#34d399]">➜ EXIT</span>}
                </div>
              ))}
              {/* Walkway and the lower level of pipes */}
              <div className="absolute inset-x-0 top-[62%] h-[6%] bg-[linear-gradient(180deg,#c7d3cf,#8fa19b)] shadow-[0_4px_0_#56645f]" />
              <div className="absolute inset-x-0 bottom-0 top-[68%] bg-[linear-gradient(180deg,#30373d,#1b2025)]" />
              <div className="absolute inset-x-0 top-[74%] h-3 rounded bg-[#4b5563]" />
              <div className="absolute inset-x-0 top-[84%] h-4 rounded bg-[#374151]" />
              <div className="absolute inset-x-0 bottom-0 h-[8%] bg-[repeating-linear-gradient(90deg,#4b5563_0_3px,transparent_3px_16px)] opacity-60" />
              {/* Start door */}
              <div className="absolute left-4 top-[30%] h-[32%] w-16 rounded-t-lg border-4 border-[#1f2a24] bg-[#26332c]">
                <div className="absolute inset-x-2 top-3 h-6 rounded bg-black/40" />
              </div>
              {/* The crates */}
              {Array.from({ length: tiles }, (_, i) => {
                const n = i + 1;
                const opened = n < tile || (n === tile && !lost);
                const state = lost && n === tile ? "bomb" : opened ? "open" : "";
                return (
                  <div key={n} className="absolute top-[37%]" style={{ left: START + i * STEP + (STEP - 92) / 2 }}>
                    <Crate state={state} label={fx(ladder[i])} next={active && n === tile + 1} />
                  </div>
                );
              })}
              {/* The exit at the end */}
              <div className="absolute top-[24%] h-[38%] w-28 rounded-t-xl border-4 border-emerald-900 bg-[radial-gradient(circle_at_50%_40%,#bbf7d0,#22c55e_55%,#14532d)] shadow-[0_0_40px_rgba(74,222,128,.6)]" style={{ left: START + tiles * STEP + 40 }}>
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded bg-emerald-500 px-2 text-[11px] font-black text-emerald-950">EXIT</span>
              </div>
              {/* The zombie */}
              <div className="absolute top-[31%] z-10 h-[110px] w-[92px] -translate-x-1/2 ease-in-out" style={{ left: heroX, transition: `left ${WALK_MS}ms` }}>
                <Zombie walking={walking} blown={blown != null && lost} />
              </div>
              {blown != null && lost && <div className="zr-smoke absolute top-[22%] z-20 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(75,85,99,.8),transparent_65%)]" style={{ left: START + (blown - 1) * STEP + STEP / 2 }} />}
              <Bat style={{ left: 260, top: "10%" }} />
              <Bat style={{ left: 900, top: "16%", animationDelay: "-2s" }} />
            </div>
            <span className="absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-bold text-white">{active ? `Crate ${tile}/${tiles}` : "Ready"}</span>
            <ResultPlate result={result} />
          </div>
          {/* Console, as on the original */}
          <div className="space-y-2 bg-[#2a2f37] p-3">
            {!active ? (
              <>
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#353b45] p-1.5">
                  <button type="button" onClick={() => (sfx.click(), setAmount(min))} className="rounded-lg bg-[#4a515d] px-3 py-1.5 text-xs font-black text-white">
                    MIN
                  </button>
                  <input
                    value={amount}
                    inputMode="decimal"
                    onChange={(e) => setAmount(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)}
                    onBlur={() => setAmount((a) => Math.min(max, Math.max(min, a)))}
                    className="min-w-0 flex-1 bg-transparent text-center font-display text-lg font-black text-white outline-none"
                    aria-label="Amount"
                  />
                  <button type="button" onClick={() => (sfx.click(), setAmount(max))} className="rounded-lg bg-[#4a515d] px-3 py-1.5 text-xs font-black text-white">
                    MAX
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {CHIPS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => (sfx.chip(), setAmount(Math.min(max, Math.max(min, v))))}
                      className={cn("rounded-xl border-2 bg-[#353b45] py-2 text-sm font-bold text-white", amount === v ? "border-emerald-400" : "border-white/10")}
                    >
                      ₹{v}
                    </button>
                  ))}
                </div>
                <select
                  value={level}
                  onChange={(e) => (sfx.click(), setLevel(e.target.value), setBlown(null), setShown(null))}
                  className="h-11 w-full rounded-xl border border-white/10 bg-[#353b45] px-3 text-sm font-bold text-white outline-none"
                  aria-label="Difficulty"
                >
                  {Object.keys(LEVELS).map((l) => (
                    <option key={l} value={l}>
                      {l[0].toUpperCase() + l.slice(1)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={startGame}
                  disabled={Boolean(step.busy) || !game.config?.enabled}
                  className="ga-btn-3d h-14 w-full rounded-2xl bg-gradient-to-b from-[#5ccf6b] to-[#2f9a43] font-display text-2xl font-black text-white disabled:opacity-60"
                >
                  Play
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={cashOut}
                  disabled={!play?.can_collect || Boolean(step.busy) || walking}
                  className="ga-btn-3d flex h-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 disabled:opacity-50"
                >
                  <span className="font-display text-lg font-black leading-none">Cash out</span>
                  <span className="text-sm font-black tabular-nums">{formatINR(play?.win ?? 0)}</span>
                </button>
                <button
                  type="button"
                  onClick={go}
                  disabled={Boolean(step.busy) || walking}
                  className="ga-btn-3d flex h-16 flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-[#5ccf6b] to-[#2f9a43] text-white disabled:opacity-60"
                >
                  <span className="font-display text-2xl font-black leading-none">Go</span>
                  {play?.next && <span className="text-xs font-bold opacity-90">next {fx(play.next)}</span>}
                </button>
              </div>
            )}
          </div>
          <style>{`
            @keyframes zr-legA-kf { 0%,100% { transform: rotate(-22deg) } 50% { transform: rotate(20deg) } }
            @keyframes zr-legB-kf { 0%,100% { transform: rotate(20deg) } 50% { transform: rotate(-22deg) } }
            .zr-legA { animation: zr-legA-kf .3s linear infinite; }
            .zr-legB { animation: zr-legB-kf .3s linear infinite; }
            @keyframes zr-bob-kf { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-3px) } }
            .zr-bob { animation: zr-bob-kf .3s ease-in-out infinite; }
            @keyframes zr-float-kf { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-4px) } }
            .zr-float { animation: zr-float-kf 2.2s ease-in-out infinite; }
            .zr-next { filter: drop-shadow(0 0 8px rgba(125,211,252,.9)); }
            @keyframes zr-boom-kf { 0% { transform: scale(.2); opacity: 1 } 60% { transform: scale(1.3); opacity: .9 } 100% { transform: scale(1); opacity: .25 } }
            .zr-boom { animation: zr-boom-kf .7s ease-out both; transform-box: fill-box; transform-origin: center; }
            @keyframes zr-blown-kf { 0% { transform: none } 40% { transform: translate(-30px,-40px) rotate(-30deg) } 100% { transform: translate(-46px,10px) rotate(-90deg) } }
            .zr-blown { animation: zr-blown-kf .8s ease-out forwards; transform-origin: 50% 90%; }
            @keyframes zr-smoke-kf { from { transform: translate(-50%,0) scale(.4); opacity: .9 } to { transform: translate(-50%,-40px) scale(1.4); opacity: 0 } }
            .zr-smoke { animation: zr-smoke-kf 1.6s ease-out forwards; }
            @keyframes zr-bat-kf { 0% { transform: translate(0,0) scaleY(1) } 25% { transform: translate(120px,-10px) scaleY(.6) } 50% { transform: translate(240px,6px) scaleY(1) } 75% { transform: translate(120px,14px) scaleY(.6) } 100% { transform: translate(0,0) scaleY(1) } }
            .zr-bat { animation: zr-bat-kf 7s ease-in-out infinite; }
          `}</style>
        </section>
      }
    />
  );
}
