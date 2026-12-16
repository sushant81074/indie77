import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router-dom";

import { RegisterLink } from "@/app/layout/skins/casino-parts";
import { gameCategories } from "@/config/catalog";
import { useGameArt } from "@/config/game-art";
import { GameTile, MatchPrices, gamesOf, startText, useTopGames, useTopMatches } from "@/features/home/casino-home-parts";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The donbt layout's home, in the reference's order: the hero (match cards with see-through price
// boxes on the left, the offer and a gold BET NOW on the right), four tall area cards with a big
// caps label, panels in pairs (24px corners, a 1px edge, titles in white then gold, VIEW ALL and
// arrows), the mini games in gold frames, and three promotion cards. The match cards show real
// matches (signed in); signed out, our game art stands in. The reference's BIG WINS strip and
// payment logos are left out: we have no wins feed and don't show others' logos.

const GOLD = "bg-[linear-gradient(90deg,hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground";
const PANEL = "rounded-3xl border border-sk-edge bg-sk-panel";
const ROUND = "flex size-8 items-center justify-center rounded-full bg-white/5 text-foreground transition-colors hover:bg-white/10";

/** "POPULAR GAMES": the first word white, the rest gold. */
function Title({ text }) {
  const [first, ...rest] = text.split(" ");
  return (
    <h2 className="font-display text-lg font-extrabold uppercase text-foreground md:text-xl">
      {first} <span className="text-sk-ink">{rest.join(" ")}</span>
    </h2>
  );
}

function Hero() {
  const isAuthenticated = useIsAuthenticated();
  const sports = useHomeSports();
  const matches = useTopMatches(sports.fixtures, 4);
  const art = useGameArt();
  const posters = useTopGames(4);
  const live = sports.isAuthenticated && !sports.off && matches.length > 0;
  return (
    <section className="grid gap-4 overflow-hidden rounded-3xl bg-[radial-gradient(70%_120%_at_85%_40%,hsl(var(--primary)/.22),transparent_60%),linear-gradient(hsl(var(--sk-panel)),hsl(var(--sk-frame)))] p-4 md:p-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="grid grid-cols-2 gap-3">
        {live
          ? matches.map((f) => (
              <article key={f.id} className="relative rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur">
                <p className="flex items-center justify-between text-[11px] text-sk-sub">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <SportIcon code={f.sport} className="size-3.5 shrink-0" /> <span className="truncate">{f.competition}</span>
                  </span>
                  <span className="shrink-0 text-sk-ink">{f.inPlay ? "Live" : startText(f.startTime)}</span>
                </p>
                <Link to={`/sports/${f.id}`} className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs font-bold text-foreground after:absolute after:inset-0 md:text-sm">
                  <span className="truncate">{f.home}</span>
                  <span className="text-[10px] font-extrabold text-sk-ink">VS</span>
                  <span className="truncate text-right">{f.away}</span>
                </Link>
                <MatchPrices fixture={f} className="gap-1.5" box="h-9 rounded-[11px] border border-white/10 bg-white/5" price="text-sm font-bold text-foreground" label="text-[10px]" />
              </article>
            ))
          : posters.map((game) => (
              <Link key={game.id} to={guestTo(game.path, isAuthenticated)} className="group relative aspect-[16/9] overflow-hidden rounded-2xl border border-white/10">
                <img src={art(game)} alt={game.name} loading="lazy" className="size-full object-cover object-top transition-transform duration-300 group-hover:scale-105" />
              </Link>
            ))}
      </div>
      <div className="flex flex-col items-start justify-center gap-3 lg:pl-4">
        <p className="text-sm font-bold uppercase tracking-wide text-sk-ink">Sports &amp; Casino</p>
        <h1 className="font-display text-3xl font-extrabold uppercase leading-tight text-foreground md:text-4xl">
          Back your team, <span className="text-sk-ink">every match</span>
        </h1>
        <p className="text-sm text-sk-text">Cricket, football, tennis and more, live and before the start, beside our own casino.</p>
        <Link to={guestTo("/sports", isAuthenticated)} className={cn("inline-flex h-12 items-center rounded-full px-10 text-base font-extrabold uppercase transition-[filter] hover:brightness-110", GOLD)}>
          Bet now
        </Link>
      </div>
    </section>
  );
}

function AreaCards() {
  const art = useGameArt();
  const isAuthenticated = useIsAuthenticated();
  const first = (id) => gamesOf(id)[0];
  const cards = [
    ["Sports", guestTo("/sports", isAuthenticated), gamesOf("crash").find((g) => /cricket|football/i.test(g.name))],
    ["Casino", "/casino-list", first("slots")],
    ["Live Casino", "/game-list/live", first("tables")],
    ["Mini Games", "/game-list/crash", first("crash")],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([label, to, game]) => (
        <Link key={label} to={to} className="group relative h-[200px] overflow-hidden rounded-3xl border border-sk-edge bg-sk-panel md:h-[300px]">
          {game && <img src={art(game)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105" />}
          <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
          <span className="absolute inset-x-0 bottom-4 text-center font-display text-2xl font-extrabold uppercase text-white md:text-[32px]">{label}</span>
        </Link>
      ))}
    </div>
  );
}

/** A panel of games with its title, VIEW ALL and the two round arrows. */
function Panel({ title, to, games, tileClass, boxClass }) {
  const track = useRef(null);
  const step = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: "smooth" });
  if (!games.length) return null;
  return (
    <section className={cn(PANEL, "min-w-0 p-4")}>
      <header className="mb-3 flex items-center gap-2">
        <Title text={title} />
        <span className="ml-auto flex items-center gap-1.5">
          <Link to={to} className="whitespace-nowrap px-2 text-xs font-bold uppercase text-sk-sub hover:text-foreground">
            View all
          </Link>
          <button type="button" aria-label="Back" onClick={() => step(-1)} className={ROUND}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="More" onClick={() => step(1)} className={ROUND}>
            <ChevronRight className="size-4" />
          </button>
        </span>
      </header>
      <div ref={track} className="flex snap-x gap-2.5 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {games.slice(0, 16).map((game) => (
          <GameTile key={game.id} game={game} name="none" className={tileClass} boxClass={boxClass} />
        ))}
      </div>
    </section>
  );
}

