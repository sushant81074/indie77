import { useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { gameCategories } from "@/config/catalog";
import { exchangeSportName, sportTabCodes } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { useGameOff } from "@/features/games/shared/game-switch";
import { usePopularGames } from "@/features/games/shared/popular";
import { marketFlag, priceText } from "@/features/sports/labels";
import { outcomesOf } from "@/features/sports/parts";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";

// Pieces the casino skins' homes share: game tiles, rows that scroll sideways, match cards with
// their prices, and the banner. Each home passes its own classes; all art is our own (each
// game's own portrait art; the banners are drawn in CSS around it).

export const gamesOf = (id) => gameCategories.find((c) => c.id === id)?.games ?? [];
export const liveGames = () => gamesOf("tables");
const two = (n) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const startText = (iso) => {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** The most played games, then the rest of the catalogue, without repeats. */
export function useTopGames(count = 16) {
  const popular = usePopularGames(count).map(({ game }) => game);
  return useMemo(() => {
    const seen = new Set(popular.map((g) => g.id));
    const rest = gameCategories.flatMap((c) => c.games).filter((g) => !g.comingSoon && !seen.has(g.id) && seen.add(g.id));
    return [...popular, ...rest].slice(0, count);
  }, [popular, count]);
}

/** Matches in play first, then by sport and start time. */
export function useTopMatches(fixtures, count = 12) {
  return useMemo(() => {
    const order = (code) => sportTabCodes.indexOf(code) + 1 || 999;
    return [...(fixtures ?? [])].sort((a, b) => Number(b.inPlay) - Number(a.inPlay) || order(a.sport) - order(b.sport) || new Date(a.startTime) - new Date(b.startTime)).slice(0, count);
  }, [fixtures, count]);
}

/** A game: its art in a box of the skin's shape, the name (and a line under it) inside or below. */
export function GameTile({ game, className, boxClass, nameClass, subClass, name = "over", sub }) {
  const isAuthenticated = useIsAuthenticated();
  const off = useGameOff(game.id);
  const art = useGameArt();
  return (
    <Link
      to={guestTo(game.path, isAuthenticated)}
      onClick={(event) => off && event.preventDefault()}
      aria-disabled={off || undefined}
      className={cn("group block shrink-0 snap-start", off && "cursor-not-allowed", className)}
    >
      <span className={cn("relative block aspect-[3/4] overflow-hidden bg-sk-head", boxClass)}>
        <img src={art(game)} alt={game.name} loading="lazy" className={cn("size-full object-cover transition-transform duration-300 group-hover:scale-105", (off || game.comingSoon) && "opacity-50 grayscale-[40%]")} />
        {(off || game.comingSoon) && <span className="absolute inset-x-0 top-0 bg-black/70 py-0.5 text-center text-[10px] font-bold uppercase text-white">{off ? "Maintenance" : "Coming soon"}</span>}
        {name === "over" && (
          <span className="absolute inset-x-0 bottom-0 flex flex-col items-center bg-gradient-to-t from-black/85 via-black/40 to-transparent px-1.5 pb-2 pt-8 text-center">
            <span className={cn("line-clamp-2 text-sm font-extrabold uppercase leading-tight text-white", nameClass)}>{game.name}</span>
            {sub && <span className={cn("mt-0.5 truncate text-[10px] uppercase text-white/70", subClass)}>{sub}</span>}
          </span>
        )}
      </span>
      {name === "below" && <span className={cn("mt-1.5 block truncate text-xs font-semibold text-sk-text", nameClass)}>{game.name}</span>}
    </Link>
  );
}

/** A row that scrolls sideways; `head` gets the two arrow buttons to place where the skin puts them. */
export function SideRow({ head, className, trackClass, children }) {
  const track = useRef(null);
  const step = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: "smooth" });
  const arrows = {
    prev: (cls) => (
      <button type="button" onClick={() => step(-1)} aria-label="Previous" className={cls}>
        <ChevronLeft className="size-4" />
      </button>
    ),
    next: (cls) => (
      <button type="button" onClick={() => step(1)} aria-label="Next" className={cls}>
        <ChevronRight className="size-4" />
      </button>
    ),
  };
  return (
    <section className={className}>
      {head(arrows)}
      <div ref={track} className={cn("flex snap-x gap-2 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", trackClass)}>
        {children}
      </div>
    </section>
  );
}

/**
 * A match's prices as the skin draws them: `box` each price's box, `label` the line under (or over)
 * the price. Picking one opens the match with the bet ready.
 */
export function MatchPrices({ fixture, className, box, price, label, labels = "code" }) {
  const navigate = useNavigate();
  const market = fixture.headline;
  const flag = marketFlag(market);
  const outcomes = outcomesOf(fixture).filter(([code, selection]) => code !== "X" || selection);
  return (
    <div className={cn("relative z-10 grid gap-2", outcomes.length === 3 ? "grid-cols-3" : "grid-cols-2", className)}>
      {outcomes.map(([code, selection, name]) => {
        const value = selection?.back ?? null;
        const off = !value || Boolean(flag);
        return (
          <button
            key={code}
            type="button"
            disabled={off}
            onClick={() => navigate(`/sports/${fixture.id}`, { state: { pick: { marketId: market.id, side: "BACK", selectionId: selection.id, price: value } } })}
            className={cn("flex min-w-0 flex-col items-center justify-center transition-[filter] enabled:hover:brightness-125 disabled:opacity-60", box)}
          >
            <span className={cn("font-medium tabular-nums text-sk-odds", price)}>{flag ? <Lock className="size-3.5" /> : value ? priceText(value) : "–"}</span>
            <span className={cn("truncate text-xs text-sk-sub", label)}>{labels === "code" ? code : code === "X" ? "Draw" : name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The sport's name for a card's head line. */
export const sportLine = (fixture) => [exchangeSportName(fixture.sport), fixture.competition].filter(Boolean).join(". ");

/** A banner drawn in CSS: the skin's background, two or three of our game posters on the right, the words on the left. */
export function DrawnBanner({ className, bg, children, posters = 3, posterClass }) {
  const art = useGameArt();
  const games = usePopularGames(posters).map(({ game }) => game);
  return (
    <div className={cn("relative overflow-hidden", bg, className)}>
      <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[55%] items-center justify-end gap-3 pr-6 sm:flex">
        {games.map((game, i) => (
          <img
            key={game.id}
            src={art(game)}
            alt=""
            className={cn("w-[24%] max-w-[170px] rounded-lg shadow-[0_12px_30px_rgba(0,0,0,.5)]", i === 1 ? "-translate-y-3 scale-110" : "rotate-[-4deg] opacity-90", i === 2 && "rotate-[5deg]", posterClass)}
          />
        ))}
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}
