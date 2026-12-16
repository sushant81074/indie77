import { symbolStyle } from "@/features/games/slots/slot-assets";

/** One symbol outside the reels (splash, paytable): the pack's texture, or the SVG art. */
export function SymbolArt({ art, pack, id }) {
  const texture = symbolStyle(pack, id);
  if (texture) return <div className="size-full bg-no-repeat" style={texture} />;
  const Art = art[id];
  return Art ? <Art /> : null;
}
