import { cardGameApi } from "@/api/games";
import { CardRow, RummyCard } from "@/features/games/board/RummyCard";
import { Piles } from "@/features/games/cards/CardShell";
import { HandFan } from "@/features/games/cards/CardShell";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// Straight Rummy and Gin Rummy on the shared card table.

const toggleIn = (setSelected, i, multi = true) =>
  setSelected((s) => {
    const n = new Set(multi ? s : []);
    if (s.has(i)) n.delete(i);
    else n.add(i);
    return n;
  });

const Hint = ({ children }) => <p className="mt-1 text-center text-[11px] font-semibold text-white/70">{children}</p>;
const Row = ({ children }) => <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>;

// ---- Straight Rummy ----
function useStraightBoard({ match, send, sending, small, nameOf, selected, setSelected, myTurn }) {
  const hand = match.hand ?? [];
  const sel = [...selected].sort((a, b) => a - b).map((i) => hand[i]);
  const canDraw = myTurn && match.can_draw && !sending;
  const canPlay = myTurn && match.can_play && !sending;
  const cw = small ? 40 : 50;
  const last = match.history?.at(-1);
  const center = (
    <div className="flex w-full flex-col items-center gap-3">
      <Piles match={match} cw={cw} onStock={canDraw ? () => send({ type: "draw", from: "stock" }) : undefined} onDiscard={canDraw && match.discard_top ? () => send({ type: "draw", from: "discard" }) : undefined} />
      {match.melds?.length > 0 && (
        <div className="flex max-w-full flex-wrap justify-center gap-1.5">
          {match.melds.map((m, i) => (
            <button
              key={i}
              type="button"
              disabled={!(canPlay && sel.length)}
              onClick={() => send({ type: "layoff", meld: i, cards: sel })}
              className={cn("cg-meld flex flex-col items-center gap-0.5 p-1", canPlay && sel.length > 0 && "cg-meld-target")}
              title={canPlay && sel.length ? "Lay the selected cards off here" : `${nameOf(m.owner)}'s meld`}
            >
              <CardRow cards={m.cards} w={small ? 22 : 28} peek={0.55} />
              <span className="text-[9px] font-bold text-white/70">{nameOf(m.owner)}</span>
            </button>
          ))}
        </div>
      )}
      {(match.phase === "between" || match.phase === "done") && last && (
        <p className="rounded-xl bg-black/50 px-3 py-1.5 text-center text-sm font-bold text-white">
          {last.winner == null ? "The stock ran out twice: nobody scores." : `${nameOf(last.winner)} went out${last.rummy ? " with rummy (double)" : ""}: +${last.scores[last.winner]}`}
        </p>
      )}
    </div>
  );
  const controls = (
    <>
      <HandFan cards={hand} selected={selected} onToggle={canPlay ? (i) => toggleIn(setSelected, i) : undefined} small={small} />
      {canDraw && (
        <Row>
          <Button onClick={() => send({ type: "draw", from: "stock" })}>Draw from the stock</Button>
          {match.discard_top && (
            <Button variant="secondary" onClick={() => send({ type: "draw", from: "discard" })}>
              Take the discard
            </Button>
          )}
        </Row>
      )}
      {canPlay && (
        <>
          <Row>
            <Button disabled={sel.length < 3} onClick={() => send({ type: "meld", cards: sel })}>
              Meld {sel.length >= 3 ? `(${sel.length})` : ""}
            </Button>
            <Button variant="secondary" disabled={sel.length !== 1} onClick={() => send({ type: "discard", card: sel[0] })}>
              Discard
            </Button>
          </Row>
          <Hint>Select cards: meld 3+, tap a meld on the table to lay them off, or discard one to end your turn.</Hint>
        </>
      )}
    </>
  );
  return { center, controls, prompt: match.can_draw ? "Your turn: draw a card" : "Meld or lay off, then discard" };
}

