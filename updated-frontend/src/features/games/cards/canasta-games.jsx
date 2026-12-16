import { useEffect, useState } from "react";
import { Snowflake } from "lucide-react";

import { cardGameApi } from "@/api/games";
import { CardRow } from "@/features/games/board/RummyCard";
import { HandFan, Piles } from "@/features/games/cards/CardShell";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// Canasta and Hand & Foot: partnership melding games with wild cards. Melds
// belong to the side, one per rank. Cards are staged into groups first, so a
// first meld (which must reach a minimum count) or going out can be laid
// down in one go; tapping your side's meld stages the selection onto it.

const WILD = 2; // 2s are wild (jokers always are)
const isWild = (c) => c === "JK" || c[0] === "2";
const RANK_NAME = { A: "Aces", K: "Kings", Q: "Queens", J: "Jacks", T: "10s", W: "Wild", 3: "Black 3s" };
const rankName = (r) => RANK_NAME[r] ?? `${r}s`;
const Row = ({ children }) => <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>;

/** One side's melds: rank, size, cards; canastas / books marked. `onPick` makes them targets. */
function SideMelds({ melds, small, onPick, book, label }) {
  if (!melds?.length) return <p className="text-[11px] font-semibold text-white/50">{label}: no melds yet</p>;
  return (
    <div className="flex max-w-full flex-wrap justify-center gap-1">
      {melds.map((m, i) => {
        const done = m.cards.length >= book;
        const natural = m.cards.every((c) => !isWild(c));
        return (
          <button
            key={`${m.rank}-${i}`}
            type="button"
            disabled={!onPick}
            onClick={onPick ? () => onPick(m) : undefined}
            className={cn("cg-meld flex flex-col items-center px-1 pb-0.5 pt-1", onPick && "cg-meld-target", done && (m.rank === "W" ? "bg-amber-500/40" : natural ? "bg-rose-600/40" : "bg-slate-900/60"))}
          >
            <CardRow cards={m.cards.slice(-4)} wild={WILD} w={small ? 18 : 22} peek={0.45} />
            <span className="text-[9px] font-black text-white/85">
              {rankName(m.rank)} · {m.cards.length}
              {done ? (m.rank === "W" ? " wild" : natural ? " clean" : " mixed") : ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** The shared board: `variant` is "canasta" or "handfoot". */
function makeMeldBoard(variant) {
  const hf = variant === "handfoot";
  const BOOK = 7;
  return function useMeldBoard({ match, send, sending, small, selected, setSelected, myTurn }) {
    const [staged, setStaged] = useState([]);
    const hand = match.hand ?? [];
    const handKey = hand.join(",");
    useEffect(() => setStaged([]), [handKey]);
    const stagedIdx = new Set(staged.flatMap((g) => g.idx));
    const sel = [...selected].sort((a, b) => a - b);
    const selCards = sel.map((i) => hand[i]);
    const me = match.my_seat ?? 0;
    const team = me % 2;
    const mine = match.melds?.[team] ?? [];
    const theirs = match.melds?.[1 - team] ?? [];
    const busy = sending || !myTurn;
    const cw = small ? 40 : 50;
    const toggle = (i) =>
      !stagedIdx.has(i) &&
      setSelected((s) => {
        const n = new Set(s);
        if (n.has(i)) n.delete(i);
        else n.add(i);
        return n;
      });
    const stage = (rank) => {
      if (!sel.length) return;
      setStaged((g) => [...g, { idx: sel, cards: selCards, ...(rank ? { rank } : {}) }]);
      setSelected(new Set());
    };
    const groupsOut = (withSelection) => [...staged.map(({ cards, rank }) => ({ cards, ...(rank ? { rank } : {}) })), ...(withSelection && selCards.length ? [{ cards: selCards }] : [])];
    const after = async (ok) => {
      if (ok) {
        setStaged([]);
        setSelected(new Set());
      }
    };
    const canDraw = myTurn && (match.can_draw || match.can_pickup || match.can_end);
    const canPlay = myTurn && match.can_play;
    const opened = match.opened?.[team];
    const minimum = hf ? match.minimum : match.minimum?.[team];
    const stagedValue = staged.reduce((s, g) => s + g.cards.length, 0);

    const center = (
      <div className="flex w-full flex-col items-center gap-2">
        <div className="text-center">
          <p className="text-[10px] font-black uppercase tracking-wider text-rose-200/80">
            Them{match.red3?.[1 - team]?.length ? ` · red 3s ×${match.red3[1 - team].length}` : ""}
            {hf && match.books ? ` · books ${match.books[1 - team].clean}c ${match.books[1 - team].dirty}d ${match.books[1 - team].wild}w` : ""}
          </p>
          <SideMelds melds={theirs} small={small} book={BOOK} label="Them" />
        </div>
        <div className="flex items-center gap-3">
          <Piles
            match={match}
            cw={cw}
            extra={{ wild: WILD }}
            discardLabel={`Pile ${match.discard_size ?? 0}${hf ? " (top 7)" : ""}`}
            onStock={myTurn && match.can_draw && !sending ? () => send({ type: "draw" }) : undefined}
          />
          {match.frozen && (
            <span className="flex items-center gap-1 rounded-full bg-sky-500/80 px-2 py-0.5 text-[10px] font-black text-white">
              <Snowflake className="size-3" /> Frozen
            </span>
          )}
        </div>
        <div className="text-center">
          <SideMelds melds={mine} small={small} book={BOOK} label="Your side" onPick={canPlay && sel.length ? (m) => stage(m.rank) : undefined} />
          <p className="mt-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200/80">
            Your side{match.red3?.[team]?.length ? ` · red 3s ×${match.red3[team].length}` : ""}
            {!opened ? ` · first meld needs ${minimum}` : ""}
            {hf && match.books ? ` · books ${match.books[team].clean}/${match.need.clean} clean, ${match.books[team].dirty}/${match.need.dirty} dirty, ${match.books[team].wild}/${match.need.wild} wild` : ""}
          </p>
        </div>
      </div>
    );

    const controls = (
      <>
        {staged.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[11px] font-bold text-white/80">Staged:</span>
            {staged.map((g, i) => (
              <span key={i} className="flex items-center gap-1 rounded-lg bg-emerald-600/40 px-1 py-0.5">
                <CardRow cards={g.cards} wild={WILD} w={20} peek={0.5} />
                {g.rank && <span className="text-[9px] font-black text-white">→ {rankName(g.rank)}</span>}
              </span>
            ))}
            <button type="button" className="text-[11px] font-bold text-amber-200 underline" onClick={() => setStaged([])}>
              Clear
            </button>
          </div>
        )}
        <HandFan cards={hand} selected={selected} wild={WILD} onToggle={(canPlay || canDraw) && !busy ? toggle : undefined} dim={(c, i) => stagedIdx.has(i)} small={small} />
        {hf && (
          <p className="text-center text-[11px] font-semibold text-white/70">
            {match.in_foot?.[me] ? "Playing from your foot" : match.foot_due?.[me] ? "Your foot comes next turn" : `Foot waiting: ${match.foot_counts?.[me] ?? 13} cards`}
          </p>
        )}
        {canDraw && (
          <Row>
            {match.can_draw && (
              <Button disabled={busy} onClick={() => send({ type: "draw" })}>
                {hf ? "Draw two" : "Draw"}
              </Button>
            )}
            <Button variant="secondary" disabled={busy || !match.discard_top} onClick={async () => after(await send({ type: "pickup", groups: [{ cards: selCards }, ...groupsOut(false)] }))}>
              Take the pile
            </Button>
            {match.can_end && (
              <Button variant="destructive" disabled={busy} onClick={() => send({ type: "end" })}>
                End the {hf ? "round" : "hand"}
              </Button>
            )}
          </Row>
        )}
        {canDraw && <p className="mt-1 text-center text-[11px] text-white/70">To take the pile, select the cards that meld with its top card ({hf ? "two of its rank" : "two of its rank, or one and a wild; none if it goes on your meld"}); stage more melds first if you still need your first-meld count.</p>}
        {canPlay && (
          <>
            <Row>
              <Button variant="secondary" disabled={busy || !sel.length} onClick={() => stage()}>
                Stage
              </Button>
              <Button disabled={busy || (!staged.length && !sel.length)} onClick={async () => after(await send({ type: "meld", groups: groupsOut(true) }))}>
                Meld{stagedValue || sel.length ? ` (${stagedValue + sel.length})` : ""}
              </Button>
              <Button variant="secondary" disabled={busy || sel.length !== 1} onClick={async () => after(await send(staged.length ? { type: "meld", groups: groupsOut(false), discard: selCards[0] } : { type: "discard", card: selCards[0] }))}>
                {staged.length ? "Meld & discard" : "Discard"}
              </Button>
            </Row>
            <p className="mt-1 text-center text-[11px] text-white/70">Select cards and Stage each meld (tap your side&apos;s meld to add to it), then Meld, or pick one card to discard. Going out: stage everything, select the last card, Meld &amp; discard.</p>
          </>
        )}
      </>
    );
    const prompt = canDraw ? (hf ? "Draw two, or take the pile" : "Draw, or take the pile") : "Meld, then discard";
    return { center, controls, prompt };
  };
}

const teamScoreRows = (m, label) =>
  (m.history ?? []).map((h) => {
    const team = (m.my_seat ?? 0) % 2;
    return { key: h.hand ?? h.round, label: `${label} ${h.hand ?? h.round}`, cells: [team, 1 - team].map((t) => ({ value: h.scores[t], note: h.out != null && h.out % 2 === t ? (h.concealed ? " C" : " ★") : "" })) };
  });
const teamTotals = (m) => {
  const team = (m.my_seat ?? 0) % 2;
  return [m.totals?.[team] ?? 0, m.totals?.[1 - team] ?? 0];
};
const describeMelding = (e, nameOf) => {
  if (e.type === "out") return [`${nameOf(e.seat)} went out${e.concealed ? " concealed!" : "!"}`, "good"];
  if (e.type === "pickup") return [`${nameOf(e.seat)} took the pile (${e.size})`];
  if (e.type === "red3") return [`${nameOf(e.seat)}: red 3!`];
  if (e.type === "foot") return [`${nameOf(e.seat)} picked up the foot`];
  if (e.type === "stock_out") return ["The stock is out: hand over"];
  return null;
};

export const canasta = {
  key: "canasta",
  api: cardGameApi("canasta"),
  title: "Canasta",
  blurb: "Partners against partners: build melds of a rank into canastas, grab the discard pile, and go out first. Four real players.",
  felt: "cg-felt-canasta",
  tableClass: "cg-table",
  teams: true,
  tall: true,
  useBoard: makeMeldBoard("canasta"),
  detailOf: (t) => `4 players, 2 v 2 · ${t.variant_name ?? ""} · winning side shares the pool · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 5000}`,
  myScore: (m) => (
    <>
      Your side <span className="font-black text-white">{teamTotals(m)[0]}</span> · them {teamTotals(m)[1]}
    </>
  ),
  scoreRows: (m) => teamScoreRows(m, "Hand"),
  totalsRow: teamTotals,
  describe: describeMelding,
  rules: (
    <>
      <p>Two decks and four jokers; partners sit opposite. Jokers (50) and 2s (20) are wild; aces 20, kings to 8s 10, 7s to 4s 5. Red 3s are laid out at once (100 each, 800 for all four; against a side that never melds). On your turn draw a card, or take the whole discard pile; meld; then discard one.</p>
      <p>A meld is 3+ cards of a rank, at least two natural, never more wild than natural, three wild at most; your side has one meld per rank. Seven cards make a canasta: 500 natural, 300 mixed. Your side&apos;s first meld each hand must count 50 (90 from 1500, 120 from 3000; 15 below 0). To take the pile, meld its top card with two of its rank from your hand, or one and a wild, or onto your meld; a wild card in the pile freezes it (two naturals only); a black 3 on top blocks it.</p>
      <p>Going out needs a canasta on your side: meld everything, or all but one and discard it (+100; +200 concealed). Until then nobody may run out of cards. Each hand scores canastas, red 3s, going out and every melded card, less the cards left in hand. First side to the target (5000, 2500 quick) wins; the winning partners share the pool.</p>
    </>
  ),
};

export const handFoot = {
  key: "handfoot",
  api: cardGameApi("handfoot"),
  title: "Hand & Foot",
  blurb: "Five decks, two hands each: play out your hand, pick up your foot, and build clean, dirty and wild books with your partner.",
  felt: "cg-felt-handfoot",
  tableClass: "cg-table-wine",
  teams: true,
  tall: true,
  useBoard: makeMeldBoard("handfoot"),
  seatNote: (m, seat) => (m.in_foot?.[seat] ? " · foot" : ""),
  detailOf: (t) => `4 players, 2 v 2 · ${t.variant_name ?? ""} · winning side shares the pool · ${t.turn_seconds}s turns`,
  rowName: "Round",
  roundLabel: (m) => `Round ${m.round ?? 1} of ${m.rounds ?? 4}`,
  myScore: (m) => (
    <>
      Your side <span className="font-black text-white">{teamTotals(m)[0]}</span> · them {teamTotals(m)[1]}
    </>
  ),
  scoreRows: (m) => teamScoreRows(m, "Round"),
  totalsRow: teamTotals,
  describe: describeMelding,
  rules: (
    <>
      <p>Five decks and ten jokers; partners sit opposite. Each player gets an 11-card hand and a 13-card foot to play once the hand is gone. Jokers (50) and 2s (20) are wild; aces 20, kings to 8s 10, 7s to 4s 5; red 3s +100 each (−100 for a side that never melds); black 3s only block the pile.</p>
      <p>Turn: draw two, or take the top seven cards of the pile by melding its top card with two naturals of its rank (a wild on top needs two of the same wild); meld; discard. Melds are 3-7 cards of a rank with at least twice as many naturals as wilds, or all wild. Seven make a closed book: clean 500, dirty 300, wild 1500. First meld minimum: 50, 90, 120, 150 by round.</p>
      <p>Meld your last hand card and you pick up your foot at once; discard it and you get it next turn. To go out your side needs 2 clean, 2 dirty and 1 wild book and both partners in their foot (+100); in the foot, keep two cards until then. Rounds score books, red 3s and melded cards, less cards left in hand and foot; after four rounds (two quick) the higher side wins.</p>
    </>
  ),
};
