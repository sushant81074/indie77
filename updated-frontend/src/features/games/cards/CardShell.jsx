import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Loader2, Table2 } from "lucide-react";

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
import "@/features/games/cards/cards.css";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";

// The page every turn-based card game shares (cardgame.engine.js on the
// server): the lobby of tables, the waiting room, the table with its seats
// round it, the game's own board in the middle and the player's hand and
// buttons below, banners for what just happened, the scores and the result.
//
// A game is a config: { key, api, title, felt, hero, rules, detailOf(t),
// teams (partner games), useBoard, describe(event, nameOf), roundLabel(match),
// scoreRows(match) }. useBoard gets { match, send, sending, small, nameOf,
// selected, setSelected } and returns { center, controls, prompt }.

/** Where each seat sits relative to you, by table size. */
const SPOTS = { 2: ["bottom", "top"], 3: ["bottom", "left", "right"], 4: ["bottom", "left", "top", "right"] };
const SPOT_CLASS = { top: "left-1/2 top-1 -translate-x-1/2", left: "left-1 top-1/2 -translate-y-1/2", right: "right-1 top-1/2 -translate-y-1/2" };

function SeatChip({ match, seat, spot, turn, left, total, game, nameOf }) {
  const player = match.players[seat];
  const out = player.state !== "active" && player.state !== "finished";
  const count = match.counts?.[seat];
  const partner = game.teams && seat !== match.my_seat && seat % 2 === match.my_seat % 2;
  return (
    <div className={cn("flex items-center gap-2", spot === "left" || spot === "right" ? "flex-col" : "flex-row", out && "opacity-60")}>
      <Avatar player={player} turn={turn} left={left} total={total} size={42} />
      <div className="rounded-lg bg-black/55 px-2 py-1 text-center leading-tight text-white">
        <p className="max-w-[96px] truncate text-xs font-bold">
          {nameOf(seat)}
          {match.dealer === seat && <span className="ml-1 rounded bg-amber-300 px-1 text-[9px] font-black text-amber-950">D</span>}
        </p>
        {partner && <p className="text-[9px] font-black uppercase tracking-wider text-emerald-300">Partner</p>}
        <p className="text-[11px] font-semibold tabular-nums text-white/80">{count != null ? `${count} card${count === 1 ? "" : "s"}` : ""}{game.seatNote ? game.seatNote(match, seat) : ""}</p>
        {out && (
          <p className="text-[10px] text-white/70">
            <OutText player={player} /> · auto
          </p>
        )}
      </div>
    </div>
  );
}

