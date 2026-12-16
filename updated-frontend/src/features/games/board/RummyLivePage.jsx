import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Layers, Loader2, Plus, Shuffle } from "lucide-react";

import { rummyApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money, place } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { CardRow, RummyCard } from "@/features/games/board/RummyCard";
import { KIND_LABEL, cardName, isJoker, pointsOf, reconcile, sortHand, wildRankOf } from "@/features/games/board/rummy-utils";
import { Avatar, Banner, CalledOff, LeaveDialog, Lobby, MatchHeader, OutText, ResultOverlay, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

import "@/features/games/board/board.css";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";

const FIRST_DROP = 20;
const MIDDLE_DROP = 40;
const WRONG_SHOW = 80;
const DEAL_OUT = { drop: "dropped", wrong: "wrong show", left: "left", waiting: "next deal" };
const wildName = (match) => (match.wild_rank === "T" ? "10" : match.wild_rank);

/**
 * The player's own cards in the groups they arrange (kept for the match in
 * this tab): cards drawn join a group of their own at the end, cards let go
 * leave their group.
 */
function useHand(match) {
  const hand = match.hand ?? [];
  const wild = wildRankOf(match.cut);
  // A tournament deals afresh each deal: the arrangement is kept per deal.
  const storeKey = `rummy-groups:${match.id}:${match.deal_no ?? 0}`;
  const [groups, setGroups] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storeKey) ?? "null");
      if (Array.isArray(saved)) return reconcile(saved, hand).groups;
    } catch {
      // A bad saved arrangement: start sorted.
    }
    return sortHand(hand, wild);
  });
  const [fresh, setFresh] = useState(0);
  const [selected, setSelected] = useState([]);
  const handKey = [...hand].sort().join(",");
  const seenKey = useRef(handKey);
  const current = useRef(groups);
  current.current = groups;

  const dealSeen = useRef(match.deal_no ?? 0);
  useEffect(() => {
    if (seenKey.current === handKey) return;
    seenKey.current = handKey;
    if ((match.deal_no ?? 0) !== dealSeen.current) {
      // A new deal: a new hand, sorted.
      dealSeen.current = match.deal_no ?? 0;
      setGroups(sortHand(hand, wild));
      setFresh(0);
      setSelected([]);
      return;
    }
    const next = reconcile(current.current, hand);
    setGroups(next.groups);
    setFresh(next.fresh.length);
    setSelected([]);
    // The hand is read through its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handKey]);
  useEffect(() => {
    sessionStorage.setItem(storeKey, JSON.stringify(groups));
  }, [groups, storeKey]);

  const cardsOf = (keys) => keys.map((k) => k.split("-").map(Number)).map(([g, i]) => groups[g]?.[i]).filter(Boolean);
  const take = (keys) => {
    const out = new Set(keys);
    return groups.map((g, gi) => g.filter((_, ci) => !out.has(`${gi}-${ci}`)));
  };
  const toggle = (g, i) => {
    const key = `${g}-${i}`;
    sfx.click();
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
  };
  /** The selected cards make a new group. */
  const group = () => {
    const cards = cardsOf(selected);
    setGroups([...take(selected), cards].filter((g) => g.length));
    setSelected([]);
    setFresh(0);
  };
  /** The selected cards join group `target`. */
  const moveTo = (target) => {
    const cards = cardsOf(selected);
    const rest = take(selected);
    rest[target] = [...rest[target], ...cards];
    setGroups(rest.filter((g) => g.length));
    setSelected([]);
    setFresh(0);
  };
  const sort = () => {
    setGroups(sortHand(hand, wild));
    setSelected([]);
    setFresh(0);
  };
  return { groups, selected, selectedCards: cardsOf(selected), fresh, toggle, group, moveTo, sort, wild };
}

/** Another player round the table: avatar with their turn clock, cards held, or why they're out. */
function Seat({ player, turn, left, total, compact, tour }) {
  const out = player.state !== "active" && player.state !== "finished";
  const sitting = tour && player.deal_out;
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-1 text-center", out && "opacity-55")}>
      <div className="relative">
        <Avatar player={player} turn={turn} left={left} total={total} size={compact ? 40 : 48} />
        {player.state === "active" && !sitting && (
          <span className="absolute -bottom-1 -right-3 flex items-center">
            <RummyCard w={14} className="rotate-[-10deg] border !border-white/80" />
            <RummyCard w={14} className="-ml-2 rotate-[8deg] border !border-white/80" />
            <span className="-ml-1 rounded-full bg-black/70 px-1 text-[10px] font-black text-white">{player.cards}</span>
          </span>
        )}
      </div>
      <p className="w-full truncate text-xs font-bold text-white">{player.name}</p>
      <p className="w-full truncate text-[10px] font-semibold text-white/70">
        {player.state === "active" ? (sitting ? <span className="text-amber-200">{DEAL_OUT[player.deal_out] ?? "out of this deal"}</span> : player.missed > 0 ? <span className="text-rose-300">missed {player.missed}</span> : turn ? "playing…" : " ") : player.busted ? <span className="text-rose-300">knocked out</span> : <OutText player={player} />}
        {!tour && out && player.points != null && ` · ${player.points} pts`}
      </p>
      {tour && <p className="text-[10px] font-black tabular-nums text-amber-200">{tour.pool ? `${player.score ?? 0}/${tour.target}` : `${player.chips ?? 0} chips`}</p>}
    </div>
  );
}

