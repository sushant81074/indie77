import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Loader2, Table2 } from "lucide-react";

import { callbreakApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money, place } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { RummyCard } from "@/features/games/board/RummyCard";
import { Avatar, Banner, CalledOff, LeaveDialog, Lobby, MatchHeader, OutText, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";

// Call Break: four players, spades trumps, five rounds. Everyone bids how many
// tricks they'll take; make it and score it (+0.1 per extra trick), miss and
// lose it.

/** Where each seat sits relative to you: bottom (you), left, top, right. */
const SPOTS = ["bottom", "left", "top", "right"];
const fmt = (v) => (v == null ? "—" : Number(v).toFixed(1));

function SeatBox({ player, seat, match, turn, left, total, spot }) {
  const out = player.state !== "active" && player.state !== "finished";
  const bid = match.bids?.[seat];
  const won = match.tricks?.[seat] ?? 0;
  return (
    <div className={cn("flex items-center gap-2", spot === "left" || spot === "right" ? "flex-col" : "flex-row", out && "opacity-60")}>
      <Avatar player={player} turn={turn} left={left} total={total} size={42} />
      <div className="rounded-lg bg-black/55 px-2 py-1 text-center leading-tight text-white">
        <p className="max-w-[90px] truncate text-xs font-bold">{seat === match.my_seat ? "You" : player.name}</p>
        <p className="text-[11px] font-black tabular-nums">
          {bid == null ? (match.phase === "bid" ? "bidding…" : "—") : <span className={cn(won >= bid ? "text-emerald-300" : "text-amber-200")}>{won}/{bid}</span>}
        </p>
        {out && <p className="text-[10px] text-white/70"><OutText player={player} /> · auto</p>}
      </div>
    </div>
  );
}

/** The trick on the table: each card in front of the seat that played it. */
function Trick({ match, rel, cw }) {
  const cards = match.trick?.cards ?? [];
  // A finished trick stays on the table (its winner lit) until the next card is led.
  const finished = !cards.length && match.last_trick && match.phase !== "bid" ? match.last_trick : null;
  const show = finished ? finished.cards : cards;
  const pos = { bottom: "left-1/2 top-[62%]", left: "left-[30%] top-1/2", top: "left-1/2 top-[38%]", right: "left-[70%] top-1/2" };
  return (
    <div className="pointer-events-none absolute inset-0">
      {show.map(({ seat, card }) => (
        <div key={`${seat}-${card}`} className={cn("absolute -translate-x-1/2 -translate-y-1/2", pos[SPOTS[rel(seat)]])}>
          <RummyCard card={card} w={cw} className={cn("sl-pop shadow-xl", finished && (finished.winner === seat ? "ring-2 ring-amber-300" : "opacity-60"))} />
        </div>
      ))}
    </div>
  );
}

/** The scores so far: each round's bid/tricks and score, and the totals. */
function ScoreSheet({ match, nameOf, compact }) {
  const rows = match.history ?? [];
  return (
    <div className={cn("overflow-x-auto rounded-2xl bg-slate-950/90 p-2 text-white shadow-xl backdrop-blur", compact && "text-xs")}>
      <table className="w-full text-center text-[11px] tabular-nums">
        <thead>
          <tr className="text-white/60">
            <th className="px-1 text-left font-semibold">Round</th>
            {match.players.map((p, i) => (
              <th key={i} className="max-w-[70px] truncate px-1 font-semibold">
                {nameOf(i)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.round} className="border-t border-white/10">
              <td className="px-1 text-left text-white/60">{h.round}</td>
              {h.scores.map((s, i) => (
                <td key={i} className={cn("px-1 font-bold", s < 0 ? "text-rose-300" : "text-emerald-300")}>
                  {fmt(s)} <span className="font-normal text-white/50">({h.tricks[i]}/{h.bids[i]})</span>
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-white/30 font-black">
            <td className="px-1 text-left">Total</td>
            {(match.totals ?? []).map((t, i) => (
              <td key={i} className="px-1">
                {fmt(t)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Result({ match, onExit, onAgain, nameOf }) {
  const me = match.players[match.my_seat];
  const points = match.money === "points";
  const mine = points ? me?.net ?? 0 : (me?.payout ?? 0) - match.entry;
  const ranked = match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="cb-felt sl-pop max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border-2 border-amber-300/50 p-4 text-center text-white shadow-2xl">
        {mine > 0 ? (
          <>
            <Crown className="mx-auto size-11 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(mine)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{mine < 0 ? `You lost ${money(-mine)}` : "Game over"}</p>
        )}
        <p className="mt-1 text-xs text-white/70">{match.reason === "time" ? "Time was up: places went by the totals so far." : points ? "Everyone settles the gap to the table's average score." : "Places by total score after five rounds; ties share."}</p>
        <ol className="mt-3 space-y-1.5 text-left">
          {ranked.map((p) => {
            const net = points ? p.net ?? 0 : (p.payout ?? 0) - match.entry;
            return (
              <li key={p.seat} className={cn("flex items-center justify-between rounded-xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
                <span className="truncate font-bold">
                  {p.rank ? place(p.rank) : "—"} · {nameOf(p.seat)} <span className="ml-1 text-xs font-semibold text-white/70">{fmt(p.total)} pts{p.state === "left" || p.state === "removed" ? " · out" : ""}</span>
                </span>
                <span className={cn("font-display font-black tabular-nums", net > 0 ? "text-amber-300" : "text-rose-200")}>{net > 0 ? `+${money(net)}` : net < 0 ? `−${money(-net)}` : money(0)}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-3">
          <ScoreSheet match={match} nameOf={nameOf} compact />
        </div>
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

function Match({ initial, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, callbreakApi);
  const [sending, setSending] = useState(false);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const small = useMediaQuery("(max-width: 520px)");
  const showResult = useResult(match, false);
  const me = match.players[match.my_seat];
  const playing = match.status === "playing";
  const ended = match.status === "finished" || match.status === "cancelled";
  const myTurn = playing && match.turn === match.my_seat && me?.state === "active" && (match.can_bid || (match.playable ?? []).length > 0);
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const nameOf = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name);
  const n = 4;
  const mySeat = match.my_seat >= 0 ? match.my_seat : 0;
  const rel = (seat) => (seat - mySeat + n) % n;
  useNudges(match, myTurn, false, startIn);

  // What just happened.
  const seen = useRef((match.last?.turn_no ?? -1) + 1);
  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no < seen.current || !last.events) return;
    seen.current = last.turn_no + 1;
    for (const e of last.events) {
      if (e.type === "play") sfx.flip();
      else if (e.type === "trick") say(`${nameOf(e.seat)} ${e.seat === match.my_seat ? "take" : "takes"} the trick`, e.seat === match.my_seat ? "good" : "info");
      else if (e.type === "deal") {
        sfx.shuffle();
        say(`Round ${e.round}`);
      } else if (e.type === "round") setSheet(true);
    }
    // Once per move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.last?.turn_no]);
  useEffect(() => {
    if (match.phase === "bid") setSheet(false);
  }, [match.phase]);

  const send = async (body) => {
    setSending(true);
    try {
      const res = await callbreakApi.move(match.id, body);
      accept(res?.data);
    } catch {
      // The API client says why; the socket brings the latest state.
    } finally {
      setSending(false);
    }
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await callbreakApi.leave(match.id);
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
        subtitle={match.money === "points" ? `${money(match.point_value)} a point · hold ${money(match.entry)}` : `entry ${money(match.entry)} · prize ${match.prizes.map((p) => money(p)).join(" / ")}`}
        note={(t) => `Starts when all four seats are taken; closes in ${t} otherwise, and your money comes back.`}
      />
    );
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const hand = match.hand ?? [];
  const playable = new Set(match.playable ?? []);
  const cw = small ? 42 : 54;
  const overlap = hand.length > 1 ? Math.max(cw * 0.3, cw - ((small ? 340 : 600) - cw) / (hand.length - 1)) : 0;
  const current = match.players[match.turn];
  let status;
  if (ended) status = "Game over";
  else if (me && me.state !== "active") status = "You're out: the server plays your seat";
  else if (match.phase === "between") status = `Round ${match.round} over: next deal coming`;
  else if (match.phase === "bid") status = match.turn === match.my_seat ? "Your bid: how many tricks will you take?" : `${current?.name ?? ""} is bidding…`;
  else if (match.turn === match.my_seat) status = playable.size ? "Your turn: play a card" : "Your turn";
  else status = `${current?.name ?? ""} is playing…`;

  const others = [1, 2, 3].map((k) => (mySeat + k) % n);
  const seatAt = (spot) => others.find((s) => SPOTS[rel(s)] === spot);

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="cb-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader
          match={match}
          ended={ended}
          matchLeft={match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0}
          canLeave={!ended && me?.state === "active"}
          onLeave={() => setLeaving(true)}
          title={`Round ${match.round ?? 1} of ${match.rounds ?? 5} · ${match.money === "points" ? `${money(match.point_value)}/pt` : match.prizes.map((p) => money(p)).join(" / ")}`}
        />
        <div className="relative mx-2 mt-1 h-[330px] sm:h-[380px]">
          <div className="cb-table absolute inset-[6%_4%] rounded-[40%]" />
          {["top", "left", "right"].map((spot) => {
            const seat = seatAt(spot);
            const p = match.players[seat];
            if (!p) return null;
            const place = { top: "left-1/2 top-1 -translate-x-1/2", left: "left-1 top-1/2 -translate-y-1/2", right: "right-1 top-1/2 -translate-y-1/2" }[spot];
            return (
              <div key={spot} className={cn("absolute z-10", place)}>
                <SeatBox player={p} seat={seat} match={match} spot={spot} turn={playing && match.turn === seat && match.phase !== "between"} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} />
              </div>
            );
          })}
          <Trick match={match} rel={rel} cw={small ? 40 : 50} />
          <button type="button" onClick={() => setSheet((v) => !v)} className="absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] font-bold text-white hover:bg-black/60">
            <Table2 className="size-3.5" /> Scores
          </button>
          {sheet && (
            <div className="absolute inset-x-4 top-12 z-20">
              <ScoreSheet match={match} nameOf={nameOf} />
            </div>
          )}
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        <div className="px-3 pb-4">
          <div className="flex items-center justify-between gap-2">
            {me && <SeatBox player={me} seat={match.my_seat} match={match} spot="bottom" turn={myTurn} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} />}
            <p className="text-right text-xs font-semibold text-white/80">
              Total <span className="font-black text-white">{fmt(match.totals?.[match.my_seat])}</span>
            </p>
          </div>
          {match.can_bid && match.turn === match.my_seat && (
            <div className="mt-2 rounded-2xl border border-white/10 bg-black/40 p-2.5">
              <p className="mb-2 text-center text-xs font-semibold text-white/80">Bid the tricks you&apos;ll take (spades are trumps)</p>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: 13 }, (_, i) => i + 1).map((b) => (
                  <button key={b} type="button" disabled={sending} onClick={() => send({ type: "bid", bid: b })} className={cn("h-10 rounded-xl border font-display text-base font-black text-white transition hover:bg-amber-400 hover:text-amber-950", b <= 4 ? "border-amber-300/60 bg-amber-300/15" : "border-white/15 bg-white/5")}>
                    {b}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="mt-3 flex min-h-[90px] justify-center overflow-x-auto px-2 pb-1 pt-4">
            {hand.map((card, i) => {
              const ok = playable.has(card);
              return (
                <RummyCard
                  key={card}
                  card={card}
                  w={cw}
                  dim={match.phase === "play" && match.turn === match.my_seat && !ok}
                  selected={ok}
                  onClick={ok && !sending ? () => send({ type: "play", card }) : undefined}
                  style={i ? { marginLeft: -overlap } : undefined}
                />
              );
            })}
          </div>
          <p className={cn("mt-2 text-center font-['Lilita_One'] text-lg", myTurn ? "text-amber-300" : "text-white/90")}>{status}</p>
        </div>
      </div>
      <LeaveDialog
        open={leaving}
        onOpenChange={setLeaving}
        entry={match.entry}
        onLeave={leave}
        text={match.money === "points" ? `Leaving loses your whole hold (${money(match.entry)}); the server plays your seat to the end.` : `You forfeit your ${money(match.entry)} entry; the server plays your seat to the end.`}
      />
      {showResult && <Result match={match} onExit={onExit} onAgain={onAgain} nameOf={nameOf} />}
    </div>
  );
}

export default function CallBreakPage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(callbreakApi, { onJoined: applyWallet });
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
        <FitScreen><Match key={match.id} initial={match} onExit={exit} onAgain={again} /></FitScreen>
      ) : (
        <Lobby
          data={data}
          balance={balance}
          onJoin={(t) => join(t.id)}
          joining={joining}
          history={history}
          netHistory
          stakes={(t) =>
            t.money === "points"
              ? [
                  { label: "Point value", value: money(t.point_value) },
                  { label: "Most you can lose", value: money(t.entry) },
                ]
              : [
                  { label: "Entry", value: money(t.entry) },
                  { label: t.prizes.length > 1 ? "Prizes" : "Win", value: t.prizes.map((p) => money(p)).join(" / ") },
                ]
          }
          detailOf={(t) => `4 players · 5 rounds · ${t.money === "points" ? "settle the gap to the average" : "best total wins"} · ${t.turn_seconds}s turns`}
          hero={{ title: "Call Break", text: "Bid your tricks, play them out with spades as trumps, and finish five rounds on top. Four real players a table.", art: "cb-hero-art", felt: "cb-felt" }}
          rules={
            <>
              <p>Four players, 13 cards each, spades always trumps. Each round everyone bids how many tricks (1 to 13) they will take, starting after the dealer; the first bidder leads.</p>
              <p>Follow the suit led, and beat the highest card of it if you can (unless someone has trumped). If you can&apos;t follow, you must win with a spade if you can; if you can&apos;t win, play anything. The highest spade takes the trick, else the highest card of the suit led; the winner leads next.</p>
              <p>Take at least your bid and you score it, plus 0.1 for each extra trick (bid 3, take 5: 3.2). Fall short and you lose your bid. Five rounds, the deal moving round; the best total wins. A deal where anyone has no spades is dealt again.</p>
              <p>Pool tables pay places by total (ties share). Points tables: everyone settles the gap between their total and the table&apos;s average at the point value, up to their hold. Leaving or missing three turns puts you out: the server plays your cards to the end and you place last.</p>
            </>
          }
        />
      )}
    </div>
  );
}
