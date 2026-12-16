import { useEffect, useRef } from "react";
import { Flame } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { useExchange, useSkin } from "@/config/brand";
import FairplayHome from "@/features/home/FairplayHome";
import OnexHome from "@/features/home/OnexHome";
import HyperHome from "@/features/home/HyperHome";
import ParimthHome from "@/features/home/ParimthHome";
import TopNavHome from "@/features/home/TopNavHome";
import FreshHome from "@/features/home/FreshHome";
import IndieHome from "@/features/home/IndieHome";
import JackHome from "@/features/home/JackHome";
import MystakeHome from "@/features/home/MystakeHome";
import DonHome from "@/features/home/DonHome";
import KasinoHome from "@/features/home/KasinoHome";
import WinstlerHome from "@/features/home/WinstlerHome";
import { cn } from "@/lib/utils";
import { LatestEvents } from "@/features/sports/LatestEvents";
import { gameCategories } from "@/config/catalog";
import { usePopularGames } from "@/features/games/shared/popular";
import { GameTile } from "@/features/home/GameTile";
import { HomeSports, SportChips, useHomeSports } from "@/features/sports/HomeSports";
import { BannerSlot } from "@/features/home/SiteBanners";

const POPULAR = "popular";

/** The genres as one line that slides sideways; each goes straight to its section.
 *  `exchange`: a saffron strip of plain buttons, the genre's mark before its name. */
function GenreSlider({ onJump, exchange = false }) {
  if (exchange) {
    const item = "flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-2 text-sm font-bold uppercase text-white hover:bg-black/10";
    return (
      <nav aria-label="Games by genre" className="flex overflow-x-auto bg-exch-slate scrollbar-thin">
        <button type="button" onClick={() => onJump(POPULAR)} className={cn(item, "bg-primary")}>
          <Flame className="size-4" />
          Most Popular
        </button>
        {gameCategories
          .filter((category) => category.games.length > 0)
          .map((category) => {
            const Icon = category.icon;
            return (
              <button key={category.id} type="button" onClick={() => onJump(category.id)} className={item}>
                <Icon className="size-4" />
                {category.title}
              </button>
            );
          })}
      </nav>
    );
  }
  const chip = "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors";
  return (
    <nav aria-label="Games by genre" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:-mx-8 lg:px-8">
      <button type="button" onClick={() => onJump(POPULAR)} className={`${chip} border-primary bg-primary text-primary-foreground hover:bg-primary/90`}>
        <Flame className="size-4" />
        Most Popular
      </button>
      {gameCategories.map((category) => {
        const Icon = category.icon;
        return (
          <button key={category.id} type="button" onClick={() => onJump(category.id)} className={`${chip} border-border bg-card/70 text-muted-foreground hover:border-primary/40 hover:text-foreground`}>
            <Icon className="size-4" />
            {category.title}
          </button>
        );
      })}
    </nav>
  );
}

const SECTION = "scroll-mt-[calc(var(--shell-topbar-height)+1.5rem)]";
// The exchange layout: slate title bars over tight grids of tiles.
const EXCHANGE_SECTION = "scroll-mt-[calc(var(--shell-topbar-height)+0.5rem)]";
const EXCHANGE_GRID = "grid grid-cols-3 gap-[3px] bg-table p-[3px] sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8";

