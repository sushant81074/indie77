import { useState } from "react";

import { cardGameApi } from "@/api/games";
import { SuitIcon } from "@/features/games/art/suits";
import { RummyCard } from "@/features/games/board/RummyCard";
import { SUIT_NAME } from "@/features/games/board/rummy-utils";
import { HandFan } from "@/features/games/cards/CardShell";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

// The trick-taking games on the shared card table. One board for all of
// them: the trick in the middle (each card in front of whoever played it),
// the trump suit, the player's hand with the cards they may play lit; each
// game adds a panel for its own phases (bidding, passing, calling trumps).

const SUITS = ["S", "H", "D", "C"];
const Row = ({ children }) => <div className="mt-2 flex flex-wrap justify-center gap-1.5">{children}</div>;
const Hint = ({ children }) => <p className="mt-1 text-center text-[11px] font-semibold text-white/70">{children}</p>;
// On a light chip, so black suits show on dark buttons.
const Suit = ({ s, size = 16 }) =>
  s === "N" ? (
    <span className="font-black">NT</span>
  ) : (
    <span className="inline-flex items-center justify-center rounded bg-white/95 p-0.5">
      <SuitIcon suit={SUIT_NAME[s]} style={{ width: size, height: size }} />
    </span>
  );
const SuitButtons = ({ onPick, allowed = SUITS, disabled }) => (
  <Row>
    {SUITS.map((x) => (
      <Button key={x} variant="secondary" disabled={disabled || !allowed.includes(x)} onClick={() => onPick(x)}>
        <Suit s={x} size={18} /> {SUIT_NAME[x]}
      </Button>
    ))}
  </Row>
);
const POS = { bottom: "left-1/2 top-[64%]", left: "left-[28%] top-1/2", top: "left-1/2 top-[36%]", right: "left-[72%] top-1/2" };
const SPOTS = { 3: ["bottom", "left", "right"], 4: ["bottom", "left", "top", "right"] };

function Trick({ match, rel, cw }) {
  const cards = match.trick ?? [];
  const finished = !cards.length && match.last_trick && match.phase === "play" ? match.last_trick : null;
  const show = finished ? finished.cards : cards;
  const spots = SPOTS[match.players.length] ?? SPOTS[4];
  return (
    <div className="pointer-events-none absolute inset-0">
      {show.map(({ seat, card }, i) => (
        <div key={`${seat}-${card}-${i}`} className={cn("absolute -translate-x-1/2 -translate-y-1/2", POS[spots[rel(seat)]])}>
          <RummyCard card={card} w={cw} className={cn("sl-pop shadow-xl", finished && (finished.winner === seat ? "ring-2 ring-amber-300" : "opacity-60"))} />
        </div>
      ))}
    </div>
  );
}

/** The board for one trick game: `cfg.panel` draws the phases that aren't card play; `cfg.pick` how many cards a phase picks. */
const makeTrickBoard = (cfg) =>
  function useTrickBoard({ match, send, sending, small, nameOf, selected, setSelected, myTurn, rel }) {
    const hand = match.hand ?? [];
    const playable = new Set(match.playable ?? []);
    const busy = sending || !myTurn;
    const pick = cfg.pick?.(match) ?? 0;
    const sel = [...selected].sort((a, b) => a - b).map((i) => hand[i]);
    const cw = small ? 38 : 48;
    const toggle = (i) =>
      setSelected((s) => {
        const n = new Set(s);
        if (n.has(i)) n.delete(i);
        else if (n.size < pick) n.add(i);
        return n;
      });
    const info = cfg.info?.(match, nameOf);
    const center = (
      <div className="relative h-full min-h-[260px] w-full">
        <div className="absolute inset-x-0 top-0 flex flex-col items-center gap-1 text-white">
          {match.trump && (
            <span className="flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-black text-slate-900">
              Trumps <Suit s={match.trump} />
            </span>
          )}
          {info && <span className="max-w-[90%] rounded-lg bg-black/45 px-2 py-0.5 text-center text-[11px] font-bold">{info}</span>}
        </div>
        {cfg.middle?.({ match, send, busy, nameOf, small, myTurn })}
        <Trick match={match} rel={rel} cw={cw} />
      </div>
    );
    const playing = match.phase === "play" && myTurn && playable.size > 0;
    const controls = (
      <>
        <HandFan
          cards={hand}
          selected={selected}
          small={small}
          dim={(c) => match.phase === "play" && myTurn && !playable.has(c)}
          onToggle={!busy && (playing || pick) ? (i) => (playing && !pick ? send({ type: "play", card: hand[i] }) : toggle(i)) : undefined}
        />
        {myTurn && cfg.panel?.({ match, send, busy, sel, setSelected, nameOf })}
        {playing && !pick && <Hint>Tap a lit card to play it.</Hint>}
      </>
    );
    return { center, controls, prompt: cfg.prompt?.(match) ?? "Your turn: play a card" };
  };

