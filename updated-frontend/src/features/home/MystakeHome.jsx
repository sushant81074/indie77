import { useEffect, useState } from "react";
import { Cherry, Dices, Gift, Radio, Rocket, Spade, Star, Volleyball } from "lucide-react";
import { Link } from "react-router-dom";

import { sidebarSports, sportTabCodes } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { DrawnBanner, GameTile, SideRow, gamesOf, useTopGames } from "@/features/home/casino-home-parts";
import { GameSearch } from "@/features/home/GameSearch";
import { SportIcon } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The mystakebt layout's home, in the reference's order: a banner carousel with dots, the search
// bar across the page, four area cards with a glowing edge (icon left, condensed caps label
// right), rows of games (blue icon, title, View All, square arrows; the name under each tile),
// the sports as glowing cards, and the instant games in two rows of square tiles. Words and art
// are our own.

const SQUARE = "flex size-8 items-center justify-center rounded-md bg-sk-btn text-foreground transition-[filter] hover:brightness-125";
const rank = (code) => sportTabCodes.indexOf(code) + 1 || 999;
const SPORTS = [...sidebarSports].sort((a, b) => rank(a.sport) - rank(b.sport));

const SLIDES = [
  ["Welcome offer", "100% on your first deposit", "For casino or sports, on the day you join.", "/promotion"],
  ["Weekly cashback", "Part of the week back, every Monday", "Paid on your casino and sports losses.", "/promotion"],
  ["Slot race", "Climb the board, share the pool", "A new race every week on our own slots.", "/promotion?tab=tournaments"],
];

function Head({ icon: Icon, title, to, arrows }) {
  return (
    <header className="mb-3 flex items-center gap-2.5">
      <Icon className="size-5 text-sk-ink" />
      <h2 className="truncate text-lg font-bold text-foreground md:text-xl">{title}</h2>
      <span className="ml-auto flex items-center gap-1.5">
        {to && (
          <Link to={to} className="whitespace-nowrap px-2 text-sm font-semibold text-sk-sub hover:text-foreground">
            View All
          </Link>
        )}
        {arrows?.prev(SQUARE)}
        {arrows?.next(SQUARE)}
      </span>
    </header>
  );
}

function Banner() {
  const isAuthenticated = useIsAuthenticated();
  const [at, setAt] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setAt((i) => (i + 1) % SLIDES.length), 6000);
    return () => clearInterval(t);
  }, []);
  const [tag, title, line, to] = SLIDES[at];
  return (
    <div className="space-y-2">
      <DrawnBanner className="h-[190px] rounded-lg md:h-[260px]" bg="bg-[linear-gradient(100deg,hsl(var(--primary)/.55),hsl(var(--sk-alt)/.25)_45%,hsl(var(--sk-panel))_80%)]">
        <div className="flex h-[190px] max-w-md flex-col justify-center gap-2 px-6 md:h-[260px] md:px-10">
          <p className="text-xs font-bold uppercase tracking-wide text-foreground/80">{tag}</p>
          <h2 className="font-display text-3xl uppercase leading-none text-foreground md:text-5xl">{title}</h2>
          <p className="text-sm text-foreground/80">{line}</p>
          <Link to={guestTo(to, isAuthenticated)} className="mt-1 inline-flex h-10 w-fit items-center rounded-md bg-primary px-6 text-sm font-bold text-primary-foreground hover:brightness-110">
            {isAuthenticated ? "See more" : "Join now"}
          </Link>
        </div>
      </DrawnBanner>
      <div className="flex justify-center gap-1.5">
        {SLIDES.map(([label], i) => (
          <button key={label} type="button" aria-label={`Show ${label}`} onClick={() => setAt(i)} className={cn("h-1.5 rounded-full transition-all", i === at ? "w-6 bg-primary" : "w-1.5 bg-sk-sub/50")} />
        ))}
      </div>
    </div>
  );
}