function SectionHeading({ title, description }) {
  return (
    <div className="mb-4 border-l-2 border-primary pl-3">
      <h2 className="text-xl font-semibold md:text-2xl">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

/** The most opened games, one row that slides sideways (a grid in the exchange layout). */
function PopularGames({ sectionRef, exchange }) {
  const games = usePopularGames(10);
  if (games.length === 0) return null;
  if (exchange) {
    return (
      <section ref={sectionRef} className={EXCHANGE_SECTION}>
        <h2 className="panel-title">Most Popular</h2>
        <div className={EXCHANGE_GRID}>
          {games.map(({ game }) => (
            <GameTile key={game.id} game={game} />
          ))}
        </div>
      </section>
    );
  }
  return (
    <section ref={sectionRef} className={SECTION}>
      <SectionHeading title="Most Popular" description="The games players are opening most right now" />
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 lg:-mx-8 lg:px-8">
        {games.map(({ game, rank }) => (
          <div key={game.id} className="relative w-36 shrink-0 sm:w-40 lg:w-44">
            <GameTile game={game} />
            {rank && <span className="pointer-events-none absolute left-2 top-2 flex size-7 items-center justify-center rounded-full bg-primary font-display text-xs font-bold text-primary-foreground shadow-glow">{rank}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

function CategorySection({ category, sectionRef, exchange }) {
  if (exchange) {
    return (
      <section ref={sectionRef} className={EXCHANGE_SECTION}>
        <h2 className="panel-title">
          {category.title}
          <span className="text-xs font-normal opacity-80">{category.games.length} games</span>
        </h2>
        <div className={EXCHANGE_GRID}>
          {category.games.map((game) => (
            <GameTile key={game.id} game={game} />
          ))}
        </div>
      </section>
    );
  }
  return (
    <section ref={sectionRef} className={SECTION}>
      <SectionHeading title={category.title} description={category.description} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {category.games.map((game) => (
          <GameTile key={game.id} game={game} />
        ))}
      </div>
    </section>
  );
}

// The dashboard, top to bottom: the sports line (in-play, fantasy, each sport), the matches
// with their prices, then every game: the genre slider, the most popular, and each genre's
// games in its own section. A genre in the slider goes straight to its section.
// The exchange layout: the sport tabs over the match table, then the casino
// grids; its menus link genres as `?genre=<id>`, which opens at that genre.
export default function HomePage() {
  const skin = useSkin();
  // The exchange skins have homes of their own.
  if (skin === "onex") return <OnexHome />;
  if (skin === "fairplay") return <FairplayHome />;
  if (skin === "hyper") return <HyperHome />;
  if (skin === "parimth") return <ParimthHome />;
  if (skin === "winstler") return <WinstlerHome />;
  if (skin === "frestbt") return <FreshHome />;
  if (skin === "jackofalltrades") return <JackHome />;
  if (skin === "mystakebt") return <MystakeHome />;
  if (skin === "donbt") return <DonHome />;
  if (skin === "kasino") return <KasinoHome />;
  if (skin === "indie") return <IndieHome />;
  if (["jetsetspn", "goldenbt", "rolletto"].includes(skin)) return <TopNavHome />;
  return <BaseHome />;
}

function BaseHome() {
  const sports = useHomeSports();
  const exchange = useExchange();
  const sectionRefs = useRef({});
  const jumpTo = (id) => sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  const refFor = (id) => (node) => {
    sectionRefs.current[id] = node;
  };
  const [params] = useSearchParams();
  const genre = params.get("genre");
  useEffect(() => {
    if (genre) sectionRefs.current[genre]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [genre]);

  if (exchange) {
    // The exchange's home: the current matches (wide screens; phones have them under the
    // top bar), the sport tabs over the match table, then every game as one grid of tiles.
    return (
      // Phones: edge to edge under the tab bar, as the exchange's app is.
      <div className="max-md:-mx-[5px] max-md:-mt-1 sm:max-md:-mx-1.5">
        <BannerSlot className="mb-1.5 rounded-none h-[120px] sm:h-[180px] md:h-[220px]" />
        <div className="mb-1 hidden md:block">
          <LatestEvents fixtures={sports.fixtures} />
        </div>
        <HomeSports sports={sports} />
        {/* The games, as the LOGO lobby has them: the genre strip, the most popular, then each genre. */}
        <div className="mt-1.5 space-y-[3px] xl:mt-2">
          <GenreSlider onJump={jumpTo} exchange />
          <PopularGames sectionRef={refFor(POPULAR)} exchange />
          {gameCategories
            .filter((category) => category.games.length > 0)
            .map((category) => (
              <CategorySection key={category.id} category={category} sectionRef={refFor(category.id)} exchange />
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-5 sm:space-y-6">
        <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]" />
        <SportChips sports={sports} />
        <HomeSports sports={sports} />
        <GenreSlider onJump={jumpTo} />
      </div>
      <PopularGames sectionRef={refFor(POPULAR)} />
      {gameCategories.map((category) => (
        <CategorySection key={category.id} category={category} sectionRef={refFor(category.id)} />
      ))}
    </div>
  );
}
