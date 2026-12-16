import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Flame, Lock, Radio, Trophy } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { SkinTile } from "@/app/layout/skins/parts";
import { useBrand } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { exchangeSportName } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { usePopularGames } from "@/features/games/shared/popular";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { inSport, marketFlag, priceText, scoreText } from "@/features/sports/labels";
import { outcomesOf } from "@/features/sports/parts";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/ui/skeleton";
import { BannerSlot } from "@/features/home/SiteBanners";

// The 1xbt home (brand layout "onex"), as the reference sportsbook's: a banner, a row of top
// games, the LIVE and SPORTS boards (league rows over white match rows with 1 / X / 2 prices),
// then each genre of games as a sliding row.

const PANEL = "overflow-hidden rounded-lg bg-sk-panel";
const BAR = "flex h-11 items-center gap-2 bg-sk-bar px-3 text-sk-bar-fg";

/** The banner: a few of the most played games, turning every six seconds. */
function Banner() {
  const games = usePopularGames(5).map(({ game }) => game);
  const art = useGameArt();
  const navigate = useNavigate();
  const { name } = useBrand();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (games.length < 2) return undefined;
    const id = setInterval(() => setAt((i) => (i + 1) % games.length), 6000);
    return () => clearInterval(id);
  }, [games.length]);
  if (games.length === 0) return null;
  const game = games[at % games.length];
  return (
    <section className="relative h-[150px] overflow-hidden rounded-lg bg-sk-bar text-sk-bar-fg sm:h-[200px]">
      <img key={game.id} src={art(game)} alt="" className="absolute inset-y-0 right-0 h-full w-[70%] animate-in fade-in object-cover duration-700 [mask-image:linear-gradient(90deg,transparent,#000_35%)]" />
      <div className="relative flex h-full max-w-[60%] flex-col justify-center gap-2 px-4 sm:px-8">
        <p className="text-xs font-bold uppercase tracking-widest opacity-70">{name} casino</p>
        <p className="text-lg font-bold uppercase leading-tight sm:text-3xl">{game.name}</p>
        <button type="button" onClick={() => navigate(game.path)} className="mt-1 h-8 w-fit rounded-lg bg-sk-go px-5 text-sm font-medium uppercase text-sk-go-fg hover:brightness-110">
          Play now
        </button>
      </div>
      <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
        {games.map((g, i) => (
          <button key={g.id} type="button" aria-label={`Show ${g.name}`} onClick={() => setAt(i)} className={cn("h-1.5 rounded-full bg-white/50 transition-all", i === at % games.length ? "w-5 bg-white" : "w-1.5")} />
        ))}
      </div>
    </section>
  );
}

/** A row of games that slides sideways, 190 × 126 tiles. */
function GameRow({ title, icon, games, more }) {
  if (games.length === 0) return null;
  return (
    <section className={PANEL}>
      <header className={BAR}>
        {icon}
        <h2 className="flex-1 truncate text-sm font-medium uppercase">{title}</h2>
        {more && (
          <Link to={more.to} className="flex items-center gap-0.5 rounded-md bg-white/10 px-2 py-1 text-xs hover:bg-white/20">
            {more.label}
            <ChevronRight className="size-3.5" />
          </Link>
        )}
      </header>
      <div className="flex gap-2 overflow-x-auto p-2 scrollbar-thin">
        {games.map((game) => (
          <SkinTile key={game.id} game={game} className="h-[100px] w-[150px] shrink-0 rounded-lg bg-sk-bar sm:h-[126px] sm:w-[190px]" />
        ))}
      </div>
    </section>
  );
}

const two = (n) => String(n).padStart(2, "0");

/** One match: when (or the score), the two sides, and the back price on 1, X and 2. */
function MatchLine({ fixture }) {
  const navigate = useNavigate();
  const market = fixture.headline;
  const flag = marketFlag(market);
  const start = new Date(fixture.startTime);
  const score = fixture.inPlay ? scoreText(fixture.scoreboard) : null;
  return (
    <article className="relative flex h-20 items-center gap-2 border-b border-sk-line bg-sk-row px-3 text-sk-row-fg last:border-b-0 hover:brightness-[.98]">
      <div className="w-12 shrink-0 text-xs leading-4 text-sk-sub sm:w-14">
        {fixture.inPlay ? (
          <span className="font-bold uppercase text-destructive">Live</span>
        ) : (
          <>
            <span className="block">
              {two(start.getDate())}.{two(start.getMonth() + 1)}
            </span>
            <span className="block font-medium">
              {two(start.getHours())}:{two(start.getMinutes())}
            </span>
          </>
        )}
      </div>
      <Link to={`/sports/${fixture.id}`} className="min-w-0 flex-1 text-sm leading-5 after:absolute after:inset-0">
        <span className="block truncate font-medium">{fixture.home}</span>
        <span className="block truncate font-medium">{fixture.away}</span>
        {score && <span className="block truncate text-xs text-sk-sub">{score}</span>}
      </Link>
      <div className="relative z-10 grid w-[150px] shrink-0 grid-cols-3 gap-1 sm:w-[204px]">
        {outcomesOf(fixture).map(([code, selection, name]) => {
          const price = selection?.back;
          const off = !price || Boolean(flag);
          return (
            <button
              key={code}
              type="button"
              disabled={off}
              aria-label={`Back ${name}${price ? ` at ${priceText(price)}` : ""}`}
              onClick={() => navigate(`/sports/${fixture.id}`, { state: { pick: { marketId: market.id, side: "BACK", selectionId: selection.id, price } } })}
              className="flex h-9 items-center justify-center rounded-md bg-sk-cell text-[13px] font-bold tabular-nums text-sk-cell-fg transition-colors enabled:hover:bg-sk-blue enabled:hover:text-sk-blue-fg disabled:opacity-60"
            >
              {flag ? <Lock className="size-3.5" /> : price ? priceText(price) : "–"}
            </button>
          );
        })}
      </div>
    </article>
  );
}

