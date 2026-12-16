import { useEffect, useRef, useState } from "react";
import { Eraser, Users } from "lucide-react";

import { Logo, ResultPlate, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { CHIP_VALUES, Chip } from "@/features/games/tables/Chips";
import { useServerClock, useTableGame } from "@/features/games/tables/use-table-game";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";

const HANDS = [1, 2, 3, 4, 5, 6];
// The three players across the table (two hands each).
const PLAYERS = [
  { skin: "#c68a5a", sleeve: "#b91c1c", cuff: "#fde68a", hat: "#7f1d1d", band: "#facc15" },
  { skin: "#e8b48a", sleeve: "#1d4ed8", cuff: "#e0e7ff", hat: "#1e3a8a", band: "#f97316" },
  { skin: "#8d5a3b", sleeve: "#15803d", cuff: "#fef9c3", hat: "#14532d", band: "#e11d48" },
];

function Opponent({ p, mood }) {
  return (
    <svg viewBox="0 0 120 110" className="h-full w-auto" aria-hidden="true">
      <path d="M14 110 C16 78 36 64 60 64 C84 64 104 78 106 110 Z" fill={p.sleeve} />
      <path d="M48 66 L60 82 L72 66" fill={p.cuff} />
      <rect x="53" y="52" width="14" height="14" fill={p.skin} />
      <ellipse cx="60" cy="40" rx="20" ry="22" fill={p.skin} />
      <path d="M36 32 C36 12 84 12 84 32 C84 26 76 20 60 20 C44 20 36 26 36 32 Z" fill={p.hat} />
      <path d="M38 30 C50 24 70 24 82 30 L82 34 C70 28 50 28 38 34 Z" fill={p.band} />
      <circle cx="52" cy="40" r="2.4" fill="#111" />
      <circle cx="68" cy="40" r="2.4" fill="#111" />
      <path d={mood === "smile" ? "M52 50 q8 6 16 0" : "M52 52 q8 -3 16 0"} stroke="#5b2a12" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M48 46 q12 6 24 0" stroke="#3b2414" strokeWidth="3" fill="none" opacity=".55" />
    </svg>
  );
}

function Hand({ p, open, stone, side }) {
  return (
    <svg viewBox="0 0 60 110" className="h-full w-auto" aria-hidden="true" style={side === "r" ? { transform: "scaleX(-1)" } : undefined}>
      <rect x="20" y="0" width="22" height="58" rx="8" fill={p.sleeve} />
      <rect x="18" y="50" width="26" height="9" rx="3" fill={p.cuff} />
      {open ? (
        <g>
          <ellipse cx="31" cy="80" rx="20" ry="17" fill={p.skin} />
          {[12, 22, 32, 42].map((x, i) => (
            <rect key={x} x={x - 3} y={88 + (i === 0 || i === 3 ? 2 : 0)} width="7" height={i === 0 || i === 3 ? 14 : 18} rx="3.5" fill={p.skin} />
          ))}
          <ellipse cx="31" cy="80" rx="13" ry="10" fill="#000" opacity=".12" />
          {stone && (
            <g className="ga-pop-in" style={{ transformOrigin: "31px 78px" }}>
              <path d="M20 80 L26 69 L38 68 L44 78 L38 88 L25 88 Z" fill="#6b7280" stroke="#374151" strokeWidth="1.5" />
              <path d="M26 69 L31 77 L38 68 M31 77 L25 88 M31 77 L44 78" stroke="#9ca3af" strokeWidth="1" fill="none" />
              <path d="M27 72 L31 70" stroke="#e5e7eb" strokeWidth="2" strokeLinecap="round" />
            </g>
          )}
        </g>
      ) : (
        <g>
          <rect x="12" y="58" width="38" height="36" rx="13" fill={p.skin} />
          {[20, 29, 38].map((x) => (
            <path key={x} d={`M${x} 70 v18`} stroke="#000" strokeOpacity=".18" strokeWidth="1.6" />
          ))}
          <rect x="8" y="64" width="12" height="20" rx="6" fill={p.skin} stroke="#000" strokeOpacity=".12" />
        </g>
      )}
    </svg>
  );
}

function Countdown({ seconds, total }) {
  const k = Math.max(0, Math.min(1, seconds / total));
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex size-14 items-center justify-center sm:size-16">
      <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="rgba(0,0,0,.55)" stroke="rgba(255,255,255,.15)" strokeWidth="5" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={k > 0.3 ? "#4ade80" : "#f87171"} strokeWidth="5" strokeDasharray={c} strokeDashoffset={c * (1 - k)} strokeLinecap="round" />
      </svg>
      <span className="relative font-display text-xl font-black tabular-nums text-white">{Math.ceil(seconds)}</span>
    </div>
  );
}

