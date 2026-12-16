import { useEffect, useState } from "react";

import { Avatar } from "@/features/games/board/shared";
import { presets, seatSpots } from "@/features/games/board/poker-utils";
import { RummyCard } from "@/features/games/board/RummyCard";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// The poker table both Sit & Go and cash tables use: seats round an oval
// (the player's own at the bottom), the dealer button and blinds, each
// player's bet in front of them, the board and the pot in the middle, and
// the action bar for the player whose turn it is.

/** The action bar: fold, check or call, and a raise with presets. */
function ActionBar({ view, onAct, sending, fmt, step, tick }) {
  const o = view.options;
  const h = view.hand;
  const me = view.my_seat;
  const myBet = h?.bets?.[me] ?? 0;
  const [to, setTo] = useState(o?.raise?.min ?? 0);
  // Back to the minimum only when the betting changes (not on every refresh of the same turn).
  const turnKey = `${h?.board?.length ?? 0}-${h?.current_bet ?? 0}-${o?.raise?.min ?? ""}-${o?.raise?.max ?? ""}`;
  useEffect(() => {
    if (o?.raise) setTo(o.raise.min);
    // Keyed on the turn, not the options object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey]);
  if (!o) return null;
  const quick = presets({ options: o, pot: h?.pot ?? 0, myBet, step });
  const sure = (v) => Math.min(o.raise?.max ?? v, Math.max(o.raise?.min ?? v, Number(v) || 0));
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-black/40 p-2.5">
      {o.raise && (
        <div className="flex flex-wrap items-center gap-1.5">
          {quick.map(([label, v]) => (
            <button key={label} type="button" onClick={() => setTo(v)} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", to === v ? "border-amber-300 bg-amber-300/20 text-amber-100" : "border-white/15 text-white/75 hover:bg-white/10")}>
              {label}
            </button>
          ))}
          <input
            type="range"
            min={o.raise.min}
            max={o.raise.max}
            step={tick}
            value={to}
            onChange={(e) => setTo(sure(e.target.value))}
            className="h-1.5 min-w-[120px] flex-1 accent-amber-400"
            aria-label="Raise to"
          />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" className="h-12 border border-rose-300/50 bg-rose-500/20 font-black text-white hover:bg-rose-500/35" disabled={sending} onClick={() => onAct({ type: "fold" })}>
          Fold
        </Button>
        <Button variant="secondary" className="h-12 font-black" disabled={sending} onClick={() => onAct({ type: o.check ? "check" : "call" })}>
          {o.check ? "Check" : `Call ${fmt(o.call)}`}
        </Button>
        <Button className="h-12 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending || !o.raise} onClick={() => onAct(to >= o.raise.max ? { type: "allin" } : { type: "raise", to })}>
          {!o.raise ? "Raise" : to >= o.raise.max ? `${o.limit === "pot" ? (o.bet ? "Bet pot" : "Raise pot") : "All in"} ${fmt(o.raise.max)}` : `${o.bet ? "Bet" : "Raise to"} ${fmt(to)}`}
        </Button>
      </div>
    </div>
  );
}

/** What the last hand ended with: who won what, and with which hand. */
const resultText = (view, fmt) => {
  const r = view.hand?.result;
  if (!view.hand?.done || !r) return null;
  const name = (seat) => (seat === view.my_seat ? "You" : view.seats[seat]?.name ?? `Seat ${seat + 1}`);
  return r.pots
    .filter((p) => p.amount > 0)
    .map((p) => {
      const who = p.winners.map(name).join(" & ");
      const hand = r.showdown ? r.hands?.[p.winners[0]]?.name : null;
      return `${who} ${p.winners.length > 1 ? "split" : p.winners[0] === view.my_seat ? "win" : "wins"} ${fmt(p.amount)}${hand ? ` with ${hand.toLowerCase()}` : ""}`;
    })
    .join(" · ");
};

export function PokerTable({ view, serverNow, onAct, sending, fmt, step = 1, tick = 1, children }) {
  const h = view.hand;
  const n = view.seats.length;
  const spots = seatSpots(n);
  const me = view.my_seat;
  const rel = (seat) => (me >= 0 ? (seat - me + n) % n : seat);
  const turnLeft = view.turn_ends_at ? new Date(view.turn_ends_at).getTime() - serverNow : 0;
  const won = h?.done && h.result ? new Set(h.result.pots.flatMap((p) => p.winners)) : new Set();
  const cardsOf = (seat) => view.shown?.[seat] ?? (seat === me ? view.hole : null);
  const result = resultText(view, fmt);
  const omaha = view.game === "omaha";

  return (
    <div className="space-y-3">
      <div className="relative mx-auto mb-16 mt-9 aspect-[4/3] w-full max-w-[720px] sm:aspect-[16/10]">
        {/* The felt. */}
        <div className="pk-table absolute inset-[9%_7%] rounded-[50%]" />
        {/* The board and the pot. */}
        <div className="absolute left-1/2 top-[44%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5">
          <div className="flex gap-1">
            {Array.from({ length: 5 }, (_, i) => {
              const card = h?.board?.[i];
              const best = h?.done && h.result?.showdown && h.result.hands?.[h.result.pots[0]?.winners[0]]?.cards?.includes(card);
              return card ? (
                <RummyCard key={`${i}-${card}`} card={card} w={38} className={cn("sl-pop", best && "ring-2 ring-amber-300")} />
              ) : (
                <div key={i} className="h-[53px] w-[38px] rounded-md border border-dashed border-white/20" />
              );
            })}
          </div>
          <p className="rounded-full bg-black/45 px-3 py-0.5 font-display text-sm font-black tabular-nums text-amber-200">Pot {fmt(h?.pot ?? 0)}</p>
          {result && <p className="max-w-[260px] text-center text-[11px] font-bold text-white drop-shadow sm:max-w-[360px] sm:text-xs">{result}</p>}
        </div>

        {/* The seats. */}
        {view.seats.map((s, seat) => {
          const spot = spots[rel(seat)];
          if (!s) {
            return (
              <div key={seat} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
                <span className="rounded-full border border-dashed border-white/20 px-2 py-1 text-[10px] font-bold text-white/40">Empty</span>
              </div>
            );
          }
          const acting = h && !h.done && h.to_act === seat;
          const cards = cardsOf(seat);
          const showBacks = !cards && s.dealt && !s.folded && h && (!h.done || !view.shown?.[seat]);
          const betX = spot.x + (50 - spot.x) * 0.42;
          const betY = spot.y + (46 - spot.y) * 0.42;
          return (
            <div key={seat}>
              <div className={cn("absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center", (s.folded || s.out) && "opacity-50")} style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
                <div className="relative">
                  <Avatar player={s.player} turn={acting} left={Math.max(0, turnLeft)} total={view.turn_seconds * 1000} size={seat === me ? 46 : 40} />
                  {h && h.button === seat && <span className="absolute -right-2 -top-1 flex size-5 items-center justify-center rounded-full bg-white text-[10px] font-black text-slate-900 shadow">D</span>}
                  {h && !h.done && (h.sb === seat || h.bb === seat) && <span className="absolute -left-2 -top-1 rounded-full bg-sky-500 px-1 text-[9px] font-black text-white">{h.sb === seat ? "SB" : "BB"}</span>}
                </div>
                <div className={cn("mt-0.5 rounded-lg px-2 py-0.5 text-center leading-tight", won.has(seat) ? "bg-amber-400 text-amber-950" : "bg-black/60 text-white")}>
                  <p className="max-w-[86px] truncate text-[11px] font-bold">{seat === me ? "You" : s.name}</p>
                  <p className="font-display text-[11px] font-black tabular-nums">{s.outText ?? (s.allin ? "ALL IN" : fmt(s.chips))}</p>
                </div>
                {(cards || showBacks) && (
                  <div className={cn("mt-0.5 flex", seat === me ? (omaha ? "-space-x-4" : "") : omaha ? "-space-x-4" : "-space-x-3")}>
                    {(cards ?? Array(omaha ? 4 : 2).fill(null)).map((c, i, all) => {
                      // Fan the player's own cards a little.
                      const tilt = seat === me ? (i - (all.length - 1) / 2) * (omaha ? 5 : 12) : 0;
                      return <RummyCard key={i} card={c} w={seat === me ? (omaha ? 36 : 40) : omaha ? 20 : 24} style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined} className={cn(seat === me && !omaha && i === 1 && "-ml-2")} />;
                    })}
                  </div>
                )}
                {h?.done && view.shown?.[seat] && h.result?.hands?.[seat] && <p className="mt-0.5 rounded bg-black/60 px-1 text-[9px] font-bold text-amber-200">{h.result.hands[seat].name}</p>}
              </div>
              {s.bet > 0 && (
                <div className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5" style={{ left: `${betX}%`, top: `${betY}%` }}>
                  <span className="tp-chip size-3.5 rounded-full" />
                  <span className="font-display text-[11px] font-black tabular-nums text-white">{fmt(s.bet)}</span>
                </div>
              )}
            </div>
          );
        })}
        {children}
      </div>
      <ActionBar view={view} onAct={onAct} sending={sending} fmt={fmt} step={step} tick={tick} />
    </div>
  );
}
