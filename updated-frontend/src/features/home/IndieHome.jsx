import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Clock3, Crown, Flame, Headset, LayoutGrid, Share2, Star, ThumbsUp, Trophy, Volume2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { AuthButtons, SupportLink } from "@/app/layout/skins/casino-parts";
import { IndieMenu } from "@/app/layout/skins/indie-menu";
import { money, useFunds } from "@/app/layout/skins/parts";
import { guestTo } from "@/app/routes/open-paths";
import { useBrand } from "@/config/brand";
import { findGame, gameCategories } from "@/config/catalog";
import { useGameArt } from "@/config/game-art";
import { GameTile, MatchPrices, startText, useTopGames, useTopMatches } from "@/features/home/casino-home-parts";
import { toggleFavorite, useFavoriteIds, useIsFavorite, useRecentIds } from "@/features/home/my-games";
import { BannerSlot } from "@/features/home/SiteBanners";
import { useTickerNotice } from "@/features/notice/SiteNotice";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";

// The indie layout's home, in the reference's order: the turning banner, the notice line, the
// account row with its round shortcuts, then a column of categories that stays on screen beside
// the games: Hot / Recent / Favorites, sports as wide gold-edged cards, and every genre in its own
// section. Picking a category goes to its section, and the column follows the page as it scrolls.
// All art is our own games' art; the banners and the sport cards are drawn here in CSS.

const GOLD = "bg-[linear-gradient(180deg,hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground";
const HOT = "hot";
const SPORTS = "sports";
const TURN_MS = 6000;

/** How many games a section shows before it is expanded: whole rows of the grid (3, 4 or 6 columns). */
const firstRows = () => (window.innerWidth >= 1024 ? 12 : window.innerWidth >= 640 ? 8 : 9);
function useFirstRows() {
  const [count, setCount] = useState(firstRows);
  useEffect(() => {
    const read = () => setCount(firstRows());
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return count;
}

/** The gold wave lines behind the banners and the sport cards. */
const Waves = ({ className }) => (
  <svg viewBox="0 0 480 200" preserveAspectRatio="none" aria-hidden="true" className={cn("pointer-events-none absolute inset-0 size-full text-[#d1ae52]", className)} fill="none" stroke="currentColor">
    {[0, 1, 2, 3, 4, 5, 6].map((i) => (
      <path key={i} d={`M-20 ${150 + i * 9} C 90 ${70 + i * 12}, 190 ${210 - i * 5}, 290 ${130 + i * 7} S 440 ${40 + i * 13}, 510 ${90 + i * 8}`} strokeWidth="1" opacity={0.5 - i * 0.06} />
    ))}
  </svg>
);

const SLIDES = [
  { tag: "Crash, slots, cards and more", title: "Original games", line: "Every game is ours, all in one wallet", to: "/casino-list", go: "Play now", games: ["aviatorx2", "canyonstampede", "rocketqueen"] },
  { tag: "Live odds", title: "Cricket, ball by ball", line: "Match odds that move with the play", to: "/sports?sport=CRICKET", go: "Bet now", sport: "CRICKET" },
  { tag: "Day and night", title: "Virtual Cricket", line: "A match is always on, and odds on every over", to: "/sports?sport=VCRICKET", go: "Watch now", sport: "VCRICKET" },
  { tag: "Share your link", title: "Invite friends", line: "See your team and your commission in Promotions", to: "/promotion", go: "Get my link", games: ["table-teenpatti", "ludolive", "pokerlive"] },
];

function DrawnSlides() {
  const isAuthenticated = useIsAuthenticated();
  const art = useGameArt();
  const top = useTopGames(3);
  const track = useRef(null);
  const [at, setAt] = useState(0);
  const go = useCallback((i) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: "smooth" }), []);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const id = setInterval(() => go((at + 1) % SLIDES.length), TURN_MS);
    return () => clearInterval(id);
  }, [at, go]);
  return (
    <section aria-label="Highlights" className="relative h-full overflow-hidden rounded-[10px]">
      <div
        ref={track}
        onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SLIDES.map((slide) => {
          const games = slide.games ? slide.games.map((id, i) => findGame(id) ?? top[i]).filter(Boolean) : [];
          return (
            // The banners are dark in both modes, like the reference's art.
            <Link key={slide.title} to={guestTo(slide.to, isAuthenticated)} className="relative flex h-full w-full shrink-0 snap-center items-center overflow-hidden bg-[radial-gradient(70%_120%_at_85%_50%,#5a3b0b,transparent_70%),linear-gradient(100deg,#0a0a0a,#241a0a)] px-5 md:px-9">
              <Waves />
              <span className="relative z-10 max-w-[58%]">
                <span className="block text-[11px] font-semibold text-[#e7c46a] md:text-sm">{slide.tag}</span>
                <span className="mt-0.5 block text-[22px] font-extrabold leading-tight text-white md:text-4xl">{slide.title}</span>
                <span className="mt-1 block text-xs leading-snug text-white/75 max-[339px]:hidden md:text-base">{slide.line}</span>
                <span className="mt-2.5 inline-flex h-8 items-center rounded-[5px] px-4 text-xs font-bold md:mt-4 md:h-10 md:px-6 md:text-sm bg-[linear-gradient(180deg,#dfc27a,#d1ae52)] text-[#472402]">{slide.go}</span>
              </span>
              <span aria-hidden="true" className="absolute inset-y-0 right-3 flex w-[40%] items-center justify-center md:right-8">
                {slide.sport ? (
                  <SportIcon code={slide.sport} className="h-[72%] w-auto text-[#e7c46a] drop-shadow-[0_0_24px_rgba(209,174,82,.55)] [stroke-width:1]" />
                ) : (
                  games.map((game, i) => (
                    <img key={game.id} src={art(game)} alt="" className={cn("absolute h-[68%] rounded-lg object-cover shadow-[0_10px_26px_rgba(0,0,0,.6)]", ["-translate-x-[62%] -rotate-[9deg]", "z-10 h-[82%]", "translate-x-[62%] rotate-[9deg]"][i])} />
                  ))
                )}
              </span>
            </Link>
          );
        })}
      </div>
      <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
        {SLIDES.map((slide, i) => (
          <button key={slide.title} type="button" aria-label={`Show ${slide.title}`} aria-current={i === at || undefined} onClick={() => go(i)} className="flex h-4 items-center">
            <span className={cn("h-1.5 rounded-full transition-all", i === at ? "w-5 bg-[#d1ae52]" : "w-1.5 bg-white/45")} />
          </button>
        ))}
      </div>
    </section>
  );
}

