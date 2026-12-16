import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";

import { boardApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { DICE_MS } from "@/features/games/board/geometry";
import { Avatar, Banner, CalledOff, Die, LeaveDialog, Lobby, MatchHeader, OutText, ResultOverlay, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { SnakesBoard } from "@/features/games/board/SnakesBoard";
import { cn } from "@/lib/utils";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

/** A player at the table: colour, name, where they are, and their turn's clock. */
function Seat({ player, me, turn, left, total, missedMax }) {
  const out = player.state === "left" || player.state === "removed";
  return (
    <div className={cn("flex min-w-0 items-center gap-2 rounded-2xl border px-2 py-1.5 transition-all", turn ? "border-white/60 bg-white/15 shadow-[0_0_18px_rgba(255,255,255,.25)]" : "border-white/10 bg-black/25", out && "opacity-50")}>
      <Avatar player={player} turn={turn} left={left} total={total} />
      <div className="min-w-0 leading-tight">
        <p className="flex items-center gap-1 truncate text-sm font-bold text-white">
          <span className="truncate">{player.name}</span>
          {me && <span className="rounded bg-amber-300 px-1 text-[9px] font-black uppercase text-amber-950">You</span>}
        </p>
        <p className="text-[11px] font-semibold text-white/70">
          {player.state === "active" ? (
            <>
              Square {player.pos}
              {player.missed > 0 && <span className="ml-1 text-rose-300">· missed {player.missed}/{missedMax}</span>}
            </>
          ) : (
            <OutText player={player} />
          )}
        </p>
      </div>
    </div>
  );
}

/** A match: the waiting room while seats fill, then the board, then the result. */
function Match({ initial, board, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, boardApi);
  const [busy, setBusy] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [sending, setSending] = useState(false);
  const [face, setFace] = useState(initial.last?.die ?? 6);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const showResult = useResult(match, busy);

  const me = match.players[match.my_seat];
  const myTurn = match.status === "playing" && match.turn === match.my_seat && me?.state === "active";
  const turnStart = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - match.turn_seconds * 1000 : 0;
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const canRoll = myTurn && !busy && !rolling && !sending && serverNow >= turnStart - 150 && startIn <= 0;
  const ended = match.status === "finished" || match.status === "cancelled";
  useNudges(match, myTurn, busy, startIn);

  const roll = async () => {
    if (!canRoll) return;
    setSending(true);
    sfx.click();
    try {
      accept((await boardApi.roll(match.id))?.data);
    } catch {
      // The reply says why (not your turn, the match ended); the socket brings the latest state.
    } finally {
      setSending(false);
    }
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await boardApi.leave(match.id);
      applyWallet(res);
      accept(res?.data);
      if (match.status === "waiting") onExit();
    } catch {
      // Shown by the API client.
    }
  };

  const onRoll = (move) => {
    setRolling(true);
    sfx.shuffle();
    setTimeout(() => {
      setRolling(false);
      setFace(move.die);
    }, DICE_MS);
  };
  const onMoved = (move) => {
    const who = match.players[move.seat];
    const name = move.seat === match.my_seat ? "You" : who?.name;
    if (move.removed) return say(`${name} ${move.seat === match.my_seat ? "are" : "is"} out: too many missed turns`, "bad");
    if (move.left) return say(`${name} left the match`, "bad");
    if (move.lost) return say("Three sixes! The turn is lost", "bad");
    if (move.end === 100) {
      sfx.win();
      return say(`${name} reached 100!`, "good");
    }
    if (move.via === "ladder") {
      sfx.gem();
      return say(`Ladder! ${move.to} → ${move.end}`, "good");
    }
    if (move.via === "snake") {
      sfx.lose();
      return say(`Snake bite! ${move.to} → ${move.end}`, "bad");
    }
    if (move.wasted) return say(`Needs an exact roll to reach 100`);
    if (move.again) return say("Six! Roll again", "good");
    if (move.auto) return say(`${name === "You" ? "Your" : `${name}'s`} time ran out: auto-roll`, "bad");
    return undefined;
  };

  if (match.status === "waiting") return <WaitingRoom match={match} serverNow={serverNow} onLeave={leave} />;
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  // ---- The board ----
  const current = match.players[match.turn];
  const matchLeft = match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0;
  const secondsLeft = Math.max(0, Math.ceil(Math.min(turnLeft, match.turn_seconds * 1000) / 1000));
  return (
    <div className="mx-auto w-full max-w-[620px]">
      <div className="sl-felt overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader match={match} ended={ended} matchLeft={matchLeft} canLeave={!ended && me?.state === "active"} onLeave={() => setLeaving(true)} />
        <div className="grid gap-2 px-3 pt-3 sm:px-4" style={{ gridTemplateColumns: `repeat(${Math.min(2, match.seats)}, minmax(0, 1fr))` }}>
          {match.players.map((p, seat) => (
            <Seat key={seat} player={p} me={seat === match.my_seat} turn={!ended && seat === match.turn && p.state === "active" && !busy} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} missedMax={match.max_missed} />
          ))}
        </div>

        {/* The board in its wooden frame. */}
        <div className="relative mx-3 mt-3 rounded-2xl bg-gradient-to-b from-amber-700 to-amber-900 p-2 shadow-[inset_0_2px_0_rgba(255,255,255,.25)] sm:mx-4">
          <div className="overflow-hidden rounded-xl">
            <SnakesBoard match={match} board={board} focusSeat={myTurn && !busy ? match.my_seat : -1} onRoll={onRoll} onMoved={onMoved} onBusy={setBusy} />
          </div>
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        {/* The die and whose turn it is. */}
        <div className="flex items-center justify-between gap-3 px-4 py-4">
          <div className="min-w-0 text-white">
            {ended ? (
              <p className="font-['Lilita_One'] text-xl">Match over</p>
            ) : myTurn ? (
              <>
                <p className="font-['Lilita_One'] text-xl text-amber-300">Your turn!</p>
                <p className="text-xs font-semibold text-white/75">{busy || rolling ? "Moving…" : `Tap the die · ${secondsLeft}s`}</p>
              </>
            ) : (
              <>
                <p className="truncate font-['Lilita_One'] text-xl">{current?.name}&apos;s turn</p>
                <p className="text-xs font-semibold text-white/75">{busy || rolling ? "Moving…" : `Rolling… ${secondsLeft}s`}</p>
              </>
            )}
          </div>
          <Die face={face} rolling={rolling} size={76} active={canRoll} onClick={canRoll ? roll : undefined} label="Roll the die" />
        </div>
      </div>

      <LeaveDialog open={leaving} onOpenChange={setLeaving} entry={match.entry} onLeave={leave} />
      {showResult && (
        <ResultOverlay
          match={match}
          why={match.reason === "time" ? "Time was up: the furthest along won." : match.reason === "last_player" ? "Everyone else left or was out." : "Reached 100 first."}
          onExit={onExit}
          onAgain={onAgain}
        />
      )}
    </div>
  );
}

export default function SnakesLivePage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(boardApi, { onJoined: applyWallet });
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
        <FitScreen><Match key={match.id} initial={match} board={data.board} onExit={exit} onAgain={again} /></FitScreen>
      ) : (
        <Lobby
          data={data}
          balance={balance}
          onJoin={(t) => join(t.id)}
          joining={joining}
          history={history}
          hero={{ title: "Snakes & Ladders", text: "Race real players to square 100. Climb the ladders, dodge the snakes; the winner takes the prize.", art: "sl-hero-art" }}
          rules={
            <>
              <p>Pick a table: your entry is taken when you sit down, and the match starts as soon as every seat is filled. If it doesn&apos;t fill in time, or you leave before it starts, your entry comes back.</p>
              <p>On your turn tap the die. A ladder&apos;s foot takes you up, a snake&apos;s head takes you down. You need the exact number to land on 100. A 6 rolls again, but three 6s in a row lose the turn.</p>
              <p>Every turn has a timer. If it runs out the die is rolled for you and the turn counts as missed; miss too many in a row and you are out. Leaving mid-match forfeits your entry.</p>
              <p>The first to reach 100 wins the prize. If the match time runs out, the player furthest along wins (the first to get there, on a tie). The prize is the pool of entries less the platform fee shown on each table.</p>
            </>
          }
        />
      )}
    </div>
  );
}
