import { useEffect, useRef, useState } from "react";
import { Minus, Plus, Shuffle, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { ColourBoard, NumberBall } from "@/features/games/art/ColourBoard";
import { ActionButton, Cabinet, Logo, ResultPlate, TopStrip, fx, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { CHIP_VALUES, Chip } from "@/features/games/tables/Chips";
import { useServerClock, useTableGame } from "@/features/games/tables/use-table-game";
import { notifyError, notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";

export const ROOMS = {
  instantlotto: [
    ["instantlotto30", "30s"],
    ["instantlotto60", "1 Min"],
    ["instantlotto180", "3 Min"],
    ["instantlotto300", "5 Min"],
  ],
  colorpredict: [["colorpredict", "1 Min"]],
  quick3d: [
    ["quick3d90", "1.5 Min"],
    ["quick3d180", "3 Min"],
    ["quick3d300", "5 Min"],
  ],
};
export const familyOf = (key) => Object.keys(ROOMS).find((f) => key.startsWith(f));

const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(2, "0");
const periodOf = (round) => {
  if (!round) return "—";
  const d = new Date(round.betting_ends_at ?? Date.now());
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${String(round.round_no).padStart(5, "0")}`;
};

function Clock({ seconds }) {
  const m = pad(seconds / 60);
  const s = pad(seconds % 60);
  return (
    <div className="flex items-center gap-1">
      {[...m, ":", ...s].map((c, i) =>
        c === ":" ? (
          <span key={i} className="font-display text-2xl font-black text-white/80">
            :
          </span>
        ) : (
          <span key={i} className="flex h-10 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-white to-slate-300 font-display text-2xl font-black tabular-nums text-slate-900 shadow-[inset_0_-3px_0_rgba(0,0,0,.2)] sm:h-12 sm:w-9">
            {c}
          </span>
        ),
      )}
    </div>
  );
}

// Three drums that spin and land on the drawn digits (Quick 3D).
function DigitDrums({ digits, spinning }) {
  return (
    <div className="flex gap-2">
      {["A", "B", "C"].map((pos, i) => (
        <div key={pos} className="flex flex-col items-center gap-1">
          <span className="text-[10px] font-black text-white/70">{pos}</span>
          <div className={cn("flex size-12 items-center justify-center rounded-full border-4 border-white/80 font-display text-2xl font-black text-white shadow-lg sm:size-14", ["bg-rose-500", "bg-amber-500", "bg-sky-500"][i], spinning && "animate-[ga-float_.25s_linear_infinite]")}>
            {spinning ? Math.floor(Math.random() * 10) : (digits?.[i] ?? "?")}
          </div>
        </div>
      ))}
    </div>
  );
}

function Stepper({ value, onChange }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => onChange((value + 9) % 10)} className="flex size-6 items-center justify-center rounded-md bg-white/10 hover:bg-white/20 sm:size-7" aria-label="Down">
        <Minus className="size-3.5" />
      </button>
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white font-display text-base font-black tabular-nums text-slate-900 sm:h-8 sm:w-8 sm:text-lg">{value}</span>
      <button type="button" onClick={() => onChange((value + 1) % 10)} className="flex size-6 items-center justify-center rounded-md bg-white/10 hover:bg-white/20 sm:size-7" aria-label="Up">
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

function Quick3dTickets({ odds, price, disabled, onPlace }) {
  const [digits, setDigits] = useState({ A: [0], B: [0], C: [0], AB: [0, 0], AC: [0, 0], BC: [0, 0], ABC: [0, 0, 0] });
  const [cart, setCart] = useState([]); // { key, qty }
  const add = (pos) => {
    sfx.chip();
    const key = `${pos}-${digits[pos].join("")}`;
    setCart((c) => (c.some((t) => t.key === key) ? c.map((t) => (t.key === key ? { ...t, qty: t.qty + 1 } : t)) : [...c, { key, qty: 1 }]));
  };
  const guess = (positions) => {
    sfx.shuffle();
    setDigits((d) => ({ ...d, ...Object.fromEntries(positions.map((p) => [p, d[p].map(() => Math.floor(Math.random() * 10))])) }));
  };
  const total = cart.reduce((s, t) => s + t.qty * price, 0);
  const section = (title, mult, positions) => (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-black text-white">
          {title} <span className="ml-1 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] text-amber-950">Win {fx(mult)}</span>
        </p>
        <button type="button" onClick={() => guess(positions)} className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20">
          <Shuffle className="size-3.5" /> Quick guess
        </button>
      </div>
      <div className="space-y-2">
        {positions.map((pos) => (
          <div key={pos} className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {pos.split("").map((p, i) => (
                <div key={p} className="flex items-center gap-1">
                  <span className={cn("flex size-6 items-center justify-center rounded-full text-[11px] font-black text-white", { A: "bg-rose-500", B: "bg-amber-500", C: "bg-sky-500" }[p])}>{p}</span>
                  <Stepper value={digits[pos][i]} onChange={(v) => setDigits((d) => ({ ...d, [pos]: d[pos].map((x, k) => (k === i ? v : x)) }))} />
                </div>
              ))}
            </div>
            <button type="button" disabled={disabled} onClick={() => add(pos)} className="ga-btn-3d h-8 rounded-lg bg-gradient-to-b from-sky-400 to-blue-700 px-4 text-xs font-black uppercase text-white">
              Add
            </button>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-3">
      <p className="text-center text-xs text-white/70">
        Tickets {formatINR(price)} each · the draw picks three digits A, B and C
      </p>
      {section("Single digit", odds.single, ["A", "B", "C"])}
      {section("Double digit", odds.double, ["AB", "AC", "BC"])}
      {section("Triple digit", odds.triple, ["ABC"])}
      <div className="sticky bottom-2 z-10 rounded-2xl border border-white/15 bg-[#1b0f2a]/95 p-3 shadow-2xl backdrop-blur">
        {cart.length > 0 && (
          <div className="mb-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {cart.map((t) => (
              <span key={t.key} className="flex items-center gap-1 rounded-full bg-white/10 py-0.5 pl-2.5 pr-1 text-xs font-bold text-white">
                {t.key.replace("-", " ")} ×{t.qty}
                <button type="button" onClick={() => setCart((c) => c.filter((x) => x.key !== t.key))} className="rounded-full p-0.5 hover:bg-white/20" aria-label="Remove ticket">
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2">
          <div className="flex-1 text-xs text-white/70">
            <b className="block font-display text-lg text-white">{formatINR(total)}</b>
            {cart.reduce((s, t) => s + t.qty, 0)} tickets
          </div>
          <button type="button" onClick={() => setCart([])} disabled={!cart.length} className="flex size-11 items-center justify-center rounded-xl bg-white/10 text-white disabled:opacity-40" aria-label="Clear">
            <Trash2 className="size-4" />
          </button>
          <ActionButton
            tone="green"
            className="h-11 px-5 sm:h-12"
            disabled={!cart.length || disabled}
            onClick={async () => {
              if (await onPlace(cart.map((t) => ({ key: t.key, amount: t.qty * price })))) setCart([]);
            }}
          >
            Place bet
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

function Room({ roomKey, family, rooms, onRoom }) {
  const t = useTableGame(roomKey);
  const [chip, setChip] = useState(10);
  const [result, showResult] = useFlash(2600);
  const round = t.round;
  const betting = round?.status === "betting";
  const settledAt = round?.settled_at ? new Date(round.settled_at).getTime() : 0;
  const live = Boolean(round);
  const now = useServerClock(live, t.serverNow);
  const left = betting ? Math.max(0, (new Date(round.betting_ends_at).getTime() - now) / 1000) : 0;
  const revealing = round?.status === "settled" && now - settledAt < (round.reveal_ms ?? 2500);
  const open = betting && left > 0;
  const mineNow = t.mine.filter((b) => b.round_no === round?.round_no);
  const stakeOf = (key) => mineNow.filter((b) => b.key === key).reduce((s, b) => s + b.amount, 0);
  const odds = Object.fromEntries((t.config?.bets ?? []).map((b) => [b.key, b.odds]));
  const shown = useRef(null);
  const quick = family === "quick3d";
  const colour = family === "colorpredict";
  const players = Object.values(t.stakes ?? {}).reduce((s, x) => s + (x.players ?? 0), 0);

  useEffect(() => {
    if (round?.status !== "settled" || revealing || shown.current === round.round_no) return;
    shown.current = round.round_no;
    const mine = t.mine.filter((b) => b.round_no === round.round_no);
    if (!mine.length) return;
    const paid = mine.reduce((s, b) => s + (b.payout ?? 0), 0);
    const staked = mine.reduce((s, b) => s + b.amount, 0);
    showResult({ win: paid, multiplier: staked ? paid / staked : 0, label: quick ? `Drew ${round.result.winner}` : `Drew ${round.result.number}` });
  }, [round, revealing, t.mine, showResult, quick]);
  useEffect(() => {
    if (betting && left > 0 && left <= 5) sfx.tick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.ceil(left)]);

  const bet = async (key, amount) => {
    if (!open) return notifyError("Betting is closed; wait for the next round.");
    sfx.chip();
    return t.placeBet(key, amount);
  };
  const placeTickets = async (tickets) => {
    for (const ticket of tickets) {
      const res = await bet(ticket.key, ticket.amount);
      if (!res?.status) return false;
    }
    notifySuccess(`${tickets.length} ticket line${tickets.length > 1 ? "s" : ""} placed for period ${periodOf(round)}`);
    return true;
  };

  const lastResult = round?.status === "settled" && !revealing ? round.result : null;
  const history = t.history.slice(0, 10);
  const price = Math.max(20, t.config?.min_bet ?? 20);

  return (
    <Cabinet theme={quick ? "neon" : colour ? "neon" : "midnight"}>
      <TopStrip />
      <div className="px-3 pb-4 pt-1 sm:px-5 sm:pb-5">
        <Logo font={quick ? "orbitron" : "cinzel"} className="text-[clamp(22px,min(5.5vw,5vh),44px)]">
          {quick ? "Quick 3D" : colour ? "Color Prediction" : "Instant Lottery"}
        </Logo>
        {/* Rooms */}
        <div className={cn("mx-auto mt-3 grid max-w-[720px] gap-1.5", rooms.length < 2 && "hidden")} style={{ gridTemplateColumns: `repeat(${rooms.length}, minmax(0,1fr))` }}>
          {rooms.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onRoom(key)}
              className={cn("flex flex-col items-center rounded-xl border py-2 text-xs font-black", key === roomKey ? "border-amber-200 bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950" : "border-white/10 bg-white/5 text-white/80")}
            >
              <span className="text-[10px] font-bold opacity-80">{quick ? "Draw every" : "Lottery"}</span>
              {label}
            </button>
          ))}
        </div>

        <div className="mx-auto mt-3 grid max-w-[1000px] grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start">
          <div className="min-w-0 space-y-3">
        {/* Period, timer and the draw. */}
        <div className="relative grid grid-cols-1 items-center gap-3 rounded-2xl sm:grid-cols-[1fr_auto] border border-white/10 bg-gradient-to-r from-white/10 to-white/[0.03] p-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">Period</p>
            <p className="truncate font-display text-sm font-black tabular-nums text-white">{periodOf(round)}</p>
            <div className="mt-2">
              {quick ? (
                <DigitDrums digits={lastResult?.digits ?? (history[0]?.winner ? history[0].winner.split("").map(Number) : null)} spinning={revealing} />
              ) : (
                <div className="flex items-center gap-2">
                  {colour && (
                    <span className="mr-1 flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] font-bold text-white/80">
                      <span aria-hidden="true">👤</span> {players}
                    </span>
                  )}
                  {revealing ? (
                    <span className="animate-pulse font-display text-sm font-black text-amber-200">Drawing…</span>
                  ) : (
                    history.slice(0, 5).map((h) => <NumberBall key={h.round_no} n={Number(String(h.winner).slice(1))} size={30} />)
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">{open ? "Time remaining" : "Betting closed"}</p>
            <Clock seconds={open ? left : 0} />
          </div>
          {revealing && !quick && round?.result && (
            <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/60 backdrop-blur-sm">
              <NumberBall n={round.result.number} size={74} className="ga-drop-in" />
            </div>
          )}
          <ResultPlate result={result} />
        </div>

{!quick && (
        <div>
          {quick ? (
            <Quick3dTickets odds={{ single: odds["A-0"] ?? 9.3, double: odds["AB-00"] ?? 93, triple: odds["ABC-000"] ?? 930 }} price={price} disabled={!open} onPlace={placeTickets} />
          ) : (
            <>
              <ColourBoard
                onBet={(key) => bet(key, chip)}
                stakeOf={stakeOf}
                odds={odds}
                disabled={!open}
                sizes={!colour}
                oddsLabel={colour ? (key, o) => (key === "violet" || key.startsWith("n") ? fx(o) : `${fx(o)} or ${fx(o * 0.8)}`) : undefined}
                hit={lastResult ? new Set(lastResult.colours.concat([`n${lastResult.number}`, lastResult.size].filter(Boolean))) : new Set()}
              />
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {CHIP_VALUES.map((v) => (
                  <Chip key={v} value={v} size={40} selected={chip === v} onClick={() => setChip(v)} />
                ))}
                <span className="ml-2 rounded-xl bg-black/40 px-3 py-1.5 text-[11px] text-white/80">
                  This period <b className="block font-display text-sm text-white">{formatINR(mineNow.reduce((s, b) => s + b.amount, 0))}</b>
                </span>
              </div>
            </>
          )}
        </div>

        )}
          </div>
          <div className="min-w-0 space-y-3">
{quick && (
        <div>
          {quick ? (
            <Quick3dTickets odds={{ single: odds["A-0"] ?? 9.3, double: odds["AB-00"] ?? 93, triple: odds["ABC-000"] ?? 930 }} price={price} disabled={!open} onPlace={placeTickets} />
          ) : (
            <>
              <ColourBoard
                onBet={(key) => bet(key, chip)}
                stakeOf={stakeOf}
                odds={odds}
                disabled={!open}
                sizes={!colour}
                oddsLabel={colour ? (key, o) => (key === "violet" || key.startsWith("n") ? fx(o) : `${fx(o)} or ${fx(o * 0.8)}`) : undefined}
                hit={lastResult ? new Set(lastResult.colours.concat([`n${lastResult.number}`, lastResult.size].filter(Boolean))) : new Set()}
              />
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {CHIP_VALUES.map((v) => (
                  <Chip key={v} value={v} size={40} selected={chip === v} onClick={() => setChip(v)} />
                ))}
                <span className="ml-2 rounded-xl bg-black/40 px-3 py-1.5 text-[11px] text-white/80">
                  This period <b className="block font-display text-sm text-white">{formatINR(mineNow.reduce((s, b) => s + b.amount, 0))}</b>
                </span>
              </div>
            </>
          )}
        </div>

        )}
        {/* Results */}
        <div className="overflow-hidden rounded-2xl border border-white/10">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2 bg-white/10 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white/70">
            <span>Period</span>
            <span>Number</span>
            <span className="w-16 text-right">{quick ? "" : colour ? "Price" : "Big/Small"}</span>
          </div>
          {history.map((h) => {
            const n = quick ? h.winner : Number(String(h.winner).slice(1));
            return (
              <div key={h.round_no} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-t border-white/5 px-3 py-1.5 text-xs text-white/85">
                <span className="truncate tabular-nums">{String(h.round_no).padStart(5, "0")}</span>
                {quick ? <span className="font-display font-black tracking-[0.3em] text-amber-200">{n}</span> : <NumberBall n={n} size={24} />}
                <span className="w-16 text-right font-bold tabular-nums">{quick ? "" : colour ? (h.price ?? "—") : n >= 5 ? "Big" : "Small"}</span>
              </div>
            );
          })}
        </div>
          </div>
        </div>
      </div>
    </Cabinet>
  );
}

/** Instant Lottery / Quick 3D: timed rooms; `game` is a room key (or the family name). */
export default function TimedLotteryPage({ game }) {
  const navigate = useNavigate();
  const family = familyOf(game);
  const rooms = ROOMS[family];
  const roomKey = rooms.some(([k]) => k === game) ? game : rooms[family === "quick3d" ? 0 : 1][0];
  const quick = family === "quick3d";
  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="mx-auto w-full min-w-0 max-w-[1100px]">
        <Room key={roomKey} roomKey={roomKey} family={family} rooms={rooms} onRoom={(k) => navigate(`/tables/${k}`, { replace: true })} />
      </div>
      <aside className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
        <p className="text-sm font-semibold text-foreground">How to play</p>
        {family === "colorpredict" ? (
          <p>
            A number from 0 to 9 is drawn every minute. Pick a chip and tap Green, Violet, Red or a number before the countdown ends. Green wins on 1, 3, 5, 7, 9
            and Red on 0, 2, 4, 6, 8 (paying the lower multiplier on 5 and 0, the violet numbers); Violet wins on 0 and 5; a number pays x9.30.
          </p>
        ) : quick ? (
          <p>
            Each period draws three digits, A, B and C. Buy tickets on one position&apos;s digit (pays x9.30), two positions&apos; digits (AB, AC or BC: x93) or
            all three in order (ABC: x930). Add tickets to the cart, then Place bet before the timer runs out. Choose a draw every 1.5, 3 or 5 minutes.
          </p>
        ) : (
          <p>
            Each period draws one number from 0 to 9. Pick a chip and tap Green, Violet, Red, a number, Big or Small to bet before the timer runs out. Odd numbers
            are green, even red, and 0 and 5 also violet; 5-9 are Big. Rooms draw every 30 seconds, 1, 3 or 5 minutes.
          </p>
        )}
        <p>Return to player 93%: every bet pays its exact odds.</p>
      </aside>
    </div>
  );
}