function NoticeLine() {
  const notice = useTickerNotice();
  const own = useBrand((brand) => brand.notice);
  const name = useBrand((brand) => brand.name);
  const text = notice?.text || own || `Live cricket, Virtual Cricket and Fantasy 11 are open on ${name}. Play responsibly, 18+ only.`;
  return (
    <div className="flex h-8 items-center gap-2 text-[13px] text-sk-text">
      <Volume2 className="size-4 shrink-0 text-sk-ink" aria-hidden="true" />
      <p className="min-w-0 flex-1 overflow-hidden whitespace-nowrap">
        <span className="exch-marquee">{text}</span>
      </p>
    </div>
  );
}

const SHORTCUT = "flex min-w-[46px] flex-col items-center gap-1 text-[11px] font-medium text-sk-text hover:text-foreground [&>svg]:size-[22px] [&>svg]:text-sk-ink";

function AccountRow() {
  const isAuthenticated = useIsAuthenticated();
  const openMenu = useContext(IndieMenu);
  const { balance } = useFunds();
  const button = "h-9 flex-1 rounded-[5px] px-3 text-sm font-bold transition-[filter] hover:brightness-110";
  return (
    // Phones: one row; signed out (two buttons) or very narrow, the shortcuts take a row of their own.
    <div className={cn("flex items-center gap-3 rounded-[10px] bg-sk-panel p-2.5 lg:flex-col lg:items-stretch lg:justify-center lg:gap-5 lg:border lg:border-sk-line lg:p-5", isAuthenticated ? "max-[339px]:flex-col max-[339px]:items-stretch" : "max-[459px]:flex-col max-[459px]:items-stretch")}>
      <div className="min-w-0 flex-1 lg:flex-none">
        {isAuthenticated ? (
          <Link to="/wallet" className="block">
            <span className="block text-[11px] text-sk-sub lg:text-sm">Balance</span>
            <span className="block truncate text-lg font-extrabold tabular-nums text-sk-alt lg:text-3xl [:root[data-mode=light]_&]:text-foreground">₹ {money(balance)}</span>
          </Link>
        ) : (
          <>
            <p className="mb-3 hidden text-sm text-sk-text lg:block">Log in to play every game and bet on live matches with one wallet.</p>
            <AuthButtons className="w-full" loginClass={cn(button, "border border-primary text-sk-ink")} signupClass={cn(button, GOLD)} loginLabel="Login" signupLabel="Register" />
          </>
        )}
      </div>
      {isAuthenticated && (
        <div className="hidden gap-2 lg:flex">
          <Link to="/wallet/fund-req" className={cn(button, GOLD, "flex items-center justify-center")}>
            Deposit
          </Link>
          <Link to="/wallet/withdraw-req" className={cn(button, "flex items-center justify-center border border-primary text-sk-ink")}>
            Withdraw
          </Link>
        </div>
      )}
      <div className="flex shrink-0 justify-between max-[459px]:gap-1">
        <SupportLink className={SHORTCUT}>
          <Headset /> Support
        </SupportLink>
        <Link to={guestTo("/promotion", isAuthenticated)} className={SHORTCUT}>
          <Share2 /> Invite
        </Link>
        <Link to={guestTo("/fantasy", isAuthenticated)} className={SHORTCUT}>
          <Crown /> Fantasy
        </Link>
        <button type="button" onClick={openMenu} className={SHORTCUT}>
          <LayoutGrid /> More
        </button>
      </div>
    </div>
  );
}

