import { useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight, Spade, Flame, Lock, Radio, Rocket, Sparkles, Tv, Volleyball } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { gameCategories } from "@/config/catalog";
import { exchangeSportName, sidebarSports, sportTabCodes } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { useSignupOpen } from "@/config/site";
import { useGameOff } from "@/features/games/shared/game-switch";
import { usePopularGames } from "@/features/games/shared/popular";
import { GameSearch } from "@/features/home/GameSearch";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { marketFlag, priceText } from "@/features/sports/labels";
import { outcomesOf } from "@/features/sports/parts";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { Skeleton } from "@/ui/skeleton";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The Hyper.EX.69 home (brand layout "hyper"), in the reference casino's order: the welcome banner (or,
// signed in, three promotion cards), the Casino and Sports cards, the tall search box, then rows
// that scroll sideways under a title with arrows: trending games, top matches with three prices
// each, our crash games, live casino, slots and the sports. All art is our own (each game's own
// portrait art; the banner is drawn in CSS).

const byId = (id) => gameCategories.find((c) => c.id === id)?.games ?? [];
const two = (n) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const when = (iso) => {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** A row that scrolls sideways, under its title (an icon, the name and a chevron) with round arrows on the right. */
function Row({ icon: Icon, title, to, children }) {
  const track = useRef(null);
  const step = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: "smooth" });
  return (
    <section className="space-y-3">
      <header className="flex items-center gap-2">
        <Link to={to ?? "#"} className="flex min-w-0 flex-1 items-center gap-2 text-foreground hover:opacity-90">
          <Icon className="size-5 shrink-0 text-sk-text" />
          <h2 className="truncate text-xl font-bold">{title}</h2>
          {to && <ChevronRight className="size-5 shrink-0" />}
        </Link>
        <span className="hidden gap-2 sm:flex">
          <button type="button" onClick={() => step(-1)} aria-label="Previous" className="flex size-8 items-center justify-center rounded-full bg-sk-head text-sk-text hover:text-foreground">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next" className="flex size-8 items-center justify-center rounded-full bg-sk-btn text-foreground hover:brightness-110">
            <ChevronRight className="size-4" />
          </button>
        </span>
      </header>
      <div ref={track} className="-mx-3 flex snap-x scroll-px-3 gap-2 overflow-x-auto scroll-smooth px-3 md:scroll-px-0 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
    </section>
  );
}

/** A game: its portrait art, lifting on hover, with its name in the grey line under it. */
function GameCard({ game }) {
  const isAuthenticated = useIsAuthenticated();
  const off = useGameOff(game.id);
  const art = useGameArt();
  return (
    <Link
      to={guestTo(game.path, isAuthenticated)}
      onClick={(event) => off && event.preventDefault()}
      aria-disabled={off || undefined}
      className={cn("group w-[calc((100%-16px)/3.2)] shrink-0 snap-start sm:w-[calc((100%-40px)/5.5)] lg:w-[calc((100%-56px)/8)]", off && "cursor-not-allowed")}
    >
      <span className="relative block aspect-[3/4] overflow-hidden rounded-lg bg-sk-head shadow-card transition-transform duration-200 group-hover:-translate-y-1">
        <img src={art(game)} alt={game.name} loading="lazy" className={cn("size-full object-cover", (off || game.comingSoon) && "opacity-50 grayscale-[40%]")} />
        {(off || game.comingSoon) && <span className="absolute inset-x-0 top-0 bg-black/70 py-0.5 text-center text-[10px] font-bold uppercase text-white">{off ? "Maintenance" : "Coming soon"}</span>}
      </span>
      <span className="mt-1.5 flex items-center gap-1.5 truncate text-xs font-semibold text-sk-text">
        <span className="size-1.5 shrink-0 rounded-full bg-sk-go" />
        <span className="truncate">{game.name}</span>
      </span>
    </Link>
  );
}

/** Signed out: the welcome banner, with Register (or Sign In) in the middle. */
function Welcome() {
  const navigate = useNavigate();
  const signupOpen = useSignupOpen();
  const popular = usePopularGames(4).map(({ game }) => game);
  const art = useGameArt();
  return (
    <section className="relative overflow-hidden rounded-xl bg-[radial-gradient(120%_90%_at_50%_0%,#1d5fa8_0%,#123d6b_38%,#191f24_100%)] px-4 py-10 text-center md:py-16">
      {/* Two of our game posters leaning in from each side. */}
      {popular.slice(0, 2).map((game, i) => (
        <img key={game.id} src={art(game)} alt="" aria-hidden className={cn("pointer-events-none absolute top-1/2 hidden w-[150px] -translate-y-1/2 rounded-xl shadow-2xl md:block lg:w-[190px]", i === 0 ? "-left-6 -rotate-12" : "-right-6 rotate-12")} />
      ))}
      {popular.slice(2, 4).map((game, i) => (
        <img key={game.id} src={art(game)} alt="" aria-hidden className={cn("pointer-events-none absolute top-[18%] hidden w-[110px] rounded-xl opacity-80 shadow-2xl lg:block", i === 0 ? "left-[13%] rotate-6" : "right-[13%] -rotate-6")} />
      ))}
      <div className="relative mx-auto max-w-[420px] space-y-4">
        <h1 className="text-[28px] font-bold leading-tight text-white md:text-[34px]">Casino and sportsbook, all in one place</h1>
        <button type="button" onClick={() => navigate(signupOpen ? "/register" : "/login")} className="h-11 w-full rounded-xl bg-primary text-base font-semibold text-primary-foreground hover:brightness-110">
          {signupOpen ? "Register" : "Sign In"}
        </button>
        <p className="text-sm font-semibold text-[#abbdcb]">
          {signupOpen ? "Already have an account? " : "Ask your agent for an account. "}
          {signupOpen && (
            <Link to="/login" className="text-white hover:underline">
              Sign In
            </Link>
          )}
        </p>
      </div>
    </section>
  );
}