/** Each hand's scores and the running totals. */
export function ScoreSheet({ match, nameOf, game, compact }) {
  const rows = game.scoreRows(match);
  const heads = game.teams ? ["Your side", "Them"] : match.players.map((_, i) => nameOf(i));
  return (
    <div className={cn("max-h-[50vh] overflow-auto rounded-2xl bg-slate-950/90 p-2 text-white shadow-xl backdrop-blur", compact && "text-xs")}>
      <table className="w-full text-center text-[11px] tabular-nums">
        <thead>
          <tr className="text-white/60">
            <th className="px-1 text-left font-semibold">{game.rowName ?? "Hand"}</th>
            {heads.map((h, i) => (
              <th key={i} className="max-w-[80px] truncate px-1 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-white/10">
              <td className="px-1 text-left text-white/60">{r.label}</td>
              {r.cells.map((c, i) => (
                <td key={i} className={cn("px-1 font-bold", c.value < 0 ? "text-rose-300" : c.value > 0 ? "text-emerald-300" : "text-white/60")}>
                  {c.text ?? c.value}
                  {c.note && <span className="ml-0.5 font-normal text-white/50">{c.note}</span>}
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-white/30 font-black">
            <td className="px-1 text-left">Total</td>
            {game.totalsRow(match).map((t, i) => (
              <td key={i} className="px-1">
                {t}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Result({ match, onExit, onAgain, nameOf, game }) {
  const me = match.players[match.my_seat];
  const points = match.money === "points";
  const mine = points ? me?.net ?? 0 : (me?.payout ?? 0) - match.entry;
  const ranked = match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className={cn(game.felt, "sl-pop max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border-2 border-amber-300/50 p-4 text-center text-white shadow-2xl")}>
        {mine > 0 ? (
          <>
            <Crown className="mx-auto size-11 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(mine)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{mine < 0 ? `You lost ${money(-mine)}` : "Game over"}</p>
        )}
        <p className="mt-1 text-xs text-white/70">
          {match.reason === "time" ? "Time was up: places went by the scores so far." : points ? "Everyone settled their score difference with each other player, averaged." : game.teams ? "The side with the higher score takes the pool; partners share." : "Places by final score; ties share."}
        </p>
        <ol className="mt-3 space-y-1.5 text-left">
          {ranked.map((p) => {
            const net = points ? p.net ?? 0 : (p.payout ?? 0) - match.entry;
            return (
              <li key={p.seat} className={cn("flex items-center justify-between rounded-xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
                <span className="truncate font-bold">
                  {p.rank ? place(p.rank) : "—"} · {nameOf(p.seat)}{" "}
                  <span className="ml-1 text-xs font-semibold text-white/70">
                    {p.total ?? "—"} pts{p.state === "left" || p.state === "removed" ? " · out" : ""}
                  </span>
                </span>
                <span className={cn("font-display font-black tabular-nums", net > 0 ? "text-amber-300" : "text-rose-200")}>{net > 0 ? `+${money(net)}` : net < 0 ? `−${money(-net)}` : money(0)}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-3">
          <ScoreSheet match={match} nameOf={nameOf} game={game} compact />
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

/** The player's hand: cards overlapping to fit, tap to select (several when `multi`). */
export function HandFan({ cards, selected, onToggle, wild, small, dim, groups }) {
  const cw = small ? 42 : 52;
  const width = small ? 340 : 640;
  const overlap = cards.length > 1 ? Math.max(cw * 0.32, cw - (width - cw) / (cards.length - 1)) : 0;
  return (
    <div className="flex min-h-[86px] justify-center overflow-x-auto px-2 pb-1 pt-4">
      {cards.map((card, i) => (
        <RummyCard
          key={`${card}-${i}`}
          card={card}
          w={cw}
          wild={wild}
          selected={selected.has(i)}
          dim={dim?.(card, i)}
          onClick={onToggle ? () => onToggle(i) : undefined}
          className={cn(groups?.[i] === "meld" && !selected.has(i) && "ring-2 ring-inset ring-emerald-400/80")}
          style={i ? { marginLeft: groups?.[i] !== groups?.[i - 1] && groups ? -overlap + 8 : -overlap } : undefined}
        />
      ))}
    </div>
  );
}

/** The stock (face down, with its count) and the discard pile's top card. */
export function Piles({ match, cw, onStock, onDiscard, discardLabel, extra }) {
  return (
    <div className="flex items-end justify-center gap-4">
      <div className="flex flex-col items-center gap-1">
        <RummyCard w={cw} onClick={onStock} className={cn(onStock && "ring-2 ring-amber-300")} label="Draw from the stock" />
        <span className="rounded-full bg-black/45 px-2 text-[10px] font-bold text-white">Stock {match.stock ?? 0}</span>
      </div>
      <div className="flex flex-col items-center gap-1">
        {match.discard_top ? (
          <RummyCard card={match.discard_top} w={cw} wild={extra?.wild} onClick={onDiscard} className={cn(onDiscard && "ring-2 ring-amber-300")} />
        ) : (
          <div className="rounded-[10%/7%] border-2 border-dashed border-white/30" style={{ width: cw, height: Math.round(cw * 1.4) }} />
        )}
        <span className="rounded-full bg-black/45 px-2 text-[10px] font-bold text-white">{discardLabel ?? `Discard ${match.discard_size ?? 0}`}</span>
      </div>
    </div>
  );
}

function Match({ initial, onExit, onAgain, game }) {
  const { match, accept, serverNow } = useLiveMatch(initial, game.api);
  const [sending, setSending] = useState(false);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const small = useMediaQuery("(max-width: 520px)");
  const showResult = useResult(match, false);
  const me = match.players[match.my_seat];
  const playing = match.status === "playing";
  const ended = match.status === "finished" || match.status === "cancelled";
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const nameOf = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name ?? "");
  const n = match.players.length;
  const mySeat = match.my_seat >= 0 ? match.my_seat : 0;
  const rel = (seat) => (seat - mySeat + n) % n;
  const myTurn = playing && match.turn === match.my_seat && me?.state === "active" && match.phase !== "between" && match.phase !== "done";
  useNudges(match, myTurn, false, startIn);

  // The selection is cleared whenever the hand changes.
  const handKey = (match.hand ?? []).join(",");
  useEffect(() => setSelected(new Set()), [handKey]);

  // What just happened.
  const seen = useRef((match.last?.turn_no ?? -1) + 1);
  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no < seen.current || !last.events) return;
    seen.current = last.turn_no + 1;
    for (const e of last.events) {
      if (e.type === "deal") sfx.shuffle();
      else if (e.type === "draw" || e.type === "discard" || e.type === "pickup") sfx.flip();
      else if (e.type === "hand") setSheet(true);
      const said = game.describe?.(e, nameOf, match);
      if (said) say(said[0], said[1] ?? "info");
    }
    // Once per move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.last?.turn_no]);
  useEffect(() => {
    if (match.phase !== "between") setSheet(false);
  }, [match.phase]);

  const send = async (body) => {
    setSending(true);
    try {
      const res = await game.api.move(match.id, body);
      accept(res?.data);
      return true;
    } catch {
      // The API client says why; the socket brings the latest state.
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
      if (match.status === "waiting" || res?.data?.status === "playing") onExit();
    } catch {
      // Shown by the API client.
    }
  };

  const board = game.useBoard({ match, send, sending, small, nameOf, selected, setSelected, myTurn, rel });
  const spots = SPOTS[n] ?? SPOTS[4];
  const others = useMemo(() => Array.from({ length: n - 1 }, (_, k) => (mySeat + k + 1) % n), [n, mySeat]);

  if (match.status === "waiting") {
    return (
      <WaitingRoom
        match={match}
        serverNow={serverNow}
        onLeave={leave}
        subtitle={match.money === "points" ? `${money(match.point_value)} a point · hold ${money(match.entry)}` : `entry ${money(match.entry)} · prize ${match.prizes.map((p) => money(p)).join(" / ")}`}
        note={(t) => `Starts when all ${match.seats} seats are taken; closes in ${t} otherwise, and your money comes back.`}
      />
    );
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const current = match.players[match.turn];
  let status;
  if (ended) status = "Game over";
  else if (me && me.state !== "active") status = "You're out: the server plays your seat";
  else if (match.phase === "between") status = game.betweenText?.(match) ?? "Hand over: next deal coming";
  else if (myTurn) status = board.prompt ?? "Your turn";
  else status = `${current?.name ?? ""} is playing…`;

  return (
    <div className="mx-auto w-full max-w-[820px]">
      <div className={cn(game.felt, "relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl")}>
        <MatchHeader
          match={match}
          ended={ended}
          matchLeft={match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0}
          canLeave={!ended && me?.state === "active"}
          onLeave={() => setLeaving(true)}
          title={`${game.roundLabel(match)} · ${match.money === "points" ? `${money(match.point_value)}/pt` : game.teams ? `${money(match.prizes[0] / 2)} each` : match.prizes.map((p) => money(p)).join(" / ")}`}
        />
        <div className={cn("relative mx-2 mt-1", game.tall ? "min-h-[400px] sm:min-h-[440px]" : "min-h-[330px] sm:min-h-[380px]")}>
          <div className={cn(game.tableClass ?? "cg-table", "absolute inset-[6%_4%] rounded-[40%]")} />
          {others.map((seat) => {
            const spot = spots[rel(seat)];
            return (
              <div key={seat} className={cn("absolute z-10", SPOT_CLASS[spot])}>
                <SeatChip match={match} seat={seat} spot={spot} game={game} nameOf={nameOf} turn={playing && match.turn === seat && match.phase !== "between"} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} />
              </div>
            );
          })}
          <div className="relative z-[5] flex min-h-[inherit] flex-col items-center justify-center px-[12%] py-16 sm:px-[14%]">{board.center}</div>
          <button type="button" onClick={() => setSheet((v) => !v)} className="absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-1 text-[11px] font-bold text-white hover:bg-black/60">
            <Table2 className="size-3.5" /> Scores
          </button>
          {sheet && (
            <div className="absolute inset-x-4 top-12 z-20">
              <ScoreSheet match={match} nameOf={nameOf} game={game} />
            </div>
          )}
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        <div className="px-3 pb-4">
          <div className="flex items-center justify-between gap-2">
            {me && <SeatChip match={match} seat={match.my_seat} spot="bottom" game={game} nameOf={nameOf} turn={myTurn} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} />}
            <div className="text-right text-xs font-semibold text-white/80">{game.myScore(match)}</div>
          </div>
          {board.controls}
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
      {showResult && <Result match={match} onExit={onExit} onAgain={onAgain} nameOf={nameOf} game={game} />}
    </div>
  );
}

/** A card game's whole page: its lobby, or the match the player is in. */
export function CardGamePage({ game }) {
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
        <FitScreen><Match key={match.id} initial={match} onExit={exit} onAgain={again} game={game} /></FitScreen>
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
              : game.teams
                ? [
                    { label: "Entry", value: money(t.entry) },
                    { label: "Each winner", value: money(t.prizes[0] / 2) },
                  ]
                : [
                    { label: "Entry", value: money(t.entry) },
                    { label: t.prizes.length > 1 ? "Prizes" : "Win", value: t.prizes.map((p) => money(p)).join(" / ") },
                  ]
          }
          detailOf={game.detailOf}
          hero={{ title: game.title, text: game.blurb, art: game.heroArt ?? "cg-hero-art", felt: game.felt }}
          rules={game.rules}
        />
      )}
    </div>
  );
}