/** LIVE or SPORTS: the matches by sport and league, a light league row over its matches. */
function Board({ title, icon, fixtures, live, limit = 14 }) {
  const [sport, setSport] = useState("ALL");
  const mine = useMemo(
    () =>
      (fixtures ?? [])
        .filter((f) => (live ? f.inPlay : !f.inPlay))
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime)),
    [fixtures, live],
  );
  const sports = [...new Set(mine.map((f) => f.sport))];
  const shown = mine.filter((f) => sport === "ALL" || inSport(f, sport)).slice(0, limit);
  const leagues = [];
  for (const f of shown) {
    const key = `${f.sport}|${f.competition || "Other"}`;
    const group = leagues.find((g) => g.key === key);
    if (group) group.matches.push(f);
    else leagues.push({ key, sport: f.sport, name: f.competition || exchangeSportName(f.sport), matches: [f] });
  }

  return (
    <section className={PANEL}>
      <header className={BAR}>
        {icon}
        <h2 className="text-sm font-medium uppercase">{title}</h2>
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto scrollbar-thin">
          {sports.length > 1 &&
            ["ALL", ...sports].map((code) => (
              <button key={code} type="button" onClick={() => setSport(code)} title={code === "ALL" ? "All sports" : exchangeSportName(code)} className={cn("flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs", sport === code ? "bg-white/20" : "hover:bg-white/10")}>
                {code === "ALL" ? "All" : <SportIcon code={code} className="size-4" />}
              </button>
            ))}
        </div>
        <Link to={live ? "/sports?view=inplay" : "/sports"} className="flex shrink-0 items-center gap-0.5 rounded-md bg-white/10 px-2 py-1 text-xs hover:bg-white/20">
          All
          <ChevronRight className="size-3.5" />
        </Link>
      </header>
      {!fixtures ? (
        <Skeleton className="h-40 rounded-none" />
      ) : leagues.length === 0 ? (
        <p className="bg-sk-row px-4 py-8 text-center text-sm text-sk-muted">{live ? "No matches in play right now." : "No upcoming matches."}</p>
      ) : (
        leagues.map((league) => (
          <div key={league.key}>
            <div className="flex h-[50px] items-center gap-2 border-b border-sk-line bg-sk-head px-3 text-sk-head-fg">
              <SportIcon code={league.sport} className="size-4 shrink-0" />
              <p className="min-w-0 flex-1 truncate text-sm font-medium">{league.name}</p>
              <div className="grid w-[150px] shrink-0 grid-cols-3 gap-1 text-center text-xs font-bold sm:w-[204px]">
                <span>1</span>
                <span>X</span>
                <span>2</span>
              </div>
            </div>
            {league.matches.map((f) => (
              <MatchLine key={f.id} fixture={f} />
            ))}
          </div>
        ))
      )}
    </section>
  );
}

export default function OnexHome() {
  const sports = useHomeSports();
  const popular = usePopularGames(14).map(({ game }) => game);

  return (
    <div className="space-y-2">
      <BannerSlot className="h-[150px] sm:h-[200px]">
        <Banner />
      </BannerSlot>
      <GameRow title="Top games" icon={<Flame className="size-4" />} games={popular} more={{ to: "/casino-list", label: "All" }} />
      {!sports.off &&
        (sports.isAuthenticated ? (
          <>
            <Board title="Live" icon={<Radio className="size-4" />} fixtures={sports.fixtures} live />
            <Board title="Sports" icon={<Trophy className="size-4" />} fixtures={sports.fixtures} />
          </>
        ) : (
          <Link to="/login" className={cn(PANEL, "flex items-center gap-3 bg-sk-row p-4 text-sk-row-fg hover:brightness-[.98]")}>
            <Trophy className="size-6 shrink-0 text-sk-panel-fg" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Live and upcoming matches</span>
              <span className="block text-sm text-sk-muted">Log in to see the prices on cricket, football, tennis and more.</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-sk-muted" />
          </Link>
        ))}
      {gameCategories
        .filter((category) => category.games.length > 0)
        .map((category) => {
          const Icon = category.icon;
          return <GameRow key={category.id} title={category.title} icon={<Icon className="size-4" />} games={category.games.slice(0, 16)} more={{ to: `/casino-list?cat=${category.id}`, label: `All ${category.games.length}` }} />;
        })}
    </div>
  );
}