/** Signed in: three promotion cards (a picture on the left, a tag, a title and a line on the right). */
function Promos() {
  const art = useGameArt();
  const cards = [
    { tag: "Most played", game: usePopularGames(1)[0]?.game, line: "The game everyone is playing right now." },
    { tag: "Promotion", to: "/promotion", title: "Bonuses and offers", line: "See what's on for you this week.", game: byId("slots")[0] },
    { tag: "Live", to: "/sports?view=inplay", title: "Live betting", line: "A price on every match in play.", game: byId("tables")[0] },
  ];
  return (
    <div className="-mx-3 flex snap-x scroll-px-3 gap-3 overflow-x-auto px-3 md:scroll-px-0 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:px-0 [&::-webkit-scrollbar]:hidden">
      {cards.map(({ tag, to, title, line, game }) =>
        game ? (
          <Link key={tag} to={to ?? game.path} className="flex h-[148px] w-[85%] shrink-0 snap-start overflow-hidden rounded-xl bg-sk-head shadow-card transition-[filter] hover:brightness-110 md:w-auto">
            <img src={art(game)} alt="" className="h-full w-[42%] shrink-0 object-cover" />
            <span className="flex min-w-0 flex-col justify-center gap-1.5 p-4">
              <span className="w-fit rounded bg-white px-1.5 text-[11px] font-bold leading-[18px] text-[#191f24]">{tag}</span>
              <span className="line-clamp-2 text-lg font-bold leading-snug text-foreground">{title ?? game.name}</span>
              <span className="line-clamp-2 text-sm font-semibold text-sk-text">{line}</span>
            </span>
          </Link>
        ) : null,
      )}
    </div>
  );
}

/** The Casino and Sports cards: a name on the left, a green dot and a number on the right. */
function AreaCards({ sports }) {
  const isAuthenticated = useIsAuthenticated();
  const games = gameCategories.reduce((n, c) => n + c.games.filter((g) => !g.comingSoon).length, 0);
  const live = (sports.fixtures ?? []).filter((f) => f.inPlay).length;
  const card = "flex h-12 items-center gap-2 rounded-xl bg-sk-head px-3 text-base font-semibold text-foreground shadow-card transition-[filter] hover:brightness-110";
  const count = (n, word) => (
    <span className="ml-auto flex items-center gap-1.5 text-sm text-sk-text">
      <span className="size-1.5 rounded-full bg-sk-go" />
      <span className="font-semibold text-foreground tabular-nums">{n.toLocaleString("en-IN")}</span> {word}
    </span>
  );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Link to="/casino-list" className={card}>
        <Spade className="size-5 text-sk-text" />
        Casino
        {count(games, "games")}
      </Link>
      <Link to={guestTo("/sports", isAuthenticated)} className={card}>
        <Volleyball className="size-5 text-sk-text" />
        Sports
        {isAuthenticated && sports.fixtures ? count(live, "live") : <span className="ml-auto text-sm text-sk-text">Live odds</span>}
      </Link>
    </div>
  );
}