const teamTotals = (m) => {
  const t = (m.my_seat ?? 0) % 2;
  return [m.totals?.[t] ?? 0, m.totals?.[1 - t] ?? 0];
};
const teamRows = (label) => (m) => {
  const t = (m.my_seat ?? 0) % 2;
  return (m.history ?? []).map((h, i) => ({ key: i, label: `${label} ${h.hand ?? i + 1}`, cells: [t, 1 - t].map((x) => ({ value: h.scores?.[x] ?? 0 })) }));
};
const seatRows = (label) => (m) => (m.history ?? []).map((h, i) => ({ key: i, label: `${label} ${h.hand ?? i + 1}`, cells: (h.scores ?? []).map((v) => ({ value: v })) }));
const trickDescribe = (extra) => (e, nameOf, m) => extra?.(e, nameOf, m) ?? (e.type === "trick" ? [`${nameOf(e.seat)} ${e.seat === m.my_seat ? "take" : "takes"} the trick`, e.seat === m.my_seat ? "good" : "info"] : null);
const partnership = (title, felt, table) => ({ felt, tableClass: table, teams: true, myScore: (m) => (
  <>
    Your side <span className="font-black text-white">{teamTotals(m)[0]}</span> · them {teamTotals(m)[1]}
  </>
), scoreRows: teamRows("Hand"), totalsRow: teamTotals, detailOf: (t) => `4 players, 2 v 2 · ${t.variant_name ?? ""} · winning side shares · ${t.turn_seconds}s turns`, title });

// ---- Hearts ----
export const hearts = {
  key: "hearts",
  api: cardGameApi("hearts"),
  title: "Hearts",
  blurb: "Dodge the hearts and the queen of spades, or take them all and shoot the moon. Four players, lowest score wins.",
  felt: "cg-felt-canasta",
  tableClass: "cg-table-wine",
  useBoard: makeTrickBoard({
    pick: (m) => (m.can_pass ? 3 : 0),
    info: (m) => (m.phase === "pass" ? `Passing ${m.pass}` : m.broken ? "Hearts broken" : null),
    panel: ({ match, send, busy, sel }) =>
      match.can_pass && (
        <Row>
          <Button disabled={busy || sel.length !== 3} onClick={() => send({ type: "pass", cards: sel })}>
            Pass {sel.length === 3 ? "these three" : "three cards"} {match.pass}
          </Button>
        </Row>
      ),
    prompt: (m) => (m.can_pass ? `Pick three cards to pass ${m.pass}` : "Your turn: play a card"),
  }),
  detailOf: (t) => `4 players · ${t.variant_name ?? ""} · lowest score wins · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 100}`,
  myScore: (m) => (
    <>
      Points <span className="font-black text-white">{m.totals?.[m.my_seat] ?? 0}</span> (lowest wins) · this hand {m.taken?.[m.my_seat] ?? 0}
    </>
  ),
  seatNote: (m, seat) => ` · ${m.taken?.[seat] ?? 0} pts`,
  scoreRows: seatRows("Hand"),
  totalsRow: (m) => m.totals ?? [],
  describe: trickDescribe((e, nameOf) => (e.type === "hand" && e.shot ? [`${nameOf(e.shot.seat)} shot the ${e.shot.kind}!`, "good"] : null)),
  rules: (
    <>
      <p>Four players, 13 cards each. Pass three cards (left, right, across, then keep), then the 2 of clubs leads. Follow suit if you can; the highest card of the suit led takes the trick. No hearts or queen of spades on the first trick, and no heart led until one has been played (unless you hold nothing else).</p>
      <p>Every heart you take is 1 point, the queen of spades 13. Take all 26 and you shoot the moon: everyone else gets 26 (or you lose 26 if that would cost you the lead); all 13 tricks shoot the sun (39). At 100 (50 quick) the lowest score wins; points tables settle score differences.</p>
    </>
  ),
};