/** A game with its favourite star (top right) and, in Hot, the thumbs-up tag. */
function Tile({ game, hot }) {
  const favorite = useIsFavorite(game.id);
  return (
    <div className="relative min-w-0">
      <GameTile game={game} name="below" className="w-full" boxClass="rounded-[10px] border border-sk-line transition-colors group-hover:border-primary" nameClass="text-center text-[12px] font-medium lg:text-[13px]" />
      {hot && (
        <span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 flex h-[22px] w-7 items-center justify-center rounded-br-[10px] rounded-tl-[10px] bg-[linear-gradient(180deg,#ffb02e,#f0700f)] text-white">
          <ThumbsUp className="size-3.5 fill-current" />
        </span>
      )}
      <button
        type="button"
        onClick={() => toggleFavorite(game.id)}
        aria-pressed={favorite}
        aria-label={favorite ? `Remove ${game.name} from favorites` : `Add ${game.name} to favorites`}
        className="absolute right-0 top-0 flex size-9 items-start justify-end p-1.5"
      >
        <span className="flex size-6 items-center justify-center rounded-full bg-black/55">
          <Star className={cn("size-3.5", favorite ? "fill-[#ffaa09] text-[#ffaa09]" : "text-white")} />
        </span>
      </button>
    </div>
  );
}

/** A grid of games: two or three rows until it is expanded. */
function Games({ games, hot }) {
  const [open, setOpen] = useState(false);
  const first = useFirstRows();
  const shown = open ? games : games.slice(0, first);
  const more = games.length - first;
  return (
    <>
      <div className="grid grid-cols-3 gap-x-2 gap-y-2.5 sm:grid-cols-4 sm:gap-x-3 sm:gap-y-3 lg:grid-cols-6">
        {shown.map((game) => (
          <Tile key={game.id} game={game} hot={hot} />
        ))}
      </div>
      {more > 0 && (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="mx-auto mt-2.5 flex h-9 items-center gap-2 rounded-[5px] px-4 text-[13px] text-sk-sub hover:bg-sk-panel">
          {open ? null : <span>{more} more {more === 1 ? "game" : "games"}</span>}
          <span className="font-semibold text-sk-ink">{open ? "Show less" : "Expand"}</span>
        </button>
      )}
    </>
  );
}

function Heading({ icon, title, to }) {
  return (
    <header className="mb-2.5 flex items-center gap-2">
      <span className="flex size-6 shrink-0 items-center justify-center text-sk-ink [&>img]:size-6 [&>svg]:size-5">{icon}</span>
      <h2 className="text-base font-bold text-foreground lg:text-lg">{title}</h2>
      {to && (
        <Link to={to} className="ml-auto flex h-8 items-center text-[13px] font-medium text-sk-sub hover:text-sk-ink">
          All <ChevronRight className="size-4" />
        </Link>
      )}
    </header>
  );
}

const TABS = [
  ["hot", "Hot", Flame],
  ["recent", "Recent", Clock3],
  ["favorites", "Favorites", Star],
];
const EMPTY = { recent: "Games you open show up here.", favorites: "Tap the star on a game to keep it here." };

function HotGames() {
  const [tab, setTab] = useState("hot");
  const top = useTopGames(24);
  const recent = useRecentIds();
  const favorites = useFavoriteIds();
  const games = useMemo(() => (tab === "hot" ? top : (tab === "recent" ? recent : favorites).map(findGame).filter(Boolean)), [tab, top, recent, favorites]);
  return (
    <>
      <div role="tablist" aria-label="Games" className="mb-2.5 flex border-b border-sk-line">
        {TABS.map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn("-mb-px flex h-10 flex-1 items-center justify-center gap-1.5 border-b-2 text-[13px] font-semibold sm:flex-none sm:px-6 lg:text-sm", tab === id ? "border-primary text-sk-ink" : "border-transparent text-sk-sub hover:text-foreground")}
          >
            <Icon className="size-4 max-[374px]:hidden" /> {label}
          </button>
        ))}
      </div>
      {games.length ? <Games key={tab} games={games} hot={tab === "hot"} /> : <p className="py-14 text-center text-sm text-sk-sub">{EMPTY[tab]}</p>}
    </>
  );
}