// Find the Stone: three players across the table hold out six fists; one
// hides the stone. While the round takes bets, put chips in front of any
// hands. When it closes the fists open; the stone's hand pays x5.58.
export default function FindTheStonePage() {
  const t = useTableGame("findthestone");
  const { data: profile } = useBalancePolling();
  const [chip, setChip] = useState(CHIP_VALUES[0]);
  const [result, showResult] = useFlash(2600);
  const round = t.round;
  const betting = round?.status === "betting";
  const settledAt = round?.settled_at ? new Date(round.settled_at).getTime() : 0;
  const live = Boolean(round) && (betting || t.serverNow() < settledAt + (round?.reveal_ms ?? 0) + 4000);
  const now = useServerClock(live, t.serverNow);
  const left = betting ? Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000) : 0;
  const sinceSettle = settledAt ? now - settledAt : 0;
  const shaking = !betting && round?.status === "settled" && sinceSettle < 1400;
  // The fists pass the stone between them: each player's two hands cross and
  // swap places in an arc, at the start of a round and again before the reveal.
  const bettingStart = betting ? new Date(round.betting_ends_at).getTime() - (t.config?.betting_seconds ?? 15) * 1000 : 0;
  const sinceStart = betting ? now - bettingStart : Infinity;
  const SWAP_MS = 260;
  const shuffleClock = shaking ? sinceSettle : sinceStart < 2600 ? sinceStart : null;
  const swapped = shuffleClock != null && Math.floor(shuffleClock / SWAP_MS) % 2 === 1;
  const arc = shuffleClock != null ? Math.sin(((shuffleClock % SWAP_MS) / SWAP_MS) * Math.PI) : 0;
  const opened = round?.status === "settled" && sinceSettle >= 1400;
  const stone = opened ? round.result?.stone : null;
  const odds = t.config?.bets?.[0]?.odds ?? 5.58;
  const bettingSeconds = t.config?.betting_seconds ?? 15;
  const mineNow = t.mine.filter((b) => b.round_no === round?.round_no);
  const myOn = (key) => mineNow.filter((b) => b.key === key).reduce((s, b) => s + b.amount, 0);
  const staked = mineNow.reduce((s, b) => s + b.amount, 0);
  const shownFor = useRef(null);

  // The win (or loss) on this round, once the fists are open.
  useEffect(() => {
    if (!opened || shownFor.current === round?.round_no) return;
    shownFor.current = round.round_no;
    const mine = t.mine.filter((b) => b.round_no === round.round_no);
    if (!mine.length) return;
    const paid = mine.reduce((s, b) => s + (b.payout ?? 0), 0);
    const stakeTotal = mine.reduce((s, b) => s + b.amount, 0);
    showResult({ win: paid, multiplier: stakeTotal ? paid / stakeTotal : 0, label: `The stone was in hand ${round.result.stone + 1}` });
  }, [opened, round, t.mine, showResult]);
  useEffect(() => {
    if (swapped) sfx.deal();
  }, [swapped]);

  const place = async (hand) => {
    if (!betting || left <= 0) return;
    sfx.chip();
    await t.placeBet(`hand${hand}`, chip);
  };

  const cabinet = (
    <section className="relative overflow-hidden rounded-[26px] border-4 border-[#5b3415] bg-[#2a170b] shadow-[0_30px_60px_-20px_rgba(0,0,0,.85)]">
      {/* Tavern wall with lantern light. */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_20%_10%,rgba(255,170,60,.35),transparent_60%),radial-gradient(60%_50%_at_80%_10%,rgba(255,170,60,.3),transparent_60%),repeating-linear-gradient(90deg,#3b2210_0_60px,#331d0d_60px_62px)]" />
      <div className="ga-noise pointer-events-none absolute inset-0" />
      <div className="relative px-3 pt-3 sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <div className="rounded-full border border-amber-700/60 bg-black/50 px-3 py-1 text-xs font-bold text-amber-100">
            Balance <span className="tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
          </div>
          <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-amber-100/80">Round #{round?.round_no ?? "—"}</span>
        </div>
        <div className="mx-auto mt-2 w-fit rounded-xl border-2 border-[#8a5a2a] bg-gradient-to-b from-[#9a5a24] to-[#5b3415] px-5 py-1.5 shadow-[0_6px_0_#3b2210]">
          <Logo className="text-[clamp(16px,3.4vw,26px)]">Find the stone · win {fx(odds)}</Logo>
        </div>
      </div>

      {/* The table. */}
      <div className="relative mt-3">
        <div className="mx-auto grid max-w-[820px] grid-cols-3 px-2" style={{ height: "clamp(90px, 17vw, 150px)" }}>
          {PLAYERS.map((p, i) => (
            <div key={i} className="flex items-end justify-center">
              <Opponent p={p} mood={opened && (stone === i * 2 || stone === i * 2 + 1) ? "smile" : "flat"} />
            </div>
          ))}
        </div>
        <div className="relative mx-auto max-w-[900px] rounded-t-[40px] border-t-4 border-[#a8723c] bg-[linear-gradient(180deg,#8a5426_0%,#6b3e1a_40%,#4a2a10_100%)] px-2 pb-4 pt-2 shadow-[inset_0_10px_30px_rgba(0,0,0,.4)] sm:px-6">
          <div className="pointer-events-none absolute inset-0 rounded-t-[40px] bg-[repeating-linear-gradient(0deg,rgba(0,0,0,.08)_0_2px,transparent_2px_18px)]" />
          {/* Fists. */}
          <div className="relative grid grid-cols-6 gap-1" style={{ height: "clamp(70px, 14vw, 120px)", marginTop: "calc(-1 * clamp(40px, 7vw, 62px))" }}>
            {HANDS.map((h, i) => (
              <div key={h} className="flex justify-center">
                <div
                  className="flex h-full w-full justify-center transition-transform duration-[260ms] ease-in-out"
                  style={{
                    transform: `translateX(${swapped ? (i % 2 ? "calc(-100% - 0.25rem)" : "calc(100% + 0.25rem)") : "0"}) translateY(${-arc * 16}px) rotate(${(i % 2 ? -1 : 1) * arc * 8}deg)`,
                    zIndex: i % 2 ? 1 : 2,
                  }}
                >
                  <Hand p={PLAYERS[Math.floor(i / 2)]} open={opened} stone={stone === i} side={i % 2 ? "r" : "l"} />
                </div>
              </div>
            ))}
          </div>

          <div className="relative my-2 flex items-center justify-center gap-3">
            {betting ? (
              <>
                <Countdown seconds={left} total={bettingSeconds} />
                <p className="text-xs font-bold text-amber-100 sm:text-sm">{left > 0 ? "Place your chips" : "No more bets"}</p>
              </>
            ) : (
              <p className="rounded-full bg-black/50 px-4 py-2 font-['Cinzel'] text-sm font-black text-amber-100">{opened ? `Stone in hand ${stone + 1}` : "Hands open…"}</p>
            )}
          </div>

          {/* Bowls in front of each hand. */}
          <div className="relative grid grid-cols-6 gap-1 sm:gap-2">
            {HANDS.map((h, i) => {
              const key = `hand${h}`;
              const mine = myOn(key);
              const won = opened && stone === i;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => place(h)}
                  disabled={!betting || left <= 0}
                  className={cn(
                    "group relative flex aspect-square flex-col items-center justify-center rounded-full border-4 bg-[radial-gradient(circle_at_50%_35%,#3d2410,#1f1208)] shadow-[inset_0_6px_14px_rgba(0,0,0,.8),0_4px_0_#2a170b] transition",
                    won ? "border-amber-300 shadow-[0_0_24px_rgba(252,211,77,.7)]" : "border-[#a8723c]",
                    betting && left > 0 && "hover:border-amber-200",
                  )}
                  aria-label={`Bet on hand ${h}`}
                >
                  {mine > 0 ? (
                    <span className="ga-pop-in flex size-[62%] items-center justify-center rounded-full border-[3px] border-dashed border-white/80 bg-gradient-to-b from-amber-400 to-orange-600 text-[clamp(9px,2vw,13px)] font-black text-amber-950 shadow-lg">
                      {mine >= 1000 ? `${Math.round(mine / 100) / 10}k` : mine}
                    </span>
                  ) : (
                    <span className="text-[clamp(10px,2.2vw,14px)] font-black text-amber-100/60">{h}</span>
                  )}
                  <span className="absolute -bottom-5 flex items-center gap-0.5 text-[10px] font-bold text-amber-100/80">
                    <Users className="size-3" /> {t.stakes[key]?.players ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="h-5" />
        </div>
        <ResultPlate result={result} />
      </div>

      {/* Chips. */}
      <div className="relative flex flex-wrap items-center justify-center gap-2 border-t border-black/40 bg-black/45 p-3">
        <div className="flex flex-wrap justify-center gap-1.5">
          {CHIP_VALUES.map((v) => (
            <Chip key={v} value={v} size={42} selected={chip === v} onClick={() => setChip(v)} />
          ))}
        </div>
        <button type="button" onClick={() => t.clearBets()} disabled={!betting || !staked} className="ga-btn-3d flex h-10 items-center gap-1 rounded-xl bg-gradient-to-b from-slate-500 to-slate-700 px-3 text-xs font-black uppercase text-white">
          <Eraser className="size-4" /> Clear
        </button>
        <div className="rounded-xl bg-black/50 px-3 py-1.5 text-center text-[11px] text-amber-100/80">
          Total bet <b className="block font-display text-sm text-white">{formatINR(staked)}</b>
        </div>
      </div>
      <div className="relative flex gap-1 overflow-hidden bg-black/60 px-3 py-1.5">
        {t.history.slice(0, 20).map((h) => (
          <span key={h.round_no} className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#6b3e1a] text-[11px] font-black text-amber-100">
            {String(h.winner ?? "").replace("hand", "")}
          </span>
        ))}
      </div>
    </section>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="mx-auto w-full min-w-0 max-w-[1000px]">{cabinet}</div>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        <p>
          Three players across the table hold out six closed fists; one of them hides the stone. While the timer runs, pick a chip and tap the bowls in front of
          the hands you think hide it (as many as you like). When betting closes the fists open: chips in front of the stone pay {fx(odds)} the bet.
        </p>
        {t.config && <p>Return to player {Math.round((t.config.rtp ?? 0.93) * 100)}%. A new round every {bettingSeconds} seconds or so.</p>}
      </aside>
    </div>
  );
}

