import { useState } from "react";
import { ChevronLeft, ChevronRight, Gamepad2, Gift, Radio, Rocket, Spade, Star, Trophy, Volleyball } from "lucide-react";
import { Link } from "react-router-dom";

import { gameCategories } from "@/config/catalog";
import { sidebarSports } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { GameTile, MatchPrices, SideRow, gamesOf, sportLine, startText, useTopGames, useTopMatches } from "@/features/home/casino-home-parts";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The frestbt layout's home, in the reference's order: four area cards (Sport, Casino, Live
// Casino, Mini Games), panels in pairs with a mosaic of games (one tall, four small), the mini
// games mosaic across the page, top matches, the sports as chips, the tournament banner and the
// promotions. All art is our own games' art.

const PANEL = "rounded-2xl border border-sk-edge/50 bg-sk-panel";
const SQUARE = "flex size-8 items-center justify-center rounded-md bg-sk-btn text-sk-btn-fg transition-[filter] hover:brightness-125 disabled:opacity-40";

/** A panel's head: icon, title, View All and the two square arrows. */
function Head({ icon: Icon, title, to, prev, next }) {
  return (
    <header className="flex items-center gap-2.5">
      <Icon className="size-5 text-sk-ink" />
      <h2 className="font-display text-xl text-foreground">{title}</h2>
      <span className="ml-auto flex items-center gap-2">
        {to && (
          <Link to={to} className="px-1 text-sm text-foreground/60 hover:text-foreground">
            View All
          </Link>
        )}
        {prev}
        {next}
      </span>
    </header>
  );
}

function AreaCards() {
  const art = useGameArt();
  const isAuthenticated = useIsAuthenticated();
  const pick = (id, i = 0) => gamesOf(id)[i] ?? gameCategories.flatMap((c) => c.games)[i];
  const cards = [
    ["Sport", guestTo("/sports", isAuthenticated), null, Volleyball],
    ["Casino", "/casino-list", pick("slots"), Spade],
    ["Live Casino", "/game-list/live", pick("tables"), Radio],
    ["Mini Games", "/game-list/crash", pick("crash"), Rocket],
  ];
  return (
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
      {cards.map(([label, to, game, Icon]) => (
        <Link key={label} to={to} className="group relative h-[110px] overflow-hidden rounded-2xl bg-[radial-gradient(90%_120%_at_70%_20%,hsl(var(--primary)/.45),hsl(var(--sk-panel))_70%)] md:h-[130px]">
          {game ? (
            <img src={art(game)} alt="" loading="lazy" className="absolute right-0 top-0 h-full w-[60%] object-cover object-top opacity-90 transition-transform duration-300 [mask-image:linear-gradient(90deg,transparent,#000_40%)] group-hover:scale-105" />
          ) : (
            <Icon className="absolute right-4 top-3 size-[72px] text-foreground/80 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.4} />
          )}
          <span className="absolute inset-x-3 bottom-2.5 flex h-9 items-center justify-center rounded-xl border border-white/15 bg-black/35 font-display text-[20px] text-white backdrop-blur-md">{label}</span>
        </Link>
      ))}
    </div>
  );
}

/** A panel of games: one tall in the middle, two small on each side; the arrows page through the rest. */
function Mosaic({ icon, title, to, games, className }) {
  const [page, setPage] = useState(0);
  const per = 5;
  const pages = Math.max(1, Math.ceil(games.length / per));
  if (!games.length) return null;
  const shown = games.slice(page * per, page * per + per);
  return (
    <section className={cn(PANEL, "space-y-3 p-3 md:p-4", className)}>
      <Head
        icon={icon}
        title={title}
        to={to}
        prev={
          <button type="button" aria-label="Back" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className={SQUARE}>
            <ChevronLeft className="size-4" />
          </button>
        }
        next={
          <button type="button" aria-label="More" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className={SQUARE}>
            <ChevronRight className="size-4" />
          </button>
        }
      />
      <div className="grid h-[300px] grid-flow-dense grid-cols-[1fr_1.25fr_1fr] grid-rows-2 gap-2.5 sm:h-[360px]">
        {shown.map((game, i) => (
          <GameTile key={game.id} game={game} name="none" className={cn("h-full min-h-0", i === 0 && "col-start-2 row-span-2 row-start-1")} boxClass="aspect-auto h-full rounded-2xl" />
        ))}
      </div>
    </section>
  );
}

/** Mini games across the page: a big tile at each end, eight small between. */
function MiniMosaic({ games }) {
  if (games.length < 4) return null;
  const list = games.slice(0, 10);
  const [first, ...rest] = list;
  const last = rest.length > 8 ? rest[rest.length - 1] : null;
  const middle = rest.slice(0, 8);
  return (
    <section className={cn(PANEL, "space-y-3 p-3 md:p-4")}>
      <Head icon={Rocket} title="Mini Games" to="/game-list/crash" />
      <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
        {list.map((game) => (
          <GameTile key={game.id} game={game} name="none" className="w-[130px]" boxClass="rounded-2xl" />
        ))}
      </div>
      <div className="hidden h-[340px] grid-cols-[2fr_4fr_2fr] gap-2.5 lg:grid">
        <GameTile game={first} name="none" className="h-full min-h-0" boxClass="aspect-auto h-full rounded-2xl" />
        <div className="grid min-h-0 grid-cols-4 grid-rows-2 gap-2.5">
          {middle.map((game) => (
            <GameTile key={game.id} game={game} name="none" className="h-full min-h-0" boxClass="aspect-auto h-full rounded-2xl" />
          ))}
        </div>
        {last && <GameTile game={last} name="none" className="h-full min-h-0" boxClass="aspect-auto h-full rounded-2xl" />}
      </div>
    </section>
  );
}

function TopMatches() {
  const sports = useHomeSports();
  const matches = useTopMatches(sports.fixtures, 10);
  if (!sports.isAuthenticated || sports.off || !matches.length) return null;
  const arrows = (a) => ({ prev: a?.prev(SQUARE), next: a?.next(SQUARE) });
  return (
    <SideRow className="space-y-3" head={(a) => <Head icon={Trophy} title="Top Matches" to="/sports" {...arrows(a)} />} trackClass="gap-3">
      {matches.map((f) => (
        <article key={f.id} className="relative w-[290px] shrink-0 snap-start rounded-xl bg-sk-panel p-3">
          <p className="flex items-center gap-2 text-xs text-sk-sub">
            <SportIcon code={f.sport} className="size-3.5" />
            <span className="truncate">{sportLine(f)}</span>
            {f.inPlay && <span className="ml-auto rounded bg-primary px-1.5 text-[10px] font-bold uppercase text-primary-foreground">Live</span>}
          </p>
          <Link to={`/sports/${f.id}`} className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm font-bold text-foreground after:absolute after:inset-0">
            <span className="truncate">{f.home}</span>
            <span className="text-center text-xs font-bold text-sk-ink">
              VS
              <span className="block font-normal text-sk-sub">{f.inPlay ? "Live" : startText(f.startTime)}</span>
            </span>
            <span className="truncate text-right">{f.away}</span>
          </Link>
          <MatchPrices fixture={f} box="h-9 flex-row justify-between gap-2 rounded-md bg-sk-btn px-3" price="order-2 text-sm font-bold text-foreground" label="order-1 text-xs text-sk-sub" />
        </article>
      ))}
    </SideRow>
  );
}

function SportChips() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <div className="-mx-3 flex gap-2.5 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
      {sidebarSports.slice(0, 10).map((s) => (
        <Link key={s.sport} to={guestTo(s.to, isAuthenticated)} className="flex h-12 shrink-0 items-center gap-2.5 rounded-full bg-sk-panel pl-1.5 pr-5 text-sm font-semibold text-foreground transition-[filter] hover:brightness-125">
          <span className="flex size-9 items-center justify-center rounded-full bg-[radial-gradient(circle,hsl(var(--primary)/.45),hsl(var(--sk-btn)))]">
            <SportIcon code={s.sport} className="size-5" />
          </span>
          {s.label}
        </Link>
      ))}
    </div>
  );
}

