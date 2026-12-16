import { useState } from "react";

import { cardGameApi } from "@/api/games";
import { SuitIcon } from "@/features/games/art/suits";
import { CardRow, RummyCard } from "@/features/games/board/RummyCard";
import { SUIT_NAME } from "@/features/games/board/rummy-utils";
import { HandFan, Piles } from "@/features/games/cards/CardShell";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// The classics on the shared card table: Cribbage, Crazy Eights, Go Fish, Old Maid.

const Row = ({ children }) => <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>;
const Hint = ({ children }) => <p className="mt-1 text-center text-[11px] font-semibold text-white/70">{children}</p>;
const indexesOf = (hand, cards) => new Set(hand.map((c, i) => (cards.includes(c) ? i : -1)).filter((i) => i >= 0));
const RANK_WORD = { A: "Aces", K: "Kings", Q: "Queens", J: "Jacks", T: "10s" };
const rankWord = (r) => RANK_WORD[r] ?? `${r}s`;

const totalsRows = (label) => (m) => (m.history ?? []).map((h, i) => ({ key: i, label: `${label} ${h.hand ?? i + 1}`, cells: (h.scores ?? h.totals ?? []).map((v) => ({ value: v, text: String(v) })) }));
const describeBasic = (e, nameOf) => {
  if (e.type === "hand" && e.winner != null) return [`${nameOf(e.winner)} went out!`, "good"];
  return null;
};

