import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Clock, Crown, Flag, Loader2, Trophy } from "lucide-react";

import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, mmss, money, place } from "@/features/games/board/board-utils";
import { useBoardLobby, useLiveMatch, useResult } from "@/features/games/board/board-hooks";
import { CalledOff, LeaveDialog, Lobby, WaitingRoom } from "@/features/games/board/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

import "@/features/games/board/board.css";
import "@/features/games/cards/cards.css";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";

// The page around a single-player game played as a same-deal contest: the
// lobby, the waiting room, then the player's own board with the contest's
// clock and everyone's live scores beside it, and the result.
//
// A game: { key, api, title, blurb, felt, rules, Board, detailOf }. Board
// gets { run, send, sending, width } (run: the player's board as the server
// sees it).

/** The width of an element, kept up to date (a callback ref, so it works whenever the element appears). */
export function useWidth() {
  const [width, setWidth] = useState(0);
  const ro = useRef(null);
  const ref = useCallback((el) => {
    ro.current?.disconnect();
    if (!el) return;
    ro.current = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.current.observe(el);
  }, []);
  return [ref, width];
}

function Scoreboard({ match }) {
  const rows = match.players.map((p, seat) => ({ ...p, seat, score: match.scores?.[seat] ?? p.total ?? 0 })).sort((a, b) => b.score - a.score);
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {rows.map((p, i) => (
        <span key={p.seat} className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", p.seat === match.my_seat ? "bg-amber-300 text-amber-950" : "bg-black/40 text-white")}>
          {i === 0 && <Crown className="size-3.5" />}
          {p.seat === match.my_seat ? "You" : p.name}
          <span className="tabular-nums">{p.score}</span>
          {p.done && <Flag className="size-3" />}
          {p.state === "left" && <span className="opacity-70">left</span>}
        </span>
      ))}
    </div>
  );
}

