import { useEffect, useState } from "react";
import { Clock, Crown, DoorOpen, Loader2, Trophy, Users } from "lucide-react";

import { SEAT_COLORS, mmss, money, place } from "@/features/games/board/board-utils";
import { PAWN } from "@/features/games/board/geometry";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { OnTop } from "@/features/games/shared/FitScreen";

// What the multiplayer board games' pages share: the die, a player's seat
// with its turn clock, the live match, the waiting room, leaving, the result
// and the lobby of tables.

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** A die: its face, or tumbling while `rolling`. */
export function Die({ face, rolling, size = 64, active, onClick, label }) {
  const [shown, setShown] = useState(face ?? 6);
  useEffect(() => {
    if (!rolling) {
      if (face) setShown(face);
      return undefined;
    }
    const timer = setInterval(() => setShown(1 + Math.floor(Math.random() * 6)), 75);
    return () => clearInterval(timer);
  }, [rolling, face]);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={label}
      className={cn("sl-die relative block shrink-0 rounded-[22%]", rolling && "sl-die-roll", active && "sl-die-ready")}
      style={{ width: size, height: size, padding: size * 0.14 }}
    >
      <span className="grid size-full grid-cols-3 grid-rows-3">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className="flex items-center justify-center">
            {PIPS[shown].includes(i) && <span className={cn("block aspect-square w-[72%] rounded-full shadow-[inset_0_2px_2px_rgba(0,0,0,.45)]", shown === 1 ? "bg-rose-600" : "bg-slate-900")} />}
          </span>
        ))}
      </span>
    </button>
  );
}

/** A player's round avatar in their colour, with their turn's clock round it. */
export function Avatar({ player, turn, left, total, size = 48 }) {
  const [light, main] = PAWN[player.color] ?? PAWN.red;
  const R = 22;
  const C = 2 * Math.PI * R;
  const k = turn && total > 0 ? Math.max(0, Math.min(1, left / total)) : 1;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 52 52" className="absolute inset-0 size-full -rotate-90">
        <circle cx="26" cy="26" r={R} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="4" />
        {turn && <circle cx="26" cy="26" r={R} fill="none" stroke={k < 0.3 ? "#f87171" : "#fde047"} strokeWidth="4" strokeDasharray={C} strokeDashoffset={C * (1 - k)} strokeLinecap="round" />}
      </svg>
      <div className="absolute inset-[12%] flex items-center justify-center rounded-full font-['Lilita_One'] text-lg text-white shadow-inner" style={{ background: `radial-gradient(circle at 35% 30%, ${light}, ${main})` }}>
        {player.name?.[0]?.toUpperCase() ?? "?"}
      </div>
    </div>
  );
}

/** What a player's seat says under their name once they are out of play (nothing while they play). */
export const OutText = ({ player }) =>
  player.state === "finished" ? (
    <span className="text-amber-300">Home · {place(player.rank)}</span>
  ) : player.state === "left" ? (
    "Left"
  ) : player.state === "removed" ? (
    "Out (missed turns)"
  ) : player.state === "dropped" ? (
    player.packed ? "Packed" : player.wrong_show ? "Wrong declaration" : "Dropped"
  ) : null;


export function Banner({ banner }) {
  if (!banner) return null;
  return (
    <div key={banner.key} className="pointer-events-none absolute inset-x-0 top-[40%] flex justify-center">
      <span className={cn("sl-banner rounded-2xl border-2 px-5 py-2 font-['Lilita_One'] text-xl text-white shadow-xl sm:text-2xl", banner.tone === "good" ? "border-emerald-200 bg-emerald-600/90" : banner.tone === "bad" ? "border-rose-200 bg-rose-600/90" : "border-sky-200 bg-sky-700/90")}>
        {banner.text}
      </span>
    </div>
  );
}

/** The 3-2-1 over the board before the first turn. */
export function StartCountdown({ match, startIn }) {
  if (!(startIn > 0 && match.status === "playing")) return null;
  const first = match.players[match.turn];
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/55 text-white">
      <p className="font-['Lilita_One'] text-2xl">Match found!</p>
      <p key={Math.ceil(startIn / 1000)} className="sl-pop font-['Lilita_One'] text-7xl">
        {Math.ceil(startIn / 1000)}
      </p>
      <p className="text-sm font-semibold">{match.turn === match.my_seat ? "You go first" : `${first?.name} goes first`}</p>
    </div>
  );
}

/**
 * Seats filling up before the match starts; leaving here gives the entry back.
 * `subtitle` and `note` replace the prize line and the closing note (Rummy).
 */
