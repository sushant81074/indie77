import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, DoorOpen, Loader2, Users } from "lucide-react";
import { toast } from "sonner";

import { chemmyApi } from "@/api/games";
import { refreshProfile, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { money } from "@/features/games/board/board-utils";
import { useBanner } from "@/features/games/board/board-hooks";
import { seatSpots } from "@/features/games/board/poker-utils";
import { RummyCard } from "@/features/games/board/RummyCard";
import { Avatar, Banner } from "@/features/games/board/shared";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

// Chemin de fer: baccarat where the players hold the bank in turn. The
// banker sets the bank; the punters in turn call Banco (the whole bank),
// stake part of it, or pass; the biggest stake plays the Player hand.
const COLORS = ["red", "green", "yellow", "blue", "purple", "orange", "red"];
const WIN = { player: "Player wins", banker: "Banker wins", tie: "Tie" };

/** A table kept live by its socket room, a reload on reconnect and a slow poll. */
function useChemmyTable(id) {
  const [table, setTable] = useState(null);
  const offset = useRef(0);
  const [now, setNow] = useState(Date.now());
  const accept = useCallback((t) => {
    if (!t) return;
    offset.current = (t.server_time ?? Date.now()) - Date.now();
    setTable(t);
  }, []);
  const reload = useCallback(() => chemmyApi.table(id).then((res) => accept(res?.data)).catch(() => {}), [id, accept]);
  const socket = useGameSocket("board", { query: { table: id } });
  useSocketEvent(socket, "table", accept);
  useSocketReconnect(socket, reload);
  useEffect(() => {
    reload();
    const poll = setInterval(reload, 8000);
    const tick = setInterval(() => setNow(Date.now()), 200);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [reload]);
  return { table, accept, serverNow: now + offset.current };
}

/** One hand (Player or Banker): its cards (backs where hidden), its total, the winner's glow. */
function Hand({ title, cards, total, won, tone }) {
  return (
    <div className={cn("flex flex-col items-center gap-1 rounded-2xl px-2 py-1.5 transition", won ? "bg-amber-300/25 ring-2 ring-amber-300" : "bg-black/20")}>
      <p className={cn("text-[11px] font-black uppercase tracking-widest", tone)}>{title}</p>
      <div className="flex min-h-[58px] gap-1">
        {(cards ?? []).map((c, i) => (
          <RummyCard key={`${i}-${c}`} card={c} w={40} className="sl-pop" />
        ))}
        {(!cards || cards.length === 0) && <div className="h-[56px] w-[40px] rounded-md border border-dashed border-white/25" />}
      </div>
      <p className="font-display text-lg font-black tabular-nums text-white">{total ?? "?"}</p>
    </div>
  );
}

/** An amount with presets and a slider. */
function Amount({ min, max, value, onChange, step = 1 }) {
  const presets = [min, Math.round(((min + max) / 2) / step) * step, max].filter((v, i, a) => a.indexOf(v) === i);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {presets.map((v) => (
        <button key={v} type="button" onClick={() => onChange(v)} className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", value === v ? "border-amber-300 bg-amber-300/20 text-amber-100" : "border-white/15 text-white/75 hover:bg-white/10")}>
          {money(v)}
        </button>
      ))}
      {max > min && <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-1.5 min-w-[110px] flex-1 accent-amber-400" aria-label="Amount" />}
    </div>
  );
}

/** What the player can do now. */
function Actions({ table, onMove, sending }) {
  const o = table.options;
  const [amount, setAmount] = useState(0);
  const key = `${table.phase}-${table.coup_no}-${table.coup?.left ?? ""}-${o ? Object.keys(o)[0] : ""}`;
  useEffect(() => {
    if (o?.bank && !o.bank.carry) setAmount(o.bank.min);
    if (o?.offer) setAmount(Math.min(o.offer.max, Math.max(o.offer.min, Math.round(o.offer.max / 2))));
    // Reset when the turn changes, not on every refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!o) return null;
  const box = "space-y-2 rounded-2xl border border-white/10 bg-black/40 p-2.5";
  if (o.bank?.carry != null) {
    return (
      <div className={box}>
        <p className="text-center text-xs font-semibold text-white/80">You won the coup: keep the whole bank going, or pass the shoe and keep your winnings.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="h-12 font-black" disabled={sending} onClick={() => onMove({ type: "pass" })}>
            Pass the shoe
          </Button>
          <Button className="h-12 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending} onClick={() => onMove({ type: "continue" })}>
            Continue {money(o.bank.carry)}
          </Button>
        </div>
      </div>
    );
  }
  if (o.bank) {
    return (
      <div className={box}>
        <p className="text-center text-xs font-semibold text-white/80">You hold the shoe: set the bank the others play against.</p>
        <Amount min={o.bank.min} max={o.bank.max} value={amount} onChange={setAmount} step={10} />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="h-12 font-black" disabled={sending} onClick={() => onMove({ type: "pass" })}>
            Pass the shoe
          </Button>
          <Button className="h-12 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending || !amount} onClick={() => onMove({ type: "bank", amount })}>
            Bank {money(amount)}
          </Button>
        </div>
      </div>
    );
  }
  if (o.offer) {
    return (
      <div className={box}>
        <p className="text-center text-xs font-semibold text-white/80">{o.offer.banco ? "Call Banco to play the whole bank alone, or stake part of it." : `${money(o.offer.max)} of the bank is still open.`}</p>
        <Amount min={o.offer.min} max={o.offer.max} value={amount} onChange={setAmount} />
        <div className={cn("grid gap-2", o.offer.banco ? "grid-cols-3" : "grid-cols-2")}>
          <Button variant="secondary" className="h-12 font-black" disabled={sending} onClick={() => onMove({ type: "pass" })}>
            Pass
          </Button>
          <Button variant="secondary" className="h-12 border border-amber-300/60 font-black" disabled={sending || !amount} onClick={() => onMove({ type: "stake", amount })}>
            Stake {money(amount)}
          </Button>
          {o.offer.banco && (
            <Button className="h-12 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending} onClick={() => onMove({ type: "banco" })}>
              Banco!
            </Button>
          )}
        </div>
      </div>
    );
  }
  if (o.decide) {
    return (
      <div className={box}>
        <p className="text-center text-xs font-semibold text-white/80">
          {o.decide.who === "player" ? "You have 5: take a card (\"carte\") or stand (\"non\")?" : "The table gives the banker the choice here: draw or stand?"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="h-12 font-black" disabled={sending} onClick={() => onMove({ type: "stand" })}>
            Stand
          </Button>
          <Button className="h-12 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending} onClick={() => onMove({ type: "draw" })}>
            Draw
          </Button>
        </div>
      </div>
    );
  }
  return null;
}

function ChemmyTable({ id, balance, onBack }) {
  const { table, accept, serverNow } = useChemmyTable(id);
  const [sending, setSending] = useState(false);
  const [banner, say] = useBanner();
  const seen = useRef(null);
  const coup = table?.coup;
  const resultKey = coup?.result ? coup.no : null;
  useEffect(() => {
    if (!table || resultKey == null || seen.current === resultKey) return;
    seen.current = resultKey;
    const paid = coup.payouts?.[table.my_seat];
    const mine = coup.banker_seat === table.my_seat || coup.stakes.some((s) => s.seat === table.my_seat);
    say(WIN[coup.result.winner], mine && paid > 0 && coup.result.winner !== "tie" ? "good" : "info");
    if (mine && paid > 0 && coup.result.winner !== "tie") sfx.win();
    refreshProfile();
    // Once per coup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultKey]);
  const myTurn = Boolean(table?.options);
  useEffect(() => {
    if (myTurn) sfx.count();
  }, [myTurn, table?.phase, table?.coup?.offer_seat]);

  if (!table) return <Spinner />;
  const send = async (fn, after) => {
    setSending(true);
    try {
      const res = await fn();
      accept(res?.data);
      after?.(res?.data);
    } catch {
      // The API client says why.
    } finally {
      setSending(false);
    }
  };
  const onMove = (body) =>
    send(() => chemmyApi.move(table.id, body), () => {
      if (["bank", "continue", "banco", "stake"].includes(body.type)) sfx.chip();
      if (body.type === "banco") say("Banco!", "good");
      refreshProfile();
    });
  const me = table.my_seat;
  const n = table.seats.length;
  const spots = seatSpots(n);
  const rel = (seat) => (me >= 0 ? (seat - me + n) % n : seat);
  const left = table.turn_ends_at ? new Date(table.turn_ends_at).getTime() - serverNow : 0;
  const seated = table.seats.filter(Boolean).length;
  const free = n - seated;
  const nameOf = (seat) => (seat === me ? "You" : table.seats[seat]?.name ?? "—");
  const actingSeat = table.phase === "bank" ? table.banker : table.phase === "offers" ? coup?.offer_seat : table.phase === "play" ? coup?.decider?.seat : null;
  const hand = coup?.hand;
  const winner = coup?.result?.winner;

  let status;
  if (table.phase === "idle") status = seated < 2 ? "Waiting for another player…" : "Starting…";
  else if (table.phase === "bank") status = table.banker === me ? "Your bank" : `${nameOf(table.banker)} is setting the bank…`;
  else if (table.phase === "offers") status = coup.offer_seat === me ? "Your turn: banco, stake or pass" : `${nameOf(coup.offer_seat)} to banco, stake or pass…`;
  else if (table.phase === "play") status = coup.decider?.seat === me ? "Your decision" : coup.decider?.who === "player" ? `${nameOf(coup.rep)} has 5: card or not?` : `${nameOf(coup.banker_seat)} (banker) decides…`;
  else if (table.phase === "result") status = `${WIN[winner] ?? ""}${coup.payouts?.[me] > 0 ? ` · you get ${money(coup.payouts[me])}` : ""}`;

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="bc-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-3 pt-3 text-white">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45">
            <ArrowLeft className="size-3.5" /> Tables
          </button>
          <div className="min-w-0 text-center leading-tight">
            <p className="truncate font-['Lilita_One'] text-lg">{table.name}</p>
            <p className="text-[11px] font-bold text-white/70">
              Bank {money(table.min_bank)}–{money(table.max_bank)} · {seated}/{table.seat_count} seated{table.shoe ? ` · shoe ${table.shoe.left} cards` : ""}
            </p>
          </div>
          {me >= 0 ? (
            <button
              type="button"
              disabled={sending || table.seats[me]?.state === "leaving"}
              onClick={() =>
                send(
                  () => chemmyApi.leave(table.id),
                  (t) => {
                    refreshProfile();
                    if (t?.my_seat >= 0) toast.message("Your money is in this coup: you'll stand up once it's paid.");
                    else onBack();
                  }
                )
              }
              className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45 disabled:opacity-50"
            >
              <DoorOpen className="size-3.5" /> Leave
            </button>
          ) : (
            <span className="w-14" />
          )}
        </div>

        <div className="relative px-2 pb-3 pt-1 sm:px-4">
          <div className="relative mx-auto mb-14 mt-9 aspect-[4/3] w-full max-w-[720px] sm:aspect-[16/10]">
            <div className="bc-table absolute inset-[9%_7%] rounded-[50%]" />
            {/* The bank and the two hands. */}
            <div className="absolute left-1/2 top-[46%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5">
              {coup && (
                <p className="rounded-full bg-black/45 px-3 py-0.5 text-center font-display text-sm font-black tabular-nums text-amber-200">
                  Bank {money(coup.bank)}
                  {coup.staked > 0 && <span className="ml-1 text-[11px] text-white/80">· covered {money(coup.covered ?? coup.staked)}</span>}
                </p>
              )}
              {hand ? (
                <div className="flex gap-2">
                  <Hand title="Player" tone="text-sky-300" cards={hand.player} total={hand.totals.player} won={winner === "player"} />
                  <Hand title="Banker" tone="text-rose-300" cards={hand.banker} total={hand.totals.banker} won={winner === "banker"} />
                </div>
              ) : (
                <p className="max-w-[220px] text-center text-xs font-semibold text-white/70">{table.phase === "offers" ? `${money(coup.left)} of the bank open` : table.carry != null && table.phase === "bank" ? `Bank of ${money(table.carry)} to continue` : "The shoe goes round the table"}</p>
              )}
              {winner === "tie" && <p className="text-[11px] font-bold text-white">Tie: every stake back</p>}
              {coup?.result && coup.commission > 0 && <p className="text-[10px] text-white/60">Commission {money(coup.commission)}</p>}
            </div>
            {table.seats.map((s, seat) => {
              const spot = spots[rel(seat)];
              if (!s) {
                return (
                  <div key={seat} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
                    <span className="rounded-full border border-dashed border-white/20 px-2 py-1 text-[10px] font-bold text-white/40">Empty</span>
                  </div>
                );
              }
              const isBanker = table.phase !== "idle" && table.banker === seat;
              const isRep = coup?.rep === seat;
              const paid = coup?.result ? coup.payouts?.[seat] : null;
              return (
                <div key={seat} className={cn("absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center", s.state === "leaving" && "opacity-60")} style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
                  <div className="relative">
                    <Avatar player={{ name: s.name, color: COLORS[seat] }} turn={actingSeat === seat} left={Math.max(0, left)} total={table.turn_seconds * 1000} size={seat === me ? 46 : 40} />
                    {isBanker && <span className="absolute -right-3 -top-1 rounded-full bg-amber-400 px-1.5 text-[9px] font-black text-amber-950 shadow">BANK</span>}
                    {isRep && <span className="absolute -left-3 -top-1 rounded-full bg-sky-500 px-1.5 text-[9px] font-black text-white shadow">HAND</span>}
                  </div>
                  <div className="mt-0.5 rounded-lg bg-black/60 px-2 py-0.5 text-center leading-tight text-white">
                    <p className="max-w-[86px] truncate text-[11px] font-bold">{seat === me ? "You" : s.name}</p>
                    {s.banco ? <p className="text-[10px] font-black text-amber-300">BANCO</p> : s.stake ? <p className="font-display text-[11px] font-black tabular-nums">{money(s.stake)}</p> : null}
                    {paid != null && paid > 0 && <p className="text-[10px] font-black text-emerald-300">+{money(paid)}</p>}
                  </div>
                </div>
              );
            })}
            <Banner banner={banner} />
          </div>
          <Actions table={table} onMove={onMove} sending={sending} />
          <p className={cn("mt-2 text-center font-['Lilita_One'] text-lg", myTurn ? "text-amber-300" : "text-white/90")}>{status}</p>
          {me < 0 && (
            <div className="mt-1 flex justify-center">
              <Button disabled={!free || sending} onClick={() => send(() => chemmyApi.sit(table.id), () => sfx.chip())} className="bg-amber-400 font-black text-amber-950 hover:bg-amber-300">
                <Users className="size-4" /> {free ? "Take a seat" : "Table full"}
              </Button>
            </div>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {table.commission_pct}% commission on what the bank wins. Stakes from {money(table.min_stake)}; nothing is held between coups.{balance != null ? ` Wallet ${money(balance)}.` : ""} Miss three turns in a row and you stand up.
      </p>
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex justify-center py-20">
      <Loader2 className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default function ChemmyPage() {
  const { data: profile } = useProfile();
  const balance = profile?.user?.wallet_balance ?? null;
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [history, setHistory] = useState([]);
  const load = useCallback(async () => {
    const res = await chemmyApi.tables().catch(() => null);
    if (!res?.data) return;
    setData(res.data);
    if (res.data.current) setOpen((o) => o ?? res.data.current);
  }, []);
  useEffect(() => {
    load();
    chemmyApi.history().then((res) => setHistory(res?.data ?? [])).catch(() => {});
  }, [load, open]);
  useEffect(() => {
    if (open) return undefined;
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [open, load]);

  return (
    <div className="space-y-4 pb-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Lobby
      </Link>
      {!data ? (
        <Spinner />
      ) : open ? (
        <FitScreen><ChemmyTable key={open} id={open} balance={balance} onBack={() => setOpen(null)} /></FitScreen>
      ) : (
        <div className="mx-auto w-full max-w-4xl space-y-4">
          <div className="bc-felt relative overflow-hidden rounded-[24px] border-2 border-amber-300/40 p-4 text-white shadow-xl">
            <div className="bc-hero-art absolute inset-y-0 right-0 w-40 opacity-80 sm:w-56" />
            <p className="relative font-['Lilita_One'] text-2xl">Chemin de fer</p>
            <p className="relative mt-1 max-w-md pr-28 text-sm text-white/80 sm:pr-44">Baccarat where the players hold the bank. Take the shoe and set a bank, or call Banco and play it alone. You play each other: the platform only takes a commission on what the bank wins.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {data.tables.map((t) => (
              <div key={t.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-lg font-black">{t.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.seat_count === 2 ? "Heads-up" : `${t.seat_count} seats`} · {t.turn_seconds}s turns · {t.commission_pct}% commission
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", t.seated >= t.seat_count ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/15 text-emerald-400")}>
                    {t.seated}/{t.seat_count}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-secondary/50 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Bank</p>
                    <p className="font-bold">
                      {money(t.min_bank)}–{money(t.max_bank)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/50 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Smallest stake</p>
                    <p className="font-bold">{money(t.min_stake)}</p>
                  </div>
                </div>
                <Button className="mt-3 w-full" onClick={() => setOpen(t.id)}>
                  Open table
                </Button>
              </div>
            ))}
          </div>
          {history.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="font-bold">Your coups</p>
              <ul className="mt-2 divide-y divide-border text-sm">
                {history.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-2">
                    <span>
                      {s.table_name} #{s.coup_no} <span className="text-xs text-muted-foreground">· {s.role === "banker" ? `bank ${money(s.amount)}` : s.banco ? `banco ${money(s.amount)}` : `stake ${money(s.amount)}`}</span>
                    </span>
                    <span className={cn("font-bold tabular-nums", s.net > 0 ? "text-emerald-500" : s.net < 0 ? "text-rose-500" : "text-muted-foreground")}>
                      {s.status === "refunded" ? "Returned" : s.net > 0 ? `+${money(s.net)}` : s.net < 0 ? `−${money(-s.net)}` : money(0)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            <p>Baccarat totals: aces count 1, tens and pictures 0, a hand counts its last digit; nearest to 9 wins, and a two-card 8 or 9 (a natural) ends the coup.</p>
            <p>The player with the shoe is the banker and sets the bank. Then, from the banker&apos;s left, each player may call Banco (play the whole bank alone; only while nobody has staked), stake part of what&apos;s left, or pass. Whatever nobody covers goes straight back to the banker. A player who lost a Banco gets first call on the next coup (banco suivi).</p>
            <p>The biggest stake plays the Player hand: draw on 0–4, stand on 6–7, and on 5 it&apos;s your choice. The banker draws by the classic table and chooses at 3 against a 9 and at 5 against a 4. If time runs out the standard rule is played.</p>
            <p>Player wins: every punter is paid even money and the shoe moves on. Banker wins: the bank takes the stakes less the commission and its holder may continue with the whole bank or pass. A tie gives every stake back.</p>
          </div>
        </div>
      )}
    </div>
  );
}
