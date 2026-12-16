import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";

import { boardAdminApi } from "@/api/admin";
import { pokerMove } from "@/features/board/poker-log";
import { useConfirm } from "@/app/confirm";
import { GameSwitchBar } from "@/features/switches/game-switch";
import { formatDateTime } from "@/lib/format";
import { notifySuccess } from "@/lib/notify";
import { cn, formatINR } from "@/lib/utils";
import { PlayerCell } from "@/shared/cells";
import { DataTable } from "@/shared/data-table";
import { Field, PageHeader, Panel, StatCard } from "@/shared/page";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Switch } from "@/ui/switch";

const COLORS = { red: "#ef4444", green: "#22c55e", yellow: "#facc15", blue: "#3b82f6", purple: "#a855f7", orange: "#f97316" };
const STATUS = { waiting: ["Waiting", "outline"], playing: ["Playing", "success"], finished: ["Finished", "secondary"], cancelled: ["Called off", "destructive"] };
const REASON = { time: "Time up", last_player: "Others left / out", not_filled: "Didn't fill", switched_off: "Game switched off", admin: "Called off by admin", empty: "Everyone left" };
const reasonOf = (g, reason) => (reason === "finished" ? g.won : REASON[reason] ?? reason);
const FILTERS = [
  ["live", "Live"],
  ["finished", "Finished"],
  ["cancelled", "Called off"],
  ["all", "All"],
];
const BLANK = { name: "", entry: 50, seats: 2, fee_pct: 10, prizes: "100", max_missed: 3, wait_seconds: 60, sort: 50, enabled: true };