const SPORT_CARDS = [
  { code: "CRICKET", title: "Cricket", line: "Live and upcoming matches", to: "/sports?sport=CRICKET" },
  { code: "VCRICKET", title: "Virtual Cricket", line: "Round the clock, over by over", to: "/sports?sport=VCRICKET" },
  { icon: Crown, title: "Fantasy 11", line: "Pick a team, join a contest", to: "/fantasy" },
];

function SportCards() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
      {SPORT_CARDS.map(({ code, icon: Icon, title, line, to }) => (
        <Link key={title} to={guestTo(to, isAuthenticated)} className="group relative flex h-[84px] items-center overflow-hidden rounded-[10px] border border-primary/60 bg-[linear-gradient(100deg,#0a0a0a,#2a1e0a)] px-4 transition-colors hover:border-primary sm:h-[110px]">
          <Waves className="opacity-70" />
          <span className="relative z-10 min-w-0 flex-1">
            <span className="block bg-[linear-gradient(180deg,#f6dd92,#d1ae52)] bg-clip-text text-xl font-extrabold text-transparent">{title}</span>
            <span className="block text-xs text-white/75">{line}</span>
          </span>
          <span className="relative z-10 text-[#e7c46a] transition-transform duration-300 group-hover:scale-110">{code ? <SportIcon code={code} className="size-12" /> : <Icon className="size-11" strokeWidth={1.4} />}</span>
        </Link>
      ))}
    </div>
  );
}

function Matches({ sports }) {
  const matches = useTopMatches(sports.fixtures, 6);
  if (!matches.length) return null;
  return (
    <div className="-mr-2.5 mt-2.5 flex snap-x gap-2.5 overflow-x-auto pb-1 pr-2.5 [scrollbar-width:none] md:mr-0 md:pr-0 [&::-webkit-scrollbar]:hidden">
      {matches.map((f) => (
        <article key={f.id} className="relative w-[86%] shrink-0 snap-start rounded-[10px] border border-sk-line bg-sk-panel p-3 transition-colors hover:border-primary/70 sm:w-[calc((100%-10px)/2)] xl:w-[calc((100%-20px)/3)]">
          <p className="flex items-center gap-1.5 text-[11px] text-sk-sub">
            <SportIcon code={f.sport} className="size-3.5 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{f.competition}</span>
            {f.inPlay ? <span className="flex shrink-0 items-center gap-1 font-bold text-destructive"><span className="size-1.5 animate-pulse rounded-full bg-current" /> Live</span> : <span className="shrink-0">{startText(f.startTime)}</span>}
          </p>
          <Link to={`/sports/${f.id}`} className="my-2 block text-sm font-bold leading-snug text-foreground after:absolute after:inset-0">
            <span className="block truncate">{f.home}</span>
            <span className="block truncate">{f.away}</span>
          </Link>
          <MatchPrices fixture={f} className="gap-1.5" box="h-10 rounded-[5px] bg-sk-cell" price="text-sm font-bold" label="text-[10px] leading-none" />
        </article>
      ))}
    </div>
  );
}

