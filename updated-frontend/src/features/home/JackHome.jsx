import { Gamepad2, Radio, Rocket, Spade, Star, Ticket, Volleyball } from "lucide-react";
import { Link } from "react-router-dom";

import { RegisterLink } from "@/app/layout/skins/casino-parts";
import { useBrand } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { sidebarSports, sportTabCodes } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { GameTile, SideRow, gamesOf, useTopGames } from "@/features/home/casino-home-parts";
import { SportIcon } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The jackofalltrades layout's home, in the reference's order: the welcome card with the
// Casino and Sportsbook cards beside it, rows of games (icon + title, View all, round arrows),
// the sports as chips, and the game types where the reference lists its providers. The words
// and art are our own.

/** The sports in the home tabs' order (cricket, football, tennis first). */
const rank = (code) => sportTabCodes.indexOf(code) + 1 || 999;
const SPORTS = [...sidebarSports].sort((a, b) => rank(a.sport) - rank(b.sport));

const ROUND = "flex size-9 items-center justify-center rounded-full bg-sk-btn text-foreground transition-colors hover:bg-sk-edge";
const PILL = "inline-flex h-12 items-center justify-center rounded-full px-8 text-base font-bold transition-[filter,background-color]";

function Head({ icon: Icon, title, to, arrows }) {
  return (
    <header className="mb-3 flex items-center gap-2.5">
      <Icon className="size-5 text-sk-ink" />
      <h2 className="truncate text-lg font-bold text-foreground md:text-xl">{title}</h2>
      <span className="ml-auto flex items-center gap-2">
        {to && (
          <Link to={to} className="whitespace-nowrap px-2 text-sm font-semibold text-sk-sub hover:text-foreground">
            View all
          </Link>
        )}
        {arrows?.prev(ROUND)}
        {arrows?.next(ROUND)}
      </span>
    </header>
  );
}

function Hero() {
  const isAuthenticated = useIsAuthenticated();
  const { name } = useBrand();
  const art = useGameArt();
  const slot = gamesOf("slots")[0];
  const cards = [
    ["Casino", "/casino-list", slot, Spade],
    ["Sportsbook", guestTo("/sports", isAuthenticated), null, Volleyball],
  ];
  return (
    <section className="grid gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="relative overflow-hidden rounded-[20px] bg-sk-cell p-6 md:p-9">
        <div aria-hidden className="absolute -right-16 -top-24 size-72 rounded-full bg-primary/15 blur-3xl" />
        <p className="relative text-sm font-semibold uppercase tracking-wide text-sk-ink">Casino &amp; Sportsbook</p>
        <h1 className="relative mt-2 max-w-md text-[26px] font-bold leading-tight text-foreground md:text-[30px]">Every game, every match, one {name} wallet.</h1>
        <p className="relative mt-2 max-w-md text-sm text-sk-sub">Our own slots, live tables, instant games and sports odds, with fast deposits and withdrawals.</p>
        <div className="relative mt-6 flex flex-wrap gap-3">
          {isAuthenticated ? (
            <>
              <Link to="/casino-list" className={cn(PILL, "bg-primary text-primary-foreground hover:brightness-110")}>
                Play now
              </Link>
              <Link to="/wallet/fund-req" className={cn(PILL, "bg-sk-btn text-sk-text hover:bg-sk-edge")}>
                Deposit
              </Link>
            </>
          ) : (
            <>
              <RegisterLink label="Register" className={cn(PILL, "bg-primary text-primary-foreground hover:brightness-110")} />
              <Link to="/login" className={cn(PILL, "bg-sk-btn text-sk-text hover:bg-sk-edge")}>
                Log In
              </Link>
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {cards.map(([label, to, game, Icon]) => (
          <Link key={label} to={to} className="group relative min-h-[170px] overflow-hidden rounded-[20px] bg-[radial-gradient(90%_90%_at_50%_30%,hsl(var(--primary)/.35),hsl(var(--sk-cell))_75%)]">
            {game ? (
              <img src={art(game)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <Icon className="absolute left-1/2 top-[42%] size-20 -translate-x-1/2 -translate-y-1/2 text-foreground/85 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.3} />
            )}
            <span className="absolute inset-x-3 bottom-3 flex h-10 items-center justify-center rounded-xl border border-white/10 bg-black/35 text-base font-bold text-white backdrop-blur-md">{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function GameRow({ icon, title, to, games }) {
  if (!games.length) return null;
  return (
    <SideRow head={(a) => <Head icon={icon} title={title} to={to} arrows={a} />} trackClass="gap-3">
      {games.slice(0, 20).map((game) => (
        <GameTile key={game.id} game={game} name="none" className="w-[calc((100%-24px)/3)] sm:w-[calc((100%-48px)/5)] xl:w-[calc((100%-84px)/8)]" boxClass="aspect-[148/205] rounded-xl" />
      ))}
    </SideRow>
  );
}

function SportChips() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <SideRow head={(a) => <Head icon={Volleyball} title="Sports" to={guestTo("/sports", isAuthenticated)} arrows={a} />} trackClass="gap-3">
      {SPORTS.slice(0, 12).map((s) => (
        <Link key={s.sport} to={guestTo(s.to, isAuthenticated)} className="flex h-[75px] w-[200px] shrink-0 snap-start items-center gap-3 rounded-[18px] bg-sk-cell px-3 text-base font-semibold text-foreground transition-colors hover:bg-sk-btn md:w-[222px]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sk-btn text-sk-ink">
            <SportIcon code={s.sport} className="size-6" />
          </span>
          <span className="truncate">{s.label}</span>
        </Link>
      ))}
    </SideRow>
  );
}

/** Where the reference lists its game providers: our game types, with how many games each has. */
function GameTypes() {
  const types = gameCategories.filter((c) => c.games.some((g) => !g.comingSoon));
  return (
    <SideRow head={(a) => <Head icon={Gamepad2} title="Game types" to="/casino-list" arrows={a} />} trackClass="gap-3">
      {types.map((c) => {
        const Icon = c.icon ?? Gamepad2;
        return (
          <Link key={c.id} to={`/casino-list?cat=${c.id}`} className="flex h-[88px] w-[170px] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-xl bg-sk-cell text-sm font-semibold text-foreground transition-colors hover:bg-sk-btn">
            <Icon className="size-6 text-sk-ink" />
            <span className="max-w-full truncate px-2">{c.title}</span>
            <span className="text-xs font-normal text-sk-sub">{c.games.length} games</span>
          </Link>
        );
      })}
    </SideRow>
  );
}

export default function JackHome() {
  const top = useTopGames(20);
  return (
    <div className="space-y-8">
      <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
        <Hero />
      </BannerSlot>
      <GameRow icon={Star} title="Popular" to="/casino-list" games={top} />
      <GameRow icon={Spade} title="Slots" to="/game-list/slots" games={gamesOf("slots")} />
      <GameRow icon={Radio} title="Live Casino" to="/game-list/live" games={gamesOf("tables")} />
      <SportChips />
      <GameRow icon={Rocket} title="Instant Games" to="/game-list/crash" games={gamesOf("crash")} />
      <GameRow icon={Ticket} title="Lottery" to="/game-list/lottery" games={gamesOf("lottery")} />
      <GameTypes />
    </div>
  );
}