export function WaitingRoom({ match, serverNow, onLeave, subtitle, note }) {
  const waitLeft = new Date(match.wait_until).getTime() - serverNow;
  return (
    <div className="sl-felt mx-auto w-full max-w-xl overflow-hidden rounded-[28px] border-2 border-amber-300/40 p-5 text-center text-white shadow-2xl">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-amber-200/80">{match.table_name}</p>
      <h2 className="mt-1 font-['Lilita_One'] text-3xl">Finding players…</h2>
      <p className="mt-1 text-sm text-white/80">
        {subtitle ?? `Prize ${match.prizes.map((p) => money(p)).join(" / ")}`} · {match.seats} players
      </p>
      <div className="mx-auto mt-6 grid max-w-sm gap-3" style={{ gridTemplateColumns: `repeat(${match.seats > 4 ? 3 : match.seats}, minmax(0, 1fr))` }}>
        {Array.from({ length: match.seats }, (_, i) => {
          const p = match.players[i];
          const colors = PAWN[SEAT_COLORS[match.seats === 2 ? i * 2 : i]];
          return (
            <div key={i} className="flex flex-col items-center gap-2">
              <div
                className={cn("flex size-16 items-center justify-center rounded-full border-4 font-['Lilita_One'] text-2xl", p ? "sl-pop border-white/80" : "sl-seat-wait border-dashed border-white/30")}
                style={p ? { background: `radial-gradient(circle at 35% 30%, ${colors[0]}, ${colors[1]})` } : undefined}
              >
                {p ? p.name[0]?.toUpperCase() : <Users className="size-6 text-white/40" />}
              </div>
              <p className="w-full truncate text-xs font-bold">{p ? (i === match.my_seat ? "You" : p.name) : "Waiting"}</p>
            </div>
          );
        })}
      </div>
      <p className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-white/80">
        <Loader2 className="size-4 animate-spin" /> {note ? note(mmss(waitLeft)) : <>Closes in {mmss(waitLeft)} if the table doesn&apos;t fill; your entry comes back.</>}
      </p>
      <Button variant="secondary" className="mt-4" onClick={onLeave}>
        <DoorOpen className="size-4" /> Leave (refund {money(match.entry)})
      </Button>
    </div>
  );
}

/** A match that will not be played: why, and the entry is back. */
export function CalledOff({ match, onExit, onAgain }) {
  return (
    <div className="surface-panel mx-auto max-w-md space-y-3 p-6 text-center">
      <h2 className="font-display text-xl font-bold">Match called off</h2>
      <p className="text-sm text-muted-foreground">
        {match.reason === "not_filled" ? "Not enough players joined in time." : match.reason === "switched_off" ? "The game was switched off." : "The match was called off."} Your entry of {money(match.entry)} is back in your wallet.
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onExit}>
          Lobby
        </Button>
        <Button className="flex-1" onClick={() => onAgain(match.table)}>
          Find another
        </Button>
      </div>
    </div>
  );
}