function AreaCards() {
  const isAuthenticated = useIsAuthenticated();
  const cards = [
    ["Casino", "/casino-list", Cherry, "#3ddc84"],
    ["Sports", guestTo("/sports", isAuthenticated), Volleyball, "#ff4d5e"],
    ["Live Casino", "/game-list/live", Spade, "#a855f7"],
    ["Mini Games", "/game-list/crash", Rocket, "#ff9f1a"],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([label, to, Icon, glow]) => (
        <Link
          key={label}
          to={to}
          style={{ "--glow": glow }}
          className="group flex h-[110px] items-center justify-between gap-3 rounded-2xl border-2 border-[var(--glow)] bg-[radial-gradient(80%_120%_at_20%_50%,color-mix(in_srgb,var(--glow)_28%,transparent),hsl(var(--sk-panel))_70%)] px-4 shadow-[0_0_18px_color-mix(in_srgb,var(--glow)_45%,transparent)] transition-transform hover:-translate-y-0.5 md:h-[150px] md:px-6 xl:h-[180px]"
        >
          <Icon className="size-12 shrink-0 text-[var(--glow)] md:size-16" strokeWidth={1.5} />
          <span className="text-right font-display text-xl uppercase leading-none text-foreground md:text-3xl">{label}</span>
        </Link>
      ))}
    </div>
  );
}

function GameRow({ icon, title, to, games, square = false }) {
  if (!games.length) return null;
  return (
    <SideRow head={(a) => <Head icon={icon} title={title} to={to} arrows={a} />} trackClass="gap-3">
      {games.slice(0, 20).map((game) => (
        <GameTile
          key={game.id}
          game={game}
          name="below"
          className="w-[calc((100%-24px)/3)] sm:w-[calc((100%-48px)/5)] xl:w-[calc((100%-84px)/8)]"
          boxClass={cn("rounded-md", square ? "aspect-square" : "aspect-[3/4]")}
          nameClass="text-[13px] font-semibold text-foreground"
        />
      ))}
    </SideRow>
  );
}

function TopSports() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <SideRow head={(a) => <Head icon={Volleyball} title="Top Sports" to={guestTo("/sports", isAuthenticated)} arrows={a} />} trackClass="gap-3">
      {SPORTS.slice(0, 12).map((s) => (
        <Link key={s.sport} to={guestTo(s.to, isAuthenticated)} className="flex h-[120px] w-[150px] shrink-0 snap-start flex-col items-center justify-center gap-3 rounded-2xl border-2 border-primary/70 bg-[radial-gradient(80%_90%_at_50%_30%,hsl(var(--primary)/.3),hsl(var(--sk-panel))_75%)] text-sm font-bold uppercase text-foreground shadow-[0_0_14px_hsl(var(--primary)/.35)] transition-transform hover:-translate-y-0.5">
          <SportIcon code={s.sport} className="size-9 text-sk-ink" />
          <span className="max-w-full truncate px-2">{s.label}</span>
        </Link>
      ))}
    </SideRow>
  );
}

/** The house games in two rows of square tiles. */
function HouseGames({ games }) {
  const art = useGameArt();
  const isAuthenticated = useIsAuthenticated();
  if (!games.length) return null;
  return (
    <section>
      <Head icon={Dices} title="Instant Games" to="/game-list/crash" />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 xl:grid-cols-8">
        {games.slice(0, 16).map((game) => (
          <Link key={game.id} to={guestTo(game.path, isAuthenticated)} className="group block">
            <span className="block aspect-square overflow-hidden rounded-md bg-sk-head">
              <img src={art(game)} alt={game.name} loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
            </span>
            <span className="mt-1.5 block truncate text-[13px] font-semibold text-foreground">{game.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function MystakeHome() {
  const top = useTopGames(20);
  return (
    <div className="space-y-7">
      <BannerSlot className="h-[190px] md:h-[260px]">
        <Banner />
      </BannerSlot>
      <div className="text-foreground [&_input]:h-12 [&_input]:rounded-lg [&_input]:border-sk-edge [&_input]:bg-sk-panel">
        <GameSearch mode="field" look="hyper" placeholder="Search a game" />
      </div>
      <AreaCards />
      <GameRow icon={Star} title="Popular Games" to="/casino-list" games={top} />
      <GameRow icon={Cherry} title="Slots" to="/game-list/slots" games={gamesOf("slots")} />
      <GameRow icon={Radio} title="Live Casino" to="/game-list/live" games={gamesOf("tables")} square />
      <TopSports />
      <HouseGames games={gamesOf("crash")} />
      <GameRow icon={Gift} title="Lottery" to="/game-list/lottery" games={gamesOf("lottery")} />
    </div>
  );
}