function Tournament() {
  const isAuthenticated = useIsAuthenticated();
  const art = useGameArt();
  const games = useTopGames(3);
  return (
    <section className="relative grid overflow-hidden rounded-2xl bg-[linear-gradient(100deg,hsl(var(--primary)/.35),hsl(var(--sk-panel))_55%)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div aria-hidden className="hidden items-end justify-center gap-3 px-6 pt-6 md:flex">
        {games.map((game, i) => (
          <img key={game.id} src={art(game)} alt="" className={cn("w-[28%] rounded-xl shadow-[0_12px_30px_rgba(0,0,0,.5)]", i === 1 ? "-translate-y-4" : "translate-y-2 opacity-90")} />
        ))}
      </div>
      <div className="space-y-3 p-5 md:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-sk-ink">Weekly tournament</p>
        <h2 className="font-display text-3xl text-foreground md:text-4xl">Slot Race</h2>
        <p className="text-sm text-sk-text">Play any of our slots, climb the board and share the prize pool every week.</p>
        <Link to={guestTo("/promotion", isAuthenticated)} className="inline-flex h-11 items-center rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground transition-[filter] hover:brightness-110">
          Participate now!
        </Link>
        <div className="max-w-sm space-y-1 pt-1">
          <div className="h-2 overflow-hidden rounded-full bg-sk-btn">
            <div className="h-full w-[62%] rounded-full bg-primary" />
          </div>
          <p className="text-xs text-sk-sub">4 days left</p>
        </div>
      </div>
    </section>
  );
}

