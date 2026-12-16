import { Link, useParams, useSearchParams } from "react-router-dom";

import {
  GAME_LISTS,
  allCasinoGames,
  casinoGroups,
} from "@/config/casino-groups";
import { useGameOff } from "@/features/games/shared/game-switch";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { useGameArt, useIsBannerArt } from "@/config/game-art";
import { guestTo } from "@/app/routes/open-paths";

// The exchange's casino lists: "Our Casino" with its category column (All
// Casino, then each genre of ours: Crash Games, Multiplayer, Chess, …) beside the tiles, and the plain tile grids
// for crash, virtual, live casino, slots and lottery. Tiles are the cover art
// alone; a visitor is sent to log in.

function ArtTile({ game }) {
  const artOf = useGameArt();
  const isBanner = useIsBannerArt();
  const isAuthenticated = useIsAuthenticated();
  const off = useGameOff(game.id);
  const art = artOf(game);
  // Saffron's banners are wide; any other art keeps its 3:4 shape.
  const wide = isBanner(game);
  return (
    <Link
      to={guestTo(game.path, isAuthenticated)}
      onClick={(event) => off && event.preventDefault()}
      aria-label={game.name}
      title={game.name}
      className={cn(
        "group relative block overflow-hidden bg-black ck:rounded-lg ck:bg-sk-head ck:shadow-card ck:transition-transform ck:duration-200 ck:hover:-translate-y-1",
        off && "cursor-not-allowed",
      )}
    >
      <img
        src={art}
        alt={game.name}
        loading="lazy"
        className={cn(
          wide ? "aspect-video" : "aspect-[3/4]",
          "w-full object-cover transition-transform duration-300 group-hover:scale-105 ck:group-hover:scale-100",
          off && "opacity-50 grayscale",
        )}
      />
      {off && (
        <span className="absolute inset-x-0 top-0 bg-black/75 py-0.5 text-center text-[10px] font-bold uppercase text-white">
          Maintenance
        </span>
      )}
    </Link>
  );
}

const GRID =
  "grid grid-cols-2 gap-[3px] sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 ck:grid-cols-3 ck:gap-x-2 ck:gap-y-3 ck:sm:grid-cols-4 ck:md:grid-cols-5 ck:lg:grid-cols-6 ck:xl:grid-cols-8";

function TileGrid({ games }) {
  if (!games.length)
    return (
      <p className="bg-table px-2 py-6 text-center text-sm text-muted-foreground">
        No Record Found
      </p>
    );
  return (
    <div className={GRID}>
      {games.map((game) => (
        <ArtTile key={game.id} game={game} />
      ))}
    </div>
  );
}

/** Our Casino: the category column (a strip on phones) and that category's tables. */
export function CasinoListPage() {
  const [params, setParams] = useSearchParams();
  const groups = casinoGroups();
  const current = groups.find((g) => g.id === params.get("cat"));
  const games = current ? current.games : allCasinoGames();
  const pick = (id) => setParams(id ? { cat: id } : {}, { replace: true });
  const item = (id, label) => {
    const on = (current?.id ?? null) === id;
    return (
      <button
        key={label}
        type="button"
        onClick={() => pick(id)}
        aria-pressed={on}
        className={cn(
          "shrink-0 px-4 py-2 text-base text-white md:w-full",
          "ck:h-10 ck:w-auto ck:rounded-full ck:py-0 ck:font-semibold ck:text-foreground ck:hover:bg-sk-head ck:md:w-auto",
          on && "bg-primary/65 ck:bg-sk-head",
        )}
      >
        {label}
      </button>
    );
  };
  return (
    <div className="flex flex-col md:flex-row md:items-start ck:gap-4 ck:md:flex-col ck:md:items-stretch">
      <nav
        aria-label="Casino categories"
        className="flex overflow-x-auto bg-exch-slate md:w-[188px] md:shrink-0 md:flex-col ck:w-fit ck:max-w-full ck:gap-1 ck:rounded-full ck:bg-sk-panel ck:p-1.5 ck:shadow-card ck:[scrollbar-width:none] ck:md:w-fit ck:md:flex-row"
      >
        {item(null, "All Casino")}
        {groups.map((g) => item(g.id, g.label))}
      </nav>
      <div className="min-w-0 flex-1 md:pl-[3px] ck:md:pl-0">
        {current && (
          <h2 className="panel-title ck:mb-3 ck:flex ck:justify-start ck:items-baseline ck:gap-2 ck:bg-transparent ck:p-0 ck:text-xl ck:font-bold ck:text-foreground">
            {current.label}
            <span className="text-xs font-normal opacity-80">
              {games.length} games
            </span>
          </h2>
        )}
        <TileGrid games={games} />
      </div>
    </div>
  );
}

/** Crash, Our Virtual, Live Casino, Slot Game, Lottery: one grid each. */
export function GameListPage() {
  const { kind } = useParams();
  const list = GAME_LISTS[kind];
  if (!list)
    return (
      <p className="py-20 text-center text-muted-foreground">
        That list isn&apos;t here.
      </p>
    );
  return <TileGrid games={list.games()} />;
}
