import { Gamepad2, Gem, Headset, Layers, Radio, Sparkles, Trophy, Volleyball, Wallet, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { pill } from "@/app/layout/skins/winstler-style";
import { gameCategories } from "@/config/catalog";
import { sidebarSports } from "@/config/exchange-nav";
import { useGameArt } from "@/config/game-art";
import { useRegisterTarget } from "@/features/auth/FairplayAuth";
import { DrawnBanner, GameTile, SideRow, gamesOf, useTopGames } from "@/features/home/casino-home-parts";
import { SportIcon } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The winstler layout's home (every client on it), in the reference's order: the welcome banner
// (offer, cashback pill, the big Fast registration button), three cards on why to play here,
// rows under an icon and a title with View all and round arrows (slot picks, the tables, the
// sports as tall cards, crash games, every other genre) and the collections as three big cards.
// All art is our own (each game's own art; the banner is drawn in CSS around our posters).

const ROUND = "flex size-7 items-center justify-center rounded-full bg-[linear-gradient(hsl(var(--sk-head)),hsl(var(--sk-btn)))] text-foreground transition-[filter] hover:brightness-125";

function Banner() {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  const register = useRegisterTarget();
  const go = () => navigate(isAuthenticated ? "/promotion" : register?.to ?? "/login");
  return (
    <DrawnBanner
      className="-mx-3 rounded-none md:mx-0 md:rounded-2xl"
      bg="bg-[radial-gradient(60%_90%_at_75%_40%,hsl(var(--sk-alt)/.35),transparent_70%),radial-gradient(70%_120%_at_20%_0%,hsl(var(--primary)/.18),transparent_60%),linear-gradient(180deg,hsl(var(--sk-head)),hsl(var(--sk-frame)))]"
    >
      <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 px-6 py-10 text-center sm:w-[52%] md:min-h-[400px]">
        <span className="flex items-center gap-2 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs font-bold uppercase text-foreground">
          <span className="size-3 rounded-full bg-sk-alt" /> Welcome bonus
        </span>
        <span className="bg-[linear-gradient(hsl(var(--saffron-light)),hsl(var(--primary)))] bg-clip-text text-[72px] font-black leading-none text-transparent [filter:drop-shadow(0_4px_0_rgba(0,0,0,.35))] [:root[data-mode=light]_&]:bg-[linear-gradient(hsl(var(--primary)),hsl(var(--sk-ink)))] [:root[data-mode=light]_&]:[filter:none] md:text-[96px]">100%</span>
        <span className="text-2xl font-extrabold text-foreground/90 md:text-3xl">on your first deposit</span>
        <span className="rounded-xl border border-sk-alt/60 bg-sk-alt/15 px-4 py-1.5 text-lg font-black uppercase text-foreground">20% cashback</span>
        <button type="button" onClick={go} className={cn(pill("go"), "mt-2 h-14 gap-2 whitespace-nowrap px-7 text-base shadow-[0_8px_30px_hsl(var(--primary)/.35)] sm:px-10 sm:text-lg")}>
          <Zap className="size-5 fill-current" /> {isAuthenticated ? "See offers" : "Fast registration"}
        </button>
        <span className="text-[11px] text-sk-sub">Bonus terms apply. 18+ only. Play responsibly.</span>
      </div>
    </DrawnBanner>
  );
}

const WHY = [
  ["Deposit and withdraw with the methods you already use.", Wallet],
  ["Real people, ready all day and night. Live support, not a bot.", Headset],
  ["Slots, live tables and sports, all in one wallet.", Gem],
];

function WhyCards() {
  return (
    <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:px-0 [&::-webkit-scrollbar]:hidden">
      {WHY.map(([line, Icon]) => (
        <div key={line} className="flex h-[90px] w-[300px] shrink-0 snap-start items-center gap-3 rounded-xl border border-primary/35 bg-sk-panel px-4 md:w-auto">
          <span className="flex-1 text-sm font-medium text-foreground">{line}</span>
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[radial-gradient(circle,hsl(var(--primary)/.35),transparent_70%)] text-sk-ink">
            <Icon className="size-9" strokeWidth={1.6} />
          </span>
        </div>
      ))}
    </div>
  );
}

/** A row's head: icon, title, View all and the two round arrows. */
function Head({ icon: Icon, title, to, a }) {
  return (
    <header className="flex items-center gap-2">
      <Icon className="size-5 text-sk-ink" />
      <h2 className="text-xl font-extrabold text-foreground">{title}</h2>
      <span className="ml-auto flex items-center gap-2">
        {to && (
          <Link to={to} className={cn(pill("plain"), "h-7 px-3 text-[11px]")}>
            View all
          </Link>
        )}
        {a && (
          <span className="hidden gap-2 sm:flex">
            {a.prev(ROUND)}
            {a.next(ROUND)}
          </span>
        )}
      </span>
    </header>
  );
}

function GameRow({ icon, title, to, games }) {
  if (!games.length) return null;
  return (
    <SideRow className="space-y-3" head={(a) => <Head icon={icon} title={title} to={to} a={a} />} trackClass="gap-2.5">
      {games.map((game) => (
        <GameTile key={game.id} game={game} name="none" className="w-[calc((100%-20px)/2.6)] sm:w-[calc((100%-30px)/4.3)] xl:w-[calc((100%-50px)/6)]" boxClass="rounded-2xl" />
      ))}
    </SideRow>
  );
}

function Matchday() {
  const isAuthenticated = useIsAuthenticated();
  const sports = sidebarSports.slice(0, 6);
  return (
    <SideRow className="space-y-3" head={(a) => <Head icon={Volleyball} title="Your matchday" to={guestTo("/sports", isAuthenticated)} a={a} />} trackClass="gap-2.5">
      {sports.map((s) => (
        <Link
          key={s.sport}
          to={guestTo(s.to, isAuthenticated)}
          className="group relative flex aspect-[3/4] w-[calc((100%-20px)/2.6)] shrink-0 snap-start flex-col items-center justify-end overflow-hidden rounded-2xl bg-[linear-gradient(160deg,hsl(var(--sk-head)),hsl(var(--sk-panel))_60%)] pb-4 sm:w-[calc((100%-30px)/4.3)] xl:w-[calc((100%-50px)/6)]"
        >
          <span aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0_28px,hsl(var(--primary)/.07)_28px_30px)]" />
          <SportIcon code={s.sport} className="absolute left-1/2 top-[38%] size-16 -translate-x-1/2 -translate-y-1/2 text-foreground/85 transition-transform duration-300 group-hover:scale-110" />
          <span className="relative line-clamp-1 px-2 text-center text-base font-bold text-foreground sm:text-lg">{s.label}</span>
        </Link>
      ))}
    </SideRow>
  );
}

