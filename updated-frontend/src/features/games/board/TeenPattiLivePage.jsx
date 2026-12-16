import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Eye, Loader2 } from "lucide-react";

import { teenPattiApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { RummyCard } from "@/features/games/board/RummyCard";
import { Avatar, Banner, CalledOff, LeaveDialog, Lobby, MatchHeader, OutText, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";

/** What a player bets at the current stake: the stake blind, twice it seen (`raise` doubles the stake first). */
const betOf = (player, stake, raise = false) => Math.round(stake * (raise ? 2 : 1) * (player?.seen ? 2 : 1) * 100) / 100;
/** The player still in before `seat`, going back round the table. */
const prevSeat = (players, seat) => {
  for (let k = 1; k < players.length; k += 1) {
    const s = (seat - k + players.length) % players.length;
    if (players[s].state === "active") return s;
  }
  return seat;
};
const ACTION = { blind: "played blind", chaal: "chaal", raise: "raised", pack: "packed", show: "asked for a show", sideshow: "asked for a sideshow" };

/** Three cards: face up when known, backs otherwise. */
function Hand({ cards, w, className }) {
  return (
    <div className={cn("flex", className)}>
      {[0, 1, 2].map((i) => (
        <RummyCard key={i} card={cards?.[i]} w={w} className={cn(i === 0 ? "-rotate-6" : i === 2 ? "rotate-6" : "-translate-y-1")} style={i ? { marginLeft: -w * 0.35 } : undefined} />
      ))}
    </div>
  );
}

/** Another player at the table: clock, blind or seen, what they have put in, and their cards when shown. */
function Seat({ player, turn, left, total, cards, note, compact }) {
  const out = player.state !== "active" && player.state !== "finished";
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-1 text-center", out && "opacity-55")}>
      <Avatar player={player} turn={turn} left={left} total={total} size={compact ? 40 : 48} />
      <p className="w-full truncate text-xs font-bold text-white">{player.name}</p>
      <p className="w-full truncate text-[10px] font-semibold text-white/75">
        {player.state === "active" || player.state === "finished" ? (
          <span className={cn("rounded px-1", player.seen ? "bg-sky-400/25 text-sky-100" : "bg-amber-300/25 text-amber-100")}>{player.seen ? "Seen" : "Blind"}</span>
        ) : (
          <OutText player={player} />
        )}{" "}
        · {money(player.staked)} in
      </p>
      <Hand cards={cards} w={compact ? 22 : 28} className="mt-0.5" />
      {note && <p className="text-[10px] font-bold text-amber-200">{note}</p>}
    </div>
  );
}

/** The hand is over: who won, what each player won or lost, and the hands that were shown. */
function TeenPattiResult({ match, onExit, onAgain }) {
  const me = match.players[match.my_seat];
  const ranked = match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9) || (b.staked ?? 0) - (a.staked ?? 0));
  const winners = ranked.filter((p) => p.rank === 1);
  const names = winners.map((p) => (p.seat === match.my_seat ? "You" : p.name)).join(" & ");
  const reason = match.showdown?.reason;
  const why =
    reason === "show"
      ? `A show: ${names} had the better hand.`
      : reason === "pot_limit"
        ? `The pot reached its limit: every hand was shown, ${names} had the best.`
        : reason === "time"
          ? `Time was up: every hand was shown, ${names} had the best.`
          : `Everyone else packed: ${names} won without a show.`;
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="tp-felt sl-pop max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border-2 border-amber-300/50 p-4 text-center text-white shadow-2xl sm:p-5">
        {me?.net > 0 ? (
          <>
            <Crown className="mx-auto size-11 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(me.net)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{me?.net < 0 ? `You lost ${money(-me.net)}` : "Hand over"}</p>
        )}
        <p className="mt-1 text-xs text-white/75">{why}</p>
        <ol className="mt-4 space-y-2 text-left">
          {ranked.map((p) => (
            <li key={p.seat} className={cn("flex items-center justify-between gap-2 rounded-2xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
              <div className="min-w-0">
                <p className="truncate font-bold">
                  {p.seat === match.my_seat ? "You" : p.name}
                  <span className="ml-2 text-xs font-semibold text-white/70">{p.rank === 1 ? "winner" : p.state === "active" ? "lost the show" : <OutText player={p} />}</span>
                </p>
                {p.hand_name && <p className="text-[11px] font-semibold text-amber-200">{p.hand_name}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {p.hand && <Hand cards={p.hand} w={26} />}
                <span className={cn("font-display font-black tabular-nums", p.net > 0 ? "text-amber-300" : "text-rose-200")}>{p.net > 0 ? `+${money(p.net)}` : `−${money(-(p.net ?? 0))}`}</span>
              </div>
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

/** A hand: the waiting room while seats fill, then the table, then the result. */
function Match({ initial, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, teenPattiApi);
  const [sending, setSending] = useState(false);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const small = useMediaQuery("(max-width: 520px)");
  const showResult = useResult(match, false);

  const me = match.players[match.my_seat];
  const ended = match.status === "finished" || match.status === "cancelled";
  const playing = match.status === "playing";
  const myTurn = playing && match.turn === match.my_seat && me?.state === "active";
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const canAct = myTurn && match.phase === "bet" && !sending && startIn <= 0;
  const asked = myTurn && match.phase === "sideshow";
  const left = match.players.filter((p) => p.state === "active");
  const back = prevSeat(match.players, match.my_seat);
  const canRaise = match.stake * 2 <= match.chaal_limit;
  const canShow = left.length === 2;
  const canSideshow = me?.seen && left.length >= 3 && match.players[back]?.seen && back !== match.my_seat;
  useNudges(match, myTurn, false, startIn);

  // What just happened at the table.
  const seen = useRef(match.last?.turn_no ?? 0);
  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no <= seen.current) return;
    seen.current = last.turn_no;
    const mine = last.seat === match.my_seat;
    const name = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name);
    if (last.removed || last.left) say(`${name(last.seat)} left the table`, "bad");
    else if (last.action === "pack") {
      sfx.flip();
      say(last.auto ? `${mine ? "Your" : `${name(last.seat)}'s`} time ran out: packed` : `${name(last.seat)} packed`, mine ? "bad" : "info");
    } else if (last.action === "raise") {
      sfx.chip();
      say(`${name(last.seat)} raised: stake ${money(last.stake)}`);
    } else if (last.action === "blind" || last.action === "chaal") sfx.chip();
    else if (last.action === "show" || last.showdown) {
      sfx.win();
      say(`Show! ${last.showdown.winners.map(name).join(" & ")} ${last.showdown.winners.length > 1 ? "share" : "wins"}`, "good");
    } else if (last.action === "sideshow") say(`${name(last.seat)} asked ${last.to === match.my_seat ? "you" : name(last.to)} for a sideshow`);
    else if (last.action === "accept") say(last.loser != null ? `Sideshow: ${name(last.loser)} packed` : "Sideshow accepted", last.loser === match.my_seat ? "bad" : "info");
    else if (last.action === "decline") say(`Sideshow declined${last.auto ? " (no answer)" : ""}`);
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
  const see = () => {
    sfx.flip();
    send(() => teenPattiApi.see(match.id));
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await teenPattiApi.leave(match.id);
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
        subtitle={`Boot ${money(match.entry)} · pot limit ${money(match.pot_limit)}`}
        note={(t) => (match.seats > 2 ? `Deals in ${t} to everyone seated (two or more); alone, your boot comes back.` : `Closes in ${t} if nobody joins; your boot comes back.`)}
      />
    );
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const others = match.players.map((p, seat) => ({ p, seat })).filter(({ seat }) => seat !== match.my_seat);
  others.sort((a, b) => ((a.seat - match.my_seat + match.players.length) % match.players.length) - ((b.seat - match.my_seat + match.players.length) % match.players.length));
  const current = match.players[match.turn];
  const secondsLeft = Math.max(0, Math.ceil(turnLeft / 1000));
  const potShare = Math.min(1, (match.pot ?? 0) / (match.pot_limit || 1));
  const cw = small ? 62 : 78;

  return (
    <div className="mx-auto w-full max-w-[720px]">
      <div className="tp-felt overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader match={match} ended={ended} matchLeft={match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0} canLeave={!ended && me?.state === "active"} onLeave={() => setLeaving(true)} title={`Boot ${money(match.boot)} · stake ${money(match.stake)}`} />

        <div className="tp-table relative mx-3 mt-3 rounded-[48%/38%] px-4 pb-5 pt-4 sm:mx-5">
          {/* The others round the table. */}
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(1, others.length)}, minmax(0, 1fr))` }}>
            {others.map(({ p, seat }) => (
              <Seat
                key={seat}
                player={p}
                turn={!ended && seat === match.turn && p.state === "active"}
                left={Math.max(0, turnLeft)}
                total={(match.phase === "sideshow" ? 12 : match.turn_seconds) * 1000}
                cards={p.hand ?? match.peeks?.[seat]}
                note={match.peeks?.[seat] && !p.hand ? "seen in a sideshow" : p.hand_name}
                compact={others.length > 2}
              />
            ))}
          </div>

          {/* The pot. */}
          <div className="mt-4 flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-2">
              <span className="tp-chip size-7 rounded-full" />
              <span key={match.pot} className="sl-pop font-['Lilita_One'] text-3xl text-amber-200 drop-shadow">
                {money(match.pot)}
              </span>
            </div>
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-black/35" title={`Pot limit ${money(match.pot_limit)}: every hand is shown when the pot reaches it`}>
              <div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${potShare * 100}%` }} />
            </div>
            <p className="text-[11px] font-semibold text-white/70">
              Stake {money(match.stake)} (limit {money(match.chaal_limit)}) · pot limit {money(match.pot_limit)}
            </p>
          </div>
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        {/* This player. */}
        <div className="px-3 pb-4 pt-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {me && <Avatar player={me} turn={myTurn} left={Math.max(0, turnLeft)} total={(match.phase === "sideshow" ? 12 : match.turn_seconds) * 1000} size={44} />}
              <div className="min-w-0 leading-tight text-white">
                <p className="truncate text-sm font-bold">You</p>
                <p className="text-xs font-semibold text-white/75">
                  {me?.state === "active" ? (me.seen ? "Seen" : "Blind") : <OutText player={me ?? {}} />} · {money(me?.staked)} in
                </p>
              </div>
            </div>
            <div className="relative flex flex-col items-center">
              <Hand cards={match.hand ?? undefined} w={cw} />
              {match.hand_name && <p className="mt-1 text-xs font-bold text-amber-200">{match.hand_name}</p>}
              {!match.hand && me?.state === "active" && playing && (
                <Button size="sm" className="absolute top-1/2 -translate-y-1/2 shadow-lg" disabled={sending || startIn > 0} onClick={see}>
                  <Eye className="size-4" /> See cards
                </Button>
              )}
            </div>
          </div>

          {/* What to do now. */}
          {asked ? (
            <div className="mt-3 rounded-2xl border border-amber-300/50 bg-black/30 p-3 text-center text-white">
              <p className="font-bold">{match.players[match.sideshow?.from]?.name} asks for a sideshow</p>
              <p className="text-xs text-white/75">You compare cards privately; the weaker hand packs (theirs, on a tie). {secondsLeft}s</p>
              <div className="mt-2 flex justify-center gap-2">
                <Button size="sm" variant="secondary" disabled={sending} onClick={() => send(() => teenPattiApi.answer(match.id, false))}>
                  Decline
                </Button>
                <Button size="sm" disabled={sending} onClick={() => send(() => teenPattiApi.answer(match.id, true))}>
                  Accept
                </Button>
              </div>
            </div>
          ) : (
            myTurn &&
            match.phase === "bet" && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" variant="secondary" className="border border-rose-300/60 bg-rose-500/20 text-white hover:bg-rose-500/35" disabled={!canAct} onClick={() => send(() => teenPattiApi.pack(match.id))}>
                  Pack
                </Button>
                <Button size="sm" disabled={!canAct} onClick={() => send(() => teenPattiApi.bet(match.id, false))}>
                  {me.seen ? "Chaal" : "Blind"} {money(betOf(me, match.stake))}
                </Button>
                <Button size="sm" className="bg-amber-400 text-amber-950 hover:bg-amber-300" disabled={!canAct || !canRaise} onClick={() => send(() => teenPattiApi.bet(match.id, true))}>
                  Raise {money(betOf(me, match.stake, true))}
                </Button>
                {canShow && (
                  <Button size="sm" variant="secondary" disabled={!canAct} onClick={() => send(() => teenPattiApi.show(match.id))}>
                    Show {money(betOf(me, match.stake))}
                  </Button>
                )}
                {canSideshow && (
                  <Button size="sm" variant="secondary" disabled={!canAct} onClick={() => send(() => teenPattiApi.sideshow(match.id))}>
                    Sideshow {money(betOf(me, match.stake))}
                  </Button>
                )}
              </div>
            )
          )}
          <p className="mt-2 text-center font-['Lilita_One'] text-lg text-white">
            {ended ? (
              "Hand over"
            ) : me?.state !== "active" ? (
              <span className="flex flex-col items-center gap-2">
                You&apos;re out of this hand
                <Button size="sm" variant="secondary" onClick={onExit}>
                  Back to tables
                </Button>
              </span>
            ) : myTurn ? (
              <span className="text-amber-300">{asked ? "Answer the sideshow" : `Your turn${me.seen ? "" : " (blind)"}`} · {secondsLeft}s</span>
            ) : match.phase === "sideshow" ? (
              <span className="text-white/90">
                {current?.name} is answering a sideshow… {secondsLeft}s
              </span>
            ) : (
              <span className="text-white/90">
                {current?.name} is thinking… {secondsLeft}s
              </span>
            )}
          </p>
          {match.last && !ended && ACTION[match.last.action] && (
            <p className="text-center text-xs text-white/60">
              Last: {match.last.seat === match.my_seat ? "you" : match.players[match.last.seat]?.name} {ACTION[match.last.action]}
              {match.last.amount ? ` (${money(match.last.amount)})` : ""}
            </p>
          )}
        </div>
      </div>

      <LeaveDialog open={leaving} onOpenChange={setLeaving} entry={match.entry} onLeave={leave} text={`Leaving packs your hand: the ${money(me?.staked)} you have put in stays in the pot.`} />
      {showResult && <TeenPattiResult match={match} onExit={onExit} onAgain={onAgain} />}
    </div>
  );
}

