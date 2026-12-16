import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, DoorOpen, Loader2, Plus, Users } from "lucide-react";
import { toast } from "sonner";

import { pokerCashApi, pokerSngApi } from "@/api/games";
import { applyWallet, refreshProfile, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { fromCash, fromSng } from "@/features/games/board/poker-utils";
import { PokerTable } from "@/features/games/board/PokerTable";
import { Banner, CalledOff, LeaveDialog, Lobby, MatchHeader, ResultOverlay, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { useGameSocket, useSocketEvent, useSocketReconnect } from "@/features/games/shared/socket";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

// Poker (no-limit Hold'em): Sit & Go tournaments on the shared match engine,
// and cash tables where players buy in, play hand after hand and cash out.

const chips = (v) => Number(v ?? 0).toLocaleString("en-IN");
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Sounds and banners for what just happened in a hand. */
function useHandNews(view, say, nameOf) {
  const hand = view.hand;
  const handKey = `${hand?.board?.length ?? 0}-${hand?.done ? 1 : 0}`;
  const prev = useRef({ key: null, no: null });
  useEffect(() => {
    if (!hand) return;
    const p = prev.current;
    prev.current = { key: handKey, no: view.hand_no };
    if (p.no !== view.hand_no) {
      if (p.no !== null) sfx.deal();
      return;
    }
    if (p.key === handKey) return;
    if (hand.done && hand.result) {
      const mine = hand.result.pots.some((x) => x.winners.includes(view.my_seat));
      if (mine) sfx.win();
      const top = hand.result.pots[0];
      if (top) say(`${top.winners.map(nameOf).join(" & ")} ${top.winners.length > 1 ? "split the pot" : top.winners[0] === view.my_seat ? "win the pot" : "wins the pot"}`, mine ? "good" : "info");
    } else if (hand.board.length) {
      sfx.flip();
      say(hand.board.length === 3 ? "The flop" : hand.board.length === 4 ? "The turn" : "The river");
    }
    // Once per street and per hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handKey, view.hand_no]);
}

// ---------------------------------------------------------------- Sit & Go

function SngMatch({ initial, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, pokerSngApi);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [banner, say] = useBanner();
  const showResult = useResult(match, false);
  const view = fromSng(match);
  const me = match.players[match.my_seat];
  const playing = match.status === "playing";
  const ended = match.status === "finished" || match.status === "cancelled";
  const myTurn = playing && !match.between && match.hand?.to_act === match.my_seat && me?.state === "active";
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const nameOf = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name);
  useNudges(match, myTurn, false, startIn);
  useHandNews({ ...view, hand_no: match.hand_no }, say, nameOf);

  const send = async (body) => {
    setSending(true);
    try {
      const res = await pokerSngApi.move(match.id, body);
      accept(res?.data);
      if (body.type !== "fold") sfx.chip();
    } catch {
      // The API client says why; the socket brings the latest state.
    } finally {
      setSending(false);
    }
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await pokerSngApi.leave(match.id);
      applyWallet(res);
      accept(res?.data);
      if (match.status === "waiting" || res?.data?.status === "playing") onExit();
    } catch {
      // Shown by the API client.
    }
  };

  if (match.status === "waiting") {
    return (
      <WaitingRoom
        match={match}
        serverNow={serverNow}
        onLeave={leave}
        subtitle={`${chips(match.chips)} chips · prize ${match.prizes.map((p) => money(p)).join(" / ")}`}
        note={(t) => (match.seats > 2 ? `Starts in ${t} with everyone seated (two or more); alone, your entry comes back.` : `Closes in ${t} if nobody joins; your entry comes back.`)}
      />
    );
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const levelEnds = match.started_at ? new Date(match.started_at).getTime() + START_MS + (match.level ?? 1) * match.level_minutes * 60000 : 0;
  const nextHandIn = match.between && match.next_at ? match.next_at - serverNow : 0;
  const current = match.players[match.hand?.to_act];
  let status;
  if (ended) status = "Game over";
  else if (me?.state !== "active") status = me?.busted ? "You're out of chips" : "You're out of this game";
  else if (match.between) status = `Next hand in ${Math.max(0, Math.ceil(nextHandIn / 1000))}s`;
  else if (myTurn) status = view.options?.check ? "Your turn: check or bet" : `Your turn: ${chips(view.options?.call)} to call`;
  else status = `${current?.name ?? ""} is thinking…`;

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="pk-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader
          match={match}
          ended={ended}
          matchLeft={match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0}
          canLeave={!ended && me?.state === "active"}
          onLeave={() => setLeaving(true)}
          title={`${match.table_name} · ${match.prizes.map((p) => money(p)).join(" / ")}`}
        />
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 pt-1 text-[11px] font-bold text-white/80">
          <span className="rounded-full bg-black/35 px-2 py-0.5">
            Level {match.level ?? 1} · blinds {chips(match.blinds?.small)}/{chips(match.blinds?.big)}
          </span>
          {match.next_blinds && playing && (
            <span>
              Next {chips(match.next_blinds.small)}/{chips(match.next_blinds.big)} in {mmss(levelEnds - serverNow)}
            </span>
          )}
          <span>Hand #{match.hand_no ?? 0}</span>
        </div>
        <div className="relative px-2 pb-3 pt-1 sm:px-4">
          <PokerTable view={view} serverNow={serverNow} onAct={send} sending={sending || !myTurn} fmt={chips} step={match.blinds?.small ?? 1} tick={1}>
            <Banner banner={banner} />
            <StartCountdown match={match} startIn={startIn} />
          </PokerTable>
          <p className={cn("mt-2 text-center font-['Lilita_One'] text-lg", myTurn ? "text-amber-300" : "text-white/90")}>{status}</p>
          {me?.state !== "active" && !ended && (
            <div className="mt-1 flex justify-center">
              <Button size="sm" variant="secondary" onClick={onExit}>
                Back to tables
              </Button>
            </div>
          )}
        </div>
      </div>
      <LeaveDialog open={leaving} onOpenChange={setLeaving} entry={match.entry} onLeave={leave} text={`You forfeit your ${money(match.entry)} entry and your chips; the others play on.`} />
      {showResult && <ResultOverlay match={match} felt="pk-felt" why={match.reason === "time" ? "Time was up: places went by chips." : "The last player with chips wins; the others place in the order they went out."} onExit={onExit} onAgain={onAgain} />}
    </div>
  );
}

function SngLobby({ balance, game }) {
  const { data, match, joining, history, join, exit, again } = useBoardLobby(pokerSngApi, { onJoined: applyWallet });
  if (!data) return <Spinner />;
  if (match) return <FitScreen><SngMatch key={match.id} initial={match} onExit={exit} onAgain={again} /></FitScreen>;
  return (
    <Lobby
      data={{ ...data, tables: data.tables.filter((t) => (t.game ?? "holdem") === game) }}
      balance={balance}
      onJoin={(t) => join(t.id)}
      joining={joining}
      history={history}
      stakes={(t) => [
        { label: "Entry", value: money(t.entry) },
        { label: t.prizes.length > 1 ? "Prizes" : "Win", value: t.prizes.map((p) => money(p)).join(" / ") },
      ]}
      detailOf={(t) => `${t.game === "omaha" ? "Pot-Limit Omaha" : "No-Limit Hold'em"} · ${t.seats === 2 ? "heads-up" : `2 to ${t.seats} players`} · ${chips(t.chips)} chips · blinds up every ${t.level_minutes} min`}
      hero={{ title: game === "omaha" ? "Omaha Sit & Go" : "Poker Sit & Go", text: game === "omaha" ? "Pot-Limit Omaha tournaments: four hole cards, use exactly two with three from the board, raises capped at the pot." : "No-limit Hold'em tournaments: everyone starts with the same chips, the blinds keep rising, and the last player standing takes the prize.", art: "pk-hero-art", felt: "pk-felt" }}
      rules={<PokerRules sng />}
    />
  );
}

// ---------------------------------------------------------------- Cash tables

/** A cash table kept live by its socket room, a reload on reconnect and a slow poll. */
function useCashTable(id) {
  const [table, setTable] = useState(null);
  const offset = useRef(0);
  const [now, setNow] = useState(Date.now());
  const accept = useCallback((t) => {
    if (!t) return;
    offset.current = (t.server_time ?? Date.now()) - Date.now();
    setTable(t);
  }, []);
  const reload = useCallback(() => pokerCashApi.table(id).then((res) => accept(res?.data)).catch(() => {}), [id, accept]);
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

function BuyIn({ table, balance, open, onOpenChange, onDone, topUp }) {
  const stack = topUp ? table.seats[table.my_seat]?.stack ?? 0 : 0;
  const most = topUp ? Math.round((table.max_buy - stack) * 100) / 100 : table.max_buy;
  const least = topUp ? Math.min(table.big, most) : table.min_buy;
  const [amount, setAmount] = useState(String(Math.min(most, balance ?? most)));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setAmount(String(Math.max(least, Math.min(most, Math.floor(balance ?? most)))));
  }, [open, least, most, balance]);
  const value = Number(amount);
  const valid = value >= least && value <= most && Math.round(value * 100) === value * 100;
  const go = async () => {
    setBusy(true);
    try {
      const res = topUp ? await pokerCashApi.topup(table.id, value) : await pokerCashApi.sit(table.id, value);
      refreshProfile();
      sfx.chip();
      onDone(res?.data);
      onOpenChange(false);
    } catch {
      // The API client says why (balance, table full).
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{topUp ? "Top up" : `Sit at ${table.name}`}</DialogTitle>
          <DialogDescription>
            {topUp ? `Add up to ${money(most)} to your stack (the table's limit is ${money(table.max_buy)}).` : `Buy in for ${money(table.min_buy)} to ${money(table.max_buy)}. Blinds ${money(table.small)}/${money(table.big)}.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex gap-2">
            {[least, Math.round(((least + most) / 2) * 100) / 100, most].map((v, i) => (
              <button key={i} type="button" onClick={() => setAmount(String(v))} className={cn("flex-1 rounded-lg border px-2 py-1.5 text-sm font-bold", value === v ? "border-primary bg-primary/15" : "border-border hover:bg-secondary")}>
                {money(v)}
              </button>
            ))}
          </div>
          <Input type="number" inputMode="decimal" min={least} max={most} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount" />
          {balance != null && <p className="text-xs text-muted-foreground">Wallet {money(balance)}</p>}
          <Button className="w-full" disabled={!valid || busy || (balance != null && value > balance)} onClick={go}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : topUp ? `Add ${money(value || 0)}` : `Buy in ${money(value || 0)}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CashTable({ id, balance, onBack }) {
  const { table, accept, serverNow } = useCashTable(id);
  const [sending, setSending] = useState(false);
  const [dialog, setDialog] = useState(null); // "sit" | "topup"
  const [banner, say] = useBanner();
  const view = table ? fromCash(table) : null;
  const nameOf = (seat) => (seat === table?.my_seat ? "You" : table?.seats[seat]?.name);
  useHandNews(view ? { ...view, hand_no: table.hand_no } : { hand: null }, say, nameOf);
  const mySeat = table?.my_seat ?? -1;
  const mine = mySeat >= 0 ? table.seats[mySeat] : null;
  const myTurn = Boolean(table?.hand && !table.hand.done && table.hand.to_act === mySeat);
  useEffect(() => {
    if (myTurn) sfx.count();
  }, [myTurn, table?.hand?.to_act, table?.hand?.board?.length]);

  if (!table) return <Spinner />;

  const call = async (fn, after) => {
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
  const act = (body) => call(() => pokerCashApi.move(table.id, body), () => body.type !== "fold" && sfx.chip());
  const leave = () =>
    call(
      () => pokerCashApi.leave(table.id),
      (t) => {
        refreshProfile();
        if (t?.my_seat >= 0) toast.message("You'll stand up when this hand ends; your chips go back to your wallet.");
        else {
          toast.success(`Cashed out ${money(mine?.stack ?? 0)}`);
          onBack();
        }
      }
    );
  const free = table.seats.filter((s) => !s).length;
  const inHand = mine && table.hand && !table.hand.done && table.hand.dealt?.[mySeat];
  const waiting = !table.hand || table.hand.done;
  const seated = table.seats.filter(Boolean).length;
  const nextIn = table.next_at ? new Date(table.next_at).getTime() - serverNow : 0;

  let status;
  if (mySeat < 0) status = free ? "Take a seat to play" : "The table is full";
  else if (mine.state === "sitting_out") status = "You're sitting out";
  else if (mine.state === "leaving") status = "Standing up after this hand";
  else if (mine.stack <= 0 && waiting) status = "Out of chips: top up to keep playing";
  else if (myTurn) status = view.options?.check ? "Your turn: check or bet" : `Your turn: ${money(view.options?.call)} to call`;
  else if (waiting && seated < 2) status = "Waiting for another player…";
  else if (waiting) status = nextIn > 0 ? `Next hand in ${Math.ceil(nextIn / 1000)}s` : "Dealing…";
  else status = `${table.seats[table.hand.to_act]?.name ?? ""} is thinking…`;

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="pk-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-3 pt-3 text-white">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45">
            <ArrowLeft className="size-3.5" /> Tables
          </button>
          <div className="min-w-0 text-center leading-tight">
            <p className="truncate font-['Lilita_One'] text-lg">{table.name}</p>
            <p className="text-[11px] font-bold text-white/70">
              Blinds {money(table.small)}/{money(table.big)} · {seated}/{table.seat_count} seated
            </p>
          </div>
          {mine ? (
            <button type="button" disabled={sending || mine.state === "leaving"} onClick={leave} className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold hover:bg-black/45 disabled:opacity-50">
              <DoorOpen className="size-3.5" /> {inHand ? "Leave after hand" : "Cash out"}
            </button>
          ) : (
            <span className="w-16" />
          )}
        </div>
        <div className="relative px-2 pb-3 pt-1 sm:px-4">
          <PokerTable view={view} serverNow={serverNow} onAct={act} sending={sending || !myTurn} fmt={money} step={table.small} tick={0.01}>
            <Banner banner={banner} />
          </PokerTable>
          <p className={cn("mt-2 text-center font-['Lilita_One'] text-lg", myTurn ? "text-amber-300" : "text-white/90")}>{status}</p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            {mySeat < 0 && free > 0 && (
              <Button onClick={() => setDialog("sit")} className="bg-amber-400 font-black text-amber-950 hover:bg-amber-300">
                <Users className="size-4" /> Sit down
              </Button>
            )}
            {mine && mine.state === "sitting_out" && (
              <Button disabled={sending} onClick={() => call(() => pokerCashApi.sitIn(table.id))}>
                I&apos;m back
              </Button>
            )}
            {mine && !inHand && mine.state !== "leaving" && mine.stack < table.max_buy && (
              <Button variant="secondary" size="sm" onClick={() => setDialog("topup")}>
                <Plus className="size-4" /> Top up
              </Button>
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Rake {table.rake_pct}% of pots that see a flop{table.rake_cap ? `, at most ${money(table.rake_cap)}` : ""}. Miss two turns and you sit out; sitting out 5 minutes stands you up and cashes you out.
      </p>
      {dialog && <BuyIn table={table} balance={balance} open onOpenChange={(o) => !o && setDialog(null)} topUp={dialog === "topup"} onDone={accept} />}
    </div>
  );
}

function CashLobby({ balance, game }) {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [history, setHistory] = useState([]);
  const load = useCallback(async () => {
    const res = await pokerCashApi.tables().catch(() => null);
    if (!res?.data) return;
    setData(res.data);
    if (res.data.current) setOpen((o) => o ?? res.data.current);
  }, []);
  useEffect(() => {
    load();
    pokerCashApi.history().then((res) => setHistory(res?.data ?? [])).catch(() => {});
  }, [load, open]);
  useEffect(() => {
    if (open) return undefined;
    const timer = setInterval(load, 6000);
    return () => clearInterval(timer);
  }, [open, load]);

  if (!data) return <Spinner />;
  if (open) return <FitScreen><CashTable key={open} id={open} balance={balance} onBack={() => setOpen(null)} /></FitScreen>;
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <div className="pk-felt relative overflow-hidden rounded-[24px] border-2 border-amber-300/40 p-4 text-white shadow-xl">
        <div className="pk-hero-art absolute inset-y-0 right-0 w-40 opacity-80 sm:w-56" />
        <p className="relative font-['Lilita_One'] text-2xl">Poker cash tables</p>
        <p className="relative mt-1 max-w-md pr-28 text-sm text-white/80 sm:pr-44">No-limit Hold&apos;em for real money. Buy in, play as many hands as you like, top up between hands, and cash out your stack whenever you stand up.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.tables.filter((t) => (t.game ?? "holdem") === game).map((t) => (
          <div key={t.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-lg font-black">{t.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t.game === "omaha" ? "PLO" : "NLHE"} · {t.seat_count === 2 ? "heads-up" : `${t.seat_count} seats`} · {t.turn_seconds}s turns · rake {t.rake_pct}%
                </p>
              </div>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", t.seated >= t.seat_count ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/15 text-emerald-400")}>
                {t.seated}/{t.seat_count}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-secondary/50 px-3 py-2">
                <p className="text-[11px] text-muted-foreground">Blinds</p>
                <p className="font-bold">
                  {money(t.small)}/{money(t.big)}
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 px-3 py-2">
                <p className="text-[11px] text-muted-foreground">Buy-in</p>
                <p className="font-bold">
                  {money(t.min_buy)}–{money(t.max_buy)}
                </p>
              </div>
            </div>
            <Button className="mt-3 w-full" variant={balance != null && balance < t.min_buy ? "secondary" : "default"} onClick={() => setOpen(t.id)}>
              {t.seated >= t.seat_count ? "Watch" : "Open table"}
            </Button>
          </div>
        ))}
      </div>
      {history.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="font-bold">Your sessions</p>
          <ul className="mt-2 divide-y divide-border text-sm">
            {history.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span>
                  {s.table_name} <span className="text-xs text-muted-foreground">· in {money(s.buyin)}</span>
                </span>
                <span className={cn("font-bold tabular-nums", s.net > 0 ? "text-emerald-500" : s.net < 0 ? "text-rose-500" : "text-muted-foreground")}>
                  {s.status === "open" ? "Playing" : s.net > 0 ? `+${money(s.net)}` : s.net < 0 ? `−${money(-s.net)}` : money(0)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <PokerRules />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- The page

function PokerRules({ sng }) {
  return (
    <div className="space-y-2">
      <p>Texas Hold&apos;em, no limit. Everyone gets two cards; five shared cards come in three rounds (the flop, the turn, the river) with a round of betting before each and one after. Make the best five-card hand from your two and the five on the table.</p>
      <p>Pot-Limit Omaha: everyone gets four cards and must use exactly two of them with exactly three from the board. The most you can raise is the size of the pot after calling.</p>
      <p>On your turn fold, check (nothing to call), call, or raise at least as much as the last raise, up to all your chips. Hands rank: royal flush, straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, a pair, high card. Ties split; side pots go to the players who could match them.</p>
      {sng ? (
        <p>Sit &amp; Go: everyone starts with the same chips and the blinds rise every few minutes. Lose all your chips and you&apos;re out. The last player with chips wins; six-player tables pay the top two. Missing three turns in a row, or leaving, puts you out.</p>
      ) : (
        <p>Cash tables: chips are rupees. Buy in within the table&apos;s range, top up between hands, and stand up whenever you like: your stack goes back to your wallet (what you bought in with as a refund, anything more as winnings). A hand you leave in the middle of is played out first.</p>
      )}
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

export default function PokerPage() {
  const { data: profile } = useProfile();
  const balance = profile?.user?.wallet_balance ?? null;
  const [tab, setTab] = useState(() => (window.location.hash.includes("cash") ? "cash" : "sng"));
  const [game, setGame] = useState(() => (window.location.hash.includes("omaha") ? "omaha" : "holdem"));
  return (
    <div className="space-y-4 pb-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Lobby
      </Link>
      <div className="mx-auto flex w-full max-w-4xl gap-2">
        {[
          ["sng", "Sit & Go"],
          ["cash", "Cash tables"],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setTab(key)} className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold transition-colors", tab === key ? "border-emerald-300 bg-emerald-600 text-white" : "border-border bg-secondary/40 hover:bg-secondary")}>
            {label}
          </button>
        ))}
      </div>
      <div className="mx-auto flex w-full max-w-4xl gap-2">
        {[
          ["holdem", "Hold'em"],
          ["omaha", "Omaha (PLO)"],
        ].map(([key, label]) => (
          <button key={key} type="button" onClick={() => setGame(key)} className={cn("shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition-colors", game === key ? "border-amber-300 bg-amber-300 text-amber-950" : "border-border bg-secondary/40 hover:bg-secondary")}>
            {label}
          </button>
        ))}
      </div>
      {tab === "sng" ? <SngLobby balance={balance} game={game} /> : <CashLobby balance={balance} game={game} />}
    </div>
  );
}