function Promotions() {
  const isAuthenticated = useIsAuthenticated();
  const auth = (to) => (guestTo(to, isAuthenticated));
  const cards = [
    ["Welcome Bonus", "100% on your first deposit, for casino or sports.", Gift],
    ["Weekly Cashback", "Get back part of the week's losses, every Monday.", Star],
    ["Refer a Friend", "Bring a friend and you both get a bonus.", Trophy],
  ];
  return (
    <section className="space-y-3">
      <Head icon={Gift} title="Promotions" to={auth("/promotion")} />
      <div className="grid gap-3 md:grid-cols-3">
        {cards.map(([title, line, Icon]) => (
          <article key={title} className={cn(PANEL, "overflow-hidden")}>
            <div className="flex h-[130px] items-center justify-center bg-[radial-gradient(80%_120%_at_50%_100%,hsl(var(--primary)/.5),hsl(var(--sk-btn)))]">
              <Icon className="size-16 text-white/90" strokeWidth={1.4} />
            </div>
            <div className="space-y-2 p-4">
              <h3 className="text-lg font-bold text-foreground">{title}</h3>
              <p className="text-sm text-sk-text">{line}</p>
              <div className="flex items-center justify-between pt-2">
                <Link to={auth("/promotion")} className="flex items-center gap-1 text-sm font-semibold text-sk-ink hover:brightness-125">
                  Read More <ChevronRight className="size-4" />
                </Link>
                {!isAuthenticated && (
                  <Link to="/login" className="inline-flex h-9 items-center rounded-md bg-sk-btn px-4 text-sm font-bold text-sk-btn-fg hover:brightness-125">
                    Sign Up
                  </Link>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function FreshHome() {
  const top = useTopGames(15);
  const pairs = [
    [Spade, "Casino", "/casino-list", gamesOf("slots").length ? gamesOf("slots") : top],
    [Radio, "Live Casino", "/game-list/live", gamesOf("tables")],
    [Star, "Popular", "/casino-list", top],
    [Gamepad2, "Exclusive Games", "/casino-list?cat=tables", gameCategories.filter((c) => !["slots", "tables", "crash"].includes(c.id)).flatMap((c) => c.games)],
  ].filter(([, , , games]) => games.length);
  return (
    <div className="space-y-6 md:space-y-8">
      <BannerSlot className="rounded-2xl h-[140px] sm:h-[200px] md:h-[260px]" />
      <AreaCards />
      <div className="grid gap-4 lg:grid-cols-2">
        {pairs.map(([icon, title, to, games]) => (
          <Mosaic key={title} icon={icon} title={title} to={to} games={games} />
        ))}
      </div>
      <MiniMosaic games={gamesOf("crash")} />
      <TopMatches />
      <SportChips />
      <Tournament />
      <Promotions />
    </div>
  );
}
