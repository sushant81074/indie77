import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";

import { ludoApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { DICE_MS } from "@/features/games/board/geometry";
import { LudoBoard } from "@/features/games/board/LudoBoard";
import { HOME } from "@/features/games/board/ludo-geometry";
import { Avatar, Banner, CalledOff, Die, LeaveDialog, Lobby, MatchHeader, OutText, ResultOverlay, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { cn } from "@/lib/utils";

import "@/features/games/board/board.css";
import { FitScreen } from "@/features/games/shared/FitScreen";

/** The tokens a die lets the player move. */
const movable = (tokens, die) => (die ? tokens.map((p, i) => ((p === 0 ? die === 6 : p < HOME && p + die <= HOME) ? i : -1)).filter((i) => i >= 0) : []);

/** A player in their corner: avatar with the turn clock, tokens home, and the die when it's theirs. */
function Corner({ player, me, turn, left, total, missedMax, right, die }) {
  if (!player) return <div />;
  const home = player.tokens.filter((p) => p >= HOME).length;
  const out = player.state === "left" || player.state === "removed";
  return (
    <div className={cn("flex min-w-0 items-center gap-2 rounded-2xl border px-2 py-1.5 transition-all", right && "flex-row-reverse text-right", turn ? "border-white/60 bg-white/15 shadow-[0_0_18px_rgba(255,255,255,.25)]" : "border-white/10 bg-black/25", out && "opacity-50")}>
      <Avatar player={player} turn={turn} left={left} total={total} size={44} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className={cn("flex items-center gap-1 truncate text-sm font-bold text-white", right && "flex-row-reverse")}>
          <span className="truncate">{player.name}</span>
          {me && <span className="rounded bg-amber-300 px-1 text-[9px] font-black uppercase text-amber-950">You</span>}
        </p>
        <p className="text-[11px] font-semibold text-white/70">
          {player.state === "active" ? (
            <>
              {home}/{player.tokens.length} home · {player.score} pts
              {player.missed > 0 && <span className="ml-1 text-rose-300">· missed {player.missed}/{missedMax}</span>}
            </>
          ) : (
            <OutText player={player} />
          )}
        </p>
      </div>
      <div className="flex size-[52px] shrink-0 items-center justify-center">{die}</div>
    </div>
  );
}

/** A match: the waiting room while seats fill, then the board, then the result. */
function Match({ initial, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, ludoApi);
  const [busy, setBusy] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [rollSeat, setRollSeat] = useState(initial.turn);
  const [sending, setSending] = useState(false);
  const [face, setFace] = useState(initial.die ?? initial.last?.die ?? 6);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const showResult = useResult(match, busy);

  const me = match.players[match.my_seat];
  const myTurn = match.status === "playing" && match.turn === match.my_seat && me?.state === "active";
  const turnStart = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - match.turn_seconds * 1000 : 0;
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const idle = !busy && !rolling && !sending;
  const canRoll = myTurn && match.phase === "roll" && idle && serverNow >= turnStart - 150 && startIn <= 0;
  const picks = myTurn && match.phase === "move" && idle ? movable(me.tokens, match.die) : [];
  const ended = match.status === "finished" || match.status === "cancelled";
  useNudges(match, myTurn, busy, startIn);

  const send = async (call) => {
    setSending(true);
    try {
      accept((await call())?.data);
    } catch {
      // The reply says why (not your turn, the match ended); the socket brings the latest state.
    } finally {
      setSending(false);
    }
  };
  const roll = () => {
    if (!canRoll) return;
    sfx.click();
    send(() => ludoApi.roll(match.id));
  };
  const pick = (token) => {
    if (!picks.includes(token)) return;
    sfx.click();
    send(() => ludoApi.move(match.id, token));
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await ludoApi.leave(match.id);
      applyWallet(res);
      accept(res?.data);
      if (match.status === "waiting") onExit();
    } catch {
      // Shown by the API client.
    }
  };

  const nameOf = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name);
  const onRoll = (step) => {
    setRollSeat(step.seat);
    setRolling(true);
    sfx.shuffle();
    setTimeout(() => {
      setRolling(false);
      setFace(step.die);
    }, DICE_MS);
  };
  const onMoved = (step) => {
    const name = nameOf(step.seat);
    const mine = step.seat === match.my_seat;
    if (step.removed) return say(`${name} ${mine ? "are" : "is"} out: too many missed turns`, "bad");
    if (step.left) return say(`${name} left the match`, "bad");
    if (step.lost) return say("Three sixes! The turn is lost", "bad");
    if (step.none) return mine ? say(step.die === 6 ? "No token can move" : `No move with a ${step.die}`) : undefined;
    if (step.choose) return undefined;
    const finisher = match.players[step.seat];
    if (step.to === HOME && finisher?.state === "finished") {
      sfx.win();
      return say(`${name} brought every token home!`, "good");
    }
    if (step.captured?.length) {
      const victims = [...new Set(step.captured.map((c) => nameOf(c.seat)))].join(" & ");
      const hitMe = step.captured.some((c) => c.seat === match.my_seat);
      if (hitMe) sfx.lose();
      else sfx.gem();
      return say(mine ? `Captured! ${victims} sent home` : `${name} sent ${victims === "You" ? "you" : victims} home!`, hitMe ? "bad" : "good");
    }
    if (step.home) {
      sfx.win();
      return say("Token home! Roll again", "good");
    }
    if (step.auto) return say(`${mine ? "Your" : `${name}'s`} time ran out: auto-move`, "bad");
    if (step.again && step.die === 6) return say("Six! Roll again", "good");
    return undefined;
  };

  if (match.status === "waiting") return <WaitingRoom match={match} serverNow={serverNow} onLeave={leave} />;
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  // ---- The board ----
  const current = match.players[match.turn];
  const matchLeft = match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0;
  const secondsLeft = Math.max(0, Math.ceil(Math.min(turnLeft, match.turn_seconds * 1000) / 1000));
  const seatOf = (color) => match.players.findIndex((p) => p.color === color);
  // The board turns so the player's own colour is bottom left (red's yard is
  // top left, then clockwise green, yellow, blue); spectators see it as it is.
  const CORNERS = ["red", "green", "yellow", "blue"];
  const myColor = me?.color;
  const turns = CORNERS.includes(myColor) ? (3 - CORNERS.indexOf(myColor) + 4) % 4 : 0;
  /** The colour shown in each corner: 0 top left, 1 top right, 2 bottom right, 3 bottom left. */
  const at = (spot) => CORNERS[(spot - turns + 4) % 4];
  const corner = (color, right) => {
    const seat = seatOf(color);
    const p = match.players[seat];
    if (!p) return <div key={color} />;
    const turn = !ended && seat === match.turn && p.state === "active";
    const showDie = rolling ? rollSeat === seat : turn && !busy;
    const die = showDie ? (
      <Die face={!rolling && match.phase === "move" && turn ? match.die : face} rolling={rolling} size={48} active={canRoll && seat === match.my_seat} onClick={canRoll && seat === match.my_seat ? roll : undefined} label="Roll the die" />
    ) : null;
    return <Corner key={color} player={p} me={seat === match.my_seat} turn={turn && !busy} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} missedMax={match.max_missed} right={right} die={die} />;
  };
  return (
    <div className="mx-auto w-full max-w-[620px]">
      <div className="lu-felt overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader match={match} ended={ended} matchLeft={matchLeft} canLeave={!ended && me?.state === "active"} onLeave={() => setLeaving(true)} />
        <div className="grid grid-cols-2 gap-2 px-3 pt-3 sm:px-4">
          {corner(at(0), false)}
          {corner(at(1), true)}
        </div>

        {/* The board in its frame. */}
        <div className="relative mx-3 mt-2 rounded-2xl bg-gradient-to-b from-indigo-300 to-indigo-500 p-2 shadow-[inset_0_2px_0_rgba(255,255,255,.35)] sm:mx-4">
          <div className="overflow-hidden rounded-xl">
            <LudoBoard match={match} selectable={picks} onPick={pick} onRoll={onRoll} onMoved={onMoved} onBusy={setBusy} turns={turns} />
          </div>
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        <div className="grid grid-cols-2 gap-2 px-3 pt-2 sm:px-4">
          {corner(at(3), false)}
          {corner(at(2), true)}
        </div>

        {/* Whose turn, and what to do. */}
        <div className="px-4 py-3 text-center text-white">
          {ended ? (
            <p className="font-['Lilita_One'] text-xl">Match over</p>
          ) : myTurn ? (
            <p className="font-['Lilita_One'] text-xl text-amber-300">
              {busy || rolling ? "Moving…" : match.phase === "move" ? `Pick a token to move ${match.die} · ${secondsLeft}s` : `Your turn! Tap your die · ${secondsLeft}s`}
            </p>
          ) : (
            <p className="truncate font-['Lilita_One'] text-xl">{busy || rolling ? "Moving…" : `${current?.name} is ${match.phase === "move" ? "moving" : "rolling"}… ${secondsLeft}s`}</p>
          )}
        </div>
      </div>

      <LeaveDialog open={leaving} onOpenChange={setLeaving} entry={match.entry} onLeave={leave} />
      {showResult && (
        <ResultOverlay
          match={match}
          why={match.reason === "time" ? "Time was up: the most progress won." : match.reason === "last_player" ? "Everyone else left or was out." : "Every token home first."}
          onExit={onExit}
          onAgain={onAgain}
          felt="lu-felt"
        />
      )}
    </div>
  );
}

