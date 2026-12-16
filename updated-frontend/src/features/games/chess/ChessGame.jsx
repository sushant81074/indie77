import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Flag, Handshake, Loader2 } from "lucide-react";

import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money, place } from "@/features/games/board/board-utils";
import { useBoardLobby, useLiveMatch, useResult } from "@/features/games/board/board-hooks";
import { CalledOff, LeaveDialog, Lobby, WaitingRoom } from "@/features/games/board/shared";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";

import { ChessPiece } from "./ChessPiece";
import "@/features/games/board/board.css";
import "./chess.css";

// A chess game's page: the lobby (tables by time control), the waiting room,
// then the board with your colour at the bottom, both clocks, the moves so far
// and the result. A game config: { key, api, title, blurb, rules, variant }.

const FILES = "abcdefgh";
const sqName = (f, r) => `${FILES[f]}${r + 1}`;
const HILL = new Set(["d4", "e4", "d5", "e5"]);
const REASONS = {
  checkmate: "Checkmate",
  stalemate: "Stalemate",
  "insufficient material": "Not enough pieces left to mate",
  "fifty-move rule": "Fifty moves without a capture or pawn move",
  "threefold repetition": "The same position three times",
  agreement: "Draw agreed",
  resignation: "Resigned",
  time: "Time ran out",
  "three checks": "Third check",
  "king on the hill": "King reached the hill",
  explosion: "The king was blown up",
  "all pieces gone": "Lost every piece",
  "no moves left": "No moves left",
  "the horde is gone": "The horde is captured",
  "king home first": "King home first",
  "both kings home": "Both kings home",
};

const clockText = (ms) => {
  const t = Math.max(0, ms);
  const s = Math.floor(t / 1000);
  if (t < 20000) return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${Math.floor((t % 1000) / 100)}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Each side's time left right now (the side to move's clock runs from its last move). */
const clocksNow = (match, serverNow) => {
  const c = match.clock;
  if (!c) return { w: 0, b: 0 };
  const running = match.status === "playing" && match.phase !== "done";
  const spent = running ? Math.max(0, serverNow - c.last_at) : 0;
  return { w: c.w - (match.to_move === "w" ? spent : 0), b: c.b - (match.to_move === "b" ? spent : 0) };
};

function PlayerBar({ match, color, left, me }) {
  const seat = match.seat_of?.[color];
  const p = match.players[seat];
  const running = match.status === "playing" && match.phase !== "done" && match.to_move === color;
  const pocket = match.pockets?.[color];
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className={cn("size-5 shrink-0 rounded-full border-2", color === "w" ? "border-stone-700 bg-stone-50" : "border-stone-300 bg-stone-900")} />
        <span className="truncate font-bold">{me ? "You" : p?.name ?? "Opponent"}</span>
        {p?.state === "left" && <span className="text-xs text-white/60">left</span>}
        {match.checks && <span className="rounded bg-black/35 px-1.5 text-xs font-bold">+{match.checks[color]}</span>}
        {pocket && (
          <span className="flex items-center gap-0.5">
            {["q", "r", "b", "n", "p"].filter((k) => pocket[k] > 0).map((k) => (
              <span key={k} className="flex items-center text-xs font-bold">
                <ChessPiece piece={color === "w" ? k.toUpperCase() : k} className="size-5" />
                {pocket[k] > 1 && pocket[k]}
              </span>
            ))}
          </span>
        )}
      </div>
      <span className={cn("chess-clock rounded-lg bg-black/45 px-3 py-1 font-mono text-xl font-black", running && "running", running && left < 20000 && "low")}>{clockText(left)}</span>
    </div>
  );
}