// ---- Spades ----
const bidGrid = (from, to, label, onBid, busy) => (
  <div className="mt-2 grid grid-cols-7 gap-1">
    {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((b) => (
      <button key={b} type="button" disabled={busy} onClick={() => onBid(b)} className="h-9 rounded-lg border border-white/15 bg-white/5 font-display text-sm font-black text-white hover:bg-amber-400 hover:text-amber-950 disabled:opacity-40">
        {label ? label(b) : b}
      </button>
    ))}
  </div>
);
export const spades = {
  key: "spades",
  api: cardGameApi("spades"),
  blurb: "Bid your tricks with your partner, spades always trump; make the bid, mind the bags, and maybe go nil.",
  ...partnership("Spades", "cg-felt-gin", "cg-table-blue"),
  useBoard: makeTrickBoard({
    info: (m, nameOf) => (m.bids ? m.bids.map((b, i) => `${nameOf(i)} ${b == null ? "…" : b === 0 ? "nil" : b}${m.phase === "play" ? ` (${m.tricks?.[i] ?? 0})` : ""}`).join(" · ") : null),
    panel: ({ match, send, busy }) => match.can_bid && bidGrid(0, 13, (b) => (b === 0 ? "Nil" : b), (b) => send({ type: "bid", bid: b }), busy),
    prompt: (m) => (m.can_bid ? "Your bid: how many tricks?" : "Your turn: play a card"),
  }),
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 500}`,
  describe: trickDescribe(),
  rules: (
    <>
      <p>Partners sit opposite; spades are always trumps. Everyone bids 0 (nil) to 13; the partners&apos; bids make the side&apos;s contract. No spade may be led until one has been played, and none on the first trick while you have another card.</p>
      <p>Make the contract: 10 a trick bid, +1 a trick over (a bag; every 10 bags cost 100). Short: −10 a trick bid. Nil: +100 if the bidder takes no trick, −100 if they take any. First side to 500 (250 quick) wins; −200 loses.</p>
    </>
  ),
};

// ---- Euchre ----
export const euchre = {
  key: "euchre",
  api: cardGameApi("euchre"),
  blurb: "Five cards, the jacks on top, trumps called fresh every deal. Order it up, go alone, and euchre the makers.",
  ...partnership("Euchre", "cg-felt-rummy", "cg-table"),
  useBoard: makeTrickBoard({
    pick: (m) => (m.can_discard ? 1 : 0),
    info: (m, nameOf) => (m.maker != null ? `${nameOf(m.maker)} made trumps${m.alone != null ? " (alone)" : ""} · tricks ${(m.tricks ?? []).join("-")}` : null),
    middle: ({ match, small }) =>
      (match.up || match.turned_down) && (
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1">
          <RummyCard card={match.up ?? match.turned_down} w={small ? 40 : 50} className={cn(match.turned_down && "opacity-40")} />
          <span className="rounded-full bg-black/50 px-2 text-[10px] font-bold text-white">{match.turned_down ? "Turned down" : "Up-card"}</span>
        </div>
      ),
    panel: ({ match, send, busy, sel }) => {
      if (match.can_order)
        return (
          <Row>
            <Button disabled={busy} onClick={() => send({ type: "order" })}>
              Order it up
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => send({ type: "order", alone: true })}>
              Order up, alone
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
              Pass
            </Button>
          </Row>
        );
      if (match.can_name)
        return (
          <>
            <SuitButtons disabled={busy} allowed={SUITS.filter((x) => x !== match.turned_down?.[1])} onPick={(x) => send({ type: "name", suit: x })} />
            <Row>
              {SUITS.filter((x) => x !== match.turned_down?.[1]).map((x) => (
                <Button key={x} size="sm" variant="secondary" disabled={busy} onClick={() => send({ type: "name", suit: x, alone: true })}>
                  <Suit s={x} /> alone
                </Button>
              ))}
              {!match.must_name && (
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
                  Pass
                </Button>
              )}
            </Row>
          </>
        );
      if (match.can_discard)
        return (
          <Row>
            <Button disabled={busy || sel.length !== 1} onClick={() => send({ type: "discard", card: sel[0] })}>
              Discard
            </Button>
          </Row>
        );
      return null;
    },
    prompt: (m) => (m.can_order ? "Order up the up-card, or pass" : m.can_name ? "Name trumps, or pass" : m.can_discard ? "Discard a card" : "Your turn: play a card"),
  }),
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 10}`,
  describe: trickDescribe((e, nameOf) => (e.type === "trump" ? [`${nameOf(e.seat)}: ${SUIT_NAME[e.suit]}${e.alone ? ", alone" : ""}`] : e.type === "hand" ? [e.kind === "euchred" ? "Euchred!" : e.kind.includes("march") ? "March!" : "Made it", "info"] : null)),
  rules: (
    <>
      <p>24 cards (9 to ace), five each. The jack of trumps (right bower) is highest, then the other jack of the same colour (left bower, a trump this hand), then A K Q 10 9. One card is turned up: from the dealer&apos;s left each may order it up (it becomes trumps; the dealer takes it and discards) or pass; then each may name another suit, and the dealer must if it comes back to them. A maker may go alone.</p>
      <p>Makers taking 3 or 4 tricks score 1, all five 2 (4 alone); held to 2 or fewer, the defenders score 2. First side to 10 (5 quick).</p>
    </>
  ),
};

