import { ChevronRight, Dices, Flame, Gift, Rocket, Search, Sparkles, Ticket, Tv } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useBrand } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { sidebarSports } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { DrawnBanner, GameTile, MatchPrices, SideRow, gamesOf, sportLine, startText, useTopGames, useTopMatches } from "@/features/home/casino-home-parts";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Skeleton } from "@/ui/skeleton";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The parimth home (brand layout "parimth"), in the reference sportsbook's order: the banner card
// with its yellow button, a row of round chips (search, promotions, live, the sports), Hot
// Matches as cards with a tinted head and two or three price boxes, a row of round game chips,
// each sport's live matches, then the casino's rows. All art is our own.

const HEAD = "flex items-center gap-2 text-xl font-medium text-foreground";
const ALL = "ml-auto flex items-center gap-1 text-base text-sk-sub hover:text-foreground";

/** A round chip: an icon or a picture in a dark circle, its name under it, an optional red tag. */
function Chip({ to, icon: Icon, img, label, tag }) {
  return (
    <Link to={to} className="group flex w-[68px] shrink-0 snap-start flex-col items-center gap-1.5 text-center">
      <span className="relative flex size-14 items-center justify-center rounded-full bg-sk-head text-foreground transition-[filter] group-hover:brightness-125">
        {img ? <img src={img} alt="" loading="lazy" className="size-full rounded-full object-cover" /> : <Icon className="size-7" />}
        {tag && <span className="absolute -right-1 -top-1 rounded-full bg-[#e3000f] px-1 text-[8px] font-bold uppercase leading-[14px] text-white">{tag}</span>}
      </span>
      <span className="line-clamp-2 text-xs leading-tight text-sk-text group-hover:text-foreground">{label}</span>
    </Link>
  );
}

function Banner() {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  const name = useBrand((brand) => brand.name);
  return (
    <DrawnBanner className="rounded-md" bg="bg-[radial-gradient(90%_120%_at_70%_0%,#1f5d88_0%,#0d2b40_45%,#151515_100%)]" posterClass="max-w-[120px]">
      <div className="flex min-h-[250px] flex-col justify-end p-2">
        <div className="rounded-md bg-sk-panel/90 px-4 py-4 text-center backdrop-blur-sm">
          <h1 className="text-[26px] font-bold uppercase leading-tight text-foreground">{isAuthenticated ? "Live odds every day" : `Welcome to ${name}`}</h1>
          <p className="mt-1 text-sm text-sk-text">Cricket, football and our own casino, all in one wallet</p>
          <button type="button" onClick={() => navigate(guestTo("/sports?view=inplay", isAuthenticated))} className="mt-3 rounded-[2px] bg-primary px-3 py-1.5 text-base font-medium text-primary-foreground hover:brightness-110">
            {isAuthenticated ? "Bet Now" : "Get Now"}
          </button>
        </div>
      </div>
    </DrawnBanner>
  );
}

/** A match card: the competition on a tinted strip, the state, both sides, then the price boxes. */
function MatchCard({ fixture }) {
  return (
    <article className="relative w-[296px] shrink-0 snap-start overflow-hidden rounded-md bg-sk-panel">
      <p className="truncate bg-[linear-gradient(147deg,rgba(248,255,19,.2)_11%,transparent_61%)] px-3 py-2 text-xs text-sk-sub">{sportLine(fixture)}</p>
      <Link to={`/sports/${fixture.id}`} className="block px-3 pb-2 pt-1 after:absolute after:inset-0">
        <span className="flex items-center gap-2 text-[11px] font-medium uppercase">
          {fixture.inPlay ? <span className="text-sk-alt">Live</span> : <span className="text-sk-sub">{startText(fixture.startTime)}</span>}
          <SportIcon code={fixture.sport} className="size-3 text-sk-sub" />
        </span>
        <span className="mt-1 block truncate text-sm text-foreground">{fixture.home}</span>
        <span className="mt-1 block truncate text-sm text-foreground">{fixture.away}</span>
      </Link>
      <MatchPrices fixture={fixture} className="px-2 pb-2" box="h-[52px] rounded bg-sk-btn" price="text-base" />
    </article>
  );
}