/** A match: when it starts (or Live), the sport, both sides, then three prices like the reference's (a name over a blue price). */
function MatchCard({ fixture }) {
  const navigate = useNavigate();
  const market = fixture.headline;
  const flag = marketFlag(market);
  return (
    <article className="relative flex w-[85%] shrink-0 snap-start flex-col gap-3 rounded-xl bg-sk-head p-3 shadow-card sm:w-[calc((100%-16px)/2)] lg:w-[calc((100%-16px)/3)]">
      <header className="flex items-center gap-2 text-xs font-semibold text-sk-text">
        {fixture.inPlay ? (
          <span className="flex items-center gap-1 rounded bg-sk-go px-1.5 leading-5 text-sk-go-fg">
            <Radio className="size-3" /> Live
          </span>
        ) : (
          <span className="rounded bg-sk-btn px-1.5 leading-5 text-sk-btn-fg">{when(fixture.startTime)}</span>
        )}
        <SportIcon code={fixture.sport} className="size-3.5" />
        <span className="truncate">{exchangeSportName(fixture.sport)}</span>
      </header>
      <Link to={`/sports/${fixture.id}`} className="grid min-h-[52px] grid-cols-1 content-center text-center text-[15px] font-bold leading-snug text-foreground after:absolute after:inset-0">
        <span className="truncate">{fixture.home}</span>
        <span className="truncate">{fixture.away}</span>
      </Link>
      <div className="relative z-10 grid grid-cols-3 gap-2">
        {outcomesOf(fixture).map(([code, selection, name]) => {
          const price = selection?.back ?? null;
          const off = !price || Boolean(flag);
          return (
            <button
              key={code}
              type="button"
              disabled={off}
              onClick={() => navigate(`/sports/${fixture.id}`, { state: { pick: { marketId: market.id, side: "BACK", selectionId: selection.id, price } } })}
              className="flex h-14 min-w-0 flex-col items-start justify-center rounded-xl bg-black/30 px-3 text-left shadow-card transition-[filter] enabled:hover:brightness-125 disabled:opacity-60 [:root[data-mode=light]_&]:bg-sk-frame"
            >
              <span className="w-full truncate text-sm text-foreground">{code === "X" ? "Draw" : name}</span>
              <span className="text-sm font-semibold tabular-nums text-sk-odds">{flag ? <Lock className="size-3.5" /> : price ? priceText(price) : "–"}</span>
            </button>
          );
        })}
      </div>
    </article>
  );
}

function TopMatches({ sports }) {
  const matches = useMemo(() => {
    const order = (code) => sportTabCodes.indexOf(code) + 1 || 999;
    return [...(sports.fixtures ?? [])].sort((a, b) => Number(b.inPlay) - Number(a.inPlay) || order(a.sport) - order(b.sport) || new Date(a.startTime) - new Date(b.startTime)).slice(0, 12);
  }, [sports.fixtures]);
  if (sports.off || !sports.isAuthenticated) return null;
  if (!sports.fixtures) return <Skeleton className="h-40 rounded-xl" />;
  if (matches.length === 0) return null;
  return (
    <Row icon={Flame} title="Top Matches" to="/sports">
      {matches.map((f) => (
        <MatchCard key={f.id} fixture={f} />
      ))}
    </Row>
  );
}

/** A sport: a blue card with the sport's mark, its name in capitals at the foot. */
function SportCard({ link }) {
  const isAuthenticated = useIsAuthenticated();
  return (
    <Link to={guestTo(link.to, isAuthenticated)} className="group relative flex aspect-[3/4] w-[calc((100%-16px)/3.2)] shrink-0 snap-start flex-col items-center justify-end overflow-hidden rounded-lg bg-[linear-gradient(180deg,#4da3ff_0%,#1475e1_45%,#0b3f80_100%)] p-2 shadow-card sm:w-[calc((100%-40px)/5.5)] lg:w-[calc((100%-56px)/8)]">
      <SportIcon code={link.sport} className="absolute left-1/2 top-[38%] size-[56%] -translate-x-1/2 -translate-y-1/2 text-white/90 transition-transform duration-200 group-hover:scale-110" />
      <span className="relative w-full truncate text-center text-base font-extrabold uppercase leading-tight tracking-tight text-white [text-shadow:0_2px_6px_rgba(0,0,0,.35)]">{link.label}</span>
    </Link>
  );
}

export default function HyperHome() {
  const isAuthenticated = useIsAuthenticated();
  const sports = useHomeSports();
  const trending = usePopularGames(16).map(({ game }) => game);
  const rows = [
    { icon: Rocket, title: "Crash Games", id: "crash" },
    { icon: Tv, title: "Live Casino", id: "tables" },
    { icon: Sparkles, title: "Slots", id: "slots" },
  ];
  const shown = new Set(["crash", "tables", "slots"]);
  return (
    <div className="space-y-8 pb-2">
      <div className="space-y-4">
        <BannerSlot className="rounded-xl h-[140px] sm:h-[200px] md:h-[260px]" />
        {isAuthenticated ? <Promos /> : <Welcome />}
        <AreaCards sports={sports} />
        <GameSearch mode="field" look="hyper" placeholder="Search games" />
      </div>
      <Row icon={Flame} title="Trending Games" to="/casino-list">
        {trending.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </Row>
      <TopMatches sports={sports} />
      {rows.map(({ icon, title, id }) => (
        <Row key={id} icon={icon} title={title} to={`/casino-list?cat=${id}`}>
          {byId(id).map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </Row>
      ))}
      {!sports.off && (
        <Row icon={Volleyball} title="Top Sports" to={guestTo("/sports", isAuthenticated)}>
          {sidebarSports.slice(0, 12).map((link) => (
            <SportCard key={link.sport} link={link} />
          ))}
        </Row>
      )}
      {gameCategories
        .filter((c) => c.games.length > 0 && !shown.has(c.id))
        .map((c) => (
          <Row key={c.id} icon={c.icon} title={c.title} to={`/casino-list?cat=${c.id}`}>
            {c.games.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </Row>
        ))}
    </div>
  );
}