function Collections() {
  const art = useGameArt();
  const isAuthenticated = useIsAuthenticated();
  const picks = gameCategories.filter((c) => c.games.length >= 4).slice(0, 3);
  if (!picks.length) return null;
  return (
    <section className="space-y-3">
      <Head icon={Layers} title="Collections" />
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:px-0 [&::-webkit-scrollbar]:hidden">
        {picks.map((c) => {
          const [first, ...rest] = c.games;
          return (
            <Link key={c.id} to={`/casino-list?cat=${c.id}`} className="group w-[300px] shrink-0 snap-start text-center md:w-auto">
              <span className="relative block aspect-[16/10] overflow-hidden rounded-2xl border-4 border-sk-btn bg-sk-panel">
                <img src={art(first)} alt="" loading="lazy" className="size-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-105" />
                <span className="absolute left-3 top-3 rounded-md bg-primary px-2 py-0.5 text-[11px] font-black uppercase text-primary-foreground">Popular</span>
                <span className="absolute bottom-3 left-3 flex items-center gap-1.5">
                  {rest.slice(0, 3).map((g) => (
                    <img key={g.id} src={art(g)} alt="" loading="lazy" className="size-10 rounded-lg border border-white/20 object-cover" />
                  ))}
                  {rest.length > 3 && <span className="flex size-10 items-center justify-center rounded-lg bg-black/60 text-xs font-bold text-white">+{rest.length - 3}</span>}
                </span>
              </span>
              <span className="mt-2 block text-lg font-bold text-foreground">{c.title}</span>
              <span className="block truncate text-sm text-sk-sub">{isAuthenticated ? `${c.games.length} games to play` : "Sign in and play them all"}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default function WinstlerHome() {
  const top = useTopGames(14);
  const shown = new Set(["slots", "tables", "crash"]);
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
          <Banner />
        </BannerSlot>
        <WhyCards />
      </div>
      <GameRow icon={Sparkles} title="Our slot picks" to="/game-list/slots" games={gamesOf("slots").length ? gamesOf("slots") : top} />
      <GameRow icon={Radio} title="At the table" to="/game-list/live" games={gamesOf("tables")} />
      <Matchday />
      <GameRow icon={Trophy} title="Trending now" to="/casino-list" games={top} />
      <GameRow icon={Zap} title="Crash games" to="/game-list/crash" games={gamesOf("crash")} />
      {gameCategories
        .filter((c) => c.games.length > 0 && !shown.has(c.id))
        .map((c) => (
          <GameRow key={c.id} icon={c.icon ?? Gamepad2} title={c.title} to={`/casino-list?cat=${c.id}`} games={c.games} />
        ))}
      <Collections />
    </div>
  );
}