export default function TeenPattiLivePage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(teenPattiApi, { onJoined: applyWallet });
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
          stakes={(t) => [
            { label: "Boot", value: money(t.entry) },
            { label: "Pot limit", value: money(t.pot_limit) },
          ]}
          detailOf={(t) => `${t.seats === 2 ? "2 players" : `2 to ${t.seats} players`} · chaal limit ${money(t.chaal_limit)} · ${t.turn_seconds}s turns`}
          hero={{ title: "Teen Patti", text: "Three cards, real players. Play blind or see your cards, raise the stakes, and take the pot with the best hand.", art: "tp-hero-art", felt: "tp-felt" }}
          rules={
            <>
              <p>Sitting down pays the boot into the pot. Two-seat tables deal when both seats fill; bigger tables deal to everyone seated (two or more) when the wait runs out. Your bets come out of your wallet as you make them.</p>
              <p>You start blind: your cards stay face down until you tap See cards. Blind, you bet the stake (or twice it, raising the stake); once seen, you bet twice the stake (or four times, raising). The stake can&apos;t pass the table&apos;s chaal limit.</p>
              <p>Pack to fold: what you have put in stays in the pot. Letting your turn run out, or leaving, packs too. A seen player can ask the seen player before them for a sideshow; if they accept, you compare privately and the weaker hand packs (the one who asked, on a tie).</p>
              <p>With two left, either can ask for a show: the better hand wins (on a tie, the one who asked loses). When the pot reaches its limit, or the hand&apos;s time is up, every hand still in is shown. The last player in wins without a show.</p>
              <p>Best first: trail (three of a kind), pure sequence, sequence (A-K-Q, then A-2-3, then K-Q-J …), colour, pair, high card. The winner takes the pot less the platform fee on what they win from the others.</p>
            </>
          }
        />
      )}
    </div>
  );
}