// ---- Whist ----
export const whist = {
  key: "whist",
  api: cardGameApi("whist"),
  blurb: "The classic: the dealer's last card names trumps, and every trick over six counts. First side to seven.",
  ...partnership("Whist", "cg-felt-gin", "cg-table"),
  useBoard: makeTrickBoard({
    info: (m) => `Tricks: your side ${(m.tricks?.[(m.my_seat ?? 0) % 2] ?? 0) + (m.tricks?.[((m.my_seat ?? 0) % 2) + 2] ?? 0)} · them ${(m.tricks?.[1 - ((m.my_seat ?? 0) % 2)] ?? 0) + (m.tricks?.[3 - ((m.my_seat ?? 0) % 2)] ?? 0)}`,
    middle: ({ match, small }) =>
      match.up && (
        <div className="absolute left-2 top-2 flex flex-col items-center gap-1">
          <RummyCard card={match.up} w={small ? 30 : 36} />
          <span className="text-[9px] font-bold text-white/80">Trump card</span>
        </div>
      ),
  }),
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 7}`,
  describe: trickDescribe(),
  rules: (
    <>
      <p>Partners sit opposite, 13 cards each. The dealer&apos;s last card is turned up: its suit is trumps. Follow suit if you can, else play anything; trumps can be led at any time. The highest trump, else the highest card of the suit led, wins.</p>
      <p>Each trick a side takes over six scores 1. First side to 7 (5 quick) wins.</p>
    </>
  ),
};

// ---- Sergeant Major ----
export const sergeantMajor = {
  key: "sergeantmajor",
  api: cardGameApi("sergeantmajor"),
  title: "Sergeant Major",
  blurb: "Three players, 8-5-3 trick targets, and a swap of cards after every hand. First to take twelve tricks wins.",
  felt: "cg-felt-handfoot",
  tableClass: "cg-table-wine",
  useBoard: makeTrickBoard({
    pick: (m) => (m.can_give ? 1 : m.can_discard ? 4 : 0),
    info: (m, nameOf) => (m.targets ? m.targets.map((t, i) => `${nameOf(i)} ${m.tricks?.[i] ?? 0}/${t}`).join(" · ") : null),
    panel: ({ match, send, busy, sel }) => {
      if (match.can_give)
        return (
          <Row>
            <Button disabled={busy || sel.length !== 1} onClick={() => send({ type: "give", card: sel[0] })}>
              Give this card (you get their highest of its suit)
            </Button>
          </Row>
        );
      if (match.can_trump) return <SuitButtons disabled={busy} onPick={(x) => send({ type: "trump", suit: x })} />;
      if (match.can_discard)
        return (
          <Row>
            <Button disabled={busy || sel.length !== 4} onClick={() => send({ type: "discard", cards: sel })}>
              Discard four and take the kitty
            </Button>
          </Row>
        );
      return null;
    },
    prompt: (m) => (m.can_give ? "Give a card to the player under their target" : m.can_trump ? "Name trumps" : m.can_discard ? "Discard four cards" : "Your turn: play a card"),
  }),
  detailOf: (t) => `3 players · first to 12 tricks in a hand · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1}`,
  myScore: (m) => (
    <>
      Tricks <span className="font-black text-white">{m.tricks?.[m.my_seat] ?? 0}</span> / target {m.targets?.[m.my_seat] ?? "—"}
    </>
  ),
  scoreRows: seatRows("Hand"),
  totalsRow: (m) => (m.totals ?? []).map((t) => (t >= 900 ? "won" : t)),
  describe: trickDescribe((e, nameOf) => (e.type === "game" ? [`${nameOf(e.winner)} took twelve!`, "good"] : null)),
  rules: (
    <>
      <p>Three players, 16 cards each and a 4-card kitty. Targets: the dealer 8 tricks, their left 5, their right 3. The dealer names trumps, discards four and takes the kitty; the player on their left leads. Follow suit if you can.</p>
      <p>From the second hand, whoever beat their target swaps with whoever fell short: a card for each trick short (or over), and for every card given the other must hand back their highest card of that suit. The first to take 12 tricks in a hand wins; at time up, the best running total over target wins.</p>
    </>
  ),
};

// ---- Pinochle (single and double deck) ----
const pinPanel = ({ match, send, busy, sel }) => {
  if (match.can_bid) {
    const ladder = (match.ladder ?? []).filter((b) => b >= (match.min_bid ?? 0)).slice(0, 7);
    return (
      <Row>
        {ladder.map((b) => (
          <Button key={b} size="sm" disabled={busy} onClick={() => send({ type: "bid", bid: b })}>
            {b}
          </Button>
        ))}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
          Pass
        </Button>
      </Row>
    );
  }
  if (match.can_trump) return <SuitButtons disabled={busy} allowed={match.trump_options ?? SUITS} onPick={(x) => send({ type: "trump", suit: x })} />;
  if (match.can_pass_cards)
    return (
      <Row>
        <Button disabled={busy || sel.length !== 4} onClick={() => send({ type: "pass_cards", cards: sel })}>
          {match.phase === "pass_partner" ? "Pass four to the bidder" : "Pass four back"}
        </Button>
      </Row>
    );
  return null;
};
const pinInfo = (m, nameOf) =>
  m.phase === "bid"
    ? `Bid: ${m.bid != null ? `${m.bid} (${nameOf(m.bidder)})` : "none yet"}`
    : m.bidder != null
      ? `${nameOf(m.bidder)} bid ${m.bid}${m.meld ? ` · meld: your side ${m.meld.counts[(m.my_seat ?? 0) % 2]}, them ${m.meld.counts[1 - ((m.my_seat ?? 0) % 2)]}` : ""}`
      : null;
const pinMiddle = ({ match }) =>
  match.my_meld?.points > 0 && match.phase === "bid" ? <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-lg bg-black/45 px-2 text-[10px] font-bold text-white">Your meld without trumps: {match.my_meld.parts.map((p) => p.name).join(", ")} ({match.my_meld.points})</span> : null;
const pinPrompt = (m) => (m.can_bid ? "Bid or pass" : m.can_trump ? "Name trumps" : m.can_pass_cards ? "Pick four cards to pass" : "Your turn: play a card");
export const pinochle = {
  key: "pinochle",
  api: cardGameApi("pinochle"),
  blurb: "Bid, name trumps, swap four with your partner, meld, then take the aces, tens and kings. First side to 150.",
  ...partnership("Pinochle", "cg-felt-rummy", "cg-table"),
  useBoard: makeTrickBoard({ pick: (m) => (m.can_pass_cards ? 4 : 0), info: pinInfo, middle: pinMiddle, panel: pinPanel, prompt: pinPrompt }),
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 150}`,
  describe: trickDescribe(),
  rules: (
    <>
      <p>48 cards (two each of A 10 K Q J 9), 12 each, partners opposite. Bid from 25 upwards (a pass is final; if all pass the dealer takes 25). The bidder names trumps, the partner passes them four cards and gets four back, then everyone&apos;s meld is counted: runs, marriages, pinochles (jack of diamonds + queen of spades), arounds, the 9 of trumps.</p>
      <p>Play: follow suit and beat the highest card if you can; void, trump (over a trump if you can). Aces, tens and kings taken are 1 each, the last trick 1 (25 in all). The bidders need meld + tricks to reach the bid, else they lose it; the other side needs a counter to keep its meld. First to 150 (100 quick); bidder out.</p>
    </>
  ),
};
export const ddPinochle = {
  key: "ddpinochle",
  api: cardGameApi("ddpinochle"),
  blurb: "Eighty cards, twenty each: bid on your marriages, meld big, and win the counters. First side to 500.",
  ...partnership("Double Deck Pinochle", "cg-felt-canasta", "cg-table-wine"),
  useBoard: makeTrickBoard({ info: pinInfo, middle: pinMiddle, panel: pinPanel, prompt: pinPrompt }),
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 500}`,
  describe: trickDescribe(),
  rules: (
    <>
      <p>80 cards (four each of A 10 K Q J), 20 each, partners opposite. Bid from 50 (by 1 to 60, then by 5 to 250); a pass is final. Trumps must be a suit you hold a marriage in (none at all: the bid is lost). Meld as in pinochle with bigger tables for doubles, triples and quads; a side with under 20 meld scores none (the bidders lose the bid).</p>
      <p>Play: follow suit and beat the highest card if you can; void, trump (overtrump if you can). Counters (A, 10, K) 1 each, last trick 2 (50 in all); a side taking under 20 scores nothing that hand. First to 500 (250 quick), bidder out; −1000 loses.</p>
    </>
  ),
};

// ---- Bridge ----
const DENOMS = ["C", "D", "H", "S", "N"];
function BridgeBox({ match, send, busy }) {
  const [level, setLevel] = useState(null);
  const min = match.min_bid ?? 0;
  const rank = (l, d) => (l - 1) * 5 + DENOMS.indexOf(d);
  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex flex-wrap justify-center gap-1">
        {[1, 2, 3, 4, 5, 6, 7].map((l) => (
          <button key={l} type="button" disabled={busy || rank(l, "N") < min} onClick={() => setLevel(l)} className={cn("size-9 rounded-lg border font-black", level === l ? "border-amber-300 bg-amber-300 text-amber-950" : "border-white/15 bg-white/5 text-white", "disabled:opacity-30")}>
            {l}
          </button>
        ))}
      </div>
      {level && (
        <div className="flex flex-wrap justify-center gap-1">
          {DENOMS.map((d) => (
            <Button key={d} size="sm" variant="secondary" disabled={busy || rank(level, d) < min} onClick={() => send({ type: "bid", level, denom: d }).then(() => setLevel(null))}>
              {level}
              <Suit s={d} />
            </Button>
          ))}
        </div>
      )}
      <div className="flex justify-center gap-1.5">
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
          Pass
        </Button>
        <Button size="sm" variant="destructive" disabled={busy || !match.can_double} onClick={() => send({ type: "double" })}>
          Double
        </Button>
        <Button size="sm" variant="destructive" disabled={busy || !match.can_redouble} onClick={() => send({ type: "redouble" })}>
          Redouble
        </Button>
      </div>
    </div>
  );
}
const callText = (c) => (c.type === "bid" ? `${c.level}${c.denom === "N" ? "NT" : { C: "♣", D: "♦", H: "♥", S: "♠" }[c.denom]}` : c.type === "pass" ? "pass" : c.type === "double" ? "X" : "XX");
export const bridge = {
  key: "bridge",
  api: cardGameApi("bridge"),
  blurb: "Rubber bridge with real partners: bid the contract, play the dummy, make the game. Two games take the rubber.",
  ...partnership("Bridge", "cg-felt-gin", "cg-table-blue"),
  useBoard: makeTrickBoard({
    info: (m, nameOf) =>
      m.phase === "auction"
        ? `Auction: ${(m.calls ?? []).map((c) => `${nameOf(c.seat)} ${callText(c)}`).join(", ") || "dealer to bid"}`
        : m.contract
          ? `${m.contract.level}${m.contract.denom === "N" ? "NT" : { C: "♣", D: "♦", H: "♥", S: "♠" }[m.contract.denom]}${m.contract.dbl ? ` ${m.contract.dbl.toUpperCase()}` : ""} by ${nameOf(m.declarer)} · tricks ${(m.tricks?.[m.declarer] ?? 0) + (m.tricks?.[(m.declarer + 2) % 4] ?? 0)}/${m.contract.level + 6}`
          : null,
    middle: ({ match, send, busy, nameOf, small }) =>
      match.dummy_hand && (
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-[10px] font-bold text-white/80">Dummy: {nameOf(match.dummy)}</span>
          <div className="flex">
            {match.dummy_hand.map((c, i) => {
              const ok = match.playing_dummy && (match.playable ?? []).includes(c);
              return <RummyCard key={`${c}-${i}`} card={c} w={small ? 26 : 32} dim={match.playing_dummy && !ok} onClick={ok && !busy ? () => send({ type: "play", card: c }) : undefined} className={cn(ok && "ring-2 ring-amber-300")} style={i ? { marginLeft: small ? -10 : -12 } : undefined} />;
            })}
          </div>
        </div>
      ),
    panel: ({ match, send, busy }) => (match.can_call ? <BridgeBox match={match} send={send} busy={busy} /> : match.playing_dummy ? <Hint>Play from the dummy: tap a lit card in it.</Hint> : null),
    prompt: (m) => (m.can_call ? "Your call" : m.playing_dummy ? "Play from the dummy" : "Your turn: play a card"),
  }),
  roundLabel: (m) => `Deal ${m.hand_no ?? 1} · games ${(m.games ?? [0, 0]).join("-")}`,
  scoreRows: teamRows("Deal"),
  describe: trickDescribe((e, nameOf) => (e.type === "contract" ? [`Contract: ${e.contract.level}${e.contract.denom === "N" ? "NT" : e.contract.denom} by ${nameOf(e.declarer)}`] : e.type === "passed_out" ? ["Passed out: new deal"] : e.type === "hand" ? [e.made ? "Contract made" : `Down ${e.need - e.taken}`, e.made ? "good" : "bad"] : null)),
  rules: (
    <>
      <p>Partners sit opposite. The auction runs from the dealer: bid a level (1-7, tricks over six) and a denomination (clubs, diamonds, hearts, spades, no trumps), each bid higher than the last; double an opponent&apos;s bid, redouble your side&apos;s doubled one; three passes end it. The first of the winning side to name the denomination declares; the next player leads, then the dummy goes face up and the declarer plays it.</p>
      <p>Rubber scoring: trick points below the line (20 minors, 30 majors, 40 + 30 no trumps; doubled x2, redoubled x4), 100 makes a game; overtricks, the insult, slams, honours and undertricks above the line; a side with a game is vulnerable. Two games win the rubber (+700 at 2-0, +500 at 2-1); the higher total wins.</p>
    </>
  ),
};

// ---- Sheepshead ----
export const sheepshead = {
  key: "sheepshead",
  api: cardGameApi("sheepshead"),
  title: "Sheepshead",
  blurb: "Queens and jacks on top, a picker against the table and a secret partner called by an ace. 61 points wins the hand.",
  felt: "cg-felt-rummy",
  tableClass: "cg-table",
  useBoard: makeTrickBoard({
    pick: (m) => (m.can_bury ? 4 : 0),
    info: (m, nameOf) => (m.picker != null ? `${nameOf(m.picker)} picked${m.alone ? " (alone)" : ""}${m.called ? ` · called ${m.called[0] === "A" ? "ace" : "10"} of ${SUIT_NAME[m.called[1]]}` : ""}${m.partner != null ? ` · partner ${nameOf(m.partner)}` : ""}${m.i_am_partner ? " · you're the partner" : ""}` : null),
    panel: ({ match, send, busy, sel }) => {
      if (match.can_pick)
        return (
          <Row>
            <Button disabled={busy} onClick={() => send({ type: "pick" })}>
              Pick the blind
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => send({ type: "alone" })}>
              Pick, alone
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
              Pass
            </Button>
          </Row>
        );
      if (match.can_bury)
        return (
          <Row>
            <Button disabled={busy || sel.length !== 4} onClick={() => send({ type: "bury", cards: sel })}>
              Bury these four
            </Button>
          </Row>
        );
      if (match.can_call)
        return (
          <Row>
            {(match.call_options ?? []).map((c) => (
              <Button key={c} variant="secondary" disabled={busy} onClick={() => send({ type: "call", card: c })}>
                Call the {c[0] === "A" ? "ace" : "10"} of {SUIT_NAME[c[1]]}
              </Button>
            ))}
          </Row>
        );
      return null;
    },
    prompt: (m) => (m.can_pick ? "Pick the blind, or pass" : m.can_bury ? "Bury four cards" : m.can_call ? "Call your partner" : "Your turn: play a card"),
  }),
  detailOf: (t) => `4 players · ${t.variant_name ?? ""} · highest total wins · ${t.turn_seconds}s turns`,
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} of ${m.hands_total ?? 4}`,
  myScore: (m) => (
    <>
      Score <span className="font-black text-white">{m.totals?.[m.my_seat] ?? 0}</span> · points this hand {m.points_taken?.[m.my_seat] ?? 0}
    </>
  ),
  scoreRows: seatRows("Hand"),
  totalsRow: (m) => m.totals ?? [],
  describe: trickDescribe((e, nameOf) => (e.type === "pick" ? [`${nameOf(e.seat)} picks${e.alone ? ", alone" : ""}`] : e.type === "thrown_in" ? ["Nobody picked: thrown in"] : null)),
  rules: (
    <>
      <p>32 cards (7 to ace), seven each and four in the blind. Trumps, high to low: the four queens, the four jacks, then the diamonds; the other suits rank A 10 K 9 8 7. Aces 11, tens 10, kings 4, queens 3, jacks 2 (120 in all). From the dealer&apos;s left each may pick (take the blind and bury four), go alone, or pass.</p>
      <p>The picker calls a fail ace (one they don&apos;t hold, with a card of its suit): its holder is the secret partner. The makers need 61. Win: each defender pays each maker 1 (2 if held under 30, 3 with no trick); lose: each maker pays each defender 2 (4, 6). Four hands (two quick); the highest total wins.</p>
    </>
  ),
};

