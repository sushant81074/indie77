import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, DoorOpen, Eraser, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { bjTableApi } from "@/api/games";
import { refreshProfile, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { money } from "@/features/games/board/board-utils";
import { useBanner } from "@/features/games/board/board-hooks";
import { RummyCard } from "@/features/games/board/RummyCard";
import { Banner } from "@/features/games/board/shared";
import { Chip } from "@/features/games/tables/Chips";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

// Blackjack tables: up to six players against the dealer, from a 6-deck shoe.
const RESULT = { blackjack: ["Blackjack!", "bg-amber-400 text-amber-950"], win: ["Win", "bg-emerald-500 text-white"], push: ["Push", "bg-slate-500 text-white"], lose: ["Lose", "bg-rose-600 text-white"], bust: ["Bust", "bg-rose-600 text-white"], surrender: ["Surrendered", "bg-slate-600 text-white"] };
const ACTION = { hit: "Hit", stand: "Stand", double: "Double", split: "Split", surrender: "Surrender" };
const CHIPS = [10, 50, 100, 500, 1000];
const totalText = (t) => (t ? `${t.soft && t.total < 21 ? `${t.total - 10}/` : ""}${t.total}` : "");

function useBjTable(id) {
  const [table, setTable] = useState(null);
  const offset = useRef(0);
  const [now, setNow] = useState(Date.now());
  const accept = useCallback((t) => {
    if (!t) return;
    offset.current = (t.server_time ?? Date.now()) - Date.now();
    setTable(t);
  }, []);
  const reload = useCallback(() => bjTableApi.table(id).then((res) => accept(res?.data)).catch(() => {}), [id, accept]);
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

/** One player's hand(s) at a seat. */
function SeatHands({ hands, turnIndex, round, small }) {
  const w = small ? 30 : 38;
  return (
    <div className="flex gap-1.5">
      {hands.map(({ h, index }) => {
        const r = h.result && RESULT[h.result];
        return (
          <div key={index} className={cn("flex flex-col items-center rounded-xl px-1 pb-1 pt-0.5", round.phase === "play" && turnIndex === index && "bg-amber-300/25 ring-2 ring-amber-300")}>
            <div className="flex">
              {h.cards.map((c, i) => (
                <RummyCard key={`${i}-${c}`} card={c} w={w} className="sl-pop" style={i ? { marginLeft: -w * 0.55 } : undefined} />
              ))}
            </div>
            <span className="mt-0.5 rounded-full bg-black/60 px-1.5 text-[10px] font-black tabular-nums text-white">{h.blackjack ? "BJ" : totalText(h.total)}</span>
            <span className="text-[10px] font-bold tabular-nums text-amber-200">
              {money(h.bet * (h.doubled ? 2 : 1))}
              {h.doubled ? " ×2" : ""}
            </span>
            {r && <span className={cn("mt-0.5 rounded px-1 text-[9px] font-black", r[1])}>{r[0]}</span>}
          </div>
        );
      })}
    </div>
  );
}

function BjTable({ id, balance, onBack }) {
  const { table, accept, serverNow } = useBjTable(id);
  const [sending, setSending] = useState(false);
  const [chip, setChip] = useState(50);
  const [banner, say] = useBanner();
  const seenRound = useRef(null);
  const round = table?.round;
  useEffect(() => {
    if (!table || table.phase !== "result" || seenRound.current === table.round_no) return;
    seenRound.current = table.round_no;
    const mine = round?.hands.filter((h) => h.seat === table.my_seat) ?? [];
    const won = mine.reduce((s, h) => s + (h.back ?? 0) - h.bet * (h.doubled ? 2 : 1), 0);
    if (round?.dealer_blackjack) say("Dealer blackjack", "bad");
    if (mine.length) {
      if (won > 0) {
        sfx.win();
        say(`You win ${money(won)}`, "good");
      } else if (won < 0) say(`You lose ${money(-won)}`, "bad");
    }
    refreshProfile();
    // Once per round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table?.phase, table?.round_no]);
  const myTurn = Boolean(table?.options?.actions || table?.options?.insurance);
  useEffect(() => {
    if (myTurn) sfx.count();
  }, [myTurn, round?.turn]);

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
  const me = table.my_seat;
  const left = table.phase_ends_at ? Math.max(0, new Date(table.phase_ends_at).getTime() - serverNow) : 0;
  const n = table.seats.length;
  const handsAt = (seat) => (round?.hands ?? []).map((h, index) => ({ h, index })).filter(({ h }) => h.seat === seat);
  const o = table.options;
  const acting = round?.phase === "play" ? round.hands[round.turn]?.seat : null;

  let status;
  if (table.phase === "betting") status = table.phase_ends_at ? `Place your bets · ${Math.ceil(left / 1000)}s` : "Waiting for players";
  else if (table.phase === "insurance") status = `Dealer shows an ace: insurance? · ${Math.ceil(left / 1000)}s`;
  else if (table.phase === "play") status = acting === me ? `Your move · ${Math.ceil(left / 1000)}s` : `${table.seats[acting]?.name ?? "Player"} to play…`;
  else status = round?.dealer_blackjack ? "Dealer blackjack" : `Dealer ${totalText(round?.dealer_total)}${round?.dealer_total?.total > 21 ? ": bust!" : ""}`;

  return (
    <div className="mx-auto w-full max-w-[820px]">
      <div className="bj-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-3 pt-3 text-white">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45">
            <ArrowLeft className="size-3.5" /> Tables
          </button>
          <div className="min-w-0 text-center leading-tight">
            <p className="truncate font-['Lilita_One'] text-lg">{table.name}</p>
            <p className="text-[11px] font-bold text-white/70">
              Bets {money(table.min_bet)}–{money(table.max_bet)} · round {table.round_no}
              {table.shoe ? ` · shoe ${table.shoe.left} cards${table.shoe.last ? " (last round)" : ""}` : ""}
            </p>
          </div>
          {me >= 0 ? (
            <button
              type="button"
              disabled={sending}
              onClick={() => send(() => bjTableApi.leave(table.id), (t) => (t?.my_seat >= 0 ? toast.message("Your hand plays out (standing); you stand up once it's paid.") : onBack()))}
              className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45"
            >
              <DoorOpen className="size-3.5" /> Leave
            </button>
          ) : (
            <span className="w-14" />
          )}
        </div>

        {/* The dealer. */}
        <div className="relative z-10 mt-2 flex flex-col items-center">
          <p className="text-[11px] font-black uppercase tracking-[0.3em] text-amber-200/80">Dealer</p>
          <div className="mt-1 flex min-h-[78px] items-center">
            {(round?.dealer ?? []).map((c, i) => (
              <RummyCard key={`${i}-${c}`} card={c} w={50} className="sl-pop" style={i ? { marginLeft: -22 } : undefined} />
            ))}
          </div>
          {round && <span className="mt-1 rounded-full bg-black/55 px-2 text-xs font-black text-white">{totalText(round.dealer_total)}</span>}
          <p className="mt-1 text-[10px] font-semibold text-white/60">Blackjack pays 3:2 · dealer stands on soft 17 · insurance pays 2:1</p>
        </div>

        {/* The seats, in an arc. */}
        <div className="relative mx-auto mt-3 h-[230px] w-full max-w-[780px] sm:h-[250px]">
          <div className="bj-table absolute inset-x-[3%] bottom-0 top-[-12%] rounded-b-[50%]" />
          {table.seats.map((s, seat) => {
            // Seated: the seats turn round so yours is at the bottom of the arc, nearest you.
            const spot = Number.isInteger(me) && me >= 0 ? (seat - me + Math.floor(n / 2) + n) % n : seat;
            const angle = Math.PI * (0.92 - (0.84 * spot) / Math.max(1, n - 1));
            const x = 50 + 44 * Math.cos(angle);
            const y = 8 + 68 * Math.sin(angle);
            const hands = handsAt(seat);
            const turnIndex = round?.phase === "play" && round.hands[round.turn]?.seat === seat ? round.turn : -1;
            return (
              <div key={seat} className="absolute flex -translate-x-1/2 flex-col items-center gap-0.5" style={{ left: `${x}%`, top: `${y}%` }}>
                {hands.length > 0 && <SeatHands hands={hands} turnIndex={turnIndex} round={round} small={n > 4} />}
                {s ? (
                  <div className={cn("rounded-lg px-2 py-0.5 text-center leading-tight", seat === me ? "bg-amber-400 text-amber-950" : "bg-black/60 text-white", acting === seat && "ring-2 ring-amber-300", s.state === "leaving" && "opacity-60")}>
                    <p className="max-w-[80px] truncate text-[11px] font-bold">{seat === me ? "You" : s.name}</p>
                    {s.bet ? <p className="text-[10px] font-black tabular-nums">{money(s.bet)}</p> : null}
                  </div>
                ) : me < 0 ? (
                  <button type="button" disabled={sending} onClick={() => send(() => bjTableApi.sit(table.id, seat), () => sfx.chip())} className="rounded-full border border-dashed border-amber-200/70 bg-black/30 px-2.5 py-1 text-[10px] font-bold text-amber-100 hover:bg-black/50">
                    Sit here
                  </button>
                ) : (
                  <span className="rounded-full border border-dashed border-white/20 px-2 py-0.5 text-[10px] text-white/40">Empty</span>
                )}
              </div>
            );
          })}
          <Banner banner={banner} />
        </div>

        <div className="px-3 pb-4 pt-2">
          <p className={cn("mb-2 text-center font-['Lilita_One'] text-lg", myTurn ? "text-amber-300" : "text-white/90")}>{status}</p>
          {o?.bet && table.phase_ends_at && (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2.5">
              {CHIPS.filter((v) => v <= table.max_bet).map((v) => (
                <Chip key={v} value={v} size={40} selected={chip === v} onClick={() => setChip(v)} />
              ))}
              <Button className="h-11 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending || o.bet.placed + chip > o.bet.max} onClick={() => send(() => bjTableApi.bet(table.id, chip), () => (sfx.chip(), refreshProfile()))}>
                Bet {money(chip)}
              </Button>
              <Button variant="secondary" className="h-11" disabled={sending || !o.bet.placed} onClick={() => send(() => bjTableApi.clear(table.id))}>
                <Eraser className="size-4" /> {o.bet.placed ? money(o.bet.placed) : "Clear"}
              </Button>
            </div>
          )}
          {o?.insurance && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" className="h-12 font-black" disabled={sending} onClick={() => send(() => bjTableApi.insure(table.id, false))}>
                No insurance
              </Button>
              <Button className="h-12 bg-amber-400 font-black text-amber-950 hover:bg-amber-300" disabled={sending} onClick={() => send(() => bjTableApi.insure(table.id, true))}>
                Insure {money(o.insurance.amount)}
              </Button>
            </div>
          )}
          {o?.actions && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {["hit", "stand", "double", "split", "surrender"].map((a) => (
                <Button
                  key={a}
                  variant={a === "hit" || a === "stand" ? "default" : "secondary"}
                  className={cn("h-12 font-black", a === "hit" && "bg-emerald-500 text-white hover:bg-emerald-400", a === "stand" && "bg-rose-500 text-white hover:bg-rose-400")}
                  disabled={sending || !o.actions.includes(a)}
                  onClick={() => send(() => bjTableApi.decide(table.id, a), () => (a === "double" || a === "split" ? (sfx.chip(), refreshProfile()) : sfx.flip()))}
                >
                  {ACTION[a]}
                </Button>
              ))}
            </div>
          )}
          {me < 0 && <p className="text-center text-xs text-white/70">Pick an empty seat to play.</p>}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Double on any first two cards; split pairs up to four hands (split aces take one card each); surrender your first two cards for half your bet back. Time running out stands. Five rounds in a row without a bet stands you up.{balance != null ? ` Wallet ${money(balance)}.` : ""}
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

export default function BlackjackTablePage() {
  const { data: profile } = useProfile();
  const balance = profile?.user?.wallet_balance ?? null;
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => {
    const res = await bjTableApi.tables().catch(() => null);
    if (!res?.data) return;
    setData(res.data);
    if (res.data.current) setOpen((o) => o ?? res.data.current);
  }, []);
  useEffect(() => {
    load();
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
        <FitScreen><BjTable key={open} id={open} balance={balance} onBack={() => setOpen(null)} /></FitScreen>
      ) : (
        <div className="mx-auto w-full max-w-4xl space-y-4">
          <div className="bj-felt relative overflow-hidden rounded-[24px] border-2 border-amber-300/40 p-4 text-white shadow-xl">
            <div className="bj-hero-art absolute inset-y-0 right-0 w-40 opacity-80 sm:w-56" />
            <p className="relative font-['Lilita_One'] text-2xl">Blackjack tables</p>
            <p className="relative mt-1 max-w-md pr-28 text-sm text-white/80 sm:pr-44">Up to six players against the dealer from a real 6-deck shoe. Hit, stand, double, split and surrender; blackjack pays 3:2.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {data.tables.map((t) => (
              <div key={t.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-lg font-black">{t.name}</p>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", t.seated >= t.seat_count ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/15 text-emerald-400")}>
                    {t.seated}/{t.seat_count}
                  </span>
                </div>
                <p className="mt-1 text-sm">
                  Bets <span className="font-bold">{money(t.min_bet)}</span> – <span className="font-bold">{money(t.max_bet)}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {t.bet_seconds}s to bet · {t.turn_seconds}s turns
                </p>
                <Button className="mt-3 w-full" onClick={() => setOpen(t.id)}>
                  Open table
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
