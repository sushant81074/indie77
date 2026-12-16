import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, DoorOpen, Eraser, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { dealerApi } from "@/api/games";
import { refreshProfile, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { money } from "@/features/games/board/board-utils";
import { useBanner } from "@/features/games/board/board-hooks";
import { RummyCard } from "@/features/games/board/RummyCard";
import { Banner } from "@/features/games/board/shared";
import { DEALER_GAMES } from "@/features/games/dealer/dealer-games";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";
import { Chip } from "@/features/games/tables/Chips";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

// Casino tables against the dealer (Three Card Poker, Ultimate Texas Hold'em,
// Casino Hold'em, Caribbean Stud, Let It Ride, Casino War, Pai Gow Poker):
// one page for all, drawn from what the server sends (spots, choices).
const CHIPS = [10, 50, 100, 500, 1000, 5000];
const PHASE = { betting: "Place your bets", decide: "Your decision", result: "Result" };

function useDealerTable(game, id) {
  const [table, setTable] = useState(null);
  const offset = useRef(0);
  const [now, setNow] = useState(Date.now());
  const accept = useCallback((t) => {
    if (!t) return;
    offset.current = (t.server_time ?? Date.now()) - Date.now();
    setTable(t);
  }, []);
  const reload = useCallback(() => dealerApi.table(game, id).then((res) => accept(res?.data)).catch(() => {}), [game, id, accept]);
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

const Cards = ({ cards, w = 40, pick, onPick }) => (
  <div className="flex">
    {(cards ?? []).map((c, i) => (
      <RummyCard
        key={`${i}-${c}`}
        card={c === "JK" ? "JK" : c}
        w={w}
        className={cn("sl-pop", pick?.includes(c) && "-translate-y-2 ring-2 ring-sky-400")}
        onClick={onPick && c ? () => onPick(c) : undefined}
        style={i ? { marginLeft: -w * 0.35 } : undefined}
      />
    ))}
  </div>
);

function DealerTable({ game, id, balance, onBack }) {
  const info = DEALER_GAMES[game];
  const { table, accept, serverNow } = useDealerTable(game, id);
  const [sending, setSending] = useState(false);
  const [chip, setChip] = useState(10);
  const [pick, setPick] = useState([]);
  const [banner, say] = useBanner();
  const seen = useRef(null);
  const round = table?.round;
  const me = table?.my_seat ?? -1;
  const mine = round?.players?.[me];
  useEffect(() => {
    if (!table || table.phase !== "result" || seen.current === table.round_no || !mine?.back) return;
    seen.current = table.round_no;
    const staked = Object.values(mine.bets).reduce((s, v) => s + v, 0);
    const back = Object.values(mine.back).reduce((s, v) => s + v, 0);
    const net = Math.round((back - staked) * 100) / 100;
    if (net > 0) {
      sfx.win();
      say(`You win ${money(net)}`, "good");
    } else if (net < 0) say(`You lose ${money(-net)}`, "bad");
    else say("Push", "info");
    refreshProfile();
    // Once per round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table?.phase, table?.round_no]);
  useEffect(() => {
    setPick([]);
  }, [table?.round_no]);
  const myTurn = Boolean(table?.options?.choices);
  useEffect(() => {
    if (myTurn) sfx.count();
  }, [myTurn, round?.step]);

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
  const left = table.phase_ends_at ? Math.max(0, new Date(table.phase_ends_at).getTime() - serverNow) : 0;
  const o = table.options;
  const placed = o?.bet?.placed ?? {};
  const status = table.phase === "betting" ? (table.phase_ends_at ? `${PHASE.betting} · ${Math.ceil(left / 1000)}s` : "Waiting for players") : table.phase === "decide" ? (myTurn ? `Your decision · ${Math.ceil(left / 1000)}s` : `Players deciding · ${Math.ceil(left / 1000)}s`) : round?.dealer?.hand ? `Dealer: ${round.dealer.hand}${round.dealer.qualifies === false ? " (doesn't qualify)" : ""}` : "Result";
  const others = (table.seats ?? []).map((s, i) => ({ s, i })).filter(({ i }) => i !== me);

  return (
    <div className="mx-auto w-full max-w-[820px]">
      <div className={cn("relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 bg-gradient-to-b shadow-2xl", info.felt)}>
        <div className="flex items-center justify-between gap-2 px-3 pt-3 text-white">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45">
            <ArrowLeft className="size-3.5" /> Tables
          </button>
          <div className="min-w-0 text-center leading-tight">
            <p className="truncate font-['Lilita_One'] text-lg">{table.name}</p>
            <p className="text-[11px] font-bold text-white/70">
              Bets {money(table.min_bet)}–{money(table.max_bet)} · round {table.round_no}
            </p>
          </div>
          {me >= 0 ? (
            <button type="button" disabled={sending} onClick={() => send(() => dealerApi.leave(game, table.id), (t) => (t?.my_seat >= 0 ? toast.message("Your hand is played out the free way; you stand up once it's paid.") : onBack()))} className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45">
              <DoorOpen className="size-3.5" /> Leave
            </button>
          ) : (
            <span className="w-14" />
          )}
        </div>

        {/* The dealer and the board. */}
        <div className="mt-2 flex flex-col items-center gap-1 text-white">
          {round?.dealer && (
            <>
              <p className="text-[11px] font-black uppercase tracking-[0.3em] text-amber-200/80">Dealer</p>
              <Cards cards={round.dealer.cards} w={42} />
              {round.dealer.set && (
                <p className="text-[10px] font-semibold text-white/70">
                  Set: {round.dealer.set.high.join(" ")} | {round.dealer.set.low.join(" ")}
                </p>
              )}
            </>
          )}
          {round?.board && (
            <div className="mt-1 flex flex-col items-center">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/60">Board</p>
              <Cards cards={round.board} w={38} />
            </div>
          )}
          {!round && <p className="py-6 text-sm font-semibold text-white/70">{table.phase_ends_at ? "Place your bets" : "Take a seat to start"}</p>}
        </div>

        {/* The other seats. */}
        <div className="mt-3 flex flex-wrap justify-center gap-2 px-2">
          {others.map(({ s, i }) =>
            s ? (
              <div key={i} className="min-w-[88px] rounded-xl bg-black/35 px-2 py-1 text-center text-white">
                <p className="truncate text-[11px] font-bold">{s.name}</p>
                {round?.players?.[i] ? (
                  <>
                    <div className="flex justify-center">
                      <Cards cards={round.players[i].cards} w={22} />
                    </div>
                    <p className="text-[10px] text-white/70">{round.players[i].outcome ?? (round.players[i].decided ? "decided" : table.phase === "decide" ? "deciding…" : "")}</p>
                  </>
                ) : (
                  <p className="text-[10px] text-white/60">{s.bet ? Object.entries(s.bet).map(([k, v]) => `${k} ${money(v)}`).join(" · ") : "no bet"}</p>
                )}
              </div>
            ) : me < 0 ? (
              <button key={i} type="button" disabled={sending} onClick={() => send(() => dealerApi.sit(game, table.id, i), () => sfx.chip())} className="rounded-xl border border-dashed border-amber-200/60 bg-black/20 px-3 py-2 text-[11px] font-bold text-amber-100 hover:bg-black/40">
                Sit here
              </button>
            ) : null
          )}
        </div>

        {/* You. */}
        <div className="relative px-3 pb-4 pt-3">
          {mine && (
            <div className="flex flex-col items-center gap-1 text-white">
              <Cards cards={mine.cards} w={50} pick={pick} onPick={o?.choices?.some((c) => c.pick) ? (c) => setPick((p) => (p.includes(c) ? p.filter((x) => x !== c) : p.length < 2 ? [...p, c] : p)) : undefined} />
              {mine.hand && <p className="rounded-full bg-black/40 px-2 text-xs font-bold text-amber-200">{mine.hand}</p>}
              {mine.set && <p className="text-[10px] text-white/70">Five-card: {mine.set.high.join(" ")} · two-card: {mine.set.low.join(" ")}</p>}
              <div className="flex flex-wrap justify-center gap-1 text-[11px]">
                {Object.entries(mine.bets).map(([spot, amt]) => (
                  <span key={spot} className={cn("rounded-full px-2 py-0.5 font-bold", mine.back ? (mine.back[spot] > amt ? "bg-emerald-500 text-white" : mine.back[spot] === amt ? "bg-slate-500 text-white" : "bg-rose-600/80 text-white") : "bg-black/40")}>
                    {spot} {money(amt)}
                    {mine.back ? ` → ${money(mine.back[spot] ?? 0)}` : ""}
                  </span>
                ))}
              </div>
              {mine.outcome && <p className="text-xs font-black uppercase tracking-wide text-amber-200">{mine.outcome}</p>}
            </div>
          )}
          <p className={cn("my-2 text-center font-['Lilita_One'] text-lg", myTurn ? "text-amber-300" : "text-white/90")}>{status}</p>

          {o?.bet && (
            <div className="space-y-2 rounded-2xl border border-white/10 bg-black/40 p-2.5">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {CHIPS.filter((v) => v <= table.max_bet).map((v) => (
                  <Chip key={v} value={v} size={38} selected={chip === v} onClick={() => setChip(v)} />
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {o.bet.spots.map((s) => (
                  <Button key={s.key} className={cn("h-11 font-black", s.main ? "bg-amber-400 text-amber-950 hover:bg-amber-300" : "bg-white/15 text-white hover:bg-white/25")} disabled={sending || (!s.main && !Object.values(placed).some(Boolean))} onClick={() => send(() => dealerApi.bet(game, table.id, s.key, chip), () => (sfx.chip(), refreshProfile()))}>
                    {s.label} +{money(chip)}
                    {placed[s.key] ? <span className="ml-1 rounded bg-black/25 px-1 text-[11px]">{money(placed[s.key])}</span> : null}
                  </Button>
                ))}
                <Button variant="secondary" className="h-11" disabled={sending || !Object.keys(placed).length} onClick={() => send(() => dealerApi.clear(game, table.id), () => refreshProfile())}>
                  <Eraser className="size-4" /> Clear
                </Button>
              </div>
            </div>
          )}
          {o?.choices && (
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(3, o.choices.length)}, minmax(0, 1fr))` }}>
              {o.choices.map((c) => {
                const cost = Object.values(c.cost ?? {}).reduce((s, v) => s + v, 0);
                const isPick = Boolean(c.pick);
                return (
                  <Button
                    key={c.key}
                    className={cn("h-12 font-black", cost ? "bg-amber-400 text-amber-950 hover:bg-amber-300" : c.key === "fold" || c.key === "surrender" ? "bg-rose-500 text-white hover:bg-rose-400" : "bg-white/15 text-white hover:bg-white/25")}
                    disabled={sending || (isPick && pick.length !== 2)}
                    onClick={() => send(() => dealerApi.decide(game, table.id, isPick ? `set:${pick.join(",")}` : c.key), () => cost && (sfx.chip(), refreshProfile()))}
                  >
                    {isPick ? (pick.length === 2 ? `Two-card hand: ${pick.join(" ")}` : "Tap two cards for the two-card hand") : c.label}
                    {cost ? ` (${money(cost)})` : ""}
                  </Button>
                );
              })}
            </div>
          )}
          {me < 0 && <p className="text-center text-xs text-white/70">Pick an empty seat to play.</p>}
          <Banner banner={banner} />
        </div>
      </div>
      <div className="mt-3 space-y-1.5 rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground">
        {info.rules.map((r, i) => (
          <p key={i}>{r}</p>
        ))}
        <p>Bets close when the clock runs out; decisions not made in time take the free option (fold, check, surrender, pull back, house way). Five rounds in a row without a bet stands you up.{balance != null ? ` Wallet ${money(balance)}.` : ""}</p>
      </div>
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

export default function DealerTablePage() {
  const { game } = useParams();
  const info = DEALER_GAMES[game];
  const { data: profile } = useProfile();
  const balance = profile?.user?.wallet_balance ?? null;
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => {
    if (!info) return;
    const res = await dealerApi.tables(game).catch(() => null);
    if (!res?.data) return;
    setData(res.data);
    if (res.data.current) setOpen((o) => o ?? res.data.current);
  }, [game, info]);
  useEffect(() => {
    setOpen(null);
    setData(null);
  }, [game]);
  useEffect(() => {
    load();
  }, [load, open]);
  useEffect(() => {
    if (open) return undefined;
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [open, load]);
  if (!info) return <Navigate to="/" replace />;
  return (
    <div className="space-y-4 pb-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Lobby
      </Link>
      {!data ? (
        <Spinner />
      ) : open ? (
        <FitScreen><DealerTable key={open} game={game} id={open} balance={balance} onBack={() => setOpen(null)} /></FitScreen>
      ) : (
        <div className="mx-auto w-full max-w-4xl space-y-4">
          <div className={cn("relative overflow-hidden rounded-[24px] border-2 border-amber-300/40 bg-gradient-to-br p-4 text-white shadow-xl", info.felt)}>
            <p className="font-['Lilita_One'] text-2xl">{info.name}</p>
            <p className="mt-1 max-w-xl text-sm text-white/80">{info.rules[0]}</p>
          </div>
          {data.elsewhere && <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-200">You&apos;re seated at another casino table. Leave it first to sit here.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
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
                  {t.bet_seconds}s to bet · {t.decide_seconds}s to decide
                </p>
                <Button className="mt-3 w-full" onClick={() => setOpen(t.id)}>
                  Open table
                </Button>
              </div>
            ))}
          </div>
          <div className="space-y-1.5 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            {info.rules.map((r, i) => (
              <p key={i}>{r}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
