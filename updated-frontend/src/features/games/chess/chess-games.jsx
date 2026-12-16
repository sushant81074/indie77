import { cardGameApi } from "@/api/games";

// The chess games, one per variant, each with tables by time control. Every
// game: two players, a clock each (minutes plus seconds added per move), the
// winner takes the pool (less the fee) and a draw splits it.

const COMMON = (
  <>
    <p>Two players; white moves first (who plays white is drawn). Each side has its own clock: the minutes shown, plus the seconds added after every move. Run out of time and you lose, unless your opponent has too little left to ever mate (then it is a draw).</p>
    <p>Tap a piece, then a highlighted square. You can offer a draw with a move; your opponent accepts on their move or declines by moving. Resigning or leaving hands your opponent the game. The winner takes the pool less the fee; a draw splits it.</p>
  </>
);

const chess = (key, title, blurb, rules) => ({
  key,
  chess: true,
  api: cardGameApi(key),
  title,
  blurb,
  rules: (
    <>
      {rules}
      {COMMON}
    </>
  ),
});

export const CHESS_GAMES = {
  chess: chess(
    "chess",
    "Chess",
    "Classic chess against a live opponent: bullet, blitz, rapid and classical tables.",
    <p>Standard chess rules: checkmate wins. Stalemate, too little material, fifty moves without a capture or pawn move, or the same position three times is a draw. Castling, en passant and promotion as usual.</p>,
  ),
  chess960: chess(
    "chess960",
    "Chess960",
    "Fischer Random: the back rank is shuffled every game, so opening theory is out and pure play is in.",
    <p>The pieces behind the pawns start in one of 960 shuffled orders (bishops on opposite colours, the king between the rooks), mirrored for black. Otherwise normal chess. Castling puts the king and rook on the same squares as usual (king to g or c, rook to f or d): tap the king, then its castling square or the rook.</p>,
  ),
  threecheck: chess(
    "threecheck",
    "Three-check",
    "Checkmate wins, and so does putting the enemy king in check three times.",
    <p>Normal chess, but the third check you give wins the game outright. The number of checks each side has given shows next to the names.</p>,
  ),
  kingofthehill: chess(
    "kingofthehill",
    "King of the Hill",
    "March your king to the centre: reaching d4, e4, d5 or e5 wins.",
    <p>Normal chess, plus a second way to win: bring your king safely to one of the four centre squares (marked on the board).</p>,
  ),
  atomic: chess(
    "atomic",
    "Atomic Chess",
    "Every capture explodes. Blow up the enemy king to win.",
    <p>A capture removes the capturing piece and every piece next to the square, except pawns. Kings can't capture. Destroying the enemy king, directly or by a blast next to it, wins; a move that would blow up your own king is not allowed. Touching kings can't check each other.</p>,
  ),
  crazyhouse: chess(
    "crazyhouse",
    "Crazyhouse",
    "Pieces you capture change sides: drop them back onto the board as your own.",
    <p>A captured piece goes to your pocket in your colour (a promoted piece returns as a pawn). Instead of moving, you may drop a pocket piece on any empty square; pawns can't be dropped on the first or last rank. Checkmate wins.</p>,
  ),
  antichess: chess(
    "antichess",
    "Antichess",
    "Lose to win: give away all your pieces. Captures are compulsory.",
    <p>If you can capture, you must (any capture you like). There is no check: the king is an ordinary piece and may be taken, and pawns may promote to a king. You win by losing all your pieces, or by having no legal move.</p>,
  ),
  horde: chess(
    "horde",
    "Horde",
    "White's army of 36 pawns against black's full set.",
    <p>White has 36 pawns and no king; black has the usual pieces. White's pawns on the first rank may move two squares too. Black wins by capturing every white piece; white wins by checkmating black.</p>,
  ),
  racingkings: chess(
    "racingkings",
    "Racing Kings",
    "No captures of kings, no checks: race your king to the last rank.",
    <p>Both sides start on the first two ranks. Moves that give check are not allowed. The first king to reach the eighth rank wins, but if white gets there first, black has one move to reach it too and make it a draw.</p>,
  ),
};