export default function LudoLivePage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(ludoApi, { onJoined: applyWallet });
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
          detailOf={(t) => `${t.seats} players · ${t.tokens} token${t.tokens === 1 ? "" : "s"} each · ${t.match_minutes} min`}
          hero={{ title: "Ludo", text: "Roll, race and capture against real players. Bring your tokens home first and take the prize.", art: "lu-hero-art", felt: "lu-felt" }}
          rules={
            <>
              <p>Pick a table: your entry is taken when you sit down, and the match starts as soon as every seat is filled. If it doesn&apos;t fill in time, or you leave before it starts, your entry comes back.</p>
              <p>Tap your die on your turn. A 6 brings a token out of your yard. When more than one token can move, tap the one you want. A 6, a capture or a token reaching home rolls again, but three 6s in a row lose the turn.</p>
              <p>Land on a rival&apos;s token to send it back to its yard, except on the star squares and the coloured start squares, which are safe. A token needs the exact roll to get home.</p>
              <p>Every turn has a timer. If it runs out the server rolls and moves for you and the turn counts as missed; miss too many in a row and you are out. Leaving mid-match forfeits your entry.</p>
              <p>The first to bring every token home wins. If the match time runs out, the player whose tokens have come furthest wins (the first to get there, on a tie). The prize is the pool of entries less the platform fee shown on each table.</p>
            </>
          }
        />
      )}
    </div>
  );
}
