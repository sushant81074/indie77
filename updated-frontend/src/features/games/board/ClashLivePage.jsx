import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Hand, Loader2, RotateCcw, RotateCw } from "lucide-react";

import { clashApi } from "@/api/games";
import { applyWallet, useProfile } from "@/features/account/profile-query";
import { sfx } from "@/features/games/art/sfx";
import { START_MS, money, place } from "@/features/games/board/board-utils";
import { useBanner, useBoardLobby, useLiveMatch, useNudges, useResult } from "@/features/games/board/board-hooks";
import { ClashCard } from "@/features/games/board/ClashCard";
import { COLOURS, DARK, LIGHT, kindOf, nameOf, needsColour, needsTarget } from "@/features/games/board/clash-cards";
import { Avatar, Banner, CalledOff, LeaveDialog, Lobby, MatchHeader, OutText, StartCountdown, WaitingRoom } from "@/features/games/board/shared";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

import "@/features/games/board/board.css";
import { FitScreen, OnTop } from "@/features/games/shared/FitScreen";

const VARIANTS = [
  ["classic", "Classic"],
  ["mayhem", "Mayhem"],
  ["flip", "Flip Side"],
  ["allwild", "All Wild"],
];
const DRAW_KIND = { d1: 1, d2: 2, d4: 4, d5: 5, wd2: 2, wd4: 4, wrd4: 4, wd6: 6, wd10: 10 };