export const straightRummy = {
  key: "straightrummy",
  api: cardGameApi("straightrummy"),
  title: "Straight Rummy",
  blurb: "Draw, meld sets and runs, lay off on anyone's melds and go out first. Only the player who goes out scores. Real players, 2 to 4 a table.",
  felt: "cg-felt-rummy",
  useBoard: useStraightBoard,
  detailOf: (t) => `${t.seats} players · ${t.variant_name ?? ""} · ${t.money === "points" ? "settle score differences" : "best score wins"} · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 200}`,
  myScore: (m) => (
    <>
      Score <span className="font-black text-white">{m.totals?.[m.my_seat] ?? 0}</span> / {m.target}
    </>
  ),
  scoreRows: (m) => (m.history ?? []).map((h) => ({ key: h.hand, label: h.hand, cells: h.scores.map((v) => ({ value: v, text: v ? `+${v}` : "–", note: v && h.rummy ? "R" : "" })) })),
  totalsRow: (m) => m.totals ?? [],
  describe: (e, nameOf) => {
    if (e.type === "out") return [`${nameOf(e.seat)} went out${e.rummy ? ": rummy!" : ""}`, "good"];
    if (e.type === "stock_out") return ["Stock ran out again: no score"];
    if (e.type === "turned") return ["Discard pile turned over"];
    return null;
  },
  rules: (
    <>
      <p>One deck, 2 to 4 players: 10 cards each with two, 7 with three or four. On your turn draw from the stock or take the top discard, lay down melds (3-4 of a kind, or 3+ in a row in one suit; the ace is low, A-2-3, or high, Q-K-A, never K-A-2), lay off cards on any meld on the table, then discard one.</p>
      <p>A card taken from the discard pile can&apos;t be discarded that turn, nor left as your only card. Go out by getting rid of every card: you score all the cards left in the others&apos; hands (ace 1, number cards their number, court cards 10). Go out in one turn with nothing melded before and it&apos;s rummy: double.</p>
      <p>When the stock runs out the discard pile is turned over once; the second time the hand ends and nobody scores. The game ends after the hand that takes someone to the target (200, or 100 on quick tables): best score wins, ties share. Points tables: each pair of players settles their score difference, averaged.</p>
    </>
  ),
};

// ---- Gin Rummy ----
function useGinBoard({ match, send, sending, small, nameOf, selected, setSelected, myTurn }) {
  const hand = match.hand ?? [];
  // Melds first, then deadwood (as the server arranges them).
  const melds = match.melds ?? [];
  const inMelds = new Set(melds.flat());
  const ordered = [...melds.flat(), ...hand.filter((c) => !inMelds.has(c))];
  const groups = ordered.map((c) => (inMelds.has(c) ? "meld" : "dead"));
  const sel = [...selected].map((i) => ordered[i]);
  const card = sel.length === 1 ? sel[0] : null;
  const busy = sending || !myTurn;
  const cw = small ? 40 : 50;
  const opp = 1 - (match.my_seat ?? 0);
  const result = match.result;
  const showdown = result?.shown ? (
    <div className="grid w-full gap-2 sm:grid-cols-2">
      {[match.my_seat, opp].map((seat) => {
        const s = result.shown[seat];
        if (!s) return null;
        return (
          <div key={seat} className="cg-meld p-2 text-white">
            <p className="mb-1 text-xs font-bold">
              {nameOf(seat)} {seat === result.knocker ? `(${result.kind === "gin" ? "gin" : "knocked"})` : ""} · deadwood {s.points}
            </p>
            <div className="flex flex-wrap gap-1">
              {s.melds.map((m, i) => (
                <CardRow key={i} cards={m} w={small ? 20 : 24} peek={0.5} className="rounded bg-emerald-500/20 p-0.5" />
              ))}
              {s.layoffs?.map((l, i) => (
                <CardRow key={`l${i}`} cards={l.cards} w={small ? 20 : 24} peek={0.5} className="rounded bg-sky-500/30 p-0.5" />
              ))}
              {s.deadwood.length > 0 && <CardRow cards={s.deadwood} w={small ? 20 : 24} peek={0.5} className="rounded bg-rose-500/25 p-0.5" />}
            </div>
          </div>
        );
      })}
    </div>
  ) : null;
  const center = (
    <div className="flex w-full flex-col items-center gap-3">
      {!result && (
        <div className="flex">
          {Array.from({ length: match.counts?.[opp] ?? 0 }, (_, i) => (
            <RummyCard key={i} w={small ? 18 : 22} style={i ? { marginLeft: -12 } : undefined} />
          ))}
        </div>
      )}
      <Piles
        match={match}
        cw={cw}
        discardLabel={match.phase === "upcard" ? "Up-card" : undefined}
        onStock={myTurn && match.can_draw && !sending ? () => send({ type: "draw", from: "stock" }) : undefined}
        onDiscard={myTurn && (match.can_upcard || (match.can_draw && !match.stock_only)) && !sending ? () => send({ type: "draw", from: "discard" }) : undefined}
      />
      {result && (
        <p className="rounded-xl bg-black/50 px-3 py-1.5 text-center text-sm font-bold text-white">
          {result.kind === "draw" ? "Dead hand: too few cards left, nobody scores." : `${result.kind === "gin" ? "Gin! " : result.kind === "undercut" ? "Undercut! " : ""}${nameOf(result.scorer)} ${result.scorer === match.my_seat ? "score" : "scores"} ${result.won}`}
        </p>
      )}
      {showdown}
    </div>
  );
  const controls = (
    <>
      <HandFan cards={ordered} groups={groups} selected={selected} onToggle={match.can_discard && !busy ? (i) => toggleIn(setSelected, i, false) : undefined} small={small} />
      <p className="text-center text-[11px] font-semibold text-white/70">
        Deadwood <span className="font-black text-white">{match.deadwood ?? "—"}</span> · melds ringed green
      </p>
      {myTurn && match.can_upcard && (
        <Row>
          <Button disabled={busy} onClick={() => send({ type: "draw", from: "discard" })}>
            Take the up-card
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
            Pass
          </Button>
        </Row>
      )}
      {myTurn && match.can_draw && (
        <Row>
          <Button disabled={busy} onClick={() => send({ type: "draw", from: "stock" })}>
            Draw from the stock
          </Button>
          {!match.stock_only && (
            <Button variant="secondary" disabled={busy} onClick={() => send({ type: "draw", from: "discard" })}>
              Take the discard
            </Button>
          )}
        </Row>
      )}
      {myTurn && match.can_discard && (
        <>
          <Row>
            <Button variant="secondary" disabled={busy || !card} onClick={() => send({ type: "discard", card })}>
              Discard
            </Button>
            <Button disabled={busy || !card || !(match.knock_with ?? []).includes(card)} onClick={() => send({ type: "discard", card, knock: true })}>
              Knock
            </Button>
          </Row>
          <Hint>{(match.knock_with ?? []).length ? `You can knock by discarding: ${match.knock_with.join(", ")}` : "Pick a card to discard."}</Hint>
        </>
      )}
    </>
  );
  const prompt = match.can_upcard ? "Take the up-card or pass" : match.can_draw ? "Your turn: draw a card" : "Discard (or knock)";
  return { center, controls, prompt };
}