/** The column of categories: marks the section on screen and scrolls to the one picked. */
function Rail({ items, active, onPick }) {
  const list = useRef(null);
  // Keeps the marked category in view inside the column (never moves the page).
  useEffect(() => {
    const box = list.current;
    const item = box?.querySelector('[aria-current="true"]');
    if (item) box.scrollTo({ top: item.offsetTop - box.clientHeight / 2 + item.clientHeight / 2, behavior: "smooth" });
  }, [active]);
  return (
    <nav
      ref={list}
      aria-label="Categories"
      className="sticky top-[calc(var(--shell-topbar-height)+8px)] max-h-[calc(100dvh-var(--shell-topbar-height)-var(--phone-bar,0px)-16px)] w-[74px] shrink-0 space-y-1.5 self-start overflow-y-auto overscroll-contain [scrollbar-width:none] lg:w-[190px] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item) => {
        const on = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            aria-current={on || undefined}
            onClick={() => onPick(item.id)}
            className={cn(
              "flex w-full flex-col items-center gap-1 rounded-[8px] px-1 py-2 text-center text-[11px] font-semibold leading-tight transition-colors lg:flex-row lg:gap-3 lg:px-3 lg:py-2.5 lg:text-left lg:text-sm",
              on ? GOLD : "bg-sk-panel text-sk-text hover:bg-sk-btn hover:text-foreground"
            )}
          >
            <span className={cn("flex size-8 shrink-0 items-center justify-center [&>img]:size-8 [&>svg]:size-6", !on && "[&>svg]:text-sk-ink")}>{item.mark}</span>
            <span className="line-clamp-2">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

const SECTION = "scroll-mt-[calc(var(--shell-topbar-height)+12px)]";

export default function IndieHome() {
  const sports = useHomeSports();
  const [params] = useSearchParams();
  const genres = gameCategories.filter((c) => c.games.some((g) => !g.comingSoon));
  const items = [
    { id: HOT, label: "Hot", mark: <Flame /> },
    ...(sports.off ? [] : [{ id: SPORTS, label: "Sports", mark: <Trophy /> }]),
    ...genres.map((c) => ({ id: c.id, label: c.title.replace(/ Games$/, ""), mark: c.art ? <img src={c.art} alt="" /> : <c.icon /> })),
  ];
  const sections = useRef({});
  const refFor = (id) => (node) => {
    sections.current[id] = node;
  };
  const [active, setActive] = useState(HOT);
  // While a picked section is being scrolled to, the mark stays on it instead of running past the others.
  const going = useRef(0);
  const pick = useCallback((id) => {
    going.current = Date.now() + 900;
    setActive(id);
    sections.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      if (Date.now() < going.current) return;
      const line = window.innerHeight * 0.35;
      let now = HOT;
      let best = -Infinity;
      for (const [id, node] of Object.entries(sections.current)) {
        const top = node?.getBoundingClientRect().top ?? Infinity;
        if (top <= line && top > best) [now, best] = [id, top];
      }
      setActive(now);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // A menu link may open the home at a genre ("/?genre=slots").
  const genre = params.get("genre");
  useEffect(() => {
    if (genre) pick(genre);
  }, [genre, pick]);

  return (
    <div className="space-y-2.5 lg:space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-x-4">
        <div className="h-[172px] sm:h-[230px] lg:h-[300px]">
          <BannerSlot className="h-full rounded-[10px]">
            <DrawnSlides />
          </BannerSlot>
        </div>
        <div className="lg:order-last lg:col-span-2">
          <NoticeLine />
        </div>
        <AccountRow />
      </div>
      <div className="flex gap-2.5 lg:gap-5">
        <Rail items={items} active={active} onPick={pick} />
        <div className="min-w-0 flex-1 space-y-6 lg:space-y-9">
          <section ref={refFor(HOT)} aria-label="Hot" className={SECTION}>
            <HotGames />
          </section>
          {!sports.off && (
            <section ref={refFor(SPORTS)} aria-label="Sports" className={SECTION}>
              <Heading icon={<Trophy />} title="Sports" to="/sports" />
              <SportCards />
              <Matches sports={sports} />
            </section>
          )}
          {genres.map((c) => (
            <section key={c.id} ref={refFor(c.id)} aria-label={c.title} className={SECTION}>
              <Heading icon={c.art ? <img src={c.art} alt="" /> : <c.icon />} title={c.title} to={`/casino-list?cat=${c.id}`} />
              <Games games={c.games.filter((g) => !g.comingSoon)} />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
