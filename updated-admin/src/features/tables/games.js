// The lobby card tables the admin panel runs (the backend's keys).
export const TABLE_GAMES = [
  { key: "andarbahar", name: "Andar Bahar" },
  { key: "nonstopmatch", name: "Non Stop Match" },
  { key: "teenpatti", name: "Teen Patti" },
  { key: "dtl", name: "Dragon Tiger Lion" },
  { key: "dragontiger", name: "Dragon Tiger" },
  { key: "baccarat", name: "Baccarat" },
  { key: "baccaratlive", name: "Baccarat Live" },
  { key: "blackjack", name: "Blackjack" },
  { key: "lucky7", name: "Lucky 7" },
  { key: "muflis", name: "Teen Patti Muflis" },
  { key: "aaa", name: "Amar Akbar Anthony" },
  { key: "updown7", name: "7 Up 7 Down" },
  { key: "redblack", name: "Red & Black" },
  { key: "findthestone", name: "Find the Stone", group: "mines" },
  { key: "goalpenalty", name: "Goal Penalty", group: "instant" },
  { key: "battlecricket", name: "Battle Cricket", group: "instant" },
  { key: "spinstrike", name: "Spin Strike", group: "lottery" },
  { key: "doubleroll", name: "Double Roll", group: "lottery" },
  { key: "bozo", name: "Bozó Brasileiro", group: "lottery" },
  { key: "magicdice", name: "Magic Dice", group: "lottery" },
  { key: "rps", name: "Rock Paper Scissors", group: "lottery" },
  { key: "colorspin", name: "Color Spin", group: "lottery" },
  { key: "cricketwheel", name: "Cricket Wheel", group: "lottery" },
  { key: "dreamwheel", name: "Dream Wheel", group: "lottery" },
  { key: "bigsmall", name: "Big Small", group: "lottery" },
  { key: "sevenupdown", name: "7 Up 7 Down (dice)", group: "lottery" },
  { key: "fishprawncrab", name: "Fish Prawn Crab", group: "lottery" },
  { key: "pokerking", name: "Poker King", group: "cards" },
  { key: "luckyball", name: "Lucky Ball", group: "lottery" },
  { key: "speedloto", name: "Speed Loto", group: "lottery" },
  { key: "colorpredict", name: "Color Prediction", group: "lottery" },
  { key: "instantlotto30", name: "Instant Lottery 30s", group: "lottery" },
  { key: "instantlotto60", name: "Instant Lottery 1 Min", group: "lottery" },
  { key: "instantlotto180", name: "Instant Lottery 3 Min", group: "lottery" },
  { key: "instantlotto300", name: "Instant Lottery 5 Min", group: "lottery" },
  { key: "quick3d90", name: "Quick 3D 1.5 Min", group: "lottery" },
  { key: "quick3d180", name: "Quick 3D 3 Min", group: "lottery" },
  { key: "quick3d300", name: "Quick 3D 5 Min", group: "lottery" },
];

export const tableName = (key) => TABLE_GAMES.find((game) => game.key === key)?.name ?? key;

const RANK = { 1: "A", 11: "J", 12: "Q", 13: "K" };
const SUIT = { spades: "♠", hearts: "♥", clubs: "♣", diamonds: "♦" };
export const cardText = (card) => (card ? `${RANK[card.rank] ?? card.rank}${SUIT[card.suit]}` : "");
const hand = (cards = []) => cards.map(cardText).join(" ");

/** A settled round's cards in one line, per game. */
export const describeResult = (game, result) => {
  if (!result) return "—";
  switch (game) {
    case "andarbahar":
      return `Joker ${cardText(result.joker)} · ${result.count} cards`;
    case "teenpatti":
    case "muflis":
      return `A ${hand(result.cards.a)} (${result.hands.a}) · B ${hand(result.cards.b)} (${result.hands.b})`;
    case "lucky7":
    case "updown7":
    case "aaa":
      return `Card ${cardText(result.card)}`;
    case "colorpredict":
    case "instantlotto30":
    case "instantlotto60":
    case "instantlotto180":
    case "instantlotto300":
      return `Number ${result.number}${result.colours ? ` · ${result.colours.join(" + ")}` : ""}`;
    case "quick3d90":
    case "quick3d180":
    case "quick3d300":
      return `A ${result.digits?.[0]} · B ${result.digits?.[1]} · C ${result.digits?.[2]}`;
    case "goalpenalty":
      return `${result.outcome} · kick ${result.aim}, keeper ${result.dive}`;
    case "bozo":
      return `${(result.dice ?? []).join(", ")} (red ${result.dice?.[2]}) · total ${result.total}`;
    case "magicdice":
      return `${(result.dice ?? []).join(", ")} · total ${result.total}`;
    case "rps":
      return `House threw ${result.house}`;
    case "nonstopmatch":
      return `Home ${result.home?.rank} v Away ${result.away?.rank} · ${result.winner}`;
    case "luckyball":
      return `Ball ${result.number}`;
    case "spinstrike":
    case "doubleroll":
      return `${result.colour} · pocket ${result.pocket}`;
    case "battlecricket":
      return result.outcome === "w" ? "Wicket" : `${result.label} run${result.label === "1" ? "" : "s"}`;
    case "findthestone":
      return `Stone in hand ${result.stone + 1}`;
    case "redblack":
      return `${hand(result.cards)} · ${result.reds} red`;
    case "dtl":
      return `D ${cardText(result.cards.dragon)} · T ${cardText(result.cards.tiger)} · L ${cardText(result.cards.lion)}`;
    case "dragontiger":
      return `D ${cardText(result.cards.dragon)} · T ${cardText(result.cards.tiger)}`;
    case "baccarat":
    case "baccaratlive":
      return `P ${hand(result.cards.player)} (${result.totals.player}) · B ${hand(result.cards.banker)} (${result.totals.banker})`;
    case "blackjack":
      return `P ${hand(result.cards.player)} (${result.totals.player}) · D ${hand(result.cards.dealer)} (${result.totals.dealer})`;
    case "colorspin":
      return `${result.colour} · segment ${result.segment}`;
    case "cricketwheel":
      return `${result.shot} · segment ${result.segment}`;
    case "pokerking":
      return `${result.card} (${result.team} team)`;
    case "dreamwheel":
      return `${result.symbol}${result.bonus ? ` x${result.bonus.value}${result.bonus.two != null ? " (super wheel)" : ""}` : ""} · boost ${result.boost?.symbol} x${result.boost?.k}`;
    case "sevenupdown":
      return `${(result.dice ?? []).join(" + ")} = ${result.total} (${result.winner})`;
    case "bigsmall":
      return `${(result.dice ?? []).join(", ")} · total ${result.total} (${result.winner})`;
    case "fishprawncrab":
      return (result.dice ?? []).join(", ");
    case "speedloto":
      return `${(result.balls ?? []).join(", ")} · sum ${result.sum} (${result.band})`;
    default:
      return "";
  }
};

// What each main bet does if a main result comes up: win, push (stake back) or half back.
const TIE_RULES = { dragontiger: { tie: "half" }, teenpatti: { tie: "push" }, muflis: { tie: "push" }, baccarat: { tie: "push" }, baccaratlive: { tie: "push" }, blackjack: { push: "push" } };
export const mainVerdict = (game, outcome, betKey) => {
  if (betKey === outcome) return "win";
  const rule = TIE_RULES[game]?.[outcome];
  return rule && !["tie", "push"].includes(betKey) ? rule : "lose";
};