const homeOf = (p) => (p.tokens ?? []).filter((t) => t >= 57).length;
const SUIT = { S: "♠", H: "♥", D: "♦", C: "♣" };
/** A rummy card as people write it: 10♥, Q♠, Joker. */
const cardText = (c) => (!c ? "?" : c === "JK" ? "Joker" : `${c[0] === "T" ? "10" : c[0]}${SUIT[c[1]] ?? ""}`);
/** A rummy player holds 80 points' worth at the table's point value. */
const HOLD_POINTS = 80;
/** A move in one of the card games on the shared card engine (Gin Rummy, Canasta, …), from its events. */
const cardsText = (cards) => (cards ?? []).map(cardText).join(" ");
const cardMove = (e, m) => {
  const name = (seat) => m.players[seat]?.name ?? `seat ${seat + 1}`;
  const parts = (e.events ?? []).map((x) => {
    switch (x.type) {
      case "deal":
        return `${x.round ? `round ${x.round}` : `hand ${x.hand}`} dealt by ${name(x.dealer)}`;
      case "draw":
        return x.from === "discard" ? `took ${cardText(x.card)} from the discard pile` : `drew ${x.count ? `${x.count} cards` : "from the stock"}`;
      case "pickup":
        return `took the pile (${x.size} cards, top ${cardText(x.top)})`;
      case "pass":
        return "passed the up-card";
      case "meld":
        return `melded ${x.cards ? cardsText(x.cards) : (x.groups ?? []).map(cardsText).join(" | ")}`;
      case "layoff":
        return `laid off ${cardsText(x.cards)}`;
      case "discard":
        return `discarded ${cardText(x.card)}${x.knock ? " and knocked" : ""}`;
      case "knock":
        return `${x.kind}: ${name(x.scorer)} +${x.won}`;
      case "dead_hand":
        return "dead hand (stock down to two)";
      case "red3":
        return "red 3 laid out";
      case "foot":
        return "picked up the foot";
      case "out":
        return `went out${x.rummy ? " (rummy)" : x.concealed ? " (concealed)" : ""}`;
      case "turned":
        return "discard pile turned over";
      case "stock_out":
        return "stock ran out";
      case "hand":
        return `hand scores ${(x.scores ?? []).join(" / ")}`;
      case "game":
        return `final ${(x.final ?? []).join(" / ")}`;
      default:
        return x.type;
    }
  });
  return `${parts.join(", ") || e.type}${e.auto ? (e.seat >= 0 ? " (auto)" : "") : ""}`;
};
/** The card games' common admin settings: a format, pool or points money (`range`: the points a player may stand to lose). */
const cardGame = ({ title, seats, formats, range, blank, won, description, teams }) => ({
  title,
  switchKey: undefined,
  money: true,
  formats,
  pointsRange: range,
  pointsLabel: "Points: settle score differences",
  maxPointsLabel: "Most points a player can lose",
  seats,
  blank: { prizes: "100", money: "pool", max_points: range[0] * 3, point_value: range[0] >= 500 ? 0.01 : 0.5, wait_seconds: 90, ...blank },
  won,
  description,
  where: (p) => `${p.total ?? 0} pts${teams ? ` · side ${(p.seat ?? 0) % 2 === 0 ? "A" : "B"}` : ""}${p.net != null ? ` · ${p.net >= 0 ? "+" : "−"}${formatINR(Math.abs(p.net))}` : ""}`,
  move: cardMove,
});
const CARD_GAMES = {
  straightrummy: cardGame({ title: "Straight Rummy", seats: [2, 3, 4], formats: { standard: "To 200", quick: "To 100" }, range: [20, 500], blank: { entry: 20, seats: 4, turn_seconds: 30, match_minutes: 60, variant: "standard" }, won: "Best score at the target", description: "Basic rummy for 2 to 4 players: draw, meld sets and runs, lay off, go out; only the player who goes out scores the others' cards (double for rummy). Pool tables pay places by final score; points tables settle score differences. The platform keeps each table's fee." }),
  ginrummy: cardGame({ title: "Gin Rummy", seats: [2], formats: { standard: "To 100", quick: "To 50" }, range: [50, 800], blank: { entry: 20, seats: 2, turn_seconds: 25, match_minutes: 60, variant: "standard" }, won: "Higher final score", description: "Head-to-head gin: knock with 10 or less deadwood, gin bonus 20, undercut 10; game bonus 100 (200 shutout) and 20 a hand won. Pool tables pay the winner; points tables have the loser pay the difference. The platform keeps each table's fee." }),
  canasta: cardGame({ title: "Canasta", seats: [4], formats: { standard: "To 5000", quick: "To 2500" }, range: [500, 12000], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 40, match_minutes: 150, variant: "standard" }, won: "Higher side score", description: "Partnership Canasta, two decks and four jokers, to 5000 (or 2500). The winning side's partners share the pool less the fee." }),
  cribbage: cardGame({ title: "Cribbage", seats: [2], formats: { standard: "To 121", quick: "To 61" }, range: [30, 121], blank: { entry: 20, seats: 2, turn_seconds: 25, match_minutes: 50, variant: "standard" }, won: "First to the target", description: "Two-player cribbage: the crib, pegging and the show; first to 121 (or 61) wins. Pool tables pay the winner; points tables have the loser pay the difference. The platform keeps each table's fee." }),
  crazyeights: cardGame({ title: "Crazy Eights", seats: [2, 3, 4], formats: { standard: "To 100", quick: "To 50" }, range: [20, 300], blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 40, variant: "standard" }, won: "Lowest total", description: "Shedding game, 8s wild; losers score the cards they hold; at 100 (or 50) the lowest total wins. The platform keeps each table's fee." }),
  gofish: { ...cardGame({ title: "Go Fish", seats: [2, 3, 4], formats: { standard: "Classic" }, range: [1, 1], blank: { entry: 10, seats: 4, turn_seconds: 20, match_minutes: 20, variant: "standard" }, won: "Most books", description: "Ask for ranks, go fish, collect books of four; the game ends when a hand empties and the most books wins. Pool tables only. The platform keeps each table's fee." }), money: false },
  oldmaid: { ...cardGame({ title: "Old Maid", seats: [2, 3, 4], formats: { standard: "Classic" }, range: [1, 1], blank: { entry: 10, seats: 4, turn_seconds: 15, match_minutes: 10, variant: "standard" }, won: "Everyone but the Old Maid", description: "A luck game: 51 cards, pairs laid down, cards drawn blind from the next player; whoever ends with the Old Maid loses and everyone else shares the pool. Pool tables only. The platform keeps each table's fee." }), money: false },
  hearts: { ...cardGame({ title: "Hearts", seats: [4], formats: { standard: "To 100", quick: "To 50" }, range: [20, 200], teams: false, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 100", quick: "To 50" })[0] }, won: "Lowest score", description: "Four players avoid hearts and the queen of spades; shooting the moon; at 100 (or 50) the lowest score wins. The platform keeps each table's fee." }) },
  spades: { ...cardGame({ title: "Spades", seats: [4], formats: { standard: "To 500", quick: "To 250" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 500", quick: "To 250" })[0] }, won: "Higher side", description: "Partnership Spades: bids, nil, bags; to 500 (or 250). The winning side's partners share the pool. The platform keeps each table's fee." }), money: false },
  euchre: { ...cardGame({ title: "Euchre", seats: [4], formats: { standard: "To 10", quick: "To 5" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 10", quick: "To 5" })[0] }, won: "Higher side", description: "Partnership Euchre: bowers, ordering up, going alone; to 10 (or 5). The platform keeps each table's fee." }), money: false },
  whist: { ...cardGame({ title: "Whist", seats: [4], formats: { standard: "To 7", quick: "To 5" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 7", quick: "To 5" })[0] }, won: "Higher side", description: "Partnership Whist: the dealer's last card is trumps; tricks over six score; to 7 (or 5). The platform keeps each table's fee." }), money: false },
  sergeantmajor: { ...cardGame({ title: "Sergeant Major", seats: [3], formats: { standard: "First to 12 tricks" }, range: [1, 1], teams: false, blank: { entry: 20, seats: 3, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "First to 12 tricks" })[0] }, won: "First to 12 tricks", description: "Three players, 8-5-3 targets with exchanges; the first to take 12 tricks in a hand wins. The platform keeps each table's fee." }), money: false },
  pinochle: { ...cardGame({ title: "Pinochle", seats: [4], formats: { standard: "To 150", quick: "To 100" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 150", quick: "To 100" })[0] }, won: "Higher side (bidder out)", description: "Partnership single-deck Pinochle: bidding, the 4-card pass, melds, counters; to 150 (or 100). The platform keeps each table's fee." }), money: false },
  ddpinochle: { ...cardGame({ title: "Double Deck Pinochle", seats: [4], formats: { standard: "To 500", quick: "To 250" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 500", quick: "To 250" })[0] }, won: "Higher side (bidder out)", description: "Partnership 80-card Pinochle: marriage to name trumps, rule of 20; to 500 (or 250). The platform keeps each table's fee." }), money: false },
  bridge: { ...cardGame({ title: "Bridge", seats: [4], formats: { rubber: "Rubber" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ rubber: "Rubber" })[0] }, won: "Higher rubber total", description: "Rubber bridge: auction, dummy, below/above the line, vulnerability, rubber bonus. The platform keeps each table's fee." }), money: false },
  sheepshead: { ...cardGame({ title: "Sheepshead", seats: [4], formats: { standard: "4 hands", quick: "2 hands" }, range: [6, 60], teams: false, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "4 hands", quick: "2 hands" })[0] }, won: "Highest total", description: "Sheepshead with a called ace: picker and secret partner need 61 of 120; four (or two) hands. The platform keeps each table's fee." }) },
  twentynine: { ...cardGame({ title: "Twenty-Nine", seats: [4], formats: { standard: "To 6", quick: "To 4" }, range: [1, 1], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 20, match_minutes: 60, variant: Object.keys({ standard: "To 6", quick: "To 4" })[0] }, won: "Higher side", description: "Partnership Twenty-Nine: bids 15-28, hidden trumps, royal pair; to 6 (or 4) game points. The platform keeps each table's fee." }), money: false },
  handfoot: cardGame({ title: "Hand & Foot", seats: [4], formats: { standard: "4 rounds", quick: "2 rounds" }, range: [500, 20000], teams: true, blank: { entry: 20, seats: 4, turn_seconds: 45, match_minutes: 170, variant: "standard" }, won: "Higher side score", description: "Partnership Hand & Foot, five decks and ten jokers, four rounds (or two). The winning side's partners share the pool less the fee." }),
};
/** The chess games: two players on the clock; each table sets each side's minutes and the seconds added per move. */
const CHESS_RESULTS = { checkmate: "checkmate", resignation: "resigned", time: "time ran out", agreement: "draw agreed", stalemate: "stalemate" };
const chessMove = (e) => {
  if (e.left) return "resigned (left the game)";
  const parts = (e.events ?? []).map((x) => (x.type === "move" ? x.san : x.type === "end" ? `game over: ${CHESS_RESULTS[x.reason] ?? x.reason}` : null)).filter(Boolean);
  return parts.join(" · ") || e.type || "";
};
const chessGame = (variant, title, description) => ({
  ...cardGame({
    title,
    seats: [2],
    formats: { [variant]: title },
    range: [1, 1],
    blank: { entry: 20, seats: 2, turn_seconds: 60, max_missed: 1, match_minutes: 15, variant, clock_minutes: 3, clock_increment: 2 },
    won: "Checkmate (or the variant's win); a draw splits the pool",
    description: `${description} Each table sets the clock: minutes for each side plus seconds added after every move; a fallen flag loses. The winner takes the pool less the fee; a draw splits it.`,
  }),
  money: false,
  clock: true,
  where: (p) => (p.total === 1 ? "won" : p.total === 0.5 ? "draw" : p.state === "left" ? "left" : "—"),
  move: chessMove,
});
const CHESS_GAMES = {
  chess: chessGame("standard", "Chess", "Classic chess for two."),
  chess960: chessGame("chess960", "Chess960", "Fischer Random: the back rank is shuffled each game."),
  threecheck: chessGame("threecheck", "Three-check", "Checkmate or the third check wins."),
  kingofthehill: chessGame("kingofthehill", "King of the Hill", "Checkmate, or a king on d4/e4/d5/e5, wins."),
  atomic: chessGame("atomic", "Atomic Chess", "Captures explode; blowing up the enemy king wins."),
  crazyhouse: chessGame("crazyhouse", "Crazyhouse", "Captured pieces can be dropped back in as your own."),
  antichess: chessGame("antichess", "Antichess", "Captures are forced; losing all your pieces wins."),
  horde: chessGame("horde", "Horde", "36 white pawns against a full black army."),
  racingkings: chessGame("racingkings", "Racing Kings", "No checks; the first king to the eighth rank wins."),
};
/** The single-player games, played as same-deal contests (pool money only). */
const soloMove = (e) => (e.left ? "left the contest" : e.removed ? "removed" : e.type ?? "");
const soloGame = (title, formats, blank, description) => ({
  title,
  formats,
  seats: [2, 3, 4, 5, 6],
  blank: { entry: 10, seats: 2, prizes: "100", turn_seconds: 60, wait_seconds: 90, variant: Object.keys(formats)[0], ...blank },
  won: "Best score",
  description: `${description} Everyone at a table gets the same deal and plays at once against the contest clock (match minutes); best score wins, ties share. Tables that don't fill start with two or more when the wait runs out. The platform keeps each table's fee.`,
  where: (p) => `${p.total ?? 0} pts${p.done ? " · done" : ""}`,
  move: soloMove,
});
Object.assign(CARD_GAMES, {
  klondike: soloGame("Klondike Solitaire", { draw1: "Draw one", draw3: "Draw three" }, { match_minutes: 8 }, "Klondike solitaire, standard scoring (time bonus for clearing the deal)."),
  freecell: soloGame("FreeCell", { standard: "Classic" }, { match_minutes: 8 }, "FreeCell, +10 a card home and a time bonus for clearing the deal."),
  spider: soloGame("Spider Solitaire", { onesuit: "One suit", twosuits: "Two suits" }, { match_minutes: 10 }, "Spider solitaire, 500 less a point a move, +100 a run cleared."),
  twintiles: soloGame("Twin Tiles", { standard: "4 x 4" }, { match_minutes: 4 }, "The sliding-merge puzzle: score is the sum of the tiles merged."),
});
for (const [key, g] of Object.entries(CARD_GAMES)) g.switchKey = key;

/** What differs between the board games: names, defaults, where a player stands and how a move reads. */
const GAMES = {
  ...CARD_GAMES,
  ...CHESS_GAMES,
  snakes: {
    title: "Snakes & Ladders Live",
    switchKey: "snakesladderslive",
    blank: { turn_seconds: 12, match_minutes: 8 },
    won: "Reached 100",
    where: (p) => `sq ${p.pos}`,
    move: (e) => `rolled ${e.die}${e.auto ? " (auto)" : ""}: ${e.from} → ${e.wasted ? `${e.from} (${e.lost ? "third six" : "needs exact"})` : e.end}${e.via ? ` by ${e.via}` : ""}`,
  },
  ludo: {
    title: "Ludo Live",
    switchKey: "ludolive",
    tokens: true,
    blank: { turn_seconds: 15, match_minutes: 10, tokens: 4 },
    won: "All tokens home",
    where: (p) => `${homeOf(p)}/${p.tokens?.length ?? 0} home · ${p.score ?? 0} pts`,
    move: (e, m) =>
      `${e.rolled ? `rolled ${e.die}` : `moved on ${e.die}`}${e.auto ? " (auto)" : ""}: ${
        e.lost ? "third six, turn lost" : e.none ? "no move" : `token ${e.token + 1} ${e.from === 0 ? "out" : e.from} → ${e.to === 57 ? "home" : e.to}${e.captured?.length ? `, sent ${e.captured.map((c) => `${m.players[c.seat]?.name}'s token ${c.token + 1}`).join(", ")} back` : ""}`
      }`,
  },
  rummy: {
    title: "Rummy Live",
    switchKey: "rummylive",
    // Tables set a point value; the entry held is 80 points' worth, and losers pay their points to the winner.
    points: true,
    net: true,
    seats: [2, 3, 4, 5, 6],
    blank: { turn_seconds: 30, match_minutes: 20, point_value: 1 },
    won: "Declared",
    description: "Points rummy: each player holds 80 points' worth; at the end of the deal the losers pay their points to the winner, and the platform keeps each table's fee from the winnings.",
    where: (p) => (p.state === "active" && p.points == null ? `${p.cards} cards` : `${p.points ?? 0} pts${p.net != null ? ` · ${p.net >= 0 ? "+" : "−"}${formatINR(Math.abs(p.net))}` : ""}`),
    move: (e) =>
      e.dropped
        ? `dropped: ${e.points} points`
        : e.declared
          ? `declared, finishing with ${cardText(e.card)}: ${e.valid ? "correct" : `wrong (80 points; ${e.points} as held)`}`
          : `${[e.draw && `drew ${cardText(e.card)} from the ${e.draw === "open" ? "open pile" : "stock"}`, e.discard && `discarded ${cardText(e.discard)}`].filter(Boolean).join(", ")}${e.auto ? " (auto: time ran out)" : ""}`,
  },
  clash: {
    title: "Colour Clash",
    switchKey: "colourclash",
    // Each table picks a rule set, and pool (entry, prizes by place) or points money.
    clash: true,
    seats: [2, 3, 4, 5, 6],
    blank: { entry: 20, turn_seconds: 15, match_minutes: 20, variant: "classic", money: "pool", point_value: 0.5, max_points: 200 },
    won: "Out of cards",
    description: "Colour Clash (Classic, Mayhem, Flip Side, All Wild): first to empty their hand wins. Pool tables pay the pool by finishing place; points tables make the others pay the points left in their hands. The platform keeps each table's fee.",
    where: (p) => `${p.cards ?? 0} cards${p.mercy ? " · mercy" : ""}`,
    move: (e, m) => {
      const name = (seat) => m.players[seat]?.name ?? `seat ${seat + 1}`;
      const face = (f) => (f ? f.replace(":", " ") : "?");
      const parts = (e.events ?? []).map((x) =>
        x.type === "play"
          ? `played ${face(x.face)}${x.colour && x.face?.startsWith("w:") ? ` (${x.colour})` : ""}${x.target != null ? ` at ${name(x.target)}` : ""}`
          : x.type === "draw"
            ? `${x.seat === e.seat ? "drew" : `${name(x.seat)} drew`} ${x.n}`
            : x.type === "challenge"
              ? x.challenged
                ? `challenged ${name(x.from)}: ${x.guilty ? "bluff caught" : "failed"}`
                : "took it"
              : x.type === "caught"
                ? `caught ${name(x.seat)}`
                : x.type === "mercy"
                  ? `${name(x.seat)} out by mercy (${x.cards} cards)`
                  : x.type === "out"
                    ? `${name(x.seat)} out of cards`
                    : x.type,
      );
      return `${parts.join(", ") || e.type}${e.auto ? " (auto: time ran out)" : ""}`;
    },
  },
  pokersng: {
    title: "Poker Sit & Go",
    switchKey: "pokersng",
    // Everyone starts with the same chips; the blinds rise by level; places are paid from the pool.
    sng: true,
    // The game: No-Limit Hold'em or Pot-Limit Omaha.
    formats: { holdem: "No-Limit Hold'em", omaha: "Pot-Limit Omaha" },
    seats: [2, 3, 4, 5, 6],
    blank: { entry: 50, turn_seconds: 20, match_minutes: 60, chips: 1500, level_minutes: 3, wait_seconds: 60, prizes: "100", variant: "holdem" },
    won: "Last with chips",
    description: "No-limit Hold'em Sit & Go: everyone buys in for the same chips, the blinds rise every few minutes, and the pool (less the fee) is paid by finishing place. At time up places go by chips.",
    where: (p) => (p.busted ? "busted" : `${(p.chips ?? 0).toLocaleString("en-IN")} chips`),
    move: (e, m) => pokerMove(e, (seat) => m.players[seat]?.name ?? `seat ${seat + 1}`),
  },
  carrom: {
    title: "Carrom",
    switchKey: "carrom",
    seats: [2],
    blank: { entry: 10, seats: 2, turn_seconds: 25, match_minutes: 20, prizes: "100" },
    won: "Cleared their coins",
    description: "Carrom for two (white v black): every shot is simulated by the server. Pocket your nine coins and cover the queen first to win the pool; the platform keeps each table's fee.",
    where: (p) => `${p.colour ?? ""} · ${p.down ?? 0}/9${p.due ? ` · owes ${p.due}` : ""}`,
    move: (e) =>
      `shot${e.auto ? " (auto: time ran out)" : ""}${e.fallen?.length ? `: pocketed ${e.fallen.join(", ")}` : ": nothing in"}${e.foul ? " · FOUL (striker fell)" : ""}${(e.events ?? []).some((x) => x.type === "covered") ? " · queen covered" : ""}`,
  },
  rummytour: {
    title: "Pool & Deals Rummy",
    switchKey: "rummytour",
    // Each table plays one format: Pool 101 / 201 (out at the target) or Deals (best of 2 / 3, chips).
    formats: { pool101: "Pool 101", pool201: "Pool 201", deals2: "Deals (best of 2)", deals3: "Deals (best of 3)" },
    seats: [2, 3, 4, 5, 6],
    blank: { entry: 20, turn_seconds: 30, match_minutes: 120, wait_seconds: 60, variant: "pool101", prizes: "100" },
    won: "Last in / most chips",
    description: "13-card rummy over several deals for an entry pool: Pool 101/201 (reach the target and you're out; the last player wins) or Deals (chips pass to each deal's winner; the most chips after the last deal wins). The platform keeps each table's fee.",
    where: (p) => `${p.score ?? p.chips ?? 0}${p.chips != null ? " chips" : " pts"}${p.busted ? " · out" : p.deal_out ? ` · ${p.deal_out}` : ""}`,
    move: (e) =>
      e.deal
        ? `deal ${e.deal} dealt`
        : e.dropped
          ? `dropped: ${e.points} points`
          : e.declared
            ? `declared with ${cardText(e.card)}: ${e.valid ? "correct, deal won" : "wrong (80 points)"}`
            : `${[e.draw && `drew from the ${e.draw === "open" ? "open pile" : "stock"}`, e.discard && `discarded ${cardText(e.discard)}`].filter(Boolean).join(", ")}${e.auto ? " (auto: time ran out)" : ""}`,
  },
  callbreak: {
    title: "Call Break",
    switchKey: "callbreak",
    // Pool (entry, prizes by total) or points (settle the gap to the average, up to the hold).
    money: true,
    pointsLabel: "Points: settle the gap to the average",
    maxPointsLabel: "Most points a player can lose",
    seats: [4],
    blank: { entry: 20, seats: 4, turn_seconds: 15, match_minutes: 45, wait_seconds: 90, money: "pool", point_value: 1, max_points: 40 },
    won: "Best total after 5 rounds",
    description: "Call Break, four players, five rounds: bid your tricks, spades are trumps. Pool tables pay places by total score; points tables settle each player's gap to the average score. The platform keeps each table's fee.",
    where: (p) => `${(p.total ?? 0).toFixed(1)} pts${p.net != null ? ` · ${p.net >= 0 ? "+" : "−"}${formatINR(Math.abs(p.net))}` : ""}`,
    move: (e, m) => {
      const name = (seat) => m.players[seat]?.name ?? `seat ${seat + 1}`;
      const card = (c) => (c ? `${c[0] === "T" ? "10" : c[0]}${{ S: "♠", H: "♥", D: "♦", C: "♣" }[c[1]] ?? ""}` : "?");
      const parts = (e.events ?? []).map((x) =>
        x.type === "bid"
          ? `bid ${x.bid}`
          : x.type === "play"
            ? `played ${card(x.card)}`
            : x.type === "trick"
              ? `${name(x.seat)} took the trick`
              : x.type === "deal"
                ? `round ${x.round} dealt by ${name(x.dealer)}${x.redeals ? ` (${x.redeals} redeal${x.redeals > 1 ? "s" : ""}: no spades)` : ""}`
                : x.type === "round"
                  ? `round ${x.round} scores ${x.scores.map((v) => (v / 10).toFixed(1)).join(" / ")}`
                  : x.type,
      );
      return `${parts.join(", ") || e.type}${e.auto ? (e.seat >= 0 ? " (auto)" : "") : ""}`;
    },
  },
  teenpatti: {
    title: "Teen Patti Live",
    switchKey: "teenpattilive",
    // The entry is the boot; bets are taken as they are made, up to the table's chaal and pot limits.
    limits: true,
    net: true,
    seats: [2, 3, 4, 5, 6],
    blank: { entry: 10, turn_seconds: 20, match_minutes: 10, max_missed: 1, wait_seconds: 40, chaal_limit: 1280, pot_limit: 10240 },
    won: "Show / pot limit",
    description: "Teen Patti, one hand per table: the boot starts the pot, players bet blind or seen, and the winner takes the pot; the platform keeps each table's fee from what the winner wins from the others.",
    where: (p) => `${p.seen ? "seen" : "blind"} · ${formatINR(p.staked ?? 0)} in`,
    move: (e, m) => {
      const name = (seat) => m.players[seat]?.name ?? `seat ${seat + 1}`;
      const shown = e.showdown ? `; ${e.showdown.reason === "pot_limit" ? "pot limit, all shown" : "show"}: ${e.showdown.winners.map(name).join(" & ")} won` : "";
      if (e.action === "pack") return `packed${e.auto ? " (time ran out)" : ""}`;
      if (e.action === "sideshow") return `asked ${name(e.to)} for a sideshow (${formatINR(e.amount)})`;
      if (e.action === "accept") return `accepted ${name(e.from)}'s sideshow: ${name(e.loser)} packed`;
      if (e.action === "decline") return `declined ${name(e.from)}'s sideshow${e.auto ? " (no answer)" : ""}`;
      if (e.action === "show") return `asked for a show (${formatINR(e.amount)})${shown}`;
      return `${e.action} ${formatINR(e.amount)}${e.action === "raise" ? ` (stake now ${formatINR(e.stake)})` : ""}${shown}`;
    },
  },
};

/** The table editor: prizes are typed as percentages ("70, 30"). */
function TableDialog({ game, table, onClose, onSaved }) {
  const api = boardAdminApi(game);
  const g = GAMES[game];
  const [form, setForm] = useState(() => (table ? { ...table, prizes: table.shares.map((s) => Math.round(s * 1000) / 10).join(", ") } : { ...BLANK, ...g.blank }));
  const [saving, setSaving] = useState(false);
  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));
  // Colour Clash tables are pool or points each; the other games are one or the other.
  const pts = g.points || ((g.clash || g.money) && form.money === "points");
  const netMode = g.net && !(g.clash || g.money) ? true : pts;
  const shares = String(form.prizes)
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((p) => Number(p) / 100);
  const pool = Number(form.entry) * Number(form.seats);
  const prize = pool * (1 - Number(form.fee_pct) / 100);
  const maxPoints = g.clash || g.money ? Number(form.max_points) : HOLD_POINTS;
  const hold = Math.round(Number(form.point_value) * maxPoints * 100) / 100;
  const save = async () => {
    setSaving(true);
    const body = {
      name: form.name,
      ...(g.clash ? { variant: form.variant, money: form.money } : g.money ? { money: form.money, ...(g.formats ? { variant: form.variant } : {}) } : g.formats ? { variant: form.variant } : {}),
      ...(pts ? { point_value: Number(form.point_value), ...(g.clash || g.money ? { max_points: Number(form.max_points) } : {}) } : g.limits ? { entry: Number(form.entry), chaal_limit: Number(form.chaal_limit), pot_limit: Number(form.pot_limit) } : { entry: Number(form.entry), prizes: shares }),
      seats: Number(form.seats),
      fee_pct: Number(form.fee_pct),
      turn_seconds: Number(form.turn_seconds),
      max_missed: Number(form.max_missed),
      match_minutes: Number(form.match_minutes),
      wait_seconds: Number(form.wait_seconds),
      sort: Number(form.sort),
      enabled: form.enabled,
      ...(g.tokens ? { tokens: Number(form.tokens) } : {}),
      ...(g.sng ? { chips: Number(form.chips), level_minutes: Number(form.level_minutes) } : {}),
      ...(g.clock ? { clock_minutes: Number(form.clock_minutes), clock_increment: Number(form.clock_increment) } : {}),
    };
    try {
      const res = table ? await api.updateTable(table.id, body) : await api.createTable(body);
      if (res?.status) {
        notifySuccess(table ? "Table saved. Matches already open keep their old settings." : "Table added to the lobby.");
        onSaved();
      }
    } catch {
      // Shown by the API client.
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{table ? `Edit ${table.name}` : "New table"}</DialogTitle>
          <DialogDescription>{pts ? "A lobby tier: what a point is worth, how many play and the platform's fee from the winnings." : "A lobby tier: what it costs to sit, how many play, the platform's fee and how the prize is shared."}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <Input value={form.name} onChange={set("name")} placeholder="Classic 50" />
          </Field>
          {g.formats && (
            <Field label="Format">
              <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.variant} onChange={set("variant")}>
                {Object.entries(g.formats).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {(g.clash || g.money) && (
            <>
              {g.clash && (
              <Field label="Rule set">
                <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.variant} onChange={set("variant")}>
                  <option value="classic">Classic</option>
                  <option value="mayhem">Mayhem (no mercy)</option>
                  <option value="flip">Flip Side</option>
                  <option value="allwild">All Wild</option>
                </select>
              </Field>
              )}
              <Field label="Money">
                <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.money} onChange={set("money")}>
                  <option value="pool">Pool: entry, prizes by place</option>
                  <option value="points">{g.pointsLabel ?? "Points: losers pay their cards"}</option>
                </select>
              </Field>
              {pts && (
                <Field label={g.maxPointsLabel ?? "Most points a hand costs"} hint="Also what each player holds, times the point value.">
                  <Input type="number" min={g.pointsRange?.[0] ?? (g.money ? 10 : 50)} max={g.pointsRange?.[1] ?? (g.money ? 200 : 1000)} value={form.max_points} onChange={set("max_points")} />
                </Field>
              )}
            </>
          )}
          {pts ? (
            <Field label="Point value (₹)" hint={`Each player holds ${maxPoints} points: ${formatINR(hold || 0)}.`}>
              <Input type="number" min="0.05" step="0.05" value={form.point_value} onChange={set("point_value")} />
            </Field>
          ) : (
            <Field label={g.limits ? "Boot (₹)" : "Entry (₹)"} hint={g.limits ? "Everyone pays it into the pot to sit down." : undefined}>
              <Input type="number" min="1" value={form.entry} onChange={set("entry")} />
            </Field>
          )}
          {g.limits && (
            <>
              <Field label="Chaal limit (₹)" hint="The most the blind stake can be raised to.">
                <Input type="number" min="2" value={form.chaal_limit} onChange={set("chaal_limit")} />
              </Field>
              <Field label="Pot limit (₹)" hint="At this pot every hand still in is shown.">
                <Input type="number" min="4" value={form.pot_limit} onChange={set("pot_limit")} />
              </Field>
            </>
          )}
          <Field label={netMode ? "Players (at most)" : "Players"} hint={netMode ? "Bigger tables deal to two or more when the wait runs out." : undefined}>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.seats} onChange={set("seats")}>
              {(g.seats ?? [2, 3, 4]).map((n) => (
                <option key={n} value={n}>
                  {n} players
                </option>
              ))}
            </select>
          </Field>
          {g.tokens && (
            <Field label="Tokens each" hint="How many each player brings home.">
              <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={form.tokens} onChange={set("tokens")}>
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} token{n > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {g.sng && (
            <>
              <Field label="Starting chips" hint="Blinds start at 10/20 and rise each level.">
                <Input type="number" min="200" max="100000" step="100" value={form.chips} onChange={set("chips")} />
              </Field>
              <Field label="Blind level (minutes)" hint="How long each blind level lasts.">
                <Input type="number" min="1" max="30" value={form.level_minutes} onChange={set("level_minutes")} />
              </Field>
            </>
          )}
          <Field label="Platform fee (%)" hint={netMode ? "Kept from what the winner wins from the others." : "Kept from the pool of entries."}>
            <Input type="number" min="0" max="50" step="0.5" value={form.fee_pct} onChange={set("fee_pct")} />
          </Field>
          {!netMode && (
            <Field label="Prize split (%)" hint="By place, e.g. 100 or 70, 30.">
              <Input value={form.prizes} onChange={set("prizes")} />
            </Field>
          )}
          {g.clock ? (
            <>
              <Field label="Clock: minutes each" hint="0.5 for 30 seconds. Bullet 1, blitz 3-5, rapid 10+.">
                <Input type="number" min="0.5" max="60" step="0.5" value={form.clock_minutes} onChange={set("clock_minutes")} />
              </Field>
              <Field label="Increment (seconds a move)" hint="Added to a player's clock after each move.">
                <Input type="number" min="0" max="60" value={form.clock_increment} onChange={set("clock_increment")} />
              </Field>
            </>
          ) : (
            <>
              <Field label="Turn (seconds)">
                <Input type="number" min="5" max="60" value={form.turn_seconds} onChange={set("turn_seconds")} />
              </Field>
              <Field label="Missed turns before out">
                <Input type="number" min="1" max="10" value={form.max_missed} onChange={set("max_missed")} />
              </Field>
            </>
          )}
          <Field label={pts ? "Deal length (minutes)" : "Match length (minutes)"} hint={pts ? "Time up: the fewest points wins." : g.clock ? "Raised if needed to cover both clocks." : undefined}>
            <Input type="number" min="2" max="60" value={form.match_minutes} onChange={set("match_minutes")} />
          </Field>
          <Field label="Wait for players (seconds)">
            <Input type="number" min="15" max="600" value={form.wait_seconds} onChange={set("wait_seconds")} />
          </Field>
          <Field label="Lobby order">
            <Input type="number" value={form.sort} onChange={set("sort")} />
          </Field>
          <Field label="Open in the lobby">
            <div className="flex h-9 items-center">
              <Switch checked={form.enabled} onCheckedChange={(on) => setForm((f) => ({ ...f, enabled: on }))} />
            </div>
          </Field>
        </div>
        <p className="rounded-lg bg-secondary/50 p-3 text-xs text-muted-foreground">
          {g.limits ? (
            <>
              Pot starts at {formatINR(Number(form.entry) * 2 || 0)} with two players; blind stakes go up to {formatINR(Number(form.chaal_limit) || 0)}; every hand is shown at {formatINR(Number(form.pot_limit) || 0)}.
            </>
          ) : pts ? (
            <>
              Holds {formatINR(hold || 0)} a player. A loser with 40 points pays {formatINR(Math.round(Number(form.point_value) * 40 * 100) / 100 || 0)}; the winner gets it less the {form.fee_pct}% fee.
            </>
          ) : (
            <>
              Pool {formatINR(pool || 0)} · fee {formatINR(pool - prize || 0)} · prize {shares.map((s) => formatINR(Math.round(prize * s * 100) / 100 || 0)).join(" / ")}
            </>
          )}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {table ? "Save" : "Add table"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** One match's moves, for checking a dispute. */
function MatchDialog({ game, id, onClose }) {
  const g = GAMES[game];
  const { data: m } = useQuery({ queryKey: ["board-admin", game, "match", id], queryFn: () => boardAdminApi(game).match(id), select: (res) => res.data });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{m ? `${m.table_name} · ${formatDateTime(m.created_at)}` : "Match"}</DialogTitle>
          <DialogDescription>{m ? `${STATUS[m.status]?.[0]}${m.reason ? ` · ${reasonOf(g, m.reason)}` : ""} · pot ${formatINR(m.pot)} · fee ${formatINR(m.fee)}` : "Loading…"}</DialogDescription>
        </DialogHeader>
        {m && (
          <div className="space-y-3 text-sm">
            <div className="grid gap-2 sm:grid-cols-2">
              {m.players.map((p) => (
                <div key={p.seat} className="flex items-center justify-between rounded-lg border p-2">
                  <span className="flex items-center gap-2">
                    <span className="size-3 rounded-full" style={{ background: COLORS[p.color] }} />
                    <PlayerCell name={p.account || p.name} mobile={p.mobile} />
                  </span>
                  <span className="text-right text-xs">
                    {p.rank ? `#${p.rank}` : p.state} · {g.where(p)}
                    <br />
                    {g.net || m.money === "points" ? (
                      <span className={p.net > 0 ? "font-bold text-emerald-500" : p.net < 0 ? "font-bold text-rose-500" : "text-muted-foreground"}>{p.net == null ? "—" : `${p.net >= 0 ? "+" : "−"}${formatINR(Math.abs(p.net))}`}</span>
                    ) : (
                      <span className={p.payout > 0 ? "font-bold text-emerald-500" : "text-muted-foreground"}>{p.payout > 0 ? formatINR(p.payout) : "—"}</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold">Moves ({m.log.length})</p>
              <ol className="max-h-72 space-y-0.5 overflow-y-auto rounded-lg bg-secondary/40 p-2 font-mono text-[11px]">
                {m.log.map((e, i) => (
                  <li key={i}>
                    {new Date(e.at).toLocaleTimeString("en-IN")} · {m.players[e.seat]?.name} ·{" "}
                    {e.removed ? "out (missed turns)" : e.left ? "left" : g.move(e, m)}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** A multiplayer game's tables and matches (`game`: snakes, ludo, rummy or teenpatti). */
export default function BoardAdminPage({ game }) {
  const g = GAMES[game];
  const api = boardAdminApi(game);
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [filter, setFilter] = useState("live");
  const [editing, setEditing] = useState(null); // a table, or "new"
  const [viewing, setViewing] = useState(null);
  const tables = useQuery({ queryKey: ["board-admin", game, "tables"], queryFn: api.tables, select: (res) => res.data, refetchInterval: 10_000 });
  const matches = useQuery({
    queryKey: ["board-admin", game, "matches", filter],
    queryFn: () => api.matches({ status: filter === "all" ? undefined : filter, limit: 100 }),
    refetchInterval: 5_000,
  });
  const summary = matches.data?.summary;
  const live = summary?.live ?? {};
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["board-admin"] });

  const callOff = async (m) => {
    const ok = await confirm({
      title: `Call off this ${m.table_name} match?`,
      description: g.limits ? "Every player gets back everything they bet in this hand, and it ends with no winner." : `Every player still in gets their ${formatINR(m.entry)} ${g.points ? "hold" : "entry"} back and the match ends with no winner.`,
      confirmLabel: "Call off and refund",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await api.cancel(m.id);
      if (res?.status) notifySuccess(`Called off; ${res.refunds?.length ?? 0} entries refunded.`);
    } catch {
      // Shown by the API client.
    }
    refresh();
  };

  return (
    <div className="space-y-4">
      <PageHeader title={g.title} description={g.description ?? "Multiplayer tables: players race each other for the pool of entries; the platform keeps each table's fee."} />
      <GameSwitchBar gameKey={g.switchKey} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Playing now" value={`${live.playing?.matches ?? 0} matches`} hint={`${live.playing?.players ?? 0} players`} />
        <StatCard label="Waiting for players" value={`${live.waiting?.players ?? 0} players`} hint={`${live.waiting?.matches ?? 0} tables filling`} />
        <StatCard label="Finished matches" value={(summary?.finished ?? 0).toLocaleString("en-IN")} />
        <StatCard label={g.points ? "Points money lost" : g.limits ? "Pots played" : "Entries played"} value={formatINR(summary?.staked)} hint={`Paid to winners ${formatINR(summary?.paid)}`} />
        <StatCard label="Platform fees" value={formatINR(summary?.fees)} tone="success" />
      </div>

      <Panel
        title="Tables"
        description="What the lobby offers. Changes apply to matches opened after them."
        actions={
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> New table
          </Button>
        }
      >
        <DataTable
          loading={tables.isFetching && !tables.data}
          rows={tables.data ?? []}
          rowKey={(row) => row.id}
          empty="No tables"
          columns={[
            { key: "name", header: "Table", cell: (t) => <span className="font-medium">{t.name}</span> },
            { key: "seats", header: "Players", cell: (t) => (g.tokens ? `${t.seats} · ${t.tokens} token${t.tokens > 1 ? "s" : ""}` : g.sng ? `${t.seats} · ${t.chips?.toLocaleString("en-IN")} chips · ${t.level_minutes} min levels` : t.seats) },
            g.clock
              ? { key: "entry", header: "Clock · entry", className: "tabular-nums", cell: (t) => `${t.clock_minutes}+${t.clock_increment} · ${formatINR(t.entry)}` }
              : g.formats && g.money
              ? { key: "entry", header: "Format · money", className: "tabular-nums", cell: (t) => `${g.formats[t.variant] ?? t.variant} · ${t.money === "points" ? `${formatINR(t.point_value)}/pt, hold ${t.max_points} pts (${formatINR(t.entry)})` : `entry ${formatINR(t.entry)}`}` }
              : g.formats
              ? { key: "entry", header: "Format · entry", className: "tabular-nums", cell: (t) => `${g.formats[t.variant] ?? t.variant} · ${formatINR(t.entry)}` }
              : g.money
              ? { key: "entry", header: "Money", className: "tabular-nums", cell: (t) => (t.money === "points" ? `${formatINR(t.point_value)}/pt, hold ${t.max_points} pts (${formatINR(t.entry)})` : `entry ${formatINR(t.entry)}`) }
              : g.clash
              ? { key: "entry", header: "Rule set · money", className: "tabular-nums", cell: (t) => `${t.variant_name} · ${t.money === "points" ? `${formatINR(t.point_value)}/pt, max ${t.max_points} (${formatINR(t.entry)})` : `entry ${formatINR(t.entry)}`}` }
              : g.limits
              ? { key: "entry", header: "Boot · chaal / pot limit", className: "text-right tabular-nums", cell: (t) => `${formatINR(t.entry)} · ${formatINR(t.chaal_limit)} / ${formatINR(t.pot_limit)}` }
              : g.points
              ? { key: "entry", header: "Point / hold", className: "text-right tabular-nums", cell: (t) => `${formatINR(t.point_value)} · ${formatINR(t.entry)}` }
              : { key: "entry", header: "Entry", className: "text-right tabular-nums", cell: (t) => formatINR(t.entry) },
            { key: "fee", header: "Fee", className: "tabular-nums", cell: (t) => `${t.fee_pct}%` },
            ...(g.net ? [] : [{ key: "prize", header: "Prize", className: "tabular-nums", cell: (t) => (t.money === "points" ? "points" : t.prizes.map((p) => formatINR(p)).join(" / ")) }]),
            { key: "time", header: g.clock ? "Match" : "Turn / match", className: "text-muted-foreground", cell: (t) => (g.clock ? `up to ${t.match_minutes} min` : `${t.turn_seconds}s · ${t.match_minutes} min · ${t.max_missed} misses`) },
            { key: "now", header: "Now", className: "text-muted-foreground", cell: (t) => (t.waiting || t.playing ? `${t.playing} playing · ${t.waiting} waiting` : "—") },
            { key: "on", header: "Lobby", cell: (t) => <Badge variant={t.enabled ? "success" : "outline"}>{t.enabled ? "Open" : "Closed"}</Badge> },
            {
              key: "edit",
              header: "",
              cell: (t) => (
                <Button size="sm" variant="ghost" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
                  <Pencil className="size-4" />
                </Button>
              ),
            },
          ]}
        />
      </Panel>

      <Panel
        title="Matches"
        description="Newest first; live ones refresh every few seconds."
        actions={
          <div className="flex gap-1">
            {FILTERS.map(([key, label]) => (
              <Button key={key} size="sm" variant={filter === key ? "default" : "ghost"} onClick={() => setFilter(key)}>
                {label}
              </Button>
            ))}
          </div>
        }
      >
        <DataTable
          loading={matches.isFetching && !matches.data}
          rows={matches.data?.data ?? []}
          rowKey={(row) => row.id}
          empty="No matches here"
          onRowClick={(row) => setViewing(row.id)}
          columns={[
            { key: "table", header: "Table", cell: (m) => <span className="font-medium">{m.table_name}</span> },
            {
              key: "players",
              header: "Players",
              cell: (m) => (
                <div className="flex flex-wrap gap-1">
                  {m.players.map((p) => (
                    <span key={p.seat} className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs", (g.net || m.money === "points" ? p.net > 0 : p.payout > 0) && "border-emerald-500/50 bg-emerald-500/10")} title={p.mobile}>
                      <span className="size-2 rounded-full" style={{ background: COLORS[p.color] ?? "#94a3b8" }} />
                      {p.account || p.name}
                      <span className="text-muted-foreground">{p.rank ? `#${p.rank}` : p.state === "active" ? g.where(p) : p.state}</span>
                    </span>
                  ))}
                </div>
              ),
            },
            { key: "pot", header: "Pot", className: "text-right tabular-nums", cell: (m) => formatINR(m.pot) },
            { key: "fee", header: "Fee", className: "text-right tabular-nums", cell: (m) => (m.status === "finished" ? formatINR(m.fee) : "—") },
            {
              key: "status",
              header: "Status",
              cell: (m) => (
                <span className="flex flex-col gap-0.5">
                  <Badge variant={STATUS[m.status]?.[1]}>{STATUS[m.status]?.[0]}</Badge>
                  {m.reason && <span className="text-[11px] text-muted-foreground">{reasonOf(g, m.reason)}</span>}
                </span>
              ),
            },
            { key: "time", header: "Opened", className: "whitespace-nowrap text-muted-foreground", cell: (m) => formatDateTime(m.created_at) },
            {
              key: "act",
              header: "",
              cell: (m) =>
                m.status === "waiting" || m.status === "playing" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(event) => {
                      event.stopPropagation();
                      callOff(m);
                    }}
                  >
                    Call off
                  </Button>
                ) : null,
            },
          ]}
        />
      </Panel>

      {editing && (
        <TableDialog
          game={game}
          table={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
      {viewing && <MatchDialog game={game} id={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