function MatchRow({ title, live, matches, to }) {
  if (!matches.length) return null;
  return (
    <SideRow
      className="space-y-3"
      trackClass="-mx-3 px-3 md:mx-0 md:px-0"
      head={() => (
        <header className={HEAD}>
          {live ? (
            <>
              {title}
              <span className="rounded bg-sk-alt/15 px-1.5 text-lg text-sk-alt">Live</span>
            </>
          ) : (
            <>
              <Flame className="size-5 text-sk-alt" />
              {title}
            </>
          )}
          <Link to={to} className={ALL}>
            All <ChevronRight className="size-5" />
          </Link>
        </header>
      )}
    >
      {matches.map((f) => (
        <MatchCard key={f.id} fixture={f} />
      ))}
    </SideRow>
  );
}

function GameRow({ title, icon: Icon, to, games }) {
  if (!games.length) return null;
  return (
    <SideRow
      className="space-y-3"
      trackClass="-mx-3 px-3 md:mx-0 md:px-0"
      head={(a) => (
        <header className={HEAD}>
          <Icon className="size-5 text-sk-ink" />
          {title}
          <Link to={to} className={ALL}>
            All <ChevronRight className="size-5" />
          </Link>
          <span className="hidden gap-1 md:flex">
            {a.prev("flex size-8 items-center justify-center rounded bg-sk-btn text-sk-text hover:text-foreground")}
            {a.next("flex size-8 items-center justify-center rounded bg-sk-btn text-sk-text hover:text-foreground")}
          </span>
        </header>
      )}
    >
      {games.map((game) => (
        <GameTile key={game.id} game={game} className="w-[calc((100%-16px)/2.6)] sm:w-[160px]" boxClass="rounded-md" name="below" nameClass="text-sm font-normal text-sk-text" />
      ))}
    </SideRow>
  );
}

export default function ParimthHome() {
  const isAuthenticated = useIsAuthenticated();
  const sports = useHomeSports();
  const art = useGameArt();
  const top = useTopGames(14);
  const hot = useTopMatches(sports.fixtures, 10);
  const auth = (to) => (guestTo(to, isAuthenticated));
  const liveBySport = sidebarSports.slice(0, 4).map((s) => ({ ...s, matches: (sports.fixtures ?? []).filter((f) => f.sport === s.sport && f.inPlay).slice(0, 8) }));
  const shown = new Set(["crash", "slots", "tables"]);
  return (
    <div className="mx-auto max-w-[800px] space-y-6 pb-2">
      <BannerSlot className="rounded-md h-[140px] sm:h-[200px] md:h-[260px]">
        <Banner />
      </BannerSlot>
      <div className="-mx-3 flex snap-x gap-1 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        <Chip to="/casino-list" icon={Search} label="Search" />
        <Chip to={auth("/promotion")} icon={Gift} label="Promo" />
        <Chip to={auth("/sports?view=inplay")} icon={Flame} label="All Live" tag="Live" />
        {sidebarSports.slice(0, 5).map((s) => (
          <Chip key={s.sport} to={auth(s.to)} icon={(p) => <SportIcon code={s.sport} {...p} />} label={s.label} tag={s.sport === "VCRICKET" ? "New" : undefined} />
        ))}
        <Chip to="/game-list/crash" icon={Rocket} label="Instant Games" />
        <Chip to="/game-list/lottery" icon={Ticket} label="Lottery" />
      </div>
      {isAuthenticated && !sports.off && (sports.fixtures ? <MatchRow title="Hot Matches" matches={hot} to="/sports" /> : <Skeleton className="h-44 rounded-md" />)}
      <div className="-mx-3 flex snap-x gap-1 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        {top.slice(0, 12).map((game) => (
          <Chip key={game.id} to={guestTo(game.path, isAuthenticated)} img={art(game)} label={game.name} />
        ))}
      </div>
      {isAuthenticated && !sports.off && liveBySport.map((s) => <MatchRow key={s.sport} title={s.label} live matches={s.matches} to={s.to} />)}
      <GameRow title="Instant Games" icon={Rocket} to="/game-list/crash" games={gamesOf("crash")} />
      <GameRow title="Live Casino" icon={Tv} to="/game-list/live" games={gamesOf("tables")} />
      <GameRow title="Slots" icon={Sparkles} to="/game-list/slots" games={gamesOf("slots")} />
      {gameCategories
        .filter((c) => c.games.length > 0 && !shown.has(c.id))
        .map((c) => (
          <GameRow key={c.id} title={c.title} icon={c.icon ?? Dices} to={`/casino-list?cat=${c.id}`} games={c.games} />
        ))}
      <p className={cn("text-center text-xs text-sk-sub")}>Play responsibly. 18+ only.</p>
    </div>
  );
}