/** Another player: their clock, how many cards, "last card", a Catch button, and (Flip Side) the backs of their cards. */
function Seat({ player, seat, match, turn, left, total, onCatch, compact }) {
  const count = match.counts?.[seat] ?? 0;
  const out = player.state !== "active";
  const called = match.called?.[seat];
  const catchable = match.vulnerable === seat && !out;
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-1 text-center", out && player.state !== "finished" && "opacity-50")}>
      <div className="relative">
        <Avatar player={player} turn={turn} left={left} total={total} size={compact ? 40 : 46} />
        {!out && (
          <span className="absolute -bottom-1 -right-2 rounded-full border border-white/70 bg-slate-900 px-1.5 text-[11px] font-black tabular-nums text-white">{count}</span>
        )}
      </div>
      <p className="w-full truncate text-xs font-bold text-white">{player.name}</p>
      <p className="h-4 text-[10px] font-bold">
        {out ? (
          player.state === "finished" ? <span className="text-amber-300">Out · {place(player.rank)}</span> : player.mercy ? <span className="text-rose-300">Mercy: 25 cards</span> : <span className="text-white/60"><OutText player={player} /></span>
        ) : called && count <= 1 ? (
          <span className="rounded bg-amber-400 px-1 text-amber-950">LAST CARD!</span>
        ) : (
          " "
        )}
      </p>
      {catchable && (
        <button type="button" onClick={onCatch} className="animate-pulse rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-black text-white shadow-lg">
          Catch! +2
        </button>
      )}
      {match.backs?.[seat]?.length > 0 && (
        <div className="flex max-w-full justify-center" title="The other side of their cards">
          {match.backs[seat].slice(0, 8).map((f, i) => (
            <ClashCard key={i} face={f} w={14} style={i ? { marginLeft: -6 } : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

/** A choice over the table: colours, players, or a challenge. */
function Prompt({ title, text, children, onCancel }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]">
      <div className="sl-pop w-full max-w-xs rounded-2xl border border-white/20 bg-slate-900/95 p-4 text-center text-white shadow-2xl">
        <p className="font-['Lilita_One'] text-xl">{title}</p>
        {text && <p className="mt-1 text-xs text-white/70">{text}</p>}
        <div className="mt-3">{children}</div>
        {onCancel && (
          <button type="button" onClick={onCancel} className="mt-3 text-xs font-semibold text-white/60 underline">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

function ColourChoice({ colours, onPick }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {colours.map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)} className="h-14 rounded-xl border-2 border-white/80 font-['Lilita_One'] text-lg text-white shadow-lg [text-shadow:0_1px_2px_rgba(0,0,0,.5)]" style={{ background: `linear-gradient(160deg, ${COLOURS[c][0]}, ${COLOURS[c][1]})` }}>
          {COLOURS[c][2]}
        </button>
      ))}
    </div>
  );
}

/** The game is over: places, money, and every hand that was left. */
function ClashResult({ match, onExit, onAgain }) {
  const me = match.players[match.my_seat];
  const net = (p) => (match.money === "points" ? p.net ?? 0 : (p.payout ?? 0) - match.entry);
  const ranked = match.players.map((p, seat) => ({ ...p, seat })).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const mine = net(me ?? {});
  return (
    <OnTop>
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="cc-felt sl-pop max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border-2 border-amber-300/50 p-4 text-center text-white shadow-2xl">
        {mine > 0 ? (
          <>
            <Crown className="mx-auto size-11 text-amber-300" />
            <p className="font-['Lilita_One'] text-3xl">You won {money(mine)}!</p>
          </>
        ) : (
          <p className="font-['Lilita_One'] text-3xl">{mine < 0 ? `You lost ${money(-mine)}` : "Game over"}</p>
        )}
        <p className="mt-1 text-xs text-white/70">{match.reason === "time" ? "Time was up: the fewest card points ranked first." : match.money === "points" ? "First out wins the points left in every other hand." : "Places go in the order players emptied their hands."}</p>
        <ol className="mt-4 space-y-2 text-left">
          {ranked.map((p) => (
            <li key={p.seat} className={cn("rounded-2xl px-3 py-2", p.seat === match.my_seat ? "bg-white/20" : "bg-black/25")}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-bold">
                  {p.rank ? place(p.rank) : "—"} · {p.seat === match.my_seat ? "You" : p.name}
                  <span className="ml-2 text-xs font-semibold text-white/70">{p.mercy ? "mercy" : p.state === "left" || p.state === "removed" ? "out" : p.points ? `${p.points} pts` : ""}</span>
                </span>
                <span className={cn("shrink-0 font-display font-black tabular-nums", net(p) > 0 ? "text-amber-300" : "text-rose-200")}>{net(p) > 0 ? `+${money(net(p))}` : `−${money(-net(p))}`}</span>
              </div>
              {match.hands?.[p.seat]?.length > 0 && (
                <div className="mt-1.5 flex flex-wrap">
                  {match.hands[p.seat].map((f, i) => (
                    <ClashCard key={i} face={f} w={24} style={i ? { marginLeft: -8 } : undefined} />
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

function Match({ initial, onExit, onAgain }) {
  const { match, accept, serverNow } = useLiveMatch(initial, clashApi);
  const [sending, setSending] = useState(false);
  const [banner, say] = useBanner();
  const [leaving, setLeaving] = useState(false);
  const [pick, setPick] = useState(null); // { index, face, colour? } waiting for a colour or a player
  const [callArmed, setCallArmed] = useState(false);
  const small = useMediaQuery("(max-width: 520px)");
  const showResult = useResult(match, false);

  const me = match.players[match.my_seat];
  const playing = match.status === "playing";
  const ended = match.status === "finished" || match.status === "cancelled";
  const myTurn = playing && match.turn === match.my_seat && me?.state === "active";
  const turnLeft = match.turn_ends_at ? new Date(match.turn_ends_at).getTime() - serverNow : 0;
  const startIn = match.started_at ? new Date(match.started_at).getTime() + START_MS - serverNow : 0;
  const hand = match.hand ?? [];
  const colours = match.side === "dark" ? DARK : LIGHT;
  const nameOfSeat = (seat) => (seat === match.my_seat ? "You" : match.players[seat]?.name);
  useNudges(match, myTurn, false, startIn);

  // A two-card hand on your turn: arm "last card" for the next play.
  useEffect(() => {
    if (!myTurn || hand.length !== 2) setCallArmed(false);
  }, [myTurn, hand.length]);

  // What just happened.
  const seen = useRef((match.last?.turn_no ?? -1) + 1);
  useEffect(() => {
    const last = match.last;
    if (!last || last.turn_no < seen.current || !last.events) return;
    seen.current = last.turn_no + 1;
    for (const e of last.events) {
      const who = nameOfSeat(e.seat);
      if (e.type === "play") {
        sfx.flip();
        const k = kindOf(e.face);
        if (DRAW_KIND[k] && match.variant === "mayhem") say(`Stack! +${match.pending?.amount ?? DRAW_KIND[k]} to take`, "bad");
        else if (k === "skipall") say(`${who} skip${e.seat === match.my_seat ? "" : "s"} everyone`, "info");
        else if (k === "rev" || k === "wrev") say("Reverse!");
        else if (k === "wswap" || (k === "7" && match.variant === "mayhem")) say(`${who} swap${e.seat === match.my_seat ? "" : "s"} hands with ${nameOfSeat(e.target)}`);
      } else if (e.type === "draw" && e.n > 1) say(`${who} draw${e.seat === match.my_seat ? "" : "s"} ${e.n}`, e.seat === match.my_seat ? "bad" : "info");
      else if (e.type === "draw") sfx.deal();
      else if (e.type === "flip") say(`FLIP! ${e.side === "dark" ? "Dark" : "Light"} side`, "good");
      else if (e.type === "out") {
        sfx.win();
        say(`${who} ${e.seat === match.my_seat ? "are" : "is"} out of cards!`, "good");
      } else if (e.type === "mercy") say(`${who} hit ${e.cards} cards: out!`, "bad");
      else if (e.type === "caught") say(`${who} ${e.seat === match.my_seat ? "were" : "was"} caught: +2`, "bad");
      else if (e.type === "call") say(`${who}: last card!`, "good");
      else if (e.type === "challenge") say(e.challenged ? (e.guilty ? "Bluff caught!" : "Challenge failed: +6") : "No challenge", e.guilty ? "good" : "info");
      else if (e.type === "rotate") say("Every hand moves along!");
      else if (e.type === "reshuffle") say("Discards reshuffled into the deck");
    }
    // Once per move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.last?.turn_no]);

  const send = async (body) => {
    setSending(true);
    try {
      const res = await clashApi.move(match.id, body);
      applyWallet(res);
      accept(res?.data);
      return res;
    } catch {
      // The API client says why; the socket brings the latest state.
      return null;
    } finally {
      setSending(false);
    }
  };
  const playCard = (index, face, extra = {}) => {
    setPick(null);
    send({ type: "play", index, face, call: callArmed, ...extra });
    setCallArmed(false);
  };
  const tapCard = (index) => {
    if (!myTurn || sending || !match.playable?.[index]) return;
    const face = hand[index];
    sfx.click();
    if (needsColour(face, match.variant)) return setPick({ index, face, step: "colour" });
    if (needsTarget(face, match.variant)) return setPick({ index, face, step: "target" });
    return playCard(index, face);
  };
  const leave = async () => {
    setLeaving(false);
    try {
      const res = await clashApi.leave(match.id);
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
        subtitle={`${match.variant_name} · ${match.money === "points" ? `${money(match.point_value)} a point` : `entry ${money(match.entry)}`}`}
        note={(t) => (match.seats > 2 ? `Deals in ${t} to everyone seated (two or more); alone, your money comes back.` : `Closes in ${t} if nobody joins; your money comes back.`)}
      />
    );
  }
  if (match.status === "cancelled") return <CalledOff match={match} onExit={onExit} onAgain={onAgain} />;

  const others = match.players.map((p, seat) => ({ p, seat })).filter(({ seat }) => seat !== match.my_seat);
  others.sort((a, b) => ((a.seat - match.my_seat + match.players.length) % match.players.length) - ((b.seat - match.my_seat + match.players.length) % match.players.length));
  const secondsLeft = Math.max(0, Math.ceil(turnLeft / 1000));
  const cw = small ? 52 : 64;
  const overlap = hand.length > 7 ? Math.min(cw * 0.62, (hand.length * cw - (small ? 330 : 560)) / Math.max(1, hand.length - 1)) : cw * 0.25;
  const current = match.players[match.turn];
  const lastCardHere = myTurn && match.phase === "play" && hand.length === 2;
  const lateCall = match.vulnerable === match.my_seat;
  const targets = match.players.map((p, seat) => ({ p, seat })).filter(({ p, seat }) => seat !== match.my_seat && p.state === "active");
  const challengeCards = match.challenge?.kind === "wdc" ? "until the colour shows" : `${DRAW_KIND[match.challenge?.kind] ?? 4} cards`;

  let status;
  if (ended) status = "Game over";
  else if (me?.state !== "active") status = me?.state === "finished" ? `You're out of cards: ${place(me.rank)}` : "You're out of this game";
  else if (myTurn && match.phase === "challenge") status = "Challenge, or take the cards?";
  else if (myTurn && match.phase === "drawn") status = match.must_play ? "Play the card you drew" : "Play the card you drew, or keep it";
  else if (myTurn && match.pending) status = `Stack +${match.pending.min} or more, or take ${match.pending.amount}`;
  else if (myTurn) status = "Your turn: play a card or draw";
  else status = `${current?.name ?? ""} is playing…`;

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="cc-felt relative overflow-hidden rounded-[28px] border-2 border-amber-300/40 shadow-2xl">
        <MatchHeader
          match={match}
          ended={ended}
          matchLeft={match.ends_at ? new Date(match.ends_at).getTime() - serverNow : 0}
          canLeave={!ended && me?.state === "active"}
          onLeave={() => setLeaving(true)}
          title={`${match.variant_name} · ${match.money === "points" ? `${money(match.point_value)}/pt` : match.prizes.map((p) => money(p)).join(" / ")}`}
        />

        <div className="grid gap-1 px-3 pt-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, others.length)}, minmax(0, 1fr))` }}>
          {others.map(({ p, seat }) => (
            <Seat
              key={seat}
              player={p}
              seat={seat}
              match={match}
              turn={!ended && seat === match.turn && p.state === "active"}
              left={Math.max(0, turnLeft)}
              total={match.turn_seconds * 1000}
              compact={others.length > 2}
              onCatch={() => send({ type: "catch", target: seat })}
            />
          ))}
        </div>

        {/* The piles, the colour in play and the direction. */}
        <div className="relative mx-3 mt-2 flex items-center justify-center gap-5 rounded-[24px] border border-white/10 bg-black/20 px-3 py-3 sm:gap-8">
          <div className="flex flex-col items-center gap-1">
            <ClashCard
              face={match.draw_back}
              w={cw}
              glow={myTurn && match.phase === "play"}
              onClick={myTurn && match.phase === "play" && !sending ? () => send({ type: "draw" }) : undefined}
              label={match.pending ? `Take ${match.pending.amount} cards` : "Draw a card"}
            />
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">{match.pending && myTurn ? `Take +${match.pending.amount}` : `Deck · ${match.draw_count}`}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <div className="relative" style={{ width: cw + 12, height: cw * 1.5 + 6 }}>
              {(match.under ?? []).map((f, i) => (
                <ClashCard key={`${match.discard_count}-${i}`} face={f} w={cw} className="absolute left-1 top-1 opacity-70" style={{ transform: `rotate(${(i - 1) * 9}deg)` }} />
              ))}
              {match.top && <ClashCard key={match.discard_count} face={match.top} w={cw} className="sl-pop absolute left-1 top-0" />}
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/70">{match.top ? nameOf(match.top) : ""}</span>
          </div>
          <div className="flex flex-col items-center gap-1.5 text-white">
            <span className="size-9 rounded-full border-4 border-white/80 shadow-lg" style={{ background: match.colour && match.colour !== "w" ? COLOURS[match.colour][1] : "conic-gradient(#dc2626 0 25%, #eab308 0 50%, #16a34a 0 75%, #2563eb 0)" }} title="Colour in play" />
            {match.dir === 1 ? <RotateCw className="size-6" aria-label="Clockwise" /> : <RotateCcw className="size-6" aria-label="Anticlockwise" />}
            {match.variant === "flip" && <span className={cn("rounded-full px-2 text-[10px] font-black", match.side === "dark" ? "bg-violet-600" : "bg-amber-300 text-amber-950")}>{match.side === "dark" ? "DARK" : "LIGHT"}</span>}
            {match.pending && <span className="rounded-full bg-rose-500 px-2 text-xs font-black">+{match.pending.amount}</span>}
          </div>
          <Banner banner={banner} />
          <StartCountdown match={match} startIn={startIn} />
        </div>

        {/* Your hand. */}
        <div className="px-3 pb-4 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {me && <Avatar player={me} turn={myTurn} left={Math.max(0, turnLeft)} total={match.turn_seconds * 1000} size={40} />}
              <div className="leading-tight text-white">
                <p className="text-sm font-bold">You · {hand.length} card{hand.length === 1 ? "" : "s"}</p>
                <p className="text-[11px] font-semibold text-white/70">{myTurn ? `${secondsLeft}s` : " "}</p>
              </div>
            </div>
            <div className="flex gap-1.5">
              {lastCardHere && (
                <button type="button" onClick={() => setCallArmed((v) => !v)} className={cn("rounded-full border-2 px-3 py-1 text-xs font-black transition", callArmed ? "border-amber-200 bg-amber-400 text-amber-950" : "animate-pulse border-amber-300 text-amber-200")}>
                  {callArmed ? "Last card! ✓" : "Call last card"}
                </button>
              )}
              {lateCall && (
                <button type="button" onClick={() => send({ type: "call" })} className="animate-pulse rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-amber-950">
                  Last card!
                </button>
              )}
              {myTurn && match.phase === "drawn" && !match.must_play && (
                <Button size="sm" variant="secondary" disabled={sending} onClick={() => send({ type: "keep" })}>
                  <Hand className="size-4" /> Keep
                </Button>
              )}
            </div>
          </div>
          <div className="mt-3 flex min-h-[100px] justify-center overflow-x-auto px-2 pb-1 pt-4">
            {hand.map((face, i) => {
              const ok = myTurn && match.playable?.[i];
              return (
                <ClashCard
                  key={`${i}-${face}`}
                  face={face}
                  w={cw}
                  lifted={ok}
                  glow={match.drawn_index === i}
                  dim={myTurn && !ok && (match.phase === "play" || match.phase === "drawn")}
                  onClick={ok && !sending ? () => tapCard(i) : undefined}
                  style={i ? { marginLeft: -overlap } : undefined}
                />
              );
            })}
          </div>
          <p className="mt-2 text-center font-['Lilita_One'] text-lg text-white">
            {me?.state !== "active" && !ended ? (
              <span className="flex flex-col items-center gap-2">
                {status}
                <Button size="sm" variant="secondary" onClick={onExit}>
                  Back to tables
                </Button>
              </span>
            ) : (
              <span className={myTurn ? "text-amber-300" : "text-white/90"}>{status}</span>
            )}
          </p>
        </div>

        {/* Choices. */}
        {pick?.step === "colour" && (
          <Prompt title="Pick a colour" text={nameOf(pick.face)} onCancel={() => setPick(null)}>
            <ColourChoice colours={colours} onPick={(c) => (needsTarget(pick.face, match.variant) ? setPick({ ...pick, colour: c, step: "target" }) : playCard(pick.index, pick.face, { colour: c }))} />
          </Prompt>
        )}
        {pick?.step === "target" && (
          <Prompt title="Pick a player" text={nameOf(pick.face)} onCancel={() => setPick(null)}>
            <div className="grid gap-2">
              {targets.map(({ p, seat }) => (
                <Button key={seat} variant="secondary" onClick={() => playCard(pick.index, pick.face, { colour: pick.colour, target: seat })}>
                  {p.name} · {match.counts?.[seat]} cards
                </Button>
              ))}
            </div>
          </Prompt>
        )}
        {myTurn && match.phase === "colour" && match.picker === match.my_seat && (
          <Prompt title="Pick a colour" text="Name the colour to play on.">
            <ColourChoice colours={colours} onPick={(c) => send({ type: "colour", colour: c })} />
          </Prompt>
        )}
        {myTurn && match.phase === "roulette" && (
          <Prompt title="Colour Roulette" text="Name a colour: you draw until it shows.">
            <ColourChoice colours={LIGHT} onPick={(c) => send({ type: "roulette", colour: c })} />
          </Prompt>
        )}
        {myTurn && match.phase === "challenge" && match.challenge && (
          <Prompt title={`${nameOfSeat(match.challenge.from)} played ${nameOf(`w:${match.challenge.kind}`)}`} text={`Take ${challengeCards} and lose your turn, or challenge: if they could have played the colour, they draw instead; if not, you draw 2 more.`}>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" disabled={sending} onClick={() => send({ type: "challenge", challenge: false })}>
                Take it
              </Button>
              <Button className="bg-rose-500 text-white hover:bg-rose-400" disabled={sending} onClick={() => send({ type: "challenge", challenge: true })}>
                Challenge
              </Button>
            </div>
          </Prompt>
        )}
      </div>

      <LeaveDialog
        open={leaving}
        onOpenChange={setLeaving}
        entry={match.entry}
        onLeave={leave}
        text={match.money === "points" ? `Leaving costs the most a hand can: ${match.max_points} points (${money(match.entry)}).` : `You forfeit your ${money(match.entry)} entry; the others play on for the prize.`}
      />
      {showResult && <ClashResult match={match} onExit={onExit} onAgain={onAgain} />}
    </div>
  );
}

export default function ClashLivePage() {
  const { data: profile } = useProfile();
  const { data, match, joining, history, join, exit, again } = useBoardLobby(clashApi, { onJoined: applyWallet });
  const [variant, setVariant] = useState("classic");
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
        <>
          <div className="mx-auto flex w-full max-w-4xl gap-2 overflow-x-auto">
            {VARIANTS.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setVariant(key)} className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold transition-colors", variant === key ? "border-violet-300 bg-violet-500 text-white" : "border-border bg-secondary/40 hover:bg-secondary")}>
                {label}
              </button>
            ))}
          </div>
          <Lobby
            data={{ ...data, tables: data.tables.filter((t) => t.variant === variant) }}
            balance={balance}
            onJoin={(t) => join(t.id)}
            joining={joining}
            history={history}
            netHistory
            stakes={(t) =>
              t.money === "points"
                ? [
                    { label: "Point value", value: money(t.point_value) },
                    { label: "Max loss", value: money(t.entry) },
                  ]
                : [
                    { label: "Entry", value: money(t.entry) },
                    { label: t.prizes.length > 1 ? "Prizes" : "Win", value: t.prizes.map((p) => money(p)).join(" / ") },
                  ]
            }
            detailOf={(t) => `${t.seats === 2 ? "2 players" : `2 to ${t.seats} players`} · ${t.money === "points" ? `points, up to ${t.max_points} a hand` : "first out wins"} · ${t.turn_seconds}s turns`}
            hero={{ title: "Colour Clash", text: "Match the colour or the symbol, play your action cards, and be first to empty your hand. Four rule sets, real players.", art: "cc-hero-art", felt: "cc-felt" }}
            rules={
              <>
                <p>Everyone gets seven cards. On your turn play a card that matches the colour or the symbol on top, or a wild; otherwise draw (you may play a drawn card at once). Empty your hand first to win.</p>
                <p>Classic: Skip, Reverse (a Skip with two players), Draw Two, Wild and Wild Draw Four, which is only allowed when you have nothing of the colour in play; the next player may challenge it (a caught bluff draws 4; a failed challenge draws 6).</p>
                <p>Mayhem: draw cards stack (play an equal or bigger one to pass the total on), you draw until you can play, 7 swaps hands, 0 passes every hand along, plus Skip Everyone, Discard All, Draw Six, Draw Ten and Colour Roulette. Hold 25 cards and you&apos;re out.</p>
                <p>Flip Side: every card has a light and a dark side; a Flip card turns everything over. You see the other side of everyone else&apos;s cards. All Wild: every card is wild, with Skip Two, Targeted Draw Two and Forced Swap.</p>
                <p>Call &quot;last card&quot; as you play down to one, or anyone can catch you for 2 before the next player moves. Pool tables pay by the order players go out; points tables make everyone pay the points left in their hand (numbers face value, actions 20, wilds 50) to the first out. Leaving forfeits (points: the most a hand can cost).</p>
              </>
            }
          />
        </>
      )}
    </div>
  );
}