/** The deal is over: everyone's hand in its best groups, their points and what they won or lost. */
function RummyResult({ match, onExit, onAgain }) {
  const me = match.players[match.my_seat];
  const wild = wildRankOf(match.cut);
  const ranked = match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const winner = ranked[0];
  const wrong = ranked.find((p) => p.wrong_show);
  const why =
    match.reason === "finished"
      ? `${winner.seat === match.my_seat ? "You" : winner.name} declared a complete hand.`
      : match.reason === "time"
        ? "Time was up: the fewest points won."
        : wrong && match.players.length === 2
          ? `${wrong.seat === match.my_seat ? "Your" : `${wrong.name}'s`} declaration wasn't a complete hand: 80 points.`
          : "Everyone else dropped or left.";
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="ru-felt sl-pop max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[28px] border-2 border-amber-300/50 p-4 text-center text-white shadow-2xl sm:p-5">
        {me?.net > 0 ? (
          <>
            <Crown className="mx-auto size-11 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(me.net)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{me?.net < 0 ? `You lost ${money(-me.net)}` : "Deal over"}</p>
        )}
        <p className="mt-1 text-xs text-white/75">{why}</p>
        <ol className="mt-4 space-y-2 text-left">
          {ranked.map((p) => (
            <li key={p.seat} className={cn("rounded-2xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bold">
                  {place(p.rank)} · {p.seat === match.my_seat ? "You" : p.name}
                  <span className="ml-2 text-xs font-semibold text-white/70">{p.rank === 1 ? "winner" : p.state === "active" ? `${p.points} pts` : <OutText player={p} />}</span>
                  {p.rank !== 1 && p.state !== "active" && p.points != null && <span className="text-xs font-semibold text-white/70"> · {p.points} pts</span>}
                </span>
                <span className={cn("shrink-0 font-display font-black tabular-nums", p.net > 0 ? "text-amber-300" : "text-rose-200")}>
                  {p.net > 0 ? `+${money(p.net)}` : p.net < 0 ? `−${money(-p.net)}` : money(0)}
                </span>
              </div>
              {p.groups?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-2 gap-y-2">
                  {p.groups.map((g, i) => (
                    <div key={i} className="flex flex-col items-start">
                      <span className={cn("text-[9px] font-bold uppercase tracking-wide", g.kind === "loose" ? "text-rose-200/80" : "text-emerald-200/90")}>{KIND_LABEL[g.kind]}</span>
                      <CardRow cards={g.cards} wild={wild} w={26} peek={0.55} />
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
        <div className="mt-4 flex gap-2">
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

/** A yes/no before a step that costs points. */
function Confirm({ open, onOpenChange, title, children, action, tone = "default", onConfirm }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={tone === "bad" ? "destructive" : "default"} onClick={onConfirm}>
            {action}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A deal: the waiting room while seats fill, then the table, then the result. */
/** A tournament's standings: each player's running score (pool) or chips (deals). */
function TourBar({ match }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 pt-2 text-[11px] font-bold text-white">
      <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-amber-950">{match.pool ? `Out at ${match.target}` : `${match.deals_total} deals · most chips wins`}</span>
      {match.players.map((p, seat) => (
        <span key={seat} className={cn("rounded-full bg-black/35 px-2 py-0.5 tabular-nums", p.state !== "active" && p.state !== "finished" && "line-through opacity-50")}>
          {seat === match.my_seat ? "You" : p.name} {match.pool ? `${p.score ?? 0}` : `${p.chips ?? 0}`}
        </span>
      ))}
    </div>
  );
}

/** Between deals: who won the deal, everyone's points, and the hands shown. */
function DealResult({ match, left }) {
  const d = match.last_deal;
  const name = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name);
  const wild = wildRankOf(d.cut);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-3 backdrop-blur-[2px]">
      <div className="sl-pop max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-white/20 bg-slate-900/95 p-3 text-white shadow-2xl">
        <p className="text-center font-['Lilita_One'] text-xl">{d.winner >= 0 ? `${name(d.winner)} won deal ${d.deal_no}` : `Deal ${d.deal_no} over`}</p>
        <ul className="mt-2 space-y-1.5">
          {match.players.map((p, seat) =>
            d.points[seat] == null ? null : (
              <li key={seat} className="rounded-xl bg-white/5 px-2 py-1.5">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>{name(seat)}</span>
                  <span className={cn("tabular-nums", d.points[seat] === 0 ? "text-emerald-300" : "text-rose-200")}>
                    {d.points[seat] === 0 ? "0" : `+${d.points[seat]}`} pts · {match.pool ? `${p.score ?? 0}/${match.target}` : `${p.chips ?? 0} chips`}
                    {p.busted ? " · out" : ""}
                  </span>
                </div>
                {d.shown?.[seat]?.groups && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {d.shown[seat].groups.map((g, gi) => (
                      <CardRow key={gi} cards={g.cards} wild={wild} w={20} />
                    ))}
                  </div>
                )}
              </li>
            )
          )}
        </ul>
        <p className="mt-2 text-center text-xs text-white/70">Next deal in {Math.ceil(left / 1000)}s</p>
      </div>
    </div>
  );
}

export function RummyMatch({ initial, onExit, onAgain, api = rummyApi, tour = false }) {
  const { match, accept, serverNow } = useLiveMatch(initial, api);
  const { groups, selected, selectedCards, fresh, toggle, group, moveTo, sort, wild } = useHand(match);
  const [sending, setSending] = useState(false);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const [asking, setAsking] = useState(null);
  const small = useMediaQuery("(max-width: 520px)");
  const cw = small ? 44 : 58;
  const showResult = useResult(match, false);

  const me = match.players[match.my_seat];
  const playing = match.status === "playing";
  const ended = match.status === "finished" || match.status === "cancelled";
  // In a tournament a player can be in the game but out of the deal in play (dropped, or waiting for the next).
  const inDeal = me?.state === "active" && !(tour && me?.deal_out);
  const between = tour && match.phase === "between";
  const myTurn = playing && !between && match.turn === match.my_seat && inDeal;
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const open = match.open ?? [];
  const top = open[open.length - 1];
  const canDraw = myTurn && match.phase === "draw" && !sending && startIn <= 0;
  const canTakeOpen = canDraw && top && !isJoker(top, wild);
  const canLetGo = myTurn && match.phase === "discard" && !sending;
  const one = selectedCards.length === 1 ? selectedCards[0] : null;
  const { points, kinds } = pointsOf(groups, wild);
  const penalty = me?.drawn ? (tour ? match.middle_drop : MIDDLE_DROP) : tour ? match.first_drop : FIRST_DROP;
  const pv = match.point_value;
  useNudges(match, myTurn && match.phase === "draw", false, startIn);

  // What just happened at the table: a sound, and a banner for the big moments.
  const seen = useRef(match.last?.turn_no ?? 0);
  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no <= seen.current) return;
    seen.current = last.turn_no;
    const mine = last.seat === match.my_seat;
    const name = mine ? "You" : match.players[last.seat]?.name;
    if (last.removed) say(`${name} ${mine ? "are" : "is"} out: too many missed turns`, "bad");
    else if (last.left) say(`${name} left the table`, "bad");
    else if (last.dropped) say(`${name} dropped (${last.points} points)`, mine ? "bad" : "info");
    else if (last.declared && last.valid) {
      sfx.win();
      say(`${name} declared!`, "good");
    } else if (last.declared) {
      sfx.lose();
      say(`Wrong declaration: ${mine ? "you lose" : `${name} loses`} ${WRONG_SHOW} points`, "bad");
    } else if (last.auto) {
      sfx.flip();
      if (mine) say("Your time ran out: the server played for you", "bad");
    } else if (last.draw) sfx.deal();
    else if (last.discard) sfx.flip();
    // Once per step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.last?.turn_no]);

  const send = async (call) => {
    setSending(true);
    try {
      const res = await call();
      applyWallet(res);
      accept(res?.data);
    } catch {
      // The API client says why; the socket brings the latest state.
    } finally {
      setSending(false);
    }
  };
  const draw = (from) => {
    if (from === "open" ? !canTakeOpen : !canDraw) return;
    send(() => api.draw(match.id, from));
  };
  const letGo = () => one && canLetGo && send(() => api.discard(match.id, one));
  const declare = () => {
    setAsking(null);
    if (one && canLetGo) send(() => api.declare(match.id, one));
  };
  const drop = () => {
    setAsking(null);
    if (canDraw) send(() => api.drop(match.id));
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await api.leave(match.id);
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
        subtitle={tour ? `${match.format} · entry ${money(match.entry)} · prize ${match.prizes.map((p) => money(p)).join(" / ")}` : `${money(pv)} a point · ${money(match.entry)} held`}
        note={(left) => (match.seats > 2 ? `Deals in ${left} with everyone seated (two or more); alone, your hold comes back.` : `Closes in ${left} if nobody joins; your hold comes back.`)}
      />
    );
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  // Everyone else, in turn order after this player.
  const others = match.players.map((p, seat) => ({ p, seat })).filter(({ seat }) => seat !== match.my_seat);
  others.sort((a, b) => ((a.seat - match.my_seat + match.players.length) % match.players.length) - ((b.seat - match.my_seat + match.players.length) % match.players.length));
  const current = match.players[match.turn];
  const secondsLeft = Math.max(0, Math.ceil(Math.min(turnLeft, match.turn_seconds * 1000) / 1000));
  const lastGroup = groups.length - 1;
  const freshGroup = fresh > 0 && groups[lastGroup]?.length === fresh ? lastGroup : -1;
  // The hand as grouped without the card picked to finish with.
  const [pickG, pickI] = one ? selected[0].split("-").map(Number) : [-1, -1];
  const declareCheck = one ? pointsOf(groups.map((g, gi) => (gi === pickG ? g.filter((_, ci) => ci !== pickI) : g)).filter((g) => g.length), wild) : null;

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="ru-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        {between && match.last_deal && <DealResult match={match} left={Math.max(0, turnLeft)} />}
        <MatchHeader match={match} ended={ended} matchLeft={match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0} canLeave={!ended && me?.state === "active"} onLeave={() => setLeaving(true)} title={tour ? `${match.format} · deal ${match.deal_no ?? 1}${match.deals_total ? ` of ${match.deals_total}` : ""}` : `${money(pv)} a point`} />
        {tour && <TourBar match={match} />}

        {/* The others round the table. */}
        <div className="grid gap-1 px-3 pt-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, others.length)}, minmax(0, 1fr))` }}>
          {others.map(({ p, seat }) => (
            <Seat key={seat} player={p} turn={!ended && !between && seat === match.turn && p.state === "active" && !(tour && p.deal_out)} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} compact={others.length > 3} tour={tour ? { pool: match.pool, target: match.target } : null} />
          ))}
        </div>

        {/* The piles: the closed stock with the wild card under it, and the open card. */}
        <div className="relative mx-3 mt-3 rounded-[24px] border border-amber-200/20 bg-black/20 px-3 py-4 sm:mx-4">
          <div className="flex items-end justify-center gap-8 sm:gap-14">
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative" style={{ width: cw + cw * 0.55, height: cw * 1.4 + 4 }}>
                {match.cut && <RummyCard card={match.cut} wild={wild} w={cw} className="absolute left-[38%] top-[14%] rotate-90" label={`Wild card: ${cardName(match.cut)}`} />}
                <RummyCard w={cw} className="absolute left-[3px] top-[3px]" />
                <RummyCard w={cw} className={cn("absolute left-0 top-0", canDraw && "ru-glow")} onClick={canDraw ? () => draw("stock") : undefined} label="Draw from the closed stock" />
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">Closed · {match.stock_count}</p>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative" style={{ width: cw + 6, height: cw * 1.4 + 4 }}>
                {open.length > 1 && <RummyCard card={open[open.length - 2]} wild={wild} w={cw} className="absolute left-[6px] top-[3px] rotate-[6deg] opacity-80" />}
                {top ? (
                  <RummyCard key={match.open_count} card={top} wild={wild} w={cw} className={cn("sl-pop absolute left-0 top-0", canTakeOpen && "ru-glow")} onClick={canTakeOpen ? () => draw("open") : undefined} label={`Take the open card: ${cardName(top)}`} />
                ) : (
                  <div className="absolute inset-0 rounded-lg border-2 border-dashed border-white/25" />
                )}
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">Open</p>
            </div>
          </div>
          <p className="mt-2 text-center text-xs font-semibold text-amber-100/85">
            Wild this deal: every {wildName(match)}
            {match.cut === "JK" ? " (aces)" : ""} and the printed jokers
          </p>
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        {/* This player: their clock, their points as grouped, and their cards. */}
        <div className="px-3 pb-4 pt-3 sm:px-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {me && <Avatar player={me} turn={myTurn} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} size={42} />}
              <div className="min-w-0 leading-tight text-white">
                <p className="truncate text-sm font-bold">
                  You {me?.missed > 0 && <span className="text-xs text-rose-300">· missed {me.missed}/{match.max_missed}</span>}
                </p>
                <p className="text-xs font-semibold text-white/75">
                  {inDeal && !between ? `${points} points as grouped` : tour && me?.state === "active" ? (between ? "next deal coming" : DEAL_OUT[me.deal_out] ?? "") : <OutText player={me ?? {}} />}
                  {tour && me && ` · ${match.pool ? `${me.score ?? 0}/${match.target}` : `${me.chips ?? 0} chips`}`}
                </p>
              </div>
            </div>
            {inDeal && !between && !ended && (
              <div className="flex shrink-0 gap-1.5">
                <Button size="sm" variant="secondary" onClick={sort}>
                  <Shuffle className="size-3.5" /> Sort
                </Button>
                <Button size="sm" variant="secondary" disabled={selected.length < 2} onClick={group}>
                  <Layers className="size-3.5" /> Group
                </Button>
              </div>
            )}
          </div>

          {inDeal && !between && (
            <div className="mt-3 flex min-h-[110px] flex-wrap items-end justify-center gap-x-3 gap-y-3">
              {groups.map((g, gi) => {
                const kind = kinds[gi];
                const allMine = selected.length > 0 && selected.every((k) => k.startsWith(`${gi}-`)) && selected.length === g.length;
                return (
                  <div key={gi} className="flex flex-col items-center">
                    {selected.length > 0 && !allMine ? (
                      <button type="button" onClick={() => moveTo(gi)} className="mb-1 flex items-center gap-0.5 rounded-full border border-dashed border-sky-300/80 bg-sky-400/15 px-2 py-px text-[10px] font-bold text-sky-100 hover:bg-sky-400/30">
                        <Plus className="size-3" /> Move here
                      </button>
                    ) : (
                      <span className={cn("mb-1 rounded-full px-2 py-px text-[10px] font-bold", kind ? "bg-emerald-400/25 text-emerald-100" : g.length >= 3 ? "bg-rose-500/25 text-rose-100" : "text-white/45")}>
                        {kind ? `${KIND_LABEL[kind]} ✓` : g.length >= 3 ? "Not a group" : gi === freshGroup ? "New" : " "}
                      </span>
                    )}
                    <div className="flex items-end pt-3">
                      {g.map((c, ci) => (
                        <RummyCard key={`${gi}-${ci}-${c}`} card={c} wild={wild} w={cw} selected={selected.includes(`${gi}-${ci}`)} fresh={gi === freshGroup} onClick={() => toggle(gi, ci)} style={ci ? { marginLeft: -cw * 0.52 } : undefined} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* What to do now. */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {myTurn && match.phase === "draw" && (
              <Button size="sm" variant="secondary" className="border border-rose-300/60 bg-rose-500/20 text-white hover:bg-rose-500/35" disabled={!canDraw} onClick={() => setAsking("drop")}>
                Drop ({penalty} pts)
              </Button>
            )}
            {myTurn && match.phase === "discard" && (
              <>
                <Button size="sm" disabled={!one || !canLetGo} onClick={letGo}>
                  Discard{one ? ` ${cardName(one).replace(" of ", " ")}` : ""}
                </Button>
                <Button size="sm" className="bg-amber-400 text-amber-950 hover:bg-amber-300" disabled={!one || !canLetGo} onClick={() => setAsking("declare")}>
                  Declare
                </Button>
              </>
            )}
          </div>
          <p className="mt-2 text-center font-['Lilita_One'] text-lg text-white">
            {ended ? (
              tour ? "Game over" : "Deal over"
            ) : between ? (
              <span className="text-white/90">Deal {match.deal_no} over · next deal in {Math.max(0, Math.ceil(turnLeft / 1000))}s</span>
            ) : tour && me?.state === "active" && me.deal_out ? (
              <span className="text-white/90">{me.deal_out === "waiting" ? "You join from the next deal" : "You're out of this deal: the next one is yours"} · {current?.name} is playing…</span>
            ) : me?.state !== "active" ? (
              <span className="flex flex-col items-center gap-2">
                {tour ? (me?.busted ? "You've been knocked out" : "You're out of this game") : <>You&apos;re out of this deal</>}
                <Button size="sm" variant="secondary" onClick={onExit}>
                  Back to tables
                </Button>
              </span>
            ) : myTurn ? (
              <span className="text-amber-300">
                {sending ? "…" : match.phase === "draw" ? "Your turn: draw from the closed stock or take the open card" : one ? "Discard it, or declare with it" : "Pick a card to discard"} · {secondsLeft}s
              </span>
            ) : (
              <span className="text-white/90">
                {current?.name} is playing… {secondsLeft}s
              </span>
            )}
          </p>
        </div>
      </div>

      <LeaveDialog
        open={leaving}
        onOpenChange={setLeaving}
        entry={match.entry}
        onLeave={leave}
        text={tour ? `Leaving puts you out of the game: you forfeit your ${money(match.entry)} entry (and score ${match.max_points} for the deal in play).` : `Leaving counts as a drop: you lose ${penalty} points (${money(Math.min(match.entry, penalty * pv))}) and get the rest of your ${money(match.entry)} back now.`}
      />
      <Confirm open={asking === "drop"} onOpenChange={(o) => !o && setAsking(null)} title="Drop this deal?" action={`Drop (${penalty} pts)`} tone="bad" onConfirm={drop}>
        <p>
          {tour
            ? `You score ${penalty} points this deal${match.pool ? ` (${(me?.score ?? 0) + penalty}/${match.target})` : ` and pay ${penalty} chips to the winner`}; you play again from the next deal.`
            : `You lose ${penalty} points (${money(Math.min(match.entry, penalty * pv))}) to the winner of the deal and get ${money(match.entry - Math.min(match.entry, penalty * pv))} back now.`}
        </p>
      </Confirm>
      <Confirm open={asking === "declare"} onOpenChange={(o) => !o && setAsking(null)} title={one ? `Declare with the ${cardName(one)}?` : "Declare?"} action="Declare" onConfirm={declare}>
        {declareCheck?.ready ? (
          <p className="font-semibold text-emerald-500">Your other 13 cards are all in groups, with two sequences, one of them pure.</p>
        ) : (
          <p className="font-semibold text-rose-500">Your groups aren&apos;t complete yet.</p>
        )}
        <p>
          The server checks every way to group your other 13 cards. If they can&apos;t all be grouped (two sequences, one pure, the rest sets or sequences), it&apos;s a wrong declaration: you lose {WRONG_SHOW} points{tour ? "" : ` (${money(Math.min(match.entry, WRONG_SHOW * pv))})`}.
        </p>
      </Confirm>
      {showResult &&
        (tour ? (
          <ResultOverlay match={match} felt="ru-felt" why={match.pool ? `The last player under ${match.target} wins; the others place in the order they went out.` : "The most chips after the last deal wins; level players share."} onExit={onExit} onAgain={onAgain} />
        ) : (
          <RummyResult match={match} onExit={onExit} onAgain={onAgain} />
        ))}
    </div>
  );
}

export default function RummyLivePage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(rummyApi, { onJoined: applyWallet });
  const balance = profile?.user?.wallet_balance ?? null;
  return (
    <div className="space-y-4 pb-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Lobby
      </Link>
      {!data ? (
        <div className="flex justify-center py-20">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      ) : match ? (
        <FitScreen><RummyMatch key={match.id} initial={match} onExit={exit} onAgain={again} /></FitScreen>
      ) : (
        <Lobby
          data={data}
          balance={balance}
          onJoin={(t) => join(t.id)}
          joining={joining}
          history={history}
          netHistory
          stakes={(t) => [
            { label: "Point value", value: money(t.point_value) },
            { label: "Max loss", value: money(t.entry) },
          ]}
          detailOf={(t) => `${t.seats === 2 ? "2 players" : `2 to ${t.seats} players`} · 13 cards · ${t.turn_seconds}s turns`}
          hero={{ title: "Rummy", text: "13-card points rummy against real players. Make your sequences, declare first and collect everyone's points.", art: "ru-hero-art", felt: "ru-felt" }}
          rules={
            <>
              <p>Each table has a point value. Sitting down holds 80 points&apos; worth, the most a deal can cost you; what you don&apos;t lose comes straight back. Two-seat tables start when both seats fill; bigger tables deal to everyone seated (two or more) when the wait runs out.</p>
              <p>Everyone gets 13 cards. On your turn draw from the closed stock or take the open card (never a joker), then discard one. One card is cut at the start: every card of its rank is a wild joker this deal, like the printed jokers.</p>
              <p>Group your cards into sequences (three or more in a row of one suit; the ace goes low or high) and sets (three or four of a rank, different suits). To declare you need every card grouped, with at least two sequences, one of them pure (no joker). Pick your last card and tap Declare; the server checks it.</p>
              <p>A correct declaration wins the deal. The others pay their points (aces and court cards 10, the rest their number, jokers 0, at most 80) times the point value; the winner takes it all less the platform fee. A wrong declaration costs 80 points.</p>
              <p>You can drop before you draw: 20 points before your first draw, 40 after. Leaving counts as a drop. Miss three turns and you&apos;re dropped. If the deal&apos;s time runs out, the fewest points wins.</p>
            </>
          }
        />
      )}
    </div>
  );
}
