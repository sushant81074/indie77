// The casino tables against the dealer: names, felts and rules shown on the page.
export const DEALER_GAMES = {
  threecard: {
    name: "Three Card Poker",
    felt: "from-emerald-800 to-emerald-950",
    rules: [
      "Place an Ante (and Pair Plus if you like). You and the dealer get three cards. Play (another Ante) or fold.",
      "The dealer needs Queen high to qualify: if not, the Ante pays 1:1 and the Play is returned. Otherwise the better hand wins both 1:1; a tie is returned.",
      "Ante Bonus, whatever the dealer has: straight 1:1, three of a kind 4:1, straight flush 5:1. Pair Plus: pair 1:1, flush 4:1, straight 6:1, trips 30:1, straight flush 40:1 (a fold loses it).",
      "Hands: straight flush, three of a kind, straight, flush, pair, high card (A-2-3 is a straight).",
    ],
  },
  uth: {
    name: "Ultimate Texas Hold'em",
    felt: "from-sky-800 to-slate-950",
    rules: [
      "Ante and an equal Blind (Trips optional). Two cards each, five on the board. Before the flop bet 4x or 3x the Ante, or check; after the flop 2x or check; after the river 1x or fold. One Play bet in all.",
      "The dealer needs a pair: if not, the Ante is returned. The better hand wins the Play 1:1 and the Ante 1:1; the Blind pays on a straight or better (straight 1:1, flush 3:2, full house 3:1, four of a kind 10:1, straight flush 50:1, royal 500:1), else is returned. A tie returns everything.",
      "Trips pays on your final hand: trips 3:1, straight 4:1, flush 7:1, full house 8:1, quads 30:1, straight flush 40:1, royal 50:1 (a fold loses it).",
    ],
  },
  casinoholdem: {
    name: "Casino Hold'em",
    felt: "from-teal-800 to-teal-950",
    rules: [
      "Place an Ante. Two cards each and the flop. Call (2x the Ante) or fold; then the turn and river.",
      "The dealer needs a pair of fours: if not, the Ante pays by the table and the Call is returned. Otherwise the better hand wins: the Ante by the table, the Call 1:1. A tie returns both.",
      "Ante table: straight or less 1:1, flush 2:1, full house 3:1, four of a kind 10:1, straight flush 20:1, royal 100:1.",
    ],
  },
  caribbean: {
    name: "Caribbean Stud Poker",
    felt: "from-cyan-800 to-blue-950",
    rules: [
      "Place an Ante. Five cards each; one of the dealer's is shown. Raise (2x the Ante) or fold.",
      "The dealer needs Ace-King or better: if not, the Ante pays 1:1 and the Raise is returned. Otherwise the better hand wins the Ante 1:1 and the Raise by the table.",
      "Raise table: pair or less 1:1, two pair 2:1, trips 3:1, straight 4:1, flush 5:1, full house 7:1, quads 20:1, straight flush 50:1, royal 100:1.",
    ],
  },
  letitride: {
    name: "Let It Ride",
    felt: "from-violet-800 to-violet-950",
    rules: [
      "Place three equal bets. Three cards each and two community cards. Pull back the first bet or let it ride; a community card turns; pull back the second or let it ride; the last card turns. The third bet always rides.",
      "What rides pays on your five-card hand: tens or better 1:1, two pair 2:1, trips 3:1, straight 5:1, flush 8:1, full house 11:1, quads 50:1, straight flush 200:1, royal 1000:1.",
    ],
  },
  war: {
    name: "Casino War",
    felt: "from-rose-800 to-rose-950",
    rules: [
      "One card each against the dealer's; aces are high. Higher wins 1:1.",
      "On a tie, go to war (a second bet as big as the first): three cards are burned, one more each; if yours is as high or higher, the war bet wins 1:1 and your first bet is returned; otherwise both are lost. Or surrender for half your bet back.",
      "The Tie bet pays 10:1 when the first cards tie.",
    ],
  },
  paigow: {
    name: "Pai Gow Poker",
    felt: "from-amber-800 to-amber-950",
    rules: [
      "53 cards with one joker (an ace, or it completes a straight or flush). Seven cards each: set a five-card hand and a two-card hand; the five-card hand must rank higher.",
      "Each hand is compared with the dealer's (set by the house way). Win both: 1:1 less 5%. Win one: push. Lose both: lose. Equal hands go to the dealer.",
      "Out of time, or tap House way: your hands are set the dealer's way.",
    ],
  },
};