// ---- Twenty-Nine ----
export const twentyNine = {
  key: "twentynine",
  api: cardGameApi("twentynine"),
  blurb: "Jacks and nines rule, trumps stay secret until someone can't follow. Bid your side's points out of 29.",
  ...partnership("Twenty-Nine", "cg-felt-canasta", "cg-table"),
  useBoard: makeTrickBoard({
    info: (m, nameOf) => (m.bidder != null ? `${nameOf(m.bidder)} bid ${m.bid}${m.target_bid && m.target_bid !== m.bid ? ` (now ${m.target_bid})` : ""} · points ${(m.points_taken ?? [0, 0])[(m.my_seat ?? 0) % 2]}-${(m.points_taken ?? [0, 0])[1 - ((m.my_seat ?? 0) % 2)]}${m.my_trump && !m.revealed ? ` · your trumps: ${SUIT_NAME[m.my_trump]}` : ""}` : m.phase === "bid" ? `Bid: ${m.bid ?? "none yet"}` : null),
    panel: ({ match, send, busy }) => {
      if (match.can_bid)
        return (
          <>
            {bidGrid(match.min_bid ?? 15, 28, null, (b) => send({ type: "bid", bid: b }), busy)}
            <Row>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => send({ type: "pass" })}>
                Pass
              </Button>
            </Row>
          </>
        );
      if (match.can_trump) return <SuitButtons disabled={busy} onPick={(x) => send({ type: "trump", suit: x })} />;
      return null;
    },
    prompt: (m) => (m.can_bid ? "Bid or pass" : m.can_trump ? "Choose trumps (only you will know)" : "Your turn: play a card"),
  }),
  roundLabel: (m) => `Hand ${m.hand_no ?? 1} · to ${m.target ?? 6}`,
  describe: trickDescribe((e, nameOf) => (e.type === "reveal" ? [`Trumps revealed: ${SUIT_NAME[e.suit]}`] : e.type === "pair" ? [`${nameOf(e.seat)}: royal pair! Target ${e.target}`] : null)),
  rules: (
    <>
      <p>32 cards (7 to ace); rank J 9 A 10 K Q 8 7. Points: jack 3, nine 2, ace and ten 1, the last trick 1 (29 in all). Four cards each, then bids 15 to 28 from the dealer&apos;s left (a pass is final; the dealer takes 15 if everyone else passes). The bidder chooses trumps in secret; four more cards each.</p>
      <p>Follow suit if you can. The first player who can&apos;t has trumps revealed, and from then on trumps win. The side holding the trump king and queen in one hand announces the royal pair when it wins a trick: the bid drops by 4 for the bidders, or rises by 4 if the defenders hold it. Make the bid: +1; short: −1. First side to 6 (4 quick); −6 loses.</p>
    </>
  ),
};