function Promotions() {
  const isAuthenticated = useIsAuthenticated();
  const art = useGameArt();
  const games = useTopGames(3);
  const cards = [
    ["Welcome bonus", "100% on your first deposit, for casino or sports."],
    ["Weekly cashback", "Part of the week's losses back, every Monday."],
    ["Refer a friend", "Bring a friend and you both get a bonus."],
  ];
  return (
    <section className="space-y-3">
      <Title text="Our Promotions" />
      <div className="grid gap-3 md:grid-cols-3">
        {cards.map(([title, line], i) => (
          <article key={title} className={cn(PANEL, "overflow-hidden")}>
            <div className="relative h-[150px] bg-[radial-gradient(80%_120%_at_50%_100%,hsl(var(--primary)/.35),hsl(var(--sk-head)))]">
              {games[i] && <img src={art(games[i])} alt="" loading="lazy" className="absolute bottom-0 right-6 h-[85%] rounded-t-xl object-cover shadow-[0_-10px_30px_rgba(0,0,0,.5)]" />}
            </div>
            <div className="space-y-2 p-4">
              <h3 className="text-lg font-bold text-foreground">{title}</h3>
              <p className="text-sm text-sk-text">{line}</p>
              <div className="flex items-center justify-between pt-2">
                <Link to={guestTo("/promotion", isAuthenticated)} className="text-sm font-semibold text-foreground underline underline-offset-4 hover:text-sk-ink">
                  Read More
                </Link>
                {!isAuthenticated && <RegisterLink label="Register" className={cn("h-9 rounded-full px-5 text-sm font-bold", GOLD)} />}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function DonHome() {
  const top = useTopGames(16);
  const exclusive = gameCategories.filter((c) => !["slots", "tables", "crash"].includes(c.id)).flatMap((c) => c.games);
  const tall = "w-[calc((100%-20px)/3)] sm:w-[calc((100%-30px)/4)]";
  return (
    <div className="space-y-6">
      <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
        <Hero />
      </BannerSlot>
      <AreaCards />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Popular Games" to="/casino-list" games={top} tileClass={tall} boxClass="rounded-2xl" />
        <Panel title="Live Casino" to="/game-list/live" games={gamesOf("tables")} tileClass={tall} boxClass="rounded-2xl" />
        <Panel title="Top Slots" to="/game-list/slots" games={gamesOf("slots")} tileClass={tall} boxClass="rounded-2xl" />
        <Panel title="Exclusive Games" to="/casino-list" games={exclusive} tileClass={tall} boxClass="rounded-2xl" />
      </div>
      <Panel
        title="Mini Games"
        to="/game-list/crash"
        games={gamesOf("crash")}
        tileClass="w-[calc((100%-20px)/3)] sm:w-[calc((100%-50px)/6)] xl:w-[calc((100%-80px)/9)]"
        boxClass="aspect-square rounded-2xl border-2 border-primary shadow-[0_0_12px_hsl(var(--primary)/.35)]"
      />
      <Promotions />
    </div>
  );
}