function PromotionPicker({ color, pieces, onPick, onCancel }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle>Promote to</DialogTitle>
          <DialogDescription>Pick the piece your pawn becomes.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-center gap-2">
          {pieces.map((k) => (
            <button key={k} type="button" onClick={() => onPick(k)} className="size-16 rounded-xl bg-[#ead9b8] p-1 hover:bg-[#f3e6cb]" aria-label={k}>
              <ChessPiece piece={color === "w" ? k.toUpperCase() : k} className="size-full" />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Result({ match, onExit, onAgain }) {
  const me = match.players[match.my_seat];
  const res = match.result;
  const myColor = match.my_color;
  const title = !res ? "Game over" : !res.winner ? "Draw" : res.winner === myColor ? "You won!" : "You lost";
  return (
    <OnTop>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
        <div className="chess-felt sl-pop w-full max-w-sm rounded-[28px] border-2 border-amber-300/50 p-5 text-center text-white shadow-2xl">
          {res?.winner === myColor && <Crown className="mx-auto size-11 text-amber-300" />}
          <p className="font-['Lilita_One'] text-3xl">{title}</p>
          <p className="mt-1 text-sm text-white/75">{res ? REASONS[res.reason] ?? res.reason : match.reason === "last_player" ? "Your opponent left" : "Time up"}</p>
          {me?.payout > 0 && <p className="mt-2 font-['Lilita_One'] text-2xl text-amber-300">+{money(me.payout)}</p>}
          <ol className="mt-4 space-y-1.5 text-left">
            {match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 9) - (b.rank ?? 9)).map(({ seat, ...p }) => (
              <li key={seat} className={cn("flex items-center justify-between rounded-xl px-3 py-2", seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
                <span className="font-bold">
                  {p.rank ? place(p.rank) : "—"} · {seat === match.my_seat ? "You" : p.name}
                </span>
                <span className={cn("font-black tabular-nums", p.payout > 0 ? "text-amber-300" : "text-white/50")}>{p.payout > 0 ? money(p.payout) : p.state === "left" ? "Left" : "—"}</span>
              </li>
            ))}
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

function ChessMatch({ initial, onExit, onAgain, game }) {
  const { match, accept, serverNow } = useLiveMatch(initial, game.api);
  const [picked, setPicked] = useState(null);
  const [promo, setPromo] = useState(null);
  const [offer, setOffer] = useState(false);
  const [sending, setSending] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const showResult = useResult(match, false);
  const myColor = match.my_color ?? (match.seat_of?.w === match.my_seat ? "w" : "b");
  const playing = match.status === "playing" && match.phase !== "done";
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const myMove = playing && startIn <= 0 && match.to_move === myColor && match.players[match.my_seat]?.state === "active";
  const legal = useMemo(() => (myMove ? match.legal ?? [] : []), [myMove, match.legal]);
  const board = match.board ?? "";
  const clocks = clocksNow(match, serverNow);
  const flipped = myColor === "b";

  useEffect(() => setPicked(null), [match.turn_no]);
  useEffect(() => {
    if (match.moves?.length) sfx.click();
  }, [match.moves?.length]);
  useEffect(() => {
    if (playing && startIn > 0) sfx.swell?.();
    // Once, as the game starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.status]);

  const send = async (body) => {
    setSending(true);
    try {
      const res = await game.api.move(match.id, { ...body, offer });
      accept(res?.data);
      setOffer(false);
    } catch {
      // The API client shows why.
    } finally {
      setSending(false);
      setPicked(null);
    }
  };

  const targets = useMemo(() => {
    if (!picked) return new Map();
    const out = new Map();
    for (const m of legal) {
      if (picked.drop ? m.drop !== picked.drop : m.from !== picked.from) continue;
      out.set(m.to, m);
      if (m.castle && !legal.some((o) => !o.castle && o.from === m.from && o.to === m.kto)) out.set(m.kto, m);
    }
    return out;
  }, [picked, legal]);

  const onSquare = (name, piece) => {
    if (!myMove || sending) return;
    const move = targets.get(name);
    if (move) {
      if (move.drop) return send({ type: "drop", piece: move.drop, to: move.to });
      if (move.promo) return setPromo(move);
      return send({ type: "move", from: move.from, to: move.to });
    }
    const mine = piece && (piece === piece.toUpperCase() ? "w" : "b") === myColor;
    if (mine && legal.some((m) => m.from === name)) setPicked(picked?.from === name ? null : { from: name });
    else setPicked(null);
  };

  if (match.status === "waiting") {
    return <WaitingRoom match={match} serverNow={serverNow} onLeave={() => game.api.leave(match.id).then(onExit).catch(() => {})} subtitle={`${match.variant_name ?? game.title} · ${match.clock_minutes}+${match.clock_increment} · win ${money(match.prizes?.[0])}`} note={(t) => `Starts when an opponent sits down; if nobody comes in ${t} your entry comes back.`} />;
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const ranks = flipped ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const them = myColor === "w" ? "b" : "w";
  const pocket = match.pockets?.[myColor];
  const offered = match.draw_offer === them && playing;
  const promoPieces = match.variant === "antichess" ? ["q", "r", "b", "n", "k"] : ["q", "r", "b", "n"];

  return (
    <div className="mx-auto w-full max-w-[980px]">
      <div className="chess-felt relative rounded-[28px] border-2 border-amber-300/30 p-3 text-white shadow-2xl sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-black uppercase tracking-[0.2em] text-amber-200/80">
              {match.variant_name} · {match.clock_minutes}+{match.clock_increment}
            </p>
            <p className="truncate font-['Lilita_One'] text-lg leading-tight">
              {match.table_name} · win {money(match.prizes?.[0])}
            </p>
          </div>
          {playing && match.players[match.my_seat]?.state === "active" && (
            <Button size="sm" variant="secondary" onClick={() => setLeaving(true)}>
              <Flag className="size-4" /> Resign
            </Button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_230px]">
          <div className="mx-auto w-full max-w-[min(100%,620px)] space-y-2">
            <PlayerBar match={match} color={them} left={clocks[them]} />
            <div className="relative">
              <div className="chess-board">
                {ranks.flatMap((r) =>
                  files.map((f) => {
                    const name = sqName(f, r);
                    const piece = board[r * 8 + f] && board[r * 8 + f] !== "." ? board[r * 8 + f] : null;
                    const target = targets.get(name);
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => onSquare(name, piece)}
                        aria-label={`${name}${piece ? ` ${piece}` : ""}`}
                        className={cn(
                          "chess-sq",
                          (f + r) % 2 ? "light" : "dark",
                          match.variant === "kingofthehill" && HILL.has(name) && "hill",
                          (match.last_move?.from === name || match.last_move?.to === name) && "last",
                          picked?.from === name && "picked",
                          match.check === name && "check",
                        )}
                      >
                        {f === files[0] && <span className="coord left-0.5 top-0.5">{r + 1}</span>}
                        {r === ranks[7] && <span className="coord bottom-0.5 right-1">{FILES[f]}</span>}
                        {piece && <ChessPiece piece={piece} />}
                        {target && <span className={cn("target", piece && "take")} />}
                      </button>
                    );
                  }),
                )}
              </div>
              {playing && startIn > 0 && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-[10px] bg-black/55">
                  <p className="font-['Lilita_One'] text-2xl">You play {myColor === "w" ? "White" : "Black"}</p>
                  <p key={Math.ceil(startIn / 1000)} className="sl-pop font-['Lilita_One'] text-7xl">
                    {Math.ceil(startIn / 1000)}
                  </p>
                </div>
              )}
            </div>
            <PlayerBar match={match} color={myColor} left={clocks[myColor]} me />
            {pocket && myMove && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-black/30 p-2 text-xs">
                <span className="font-bold text-white/70">Drop:</span>
                {["q", "r", "b", "n", "p"].filter((k) => pocket[k] > 0).map((k) => (
                  <button key={k} type="button" onClick={() => setPicked(picked?.drop === k ? null : { drop: k })} className={cn("flex items-center rounded-lg bg-[#ead9b8] px-1", picked?.drop === k && "ring-2 ring-sky-400")}>
                    <ChessPiece piece={myColor === "w" ? k.toUpperCase() : k} className="size-8" />
                    {pocket[k] > 1 && <span className="font-black text-stone-800">{pocket[k]}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-2">
            <p className={cn("rounded-xl px-3 py-2 text-center text-sm font-bold", myMove ? "bg-amber-300 text-amber-950" : "bg-black/35")}>
              {!playing ? "Game over" : startIn > 0 ? "Get ready…" : myMove ? (sending ? "Sending…" : "Your move") : "Opponent to move"}
            </p>
            {match.race && <p className="rounded-xl bg-black/35 px-3 py-2 text-xs">White's king is home: black has one move to reach the last rank and draw.</p>}
            {offered && (
              <div className="space-y-2 rounded-xl bg-emerald-900/60 p-3 text-sm">
                <p className="font-bold">Your opponent offers a draw.</p>
                <p className="text-xs text-white/75">Accept, or make a move to decline.</p>
                <Button size="sm" className="w-full" disabled={!myMove || sending} onClick={() => send({ type: "accept" })}>
                  <Handshake className="size-4" /> Accept draw
                </Button>
              </div>
            )}
            {playing && (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-black/30 px-3 py-2 text-xs">
                <input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} className="size-4 accent-amber-400" />
                Offer a draw with my next move
              </label>
            )}
            <div className="min-h-[90px] flex-1 overflow-y-auto rounded-xl bg-black/30 p-2 text-sm md:max-h-[420px]">
              <p className="mb-1 text-[11px] font-black uppercase tracking-wider text-white/60">Moves</p>
              {match.moves?.length ? (
                <ol className="grid grid-cols-[auto_1fr_1fr] gap-x-2 gap-y-0.5 font-mono text-[13px]">
                  {Array.from({ length: Math.ceil(match.moves.length / 2) }, (_, i) => (
                    <li key={i} className="contents">
                      <span className="text-white/50">{i + 1}.</span>
                      <span>{match.moves[i * 2]}</span>
                      <span>{match.moves[i * 2 + 1] ?? ""}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-white/60">White moves first.</p>
              )}
            </div>
          </aside>
        </div>
      </div>
      {promo && (
        <PromotionPicker
          color={myColor}
          pieces={promoPieces}
          onCancel={() => setPromo(null)}
          onPick={(k) => {
            const m = promo;
            setPromo(null);
            send({ type: "move", from: m.from, to: m.to, promo: k });
          }}
        />
      )}
      <LeaveDialog
        open={leaving}
        onOpenChange={setLeaving}
        entry={match.entry}
        onLeave={async () => {
          setLeaving(false);
          try {
            const res = await game.api.leave(match.id);
            applyWallet(res);
            accept(res?.data);
          } catch {
            // Shown by the API client.
          }
        }}
        text={`Resigning ends the game: your opponent wins and you lose your ${money(match.entry)} entry.`}
      />
      {showResult && <Result match={match} onExit={onExit} onAgain={onAgain} />}
    </div>
  );
}

/** A chess game's page: its tables, or the game the player is in. */
export function ChessGamePage({ game }) {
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
        <FitScreen>
          <ChessMatch key={match.id} initial={match} onExit={exit} onAgain={again} game={game} />
        </FitScreen>
      ) : (
        <Lobby
          data={data}
          balance={balance}
          onJoin={(t) => join(t.id)}
          joining={joining}
          history={history}
          detailOf={(t) => `${t.clock_minutes} min each + ${t.clock_increment}s a move · winner takes the pool · a draw splits it`}
          hero={{ title: game.title, text: game.blurb, art: "chess-hero-art", felt: "chess-hero-felt" }}
          rules={game.rules}
        />
      )}
    </div>
  );
}
