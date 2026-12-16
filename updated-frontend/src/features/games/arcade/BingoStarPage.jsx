import { useEffect, useMemo, useState } from "react";
import { Gift, Plus, RefreshCw, Sparkles, X, Zap } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { useStepGame } from "@/features/games/arcade/use-step-game";
import { ActionButton, BetConsole, Cabinet, GamePage, Logo, ResultPlate, TopStrip, fx, sleep, useFlash } from "@/features/games/art/kit";
import { sfx } from "@/features/games/art/sfx";
import { cn, formatINR } from "@/lib/utils";

const BALL_HUES = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"];

const newTicket = () => {
  const t = new Array(15).fill(0);
  for (let c = 0; c < 5; c += 1) {
    const pool = Array.from({ length: 18 }, (_, i) => c * 18 + i + 1).sort(() => Math.random() - 0.5);
    const picked = pool.slice(0, 3).sort((a, b) => a - b);
    for (let r = 0; r < 3; r += 1) t[r * 5 + c] = picked[r];
  }
  return t;
};
const cellsOf = (mask) => Array.from({ length: 15 }, (_, i) => i).filter((i) => (mask >> i) & 1);

function Ball({ n, special, size = 34 }) {
  const hue = special === "gold" ? "#f5c542" : special === "silver" ? "#cbd5e1" : BALL_HUES[Math.floor((n - 1) / 18)];
  return (
    <span
      className={cn("ga-drop-in relative flex shrink-0 items-center justify-center rounded-full font-display font-black tabular-nums text-slate-900", special && "ring-2 ring-white/80")}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `radial-gradient(circle at 32% 28%, #fff 0 10%, ${hue} 48%, #111 125%)`, boxShadow: special ? `0 0 14px ${hue}` : "0 3px 8px rgba(0,0,0,.45)" }}
    >
      <span className="flex size-[64%] items-center justify-center rounded-full bg-white/95">{n}</span>
    </span>
  );
}

function PatternIcon({ mask, active, near }) {
  const on = new Set(cellsOf(mask));
  return (
    <div className={cn("grid grid-cols-5 gap-px rounded-[4px] border p-px", active ? "border-amber-200 bg-amber-200" : near ? "border-amber-400/70 bg-amber-400/30" : "border-orange-300/50 bg-black/40")}>
      {Array.from({ length: 15 }, (_, i) => (
        <span key={i} className={cn("h-[5px] w-[7px] rounded-[1px] sm:h-[6px] sm:w-[8px]", on.has(i) ? (active ? "bg-amber-600" : "bg-orange-500") : "bg-black/60")} />
      ))}
    </div>
  );
}