/** Leaving mid-match forfeits the entry (or what `text` says): asked first. */
export function LeaveDialog({ open, onOpenChange, entry, onLeave, text }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Leave the match?</DialogTitle>
          <DialogDescription>{text ?? <>You forfeit your {money(entry)} entry and can&apos;t come back to this match. The others play on for the prize.</>}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Stay
          </Button>
          <Button variant="destructive" onClick={onLeave}>
            Leave
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The final standings and what each player won. */
export function ResultOverlay({ match, why, onExit, onAgain, felt = "sl-felt" }) {
  const me = match.players[match.my_seat];
  const ranked = [...match.players].map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className={cn(felt, "sl-pop w-full max-w-sm rounded-[28px] border-2 border-amber-300/50 p-5 text-center text-white shadow-2xl")}>
        {me?.payout > 0 ? (
          <>
            <Crown className="mx-auto size-12 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(me.payout)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{me?.state === "left" ? "You left the match" : "Better luck next time"}</p>
        )}
        <p className="mt-1 text-xs text-white/70">{why}</p>
        <ol className="mt-4 space-y-1.5 text-left">
          {ranked.map((p) => (
            <li key={p.seat} className={cn("flex items-center justify-between rounded-xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
              <span className="flex items-center gap-2 font-bold">
                <span className="size-3 rounded-full" style={{ background: PAWN[p.color]?.[1] }} />
                {p.rank ? place(p.rank) : "—"} · {p.seat === match.my_seat ? "You" : p.name}
              </span>
              <span className={cn("font-display font-black tabular-nums", p.payout > 0 ? "text-amber-300" : "text-white/50")}>{p.payout > 0 ? money(p.payout) : p.state === "left" ? "Left" : p.state === "removed" ? "Out" : "—"}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onExit}>
            Lobby
          </Button>
          <Button className="flex-1" onClick={() => onAgain(match.table)}>
            Play again
          </Button>
        </div>
      </div>
    </div>
    </OnTop>
  );
}

/**
 * The lobby: tables by player count, what each costs and pays, and who is
 * waiting; the rules and the player's matches. `stakes(table)` replaces the
 * entry and prize figures ([left, right] as { label, value }); `netHistory`
 * shows what each match won or lost rather than the entry and the prize.
 */
export function Lobby({ data, balance, onJoin, joining, history, hero, rules, detailOf, stakes, netHistory }) {
  const [picked, setSeats] = useState(null);
  const counts = [...new Set(data.tables.map((t) => t.seats))].sort((a, b) => a - b);
  // The table size picked, else the smallest there is (a game may have no 2-player tables).
  const seats = counts.includes(picked) ? picked : counts[0];
  const tables = data.tables.filter((t) => t.seats === seats);
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <div className={cn("relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 p-5 text-white shadow-xl sm:p-7", hero.felt ?? "sl-felt")}>
        {/* Small and faint behind the text on phones, full size beside it on wider screens. */}
        <div className={cn("pointer-events-none absolute -right-4 -top-4 size-28 opacity-30 sm:-right-6 sm:-top-6 sm:size-56 sm:opacity-90", hero.art)} aria-hidden="true" />
        <p className="relative text-xs font-black uppercase tracking-[0.3em] text-amber-200/80">Multiplayer · live</p>
        <h1 className="relative mt-1 font-['Lilita_One'] text-4xl leading-none sm:text-5xl">{hero.title}</h1>
        <p className="relative mt-2 max-w-md text-sm text-white/85 sm:max-w-[60%]">{hero.text}</p>
      </div>

      <div className="flex gap-2">
        {counts.map((n) => (
          <button key={n} type="button" onClick={() => setSeats(n)} className={cn("rounded-full border px-4 py-1.5 text-sm font-bold transition-colors", seats === n ? "border-amber-300 bg-amber-300 text-amber-950" : "border-border bg-secondary/40 text-foreground hover:bg-secondary")}>
            {n} players
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tables.map((t) => {
          const short = balance != null && balance < t.entry;
          const [left, right] = stakes?.(t) ?? [
            { label: "Entry", value: money(t.entry) },
            { label: t.prizes.length > 1 ? "Prizes" : "Win", value: t.prizes.map((p) => money(p)).join(" / ") },
          ];
          return (
            <div key={t.id} className="surface-panel flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg font-bold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{detailOf ? detailOf(t) : `${t.seats} players · ${t.turn_seconds}s turns · ${t.match_minutes} min`}</p>
                </div>
                {t.waiting > 0 && (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                    <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> {t.waiting} waiting
                  </span>
                )}
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{left.label}</p>
                  <p className="font-display text-xl font-black">{left.value}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{right.label}</p>
                  <p className="font-display text-xl font-black text-amber-400">{right.value}</p>
                </div>
              </div>
              <Button onClick={() => onJoin(t)} disabled={joining != null || short}>
                {joining === t.id ? <Loader2 className="size-4 animate-spin" /> : short ? "Add money to play" : "Play"}
              </Button>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="surface-panel space-y-2 p-4 text-xs text-muted-foreground">
          <p className="text-sm font-semibold text-foreground">How it works</p>
          {rules}
        </section>
        <section className="surface-panel p-4">
          <p className="mb-2 text-sm font-semibold">My matches</p>
          {history?.length ? (
            <ul className="space-y-1.5 text-xs">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between rounded-lg bg-secondary/40 px-3 py-2">
                  <span className="truncate">
                    {h.table_name} · {h.seats}P
                  </span>
                  <span className={cn("font-bold tabular-nums", h.status === "won" ? "text-emerald-400" : h.status === "refunded" ? "text-muted-foreground" : "text-rose-400")}>
                    {h.status === "refunded" ? "Refunded" : h.status === "active" ? "In play" : netHistory ? (h.payout >= h.amount ? `+${money(h.payout - h.amount)}` : `−${money(h.amount - h.payout)}`) : h.status === "won" ? `+${money(h.payout)}` : `−${money(h.amount)}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">Your matches will show here.</p>
          )}
        </section>
      </div>
    </div>
  );
}


/** Table name, prize (or `title`), the match's clock and the way out. */
export function MatchHeader({ match, ended, matchLeft, canLeave, onLeave, title }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 pt-3 text-white sm:px-4">
      <div className="min-w-0">
        <p className="truncate text-[11px] font-black uppercase tracking-[0.2em] text-amber-200/80">{match.table_name}</p>
        <p className="flex items-center gap-1 font-['Lilita_One'] text-lg leading-tight">
          <Trophy className="size-4 text-amber-300" /> {title ?? match.prizes.map((p) => money(p)).join(" / ")}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-xs font-bold tabular-nums" title="Time left in the match">
          <Clock className="size-3.5" /> {ended ? "0:00" : mmss(matchLeft)}
        </span>
        {canLeave && (
          <Button size="sm" variant="secondary" onClick={onLeave}>
            Leave
          </Button>
        )}
      </div>
    </div>
  );
}
