import { useParams } from "react-router-dom";

import { CardGamePage } from "@/features/games/cards/CardShell";
import { ChessGamePage } from "@/features/games/chess/ChessGame";
import { CHESS_GAMES } from "@/features/games/chess/chess-games";
import { canasta, handFoot } from "@/features/games/cards/canasta-games";
import { crazyEights, cribbage, goFish, oldMaid } from "@/features/games/cards/classic-games";
import { bridge, ddPinochle, euchre, hearts, pinochle, sergeantMajor, sheepshead, spades, twentyNine, whist } from "@/features/games/cards/trick-games";
import { ginRummy, straightRummy } from "@/features/games/cards/rummy-games";
import { SoloGamePage } from "@/features/games/cards/solo/SoloShell";
import { freecell, klondike, spider, twinTiles } from "@/features/games/cards/solo/solo-games";

// /cards/:game: the turn-based card games on the shared card table.
export const CARD_GAMES = { straightrummy: straightRummy, ginrummy: ginRummy, canasta, handfoot: handFoot, klondike, freecell, spider, twintiles: twinTiles, cribbage, crazyeights: crazyEights, gofish: goFish, oldmaid: oldMaid, hearts, spades, euchre, whist, sergeantmajor: sergeantMajor, pinochle, ddpinochle: ddPinochle, bridge, sheepshead, twentynine: twentyNine, ...CHESS_GAMES };

export default function CardGameRoute() {
  const { game } = useParams();
  const config = CARD_GAMES[game];
  if (!config) return <p className="py-20 text-center text-muted-foreground">That game isn&apos;t here.</p>;
  if (config.chess) return <ChessGamePage key={game} game={config} />;
  return config.solo ? <SoloGamePage key={game} game={config} /> : <CardGamePage key={game} game={config} />;
}