function Ticket({ numbers, marked, specials, wonCells, nearCells, per, onNew, onRemove, locked, win }) {
  return (
    <div className="overflow-hidden rounded-xl border border-amber-200/30 bg-[linear-gradient(180deg,#fff7e8,#f3e2c4)] shadow-[0_8px_18px_rgba(0,0,0,.4)]">
      <div className="flex items-center justify-between bg-gradient-to-r from-[#7a1d3a] to-[#4a0f26] px-2 py-1 text-[10px] font-bold text-rose-100">
        <span>Bet {formatINR(per)}</span>
        {win > 0 ? (
          <span className="rounded bg-amber-300 px-1.5 text-amber-950">{formatINR(win * per)}</span>
        ) : (
          !locked && (
            <span className="flex gap-1">
              <button type="button" onClick={onNew} className="rounded bg-white/15 p-0.5 hover:bg-white/25" aria-label="New numbers">
                <RefreshCw className="size-3" />
              </button>
              {onRemove && (
                <button type="button" onClick={onRemove} className="rounded bg-white/15 p-0.5 hover:bg-white/25" aria-label="Remove ticket">
                  <X className="size-3" />
                </button>
              )}
            </span>
          )
        )}
      </div>
      <div className="grid grid-cols-5">
        {numbers.map((n, i) => {
          const hit = marked.has(n);
          const sp = n === specials?.gold ? "gold" : n === specials?.silver ? "silver" : null;
          return (
            <div key={i} className={cn("relative flex aspect-[1.1] items-center justify-center border-b border-r border-[#d9c39b] font-display text-[clamp(11px,2.4vw,17px)] sm:aspect-[2.1] font-black tabular-nums text-[#4a2d1a]", wonCells.has(i) && "bg-amber-300/70", nearCells.has(i) && !hit && "animate-pulse bg-orange-300/40")}>
              {hit && (
                <span
                  className="ga-pop-in absolute inset-[12%] rounded-full"
                  style={{ background: sp === "gold" ? "radial-gradient(circle,#fde68a,#d97706)" : sp === "silver" ? "radial-gradient(circle,#f8fafc,#94a3b8)" : "radial-gradient(circle,rgba(225,29,72,.85),rgba(159,18,57,.9))" }}
                />
              )}
              <span className={cn("relative", hit && "text-white")}>{n}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Bingo Star: 1 to 4 tickets, 45 balls drawn; complete patterns to win.
// Silver balls double and gold balls triple the patterns they are in; the
// Bonus pattern opens a pick of nine prizes; extra balls can be bought when
// patterns are one number away.
export default function BingoStarPage() {
  const game = useArcade("bingostar");
  const step = useStepGame(game, (p) => (p?.extras?.length ?? 0) + (p?.bonus?.filter((b) => b.value != null).length ?? 0));
  const [amount, setAmount] = useState(10);
  const [tickets, setTickets] = useState(() => [newTicket(), newTicket(), newTicket(), newTicket()]);
  const [shown, setShown] = useState(0); // balls revealed so far
  const [drawing, setDrawing] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [bonusCells, setBonusCells] = useState(null);
  const [result, showResult] = useFlash(2800);
  const { play } = step;
  const info = game.config?.info;
  const patterns = info?.patterns ?? [];

  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  // A game left open resumes with every ball shown.
  useEffect(() => {
    if (play?.status === "active" && play.tickets && !drawing) {
      setTickets(play.tickets);
      setShown((play.drawn?.length ?? 0) + (play.extras?.length ?? 0));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play?._id]);

  const balls = play ? [...(play.drawn ?? []), ...(play.extras ?? [])] : [];
  const marked = new Set(balls.slice(0, shown));
  const inGame = play?.status === "active" || drawing;
  const results = shown >= balls.length ? (play?.results ?? []) : [];

  // Cells to light: won patterns and one-away near misses, per ticket.
  const lights = (ticketIndex) => {
    const won = new Set();
    const near = new Set();
    const t = (inGame || play) && play?.tickets ? play.tickets[ticketIndex] : null;
    if (!t) return { won, near };
    const m = t.reduce((acc, n, i) => (marked.has(n) ? acc | (1 << i) : acc), 0);
    for (const p of patterns) {
      const missing = cellsOf(p.mask).filter((i) => !((m >> i) & 1));
      if (missing.length === 0 && results[ticketIndex]?.paid?.some((x) => x.key === p.key)) cellsOf(p.mask).forEach((i) => won.add(i));
      else if (missing.length === 1 && shown >= (play?.drawn?.length ?? 0)) near.add(missing[0]);
    }
    return { won, near };
  };
  const wonKeys = new Set(results.flatMap((r) => r.paid?.map((p) => p.key) ?? []));
  const nearKeys = useMemo(() => {
    const keys = new Set();
    if (!play?.tickets || drawing) return keys;
    for (const t of play.tickets) {
      const m = t.reduce((acc, n, i) => (marked.has(n) ? acc | (1 << i) : acc), 0);
      for (const p of patterns) if (cellsOf(p.mask).filter((i) => !((m >> i) & 1)).length === 1) keys.add(p.key);
    }
    return keys;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, shown, drawing]);

  const reveal = async (from, to, data) => {
    setDrawing(true);
    for (let i = from; i < to; i += 1) {
      setShown(i + 1);
      const n = [...data.drawn, ...data.extras][i];
      if (data.tickets.some((t) => t.includes(n))) sfx.coin();
      else sfx.ball();
      await sleep(turbo ? 45 : 170);
    }
    setDrawing(false);
  };

  const ended = (data) => {
    const total = data.payout ?? 0;
    showResult({ win: total, multiplier: data.amount ? total / data.amount : 0, label: "No pattern" });
  };

  const draw = async () => {
    if (inGame || step.busy) return;
    setShown(0);
    setBonusCells(null);
    const data = await step.start({ amount, tickets });
    if (!data) return;
    await reveal(0, data.drawn.length, data);
    if (data.status !== "active") ended(data);
  };
  const buyExtra = async () => {
    const before = balls.length;
    const data = await step.act({ extra: true }, "extra");
    if (!data) return;
    sfx.chip();
    await reveal(before, before + 1, data);
    if (data.status !== "active") ended(data);
  };
  const pickBonus = async (cell) => {
    const data = await step.act({ cell }, "bonus");
    if (!data) return;
    const b = data.bonus.filter((x) => x.value != null).at(-1);
    setBonusCells({ cells: b.cells, pick: b.pick });
    sfx.bigWin();
    await sleep(2200);
    setBonusCells(null);
    if (data.status !== "active") ended(data);
  };
  const finish = async (end) => {
    const data = end ? await step.act({ end: true }, "end") : await step.collect();
    if (data) ended(data);
  };

  const per = play?.per ?? amount;
  const showTickets = play?.tickets && (inGame || shown > 0) ? play.tickets : tickets;
  const locked = inGame;
  const phase = drawing ? "drawing" : play?.status === "active" ? play.phase : "idle";
  const winNow = play?.status === "active" ? play.win : 0;

  const cabinet = (
    <Cabinet theme="midnight">
      <TopStrip />
      <div className="px-2.5 pb-4 pt-1 sm:px-5 sm:pb-5">
        <Logo className="flex items-center justify-center gap-2 text-[clamp(22px,min(6vw,5vh),48px)]">
          Bingo <Sparkles className="size-[0.7em] text-amber-300" /> Star
        </Logo>

        {/* Patterns and what they pay. */}
        <div className="mx-auto mt-2 grid max-w-[920px] grid-cols-5 gap-1 sm:grid-cols-7 sm:gap-1.5">
          {patterns.map((p) => (
            <div key={p.key} className={cn("flex flex-col items-center gap-0.5 rounded-lg px-0.5 py-0.5 sm:px-1 sm:py-1", wonKeys.has(p.key) ? "bg-amber-300/25 ring-1 ring-amber-300" : "bg-black/25")}>
              <span className={cn("text-[10px] font-black tabular-nums", p.key === "bonus" ? "text-fuchsia-300" : "text-amber-100")}>{p.multiplier ? `${floorFx(p.multiplier)}` : "Bonus"}</span>
              <PatternIcon mask={p.mask} active={wonKeys.has(p.key)} near={nearKeys.has(p.key)} />
            </div>
          ))}
        </div>

        {/* The ball tray. */}
        <div className="mx-auto mt-2 flex max-w-[920px] items-center gap-2 rounded-full border border-amber-300/30 bg-black/40 px-2 py-1.5">
          <span className="ga-plate shrink-0 rounded-full px-2.5 py-1 font-display text-xs font-black tabular-nums text-amber-100">
            {shown}/{balls.length || info?.drawn || 45}
          </span>
          <div className="flex min-w-0 flex-1 flex-row-reverse justify-end gap-1 overflow-hidden">
            {balls.slice(0, shown).map((n) => (
              <Ball key={n} n={n} size={30} special={n === play?.specials?.gold ? "gold" : n === play?.specials?.silver ? "silver" : null} />
            )).reverse()}
          </div>
        </div>

        {/* Tickets. */}
        <div className="relative mx-auto mt-3 grid max-w-[920px] grid-cols-2 gap-1.5 sm:gap-2">
          {showTickets.map((numbers, i) => {
            const { won, near } = lights(i);
            return (
              <Ticket
                key={i}
                numbers={numbers}
                marked={marked}
                specials={play?.specials}
                wonCells={won}
                nearCells={near}
                per={per}
                win={results[i]?.win ?? 0}
                locked={locked}
                onNew={() => setTickets((ts) => ts.map((t, k) => (k === i ? newTicket() : t)))}
                onRemove={tickets.length > 1 ? () => setTickets((ts) => ts.filter((_, k) => k !== i)) : null}
              />
            );
          })}
          {!locked && tickets.length < 4 && (
            <button type="button" onClick={() => setTickets((ts) => [...ts, newTicket()])} className="flex min-h-24 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-amber-200/30 text-sm font-bold text-amber-100/70 hover:bg-white/5">
              <Plus className="size-4" /> Add ticket
            </button>
          )}
          <ResultPlate result={result} />

          {/* Bonus pick. */}
          {phase === "bonus" || bonusCells ? (
            <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-black/70 backdrop-blur-sm">
              <div className="ga-pop-in w-[min(92%,360px)] rounded-2xl border-2 border-fuchsia-300/60 bg-gradient-to-b from-fuchsia-900 to-[#2a0b2b] p-4 text-center shadow-2xl">
                <p className="ga-gold-text font-['Cinzel'] text-xl font-black">Bonus!</p>
                <p className="mb-3 text-xs text-fuchsia-100/80">Pick one prize: x30 to x500 your ticket&apos;s bet</p>
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 9 }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={Boolean(bonusCells) || Boolean(step.busy)}
                      onClick={() => pickBonus(i)}
                      className={cn(
                        "ga-btn-3d flex aspect-square items-center justify-center rounded-xl text-lg font-black",
                        bonusCells ? (bonusCells.pick === i ? "bg-gradient-to-b from-amber-200 to-amber-500 text-amber-950" : "bg-white/10 text-white/60") : "bg-gradient-to-b from-fuchsia-400 to-fuchsia-700 text-white",
                      )}
                    >
                      {bonusCells ? `x${bonusCells.cells[i]}` : <Gift className="size-7" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Console. */}
        <div className="mx-auto mt-3 max-w-[920px]">
          {phase === "extra" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="ga-plate flex items-center justify-center rounded-xl px-3 py-2 text-center text-xs text-amber-100/90 sm:col-span-3">
                Patterns one number away · {play.extras.length}/{info?.max_extra ?? 10} extra balls · win now <b className="ml-1 text-amber-200">{formatINR(winNow)}</b>
              </div>
              <ActionButton tone="blue" onClick={buyExtra} disabled={Boolean(step.busy)} loading={step.busy === "extra"}>
                Extra ball · {formatINR(play.offer)}
              </ActionButton>
              {winNow > 0 ? (
                <ActionButton tone="green" className="sm:col-span-2" onClick={() => finish(false)} disabled={Boolean(step.busy)}>
                  Collect {formatINR(winNow)}
                </ActionButton>
              ) : (
                <ActionButton tone="red" className="sm:col-span-2" onClick={() => finish(true)} disabled={Boolean(step.busy)}>
                  End game
                </ActionButton>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_220px]">
              <BetConsole amount={amount} setAmount={setAmount} config={game.config} disabled={locked} label={`Per ticket · total ${formatINR(amount * tickets.length)}`} />
              <div className="flex justify-center gap-2">
                <button type="button" disabled={locked} onClick={() => setTickets((ts) => ts.map(() => newTicket()))} className="ga-btn-3d flex h-11 items-center gap-1 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-800 px-3 text-[11px] font-black uppercase text-white">
                  <RefreshCw className="size-4" /> New
                </button>
                <button
                  type="button"
                  onClick={() => setTurbo((t) => !t)}
                  aria-pressed={turbo}
                  className={cn("ga-btn-3d flex size-11 items-center justify-center rounded-xl", turbo ? "bg-gradient-to-b from-amber-300 to-orange-600 text-amber-950" : "bg-gradient-to-b from-slate-500 to-slate-700 text-white")}
                  aria-label="Turbo"
                >
                  <Zap className="size-5" />
                </button>
              </div>
              <ActionButton tone="green" onClick={draw} disabled={locked || Boolean(step.busy) || !game.config?.enabled} loading={step.busy === "start"}>
                Draw · {formatINR(amount * tickets.length)}
              </ActionButton>
            </div>
          )}
        </div>
      </div>
    </Cabinet>
  );

  return (
    <GamePage
      game={game}
      cabinet={cabinet}
      rules={
        <>
          <p>
            Play 1 to 4 tickets (the bet is per ticket; change any ticket&apos;s numbers or remove it before you draw). Press Draw: 45 of the 90 balls are drawn and
            marked on your tickets. Each pattern you complete pays its multiplier times the ticket&apos;s bet; a pattern inside a bigger completed one is paid as the
            bigger one only.
          </p>
          <p>
            A silver ball doubles, and a gold ball triples, any completed pattern it is in. Complete the Bonus pattern to pick one of nine prizes (x30 to x500).
            When patterns are one number away you can buy extra balls (up to 10) at the price shown, then collect.
          </p>
        </>
      }
      describe={(row) => `${row.result?.tickets?.length ?? row.params?.tickets?.length ?? "?"} ticket(s)`}
    />
  );
}

function floorFx(m) {
  return m >= 100 ? `${Math.floor(m)}x` : fx(m);
}