// ---- Cribbage ----
function useCribBoard({ match, send, sending, small, nameOf, selected, setSelected, myTurn }) {
  const hand = match.hand ?? [];
  const sel = [...selected].map((i) => hand[i]);
  const playable = new Set(match.playable ?? []);
  const cw = small ? 40 : 50;
  const me = match.my_seat ?? 0;
  const busy = sending || !myTurn;
  const center = (
    <div className="flex w-full flex-col items-center gap-2 text-white">
      <div className="w-full max-w-sm space-y-1">
        {[me, 1 - me].map((seat) => (
          <div key={seat} className="flex items-center gap-2 text-[11px] font-bold">
            <span className="w-14 truncate">{nameOf(seat)}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/40">
              <div className={cn("h-full rounded-full", seat === me ? "bg-amber-300" : "bg-sky-300")} style={{ width: `${Math.min(100, ((match.totals?.[seat] ?? 0) / (match.target ?? 121)) * 100)}%` }} />
            </div>
            <span className="w-8 text-right tabular-nums">{match.totals?.[seat] ?? 0}</span>
          </div>
        ))}
      </div>
      <div className="flex items-end gap-4">
        <div className="flex flex-col items-center gap-1">
          {match.starter ? <RummyCard card={match.starter} w={cw} /> : <RummyCard w={cw} />}
          <span className="rounded-full bg-black/45 px-2 text-[10px] font-bold">Starter</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          {match.crib ? <CardRow cards={match.crib} w={cw * 0.7} peek={0.5} /> : <RummyCard w={cw} />}
          <span className="rounded-full bg-black/45 px-2 text-[10px] font-bold">
            {nameOf(match.dealer)}&apos;s crib {match.crib ? "" : `(${match.crib_size ?? 0})`}
          </span>
        </div>
      </div>
      {match.phase === "play" && (
        <div className="flex flex-col items-center gap-1">
          <div className="flex min-h-[48px] items-center">{match.pile?.length ? <CardRow cards={match.pile} w={small ? 30 : 36} peek={0.6} /> : <span className="text-xs text-white/60">New count</span>}</div>
          <span className="rounded-full bg-amber-300 px-3 py-0.5 font-['Lilita_One'] text-lg text-amber-950">Count {match.count ?? 0}</span>
        </div>
      )}
      {(match.phase === "between" || match.phase === "done") && match.show && (
        <div className="w-full max-w-md space-y-1">
          {match.show.map((x, i) => (
            <div key={i} className="cg-meld flex items-center justify-between gap-2 px-2 py-1 text-xs">
              <span className="flex items-center gap-2">
                <span className="w-20 truncate font-bold">
                  {nameOf(x.seat)} {x.what}
                </span>
                <CardRow cards={x.cards} w={20} peek={0.6} />
              </span>
              <span className="text-right text-white/80">
                {x.parts.map((p) => `${p.name} ${p.points}`).join(", ") || "nothing"} · <b className="text-amber-300">{x.points}</b>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
  const controls = (
    <>
      <HandFan
        cards={hand}
        selected={selected}
        small={small}
        dim={(c) => match.phase === "play" && myTurn && !playable.has(c)}
        onToggle={!busy && (match.can_crib || playable.size) ? (i) => (match.can_crib ? setSelected((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : s.size < 2 ? new Set([...s, i]) : s)) : send({ type: "play", card: hand[i] })) : undefined}
      />
      {myTurn && match.can_crib && (
        <>
          <Row>
            <Button disabled={busy || sel.length !== 2} onClick={() => send({ type: "crib", cards: sel })}>
              Put {sel.length === 2 ? "these two" : "two cards"} in the crib
            </Button>
          </Row>
          <Hint>{match.dealer === me ? "It's your crib: keep what scores, give it what helps you." : "It's their crib: don't feed it fives or pairs."}</Hint>
        </>
      )}
      {myTurn && match.phase === "play" && <Hint>Tap a card to play it (the count can&apos;t pass 31).</Hint>}
    </>
  );
  return { center, controls, prompt: match.can_crib ? "Pick two cards for the crib" : "Your turn: play a card" };
}

export const cribbage = {
  key: "cribbage",
  api: cardGameApi("cribbage"),
  title: "Cribbage",
  blurb: "Fifteens, pairs and runs: peg your way round the board and be first to 121. Head to head.",
  felt: "cg-felt-rummy",
  useBoard: useCribBoard,
  detailOf: (t) => `2 players · ${t.variant_name ?? ""} · ${t.money === "points" ? "loser pays the difference" : "first to the target wins"} · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 121}`,
  myScore: (m) => (
    <>
      Score <span className="font-black text-white">{m.totals?.[m.my_seat] ?? 0}</span> / {m.target}
    </>
  ),
  scoreRows: (m) => (m.history ?? []).map((h) => ({ key: h.hand, label: `Hand ${h.hand}`, cells: h.totals.map((v) => ({ value: v, text: String(v) })) })),
  totalsRow: (m) => m.totals ?? [],
  describe: (e, nameOf) => {
    if (e.type === "peg" && e.points >= 2) return [`${nameOf(e.seat)}: ${e.why} for ${e.points}`, "good"];
    if (e.type === "go") return [`${nameOf(e.seat)}: go`];
    if (e.type === "game") return [`${nameOf(e.winner)} pegged out!`, "good"];
    return null;
  },
  rules: (
    <>
      <p>Two players, six cards each; both put two into the dealer&apos;s crib, and a starter is turned (a jack pays the dealer 2). Then the play: cards go down in turn and the count (aces 1, court cards 10) never passes 31. Score as you play: 15 or 31 for 2, a pair 2 (three 6, four 12), a run of the last 3+ cards in any order 1 a card, the last card of a count 1. Can&apos;t play? Say go; the other plays on.</p>
      <p>The show, with the starter: every fifteen 2, every pair 2, runs 1 a card (each way of making them), a flush 4 (5 with the starter; the crib only with all five), the jack of the starter&apos;s suit 1. Non-dealer first, then the dealer, then the crib. First to 121 (61 on quick tables) wins the moment they reach it.</p>
    </>
  ),
};

// ---- Crazy Eights ----
function useEightsBoard({ match, send, sending, small, selected, setSelected, myTurn }) {
  const [eight, setEight] = useState(null);
  const hand = match.hand ?? [];
  const playable = new Set(match.playable ?? []);
  const busy = sending || !myTurn;
  void selected;
  void setSelected;
  const play = (card) => (card[0] === "8" ? setEight(card) : send({ type: "play", card }));
  const center = (
    <div className="flex flex-col items-center gap-2">
      <Piles match={match} cw={small ? 40 : 50} onStock={myTurn && match.can_draw && !sending ? () => send({ type: "draw" }) : undefined} />
      {match.suit && (
        <span className="flex items-center gap-1 rounded-full bg-white/90 px-3 py-0.5 text-xs font-black text-slate-900">
          Follow <SuitIcon suit={SUIT_NAME[match.suit]} style={{ width: 14, height: 14 }} />
        </span>
      )}
    </div>
  );
  const controls = (
    <>
      <HandFan cards={hand} selected={new Set()} small={small} dim={(c) => myTurn && !playable.has(c)} onToggle={!busy ? (i) => playable.has(hand[i]) && play(hand[i]) : undefined} />
      {eight && (
        <Row>
          {["S", "H", "D", "C"].map((x) => (
            <Button
              key={x}
              variant="secondary"
              disabled={busy}
              onClick={() => {
                send({ type: "play", card: eight, suit: x });
                setEight(null);
              }}
            >
              <SuitIcon suit={SUIT_NAME[x]} style={{ width: 18, height: 18 }} /> {SUIT_NAME[x]}
            </Button>
          ))}
        </Row>
      )}
      {myTurn && match.can_draw && (
        <Row>
          <Button disabled={busy} onClick={() => send({ type: "draw" })}>
            Draw a card
          </Button>
        </Row>
      )}
      {myTurn && match.drawn && <Hint>You drew a card that fits: you must play it.</Hint>}
    </>
  );
  return { center, controls, prompt: match.can_draw ? "No card fits: draw one" : eight ? "Name the suit to follow" : "Your turn: play a card" };
}

export const crazyEights = {
  key: "crazyeights",
  api: cardGameApi("crazyeights"),
  title: "Crazy Eights",
  blurb: "Match the suit or rank, play an 8 to change the suit, and empty your hand first. 2 to 4 real players.",
  felt: "cg-felt-canasta",
  useBoard: useEightsBoard,
  detailOf: (t) => `${t.seats} players · ${t.variant_name ?? ""} · lowest total wins · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Round ${m.hand_no ?? 1} · to ${m.target ?? 100}`,
  myScore: (m) => (
    <>
      Points <span className="font-black text-white">{m.totals?.[m.my_seat] ?? 0}</span> (lowest wins)
    </>
  ),
  rowName: "Round",
  scoreRows: totalsRows("Round"),
  totalsRow: (m) => m.totals ?? [],
  describe: (e, nameOf) => {
    if (e.type === "play" && e.card[0] === "8") return [`${nameOf(e.seat)}: eight! ${SUIT_NAME[e.suit]}`];
    return describeBasic(e, nameOf);
  },
  rules: (
    <>
      <p>2 to 4 players: 7 cards each with two, 5 with more; one card turned up. On your turn play a card matching the suit or the rank on top, or any 8 and name the suit to follow. If nothing fits, draw one: if it fits you must play it, otherwise your turn ends. The stock is remade from the pile when it runs out.</p>
      <p>The first to empty their hand ends the round; everyone else scores what they hold: 8s 50, court cards 10, aces 1, the rest their number. When someone reaches 100 (50 on quick tables) the lowest total wins; ties share.</p>
    </>
  ),
};

// ---- Go Fish ----
function useFishBoard({ match, send, sending, small, nameOf, myTurn }) {
  const [rank, setRank] = useState(null);
  const hand = match.hand ?? [];
  const busy = sending || !myTurn || !match.can_ask;
  const n = match.players.length;
  const me = match.my_seat ?? 0;
  const ask = (from) => {
    if (!rank) return;
    send({ type: "ask", from, rank });
    setRank(null);
  };
  const last = match.last_ask;
  const center = (
    <div className="flex w-full flex-col items-center gap-2 text-white">
      <div className="flex items-center gap-2">
        <RummyCard w={small ? 36 : 44} />
        <span className="text-xs font-bold">Pond: {match.pond ?? 0}</span>
      </div>
      {last && (
        <p className="rounded-xl bg-black/50 px-3 py-1 text-center text-xs font-bold">
          {nameOf(last.seat)} asked {nameOf(last.from)} for {rankWord(last.rank)}: {last.got ? `got ${last.got}` : "go fish!"}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {match.players.map((p, seat) => (
          <span key={seat} className="rounded-lg bg-black/35 px-2 py-1 text-[11px] font-bold">
            {nameOf(seat)}: {(match.books?.[seat] ?? []).map(rankWord).join(", ") || "no books"}
          </span>
        ))}
      </div>
      {rank && myTurn && (
        <div className="flex flex-wrap justify-center gap-2">
          {Array.from({ length: n - 1 }, (_, k) => (me + k + 1) % n).map((seat) =>
            (match.counts?.[seat] ?? 0) > 0 ? (
              <Button key={seat} size="sm" disabled={busy} onClick={() => ask(seat)}>
                Ask {nameOf(seat)} for {rankWord(rank)}
              </Button>
            ) : null
          )}
        </div>
      )}
    </div>
  );
  const ranks = [...new Set(hand.map((c) => c[0]))];
  const controls = (
    <>
      <HandFan cards={hand} selected={rank ? indexesOf(hand, hand.filter((c) => c[0] === rank)) : new Set()} small={small} onToggle={!busy ? (i) => setRank(hand[i][0] === rank ? null : hand[i][0]) : undefined} />
      {myTurn && match.can_ask && <Hint>{rank ? `Now pick who to ask for ${rankWord(rank)}.` : `Tap a card to ask for its rank (you hold ${ranks.length}).`}</Hint>}
    </>
  );
  return { center, controls, prompt: rank ? "Who do you ask?" : "Your turn: pick a rank to ask for" };
}

export const goFish = {
  key: "gofish",
  api: cardGameApi("gofish"),
  title: "Go Fish",
  blurb: "Ask for the cards you need, fish when they say no, and collect the most books of four.",
  felt: "cg-felt-gin",
  tableClass: "cg-table-blue",
  useBoard: useFishBoard,
  seatNote: (m, seat) => ` · ${(m.books?.[seat] ?? []).length} books`,
  detailOf: (t) => `${t.seats} players · most books wins · ${t.turn_seconds}s turns`,
  roundLabel: () => "Go Fish",
  myScore: (m) => (
    <>
      Books <span className="font-black text-white">{(m.books?.[m.my_seat] ?? []).length}</span>
    </>
  ),
  scoreRows: () => [],
  totalsRow: (m) => (m.books ?? []).map((b) => b.length),
  describe: (e, nameOf) => {
    if (e.type === "book") return [`${nameOf(e.seat)}: a book of ${rankWord(e.rank)}!`, "good"];
    if (e.type === "fish" && e.lucky) return [`${nameOf(e.seat)} fished the one they asked for!`, "good"];
    return null;
  },
  rules: (
    <>
      <p>2 to 4 players: 7 cards each with two or three, 5 with four; the rest is the pond. On your turn ask another player for a rank you hold. They hand over every card of it and you ask again; if they have none, go fish: draw from the pond, and if it&apos;s the rank you asked for, ask again; otherwise the turn passes.</p>
      <p>Four of a rank make a book, laid down at once. The game ends as soon as anyone&apos;s hand is empty: the most books wins; ties share.</p>
    </>
  ),
};

// ---- Old Maid ----
function useMaidBoard({ match, send, sending, small, nameOf, myTurn }) {
  const hand = match.hand ?? [];
  const from = match.from;
  const count = from != null ? match.counts?.[from] ?? 0 : 0;
  const busy = sending || !myTurn || !match.can_draw;
  const center = (
    <div className="flex w-full flex-col items-center gap-2 text-white">
      {match.phase === "done" ? (
        <p className="rounded-xl bg-black/50 px-3 py-1.5 text-center text-sm font-bold">{nameOf(match.loser)} {match.loser === match.my_seat ? "are" : "is"} left with the Old Maid!</p>
      ) : (
        <>
          <p className="text-xs font-bold">
            {myTurn ? `Draw one of ${nameOf(from)}'s cards` : `${nameOf(match.turn)} draws from ${nameOf(from)}`}
          </p>
          <div className="flex flex-wrap justify-center">
            {Array.from({ length: count }, (_, i) => (
              <RummyCard key={i} w={small ? 34 : 44} onClick={!busy ? () => send({ type: "draw", index: i }) : undefined} className={cn(!busy && "hover:-translate-y-2 hover:ring-2 hover:ring-amber-300")} style={i ? { marginLeft: small ? -14 : -18 } : undefined} />
            ))}
          </div>
        </>
      )}
    </div>
  );
  const controls = <HandFan cards={hand} selected={new Set()} small={small} />;
  return { center, controls, prompt: "Your turn: draw a card" };
}

export const oldMaid = {
  key: "oldmaid",
  api: cardGameApi("oldmaid"),
  title: "Old Maid",
  blurb: "Pair off your cards and pass on the odd queen. Whoever holds the Old Maid at the end loses; everyone else shares the pool.",
  felt: "cg-felt-handfoot",
  tableClass: "cg-table-wine",
  useBoard: useMaidBoard,
  detailOf: (t) => `${t.seats} players · all but the loser share · ${t.turn_seconds}s turns`,
  roundLabel: () => "Old Maid",
  myScore: (m) => <>Cards {(m.hand ?? []).length}</>,
  scoreRows: () => [],
  totalsRow: (m) => (m.players ?? []).map((_, i) => (m.loser === i ? "Old Maid" : m.phase === "done" ? "safe" : "")),
  describe: (e, nameOf) => {
    if (e.type === "draw" && e.paired) return [`${nameOf(e.seat)} made a pair`];
    if (e.type === "end") return [`${nameOf(e.loser)} holds the Old Maid`, "bad"];
    return null;
  },
  rules: (
    <>
      <p>One queen is taken out, so one queen can never pair: the Old Maid. All 51 cards are dealt and everyone lays down their pairs. In turn, each player draws a card unseen from the player before them and lays down any pair it makes; a player with no cards left is safe and passed over.</p>
      <p>When every pair is down, whoever holds the Old Maid loses their entry; everyone else shares the pool (less the fee). It&apos;s a game of luck: the cards decide.</p>
    </>
  ),
};