function Result({ match, onExit, onAgain, game }) {
  const me = match.players[match.my_seat];
  const net = (me?.payout ?? 0) - match.entry;
  const ranked = match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className={cn(game.felt, "sl-pop w-full max-w-sm rounded-[28px] border-2 border-amber-300/50 p-5 text-center text-white shadow-2xl")}>
        {net > 0 ? (
          <>
            <Crown className="mx-auto size-11 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(net)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{net < 0 ? `You lost ${money(-net)}` : "Level"}</p>
        )}
        <p className="mt-1 text-xs text-white/70">{match.reason === "time" ? "Time was up: boards were scored as they stood." : match.reason === "last_player" ? "The others left: the last player in wins." : "Everyone finished: places by score, ties share."}</p>
        <ol className="mt-4 space-y-1.5 text-left">
          {ranked.map((p) => {
            const n = (p.payout ?? 0) - match.entry;
            return (
              <li key={p.seat} className={cn("flex items-center justify-between rounded-xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
                <span className="truncate font-bold">
                  {p.rank ? place(p.rank) : "—"} · {p.seat === match.my_seat ? "You" : p.name} <span className="text-xs font-semibold text-white/70">{p.total ?? 0} pts{p.state === "left" ? " · left" : ""}</span>
                </span>
                <span className={cn("font-display font-black tabular-nums", n > 0 ? "text-amber-300" : "text-rose-200")}>{n > 0 ? `+${money(n)}` : n < 0 ? `−${money(-n)}` : money(0)}</span>
              </li>
            );
          })}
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

function Contest({ initial, onExit, onAgain, game }) {
  const { match, accept, serverNow } = useLiveMatch(initial, game.api);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [ending, setEnding] = useState(false);
  const [boxRef, width] = useWidth();
  const showResult = useResult(match, false);
  const me = match.players[match.my_seat];
  const run = match.run;
  const playing = match.status === "playing";
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const left = match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0;
  const started = playing && startIn <= 0;
  useEffect(() => {
    if (playing && startIn > 0) sfx.swell();
    // Once, as the contest starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.status]);

  const send = async (body) => {
    setSending(true);
    try {
      const res = await game.api.move(match.id, body);
      accept(res?.data);
      return true;
    } catch {
      return false;
    } finally {
      setSending(false);
    }
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await game.api.leave(match.id);
      applyWallet(res);
      accept(res?.data);
      if (match.status === "waiting") onExit();
    } catch {
      // Shown by the API client.
    }
  };

  if (match.status === "waiting") {
    return <WaitingRoom match={match} serverNow={serverNow} onLeave={leave} subtitle={`${match.variant_name ? `${match.variant_name} · ` : ""}entry ${money(match.entry)} · prize ${match.prizes.map((p) => money(p)).join(" / ")}`} note={(t) => `Starts when the table fills, or in ${t} with two or more players; otherwise your entry comes back.`} />;
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;
  const over = match.status === "finished";
  const myDone = run?.done || over;

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <div className={cn(game.felt, "relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 p-3 text-white shadow-2xl sm:p-4")}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-black uppercase tracking-[0.2em] text-amber-200/80">{match.table_name}</p>
            <p className="flex items-center gap-1 font-['Lilita_One'] text-lg leading-tight">
              <Trophy className="size-4 text-amber-300" /> {match.prizes.map((p) => money(p)).join(" / ")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-black tabular-nums", left < 30000 && !over ? "bg-rose-600" : "bg-black/35")}>
              <Clock className="size-4" /> {over ? "0:00" : mmss(left)}
            </span>
            {!over && me?.state === "active" && (
              <Button size="sm" variant="secondary" onClick={() => setLeaving(true)}>
                Leave
              </Button>
            )}
          </div>
        </div>
        <div className="mt-2">
          <Scoreboard match={match} />
        </div>
        <div ref={boxRef} className="relative mt-3 min-h-[360px]">
          {run && width > 0 && <game.Board run={run} send={send} sending={sending || !started || myDone} width={width} />}
          {run?.done && !over && (
            <div className="absolute inset-x-0 top-1/3 flex justify-center">
              <span className="rounded-2xl bg-black/70 px-5 py-3 text-center font-['Lilita_One'] text-xl">
                {run.won ? "Cleared!" : "Your game is over"} · {run.score} pts
                <span className="block font-sans text-xs font-semibold text-white/80">Waiting for the others to finish…</span>
              </span>
            </div>
          )}
          {playing && startIn > 0 && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-2xl bg-black/55 text-white">
              <p className="font-['Lilita_One'] text-2xl">Contest starting</p>
              <p key={Math.ceil(startIn / 1000)} className="sl-pop font-['Lilita_One'] text-7xl">
                {Math.ceil(startIn / 1000)}
              </p>
              <p className="text-sm font-semibold">Same deal for everyone · best score wins</p>
            </div>
          )}
        </div>
        {started && !myDone && (
          <div className="mt-3 flex items-center justify-between gap-2 text-sm">
            <span className="font-bold">
              Score <span className="font-black text-amber-300 tabular-nums">{run?.score ?? 0}</span> · moves {run?.moves ?? 0}
            </span>
            <Button size="sm" variant="secondary" onClick={() => setEnding(true)}>
              <Flag className="size-4" /> I&apos;m done
            </Button>
          </div>
        )}
      </div>
      <Dialog open={ending} onOpenChange={setEnding}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>End your game?</DialogTitle>
            <DialogDescription>Your score stays at {run?.score ?? 0}. You can&apos;t move again in this contest; the others play on.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEnding(false)}>
              Keep playing
            </Button>
            <Button
              onClick={() => {
                setEnding(false);
                send({ type: "end" });
              }}
            >
              End it
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <LeaveDialog open={leaving} onOpenChange={setLeaving} entry={match.entry} onLeave={leave} text={`You forfeit your ${money(match.entry)} entry and place last.`} />
      {showResult && <Result match={match} onExit={onExit} onAgain={onAgain} game={game} />}
    </div>
  );
}

/** A single-player game's page: its contest tables, or the contest the player is in. */
export function SoloGamePage({ game }) {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(game.api, { onJoined: applyWallet });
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
        <FitScreen><Contest key={match.id} initial={match} onExit={exit} onAgain={again} game={game} /></FitScreen>
      ) : (
        <Lobby
          data={data}
          balance={balance}
          onJoin={(t) => join(t.id)}
          joining={joining}
          history={history}
          detailOf={(t) => `${t.seats} players · ${t.variant_name ? `${t.variant_name} · ` : ""}same deal for all · ${t.match_minutes} min`}
          hero={{ title: game.title, text: game.blurb, art: game.heroArt ?? "cg-hero-art", felt: game.felt }}
          rules={game.rules}
        />
      )}
    </div>
  );
}