const GIN_KIND = { knock: "K", gin: "G", undercut: "U", draw: "–" };
export const ginRummy = {
  key: "ginrummy",
  api: cardGameApi("ginrummy"),
  title: "Gin Rummy",
  blurb: "Head to head: shape ten cards into sets and runs, knock with 10 or less deadwood, or go gin. Watch for the undercut.",
  felt: "cg-felt-gin",
  tableClass: "cg-table-blue",
  useBoard: useGinBoard,
  detailOf: (t) => `2 players · ${t.variant_name ?? ""} · ${t.money === "points" ? "loser pays the difference" : "winner takes the pool"} · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 100}`,
  myScore: (m) => (
    <>
      Points <span className="font-black text-white">{m.points?.[m.my_seat] ?? 0}</span> / {m.target} · hands {m.won?.[m.my_seat] ?? 0}
    </>
  ),
  scoreRows: (m) => (m.history ?? []).map((h) => ({ key: h.hand, label: `${h.hand} ${GIN_KIND[h.kind] ?? ""}`, cells: [0, 1].map((seat) => ({ value: h.scorer === seat ? h.won : 0, text: h.scorer === seat ? `+${h.won}` : "–" })) })),
  totalsRow: (m) => (m.final ? m.final.map((f, i) => `${f} (${m.points[i]}+${m.bonus.game[i]}+${m.bonus.line[i]})`) : m.points ?? []),
  describe: (e, nameOf) => {
    if (e.type === "knock") return [e.kind === "gin" ? `${nameOf(e.seat)} went gin!` : e.kind === "undercut" ? `Undercut! ${nameOf(e.scorer)} +${e.won}` : `${nameOf(e.seat)} knocked: +${e.won}`, e.kind === "undercut" ? "bad" : "good"];
    if (e.type === "dead_hand") return ["Dead hand: nobody scores"];
    if (e.type === "pass") return [`${nameOf(e.seat)} passed`];
    return null;
  },
  rules: (
    <>
      <p>Two players, ten cards each, aces low (A-2-3 is a run, Q-K-A is not). The non-dealer may take the face-up card or pass, then the dealer; if both pass the non-dealer draws from the stock. After that: draw from the stock or take the top discard, then discard. A card just taken from the discard pile can&apos;t go straight back.</p>
      <p>Deadwood is every card outside your best sets and runs (ace 1, court cards 10). Discard with 10 or less and you may knock: your opponent lays off cards on your melds, then the lower deadwood wins the difference. Knock without being lower and you&apos;re undercut: they score the difference + 10. Gin (no deadwood) scores their deadwood + 20, no lay-offs.</p>
      <p>A discard that leaves two cards in the stock without a knock is a dead hand. The loser of a hand deals the next. First to the target (100, 50 on quick tables) ends it: +100 game bonus (+200 if the other won no hand) and +20 per hand won; the higher final score wins.</p>
    </>
  ),
};
