import { Crown, Dices, Flame, Gamepad2, Gift, Radio, Rocket, Sparkles, Spade, Star, Ticket, Trophy, Tv, Users, Volleyball, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { useBrand, useSkin } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { useGameArt } from "@/config/game-art";
import { GameSearch } from "@/features/home/GameSearch";
import { DrawnBanner, GameTile, MatchPrices, SideRow, gamesOf, sportLine, startText, useTopGames, useTopMatches } from "@/features/home/casino-home-parts";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { guestTo } from "@/app/routes/open-paths";
import { BannerSlot } from "@/features/home/SiteBanners";

// The homes of the casino skins whose menu runs along the top, each in its reference's order:
//   jetsetspn  a full-width banner, the safe-deposit strip between gold hairlines, the search box,
//              three promotion cards, then rows under a gold-framed head (icon, title, View all).
//   goldenbt   the banner, a band of gold icons (the areas), TOP GAMES, a promotions row (one wide
//              card and two narrow ones with gold pill buttons), LIVE CASINO, then the genres.
//   rolletto   two banners side by side, three short rows side by side (casino, mini games, live
//              casino), top events with 1 X 2 prices, promotions, then the genres with See All.
// All art is our own (each game's own portrait art; banners drawn in CSS).

const shownRows = new Set(["crash", "slots", "tables"]);
const otherGenres = () => gameCategories.filter((c) => c.games.length > 0 && !shownRows.has(c.id));

/* ------------------------------------------------------------------ jetsetspn */

function JetsetBanner() {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  return (
    <DrawnBanner className="-mx-3 sm:mx-0" bg="bg-[radial-gradient(60%_90%_at_72%_50%,rgba(224,194,110,.35),transparent_70%),linear-gradient(90deg,#0a0a0a_0%,#1b1010_60%,#0a0a0a_100%)] [:root[data-mode=light]_&]:bg-[radial-gradient(60%_90%_at_72%_50%,rgba(191,154,88,.35),transparent_70%),linear-gradient(90deg,#fff_0%,#f1e6d3_60%,#fff_100%)]">
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 px-6 py-10 text-center sm:min-h-[430px] sm:w-[45%] sm:items-center">
        <h1 className="font-display text-[44px] font-bold uppercase leading-none bg-[linear-gradient(#e0c26e,#9c7a3c)] bg-clip-text text-transparent sm:text-[72px]">Daily Rewards</h1>
        <p className="font-display text-2xl font-bold uppercase leading-tight text-foreground sm:text-3xl">
          New offers
          <br />
          every day
        </p>
        <button type="button" onClick={() => navigate(guestTo("/promotion", isAuthenticated))} className="mt-2 bg-[linear-gradient(#500e0e,#7b1010)] px-7 py-2.5 text-xl font-semibold uppercase text-white hover:brightness-110">
          See more
        </button>
      </div>
    </DrawnBanner>
  );
}

function JetsetDeposit() {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  return (
    <div className="flex flex-col items-center gap-3 border-y border-primary/50 py-5 sm:flex-row sm:justify-between sm:px-10">
      <span className="text-lg font-semibold uppercase text-foreground">Deposit with safe methods</span>
      <span className="flex items-center gap-3 text-xl font-black italic text-foreground sm:text-2xl">
        UPI <span className="text-sk-ink">✦</span> Bank <span className="text-sk-ink">✦</span> Wallet
      </span>
      <button type="button" onClick={() => navigate(guestTo("/wallet/fund-req", isAuthenticated))} className="bg-[linear-gradient(#500e0e,#7b1010)] px-5 py-2 text-sm font-semibold uppercase text-white hover:brightness-110">
        Deposit now
      </button>
    </div>
  );
}

function JetsetCard({ title, line, button, to, icon: Icon, light }) {
  return (
    <Link
      to={to}
      className={cn(
        "relative flex min-h-[156px] flex-col justify-between overflow-hidden border border-primary/60 p-5 transition-[filter] hover:brightness-110",
        light ? "bg-[linear-gradient(135deg,#c9a865,#f3e2b5)] text-[#2a1a10]" : "bg-[linear-gradient(120deg,#2a0d0d_0%,#1b0a0a_60%,#c9a865_60%,#f3e2b5_100%)] text-white",
      )}
    >
      <Icon aria-hidden className={cn("absolute right-6 top-1/2 size-20 -translate-y-1/2", light ? "text-[#7b1010]" : "text-[#7a5a20]")} strokeWidth={1.5} />
      <span className="relative max-w-[60%]">
        <span className="font-display block text-[28px] font-bold uppercase leading-tight">{title}</span>
        <span className={cn("mt-1 block text-xs", light ? "text-[#2a1a10]/80" : "text-primary")}>{line}</span>
      </span>
      <span className="relative mt-4 w-fit bg-[linear-gradient(#500e0e,#7b1010)] px-4 py-2 text-sm font-semibold uppercase text-white">{button}</span>
    </Link>
  );
}

function JetsetRow({ icon: Icon, title, to, games, wide }) {
  if (!games.length) return null;
  return (
    <SideRow
      className="space-y-3"
      head={(a) => (
        <header className="flex h-10 items-center gap-2 border border-primary/80 px-2">
          {a.prev("flex size-7 items-center justify-center text-sk-ink hover:brightness-125")}
          <span className="flex flex-1 items-center justify-center gap-2">
            <Icon className="size-4 text-sk-ink" />
            <h2 className="text-lg text-foreground">{title}</h2>
            <Link to={to} className="border border-sk-edge/40 px-1.5 text-xs text-sk-text hover:text-sk-ink">
              View all
            </Link>
          </span>
          {a.next("flex size-7 items-center justify-center text-sk-ink hover:brightness-125")}
        </header>
      )}
      trackClass="gap-4 px-1"
    >
      {games.map((game) => (
        <GameTile key={game.id} game={game} name="below" className={wide ? "w-[calc((100%-16px)/1.6)] sm:w-[calc((100%-48px)/4)]" : "w-[calc((100%-32px)/2.6)] sm:w-[calc((100%-112px)/8)]"} boxClass={cn("rounded-lg", wide && "aspect-[4/3]")} sub={wide ? "Live table" : "Original"} />
      ))}
    </SideRow>
  );
}

function JetsetHome() {
  const isAuthenticated = useIsAuthenticated();
  const top = useTopGames(16);
  const auth = (to) => (guestTo(to, isAuthenticated));
  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
          <JetsetBanner />
        </BannerSlot>
        <JetsetDeposit />
        <div className="mx-auto max-w-[500px] text-foreground [&_input]:rounded-none [&_input]:border-primary/70 [&_input]:bg-sk-panel">
          <GameSearch mode="field" look="hyper" placeholder="Search your game..." />
        </div>
        <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]">
          <JetsetCard title="VIP Club" line="Rewards, faster payouts and a personal manager for our regulars." button="View more" to={auth("/promotion")} icon={Crown} />
          <JetsetCard title="Sports" line="Back your side on cricket, football and more." button="Bet now" to={auth("/sports")} icon={Trophy} />
          <JetsetCard title="Refer a friend" line="Invite friends and earn together." button="Earn now" to={auth("/promotion")} icon={Users} light />
        </div>
      </div>
      <JetsetRow icon={Flame} title="Top Games" to="/casino-list" games={top} />
      <JetsetRow icon={Star} title="Crash Games" to="/game-list/crash" games={gamesOf("crash")} />
      <JetsetRow icon={Sparkles} title="Slots" to="/game-list/slots" games={gamesOf("slots")} />
      <JetsetRow icon={Radio} title="Live-Dealers" to="/game-list/live" games={gamesOf("tables")} wide />
      {otherGenres().map((c) => (
        <JetsetRow key={c.id} icon={c.icon ?? Gamepad2} title={c.title} to={`/casino-list?cat=${c.id}`} games={c.games} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ goldenbt */

function GoldenBanner() {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  return (
    <DrawnBanner className="-mx-3 -mt-4 lg:-mx-[calc((100vw-1100px)/2)]" bg="bg-[radial-gradient(50%_80%_at_75%_50%,rgba(241,172,51,.28),transparent_70%),linear-gradient(180deg,#2b2522,#0d0b0a)] [:root[data-mode=light]_&]:bg-[radial-gradient(50%_80%_at_75%_50%,rgba(241,172,51,.3),transparent_70%),linear-gradient(180deg,#fff,#efe9e4)]">
      <div className="mx-auto flex min-h-[260px] max-w-[1100px] flex-col justify-center gap-3 px-6 py-10 sm:min-h-[362px]">
        <h1 className="text-[46px] font-black uppercase italic leading-none text-sk-ink [text-shadow:0_3px_0_#7a4a00] sm:text-[78px]">20% Cashback</h1>
        <p className="w-fit rounded-md border-2 border-primary/80 px-3 py-1 text-xl font-black uppercase text-foreground sm:text-3xl">On your sports bets</p>
        <button type="button" onClick={() => navigate(guestTo("/promotion", isAuthenticated))} className="mt-2 w-fit rounded-full bg-primary px-6 py-2 text-base font-bold uppercase text-primary-foreground hover:brightness-110">
          Claim offer
        </button>
      </div>
    </DrawnBanner>
  );
}

function GoldenBand() {
  const isAuthenticated = useIsAuthenticated();
  const auth = (to) => (guestTo(to, isAuthenticated));
  const items = [
    ["Sports", auth("/sports"), Volleyball],
    ["In-Play", auth("/sports?view=inplay"), Radio],
    ["Casino", "/casino-list", Spade],
    ["Live Casino", "/game-list/live", Tv],
    ["Instant Win", "/game-list/crash", Zap],
    ["Lottery", "/game-list/lottery", Ticket],
    ["Virtual", auth("/sports?sport=VCRICKET"), Dices],
  ];
  return (
    <nav aria-label="Areas" className="-mx-3 flex justify-start overflow-x-auto bg-sk-panel [scrollbar-width:none] lg:-mx-[calc((100vw-1100px)/2)] lg:justify-center">
      {items.map(([label, to, Icon]) => (
        <Link key={label} to={to} className="flex min-w-[78px] shrink-0 flex-col items-center gap-2 border-r border-sk-line px-3 py-4 text-[11px] font-semibold uppercase text-sk-text last:border-r-0 hover:text-sk-ink lg:min-w-[120px] lg:border-r-0 lg:text-sm">
          <Icon className="size-7 text-sk-ink lg:size-9" strokeWidth={1.5} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function GoldenRow({ title, to, games, wide }) {
  if (!games.length) return null;
  return (
    <SideRow
      className="space-y-4"
      head={(a) => (
        <header className="flex items-center gap-3">
          <h2 className="text-2xl font-normal uppercase text-foreground">{title}</h2>
          <Link to={to} className="ml-auto text-sm font-semibold uppercase text-sk-ink hover:brightness-110 md:hidden">
            All games
          </Link>
          <span className="ml-auto hidden gap-3 md:flex">
            {a.prev("flex size-7 items-center justify-center text-sk-sub hover:text-foreground")}
            {a.next("flex size-7 items-center justify-center text-foreground hover:text-sk-ink")}
          </span>
        </header>
      )}
      trackClass="gap-4"
    >
      {games.map((game) => (
        <GameTile key={game.id} game={game} name="below" className={wide ? "w-[calc((100%-16px)/1.4)] sm:w-[calc((100%-48px)/4)]" : "w-[calc((100%-16px)/2.2)] sm:w-[calc((100%-80px)/6)]"} boxClass={cn("rounded-[20px]", wide && "aspect-[16/11]")} sub={wide ? "Live" : "Original"} />
      ))}
    </SideRow>
  );
}

function GoldenPromos() {
  const isAuthenticated = useIsAuthenticated();
  const art = useGameArt();
  const auth = (to) => (guestTo(to, isAuthenticated));
  const slot = gamesOf("slots")[0];
  const crash = gamesOf("crash")[0];
  const cards = [
    { title: "Top Matches", line: "Big games, best odds", button: "Bet", to: auth("/sports"), game: crash },
    { title: "Sports Cashback", line: "20% back on your sports bets", button: "Start", to: auth("/promotion"), game: slot },
  ];
  return (
    <section className="grid gap-5 md:grid-cols-[2.4fr_1fr_1fr]">
      <div className="space-y-4">
        <h2 className="text-2xl font-bold uppercase text-foreground">Promotions</h2>
        <Link to={auth("/promotion")} className="relative flex h-[232px] items-end overflow-hidden rounded-[16px] bg-[radial-gradient(70%_100%_at_80%_50%,#d4561b,#5a1505_70%)] p-6">
          {slot && <img src={art(slot)} alt="" className="absolute right-4 top-1/2 h-[85%] -translate-y-1/2 rounded-xl shadow-2xl" />}
          <span className="relative">
            <span className="block text-[44px] font-black leading-none text-[#ffd34d] [text-shadow:0_3px_0_#7a2a00]">200</span>
            <span className="block text-2xl font-black uppercase italic leading-tight text-[#ffd34d]">Free spins</span>
            <span className="block text-lg font-bold text-white">Every Thursday &amp; Friday</span>
            <span className="mt-2 inline-block rounded-full bg-primary px-5 py-1.5 text-base font-bold uppercase text-primary-foreground">More</span>
          </span>
        </Link>
      </div>
      {cards.map((c) => (
        <div key={c.title} className="space-y-4">
          <h2 className="text-2xl font-normal uppercase text-foreground">{c.title}</h2>
          <Link to={c.to} className="relative flex h-[232px] flex-col items-center justify-between overflow-hidden rounded-[16px] bg-[linear-gradient(180deg,#2d2219,#7a4a12)] p-4 text-center">
            {c.game && <img src={art(c.game)} alt="" className="absolute inset-0 size-full object-cover opacity-40" />}
            <span className="relative text-2xl font-black uppercase leading-tight text-white [text-shadow:0_2px_6px_rgba(0,0,0,.6)]">{c.line}</span>
            <span className="relative rounded-full bg-primary px-6 py-1.5 text-base font-bold uppercase text-primary-foreground">{c.button}</span>
          </Link>
        </div>
      ))}
    </section>
  );
}

function GoldenHome() {
  const top = useTopGames(12);
  return (
    <div className="space-y-12">
      <div>
        <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
          <GoldenBanner />
        </BannerSlot>
        <GoldenBand />
      </div>
      <GoldenRow title="Top Games" to="/casino-list" games={top} />
      <GoldenPromos />
      <GoldenRow title="Live Casino" to="/game-list/live" games={gamesOf("tables")} wide />
      <GoldenRow title="Crash Games" to="/game-list/crash" games={gamesOf("crash")} />
      <GoldenRow title="Slots" to="/game-list/slots" games={gamesOf("slots")} />
      {otherGenres().map((c) => (
        <GoldenRow key={c.id} title={c.title} to={`/casino-list?cat=${c.id}`} games={c.games} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ rolletto */

const ROUND = "flex size-6 items-center justify-center rounded-full border border-primary/70 text-sk-ink hover:bg-primary/10";

function RollettoHead({ icon: Icon, title, to, a, big }) {
  return (
    <header className="flex items-center gap-2">
      <Icon className={cn("shrink-0 text-sk-ink", big ? "size-6" : "size-5")} />
      <h2 className={cn("font-display truncate font-medium text-foreground", big ? "text-2xl" : "text-lg")}>{title}</h2>
      <Link to={to} className="ml-auto text-sm font-bold text-sk-ink hover:brightness-110 md:hidden">
        See All
      </Link>
      <span className="ml-auto hidden gap-1.5 md:flex">
        {a.prev(ROUND)}
        {a.next(ROUND)}
      </span>
    </header>
  );
}

function RollettoBanners() {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  const name = useBrand((brand) => brand.name);
  const go = () => navigate(guestTo("/promotion", isAuthenticated));
  return (
    <div className="grid gap-1.5 md:grid-cols-2">
      <DrawnBanner className="rounded-[5px]" posters={2} bg="bg-[radial-gradient(70%_110%_at_70%_40%,#0f6f6a,#06344a_55%,#012033_100%)]" posterClass="max-w-[110px]">
        <button type="button" onClick={go} className="flex min-h-[190px] w-full flex-col justify-center px-6 text-left md:min-h-[260px]">
          <span className="text-lg font-bold italic text-primary">Log in every day</span>
          <span className="text-[34px] font-black uppercase italic leading-none text-white">Get up to</span>
          <span className="text-[34px] font-black uppercase italic leading-none text-primary">250 free spins</span>
        </button>
      </DrawnBanner>
      <DrawnBanner className="hidden rounded-[5px] md:block" posters={1} bg="bg-[linear-gradient(110deg,#012033,#06344a_60%,#0b4a5a)]" posterClass="max-w-[150px]">
        <button type="button" onClick={go} className="flex min-h-[260px] w-full flex-col justify-center px-8 text-left">
          <span className="text-[44px] font-black uppercase leading-none text-primary">Double your</span>
          <span className="text-[52px] font-black uppercase leading-none text-white">Deposit</span>
          <span className="mt-1 text-base font-bold uppercase italic text-primary">Every week on {name}</span>
        </button>
      </DrawnBanner>
    </div>
  );
}

function RollettoTriple() {
  const top = useTopGames(8);
  const blocks = [
    { icon: Gamepad2, title: "Popular Casino Games", to: "/casino-list", games: top },
    { icon: Rocket, title: "Mini Games", to: "/game-list/crash", games: gamesOf("crash") },
    { icon: Spade, title: "Popular Live Casino Games", to: "/game-list/live", games: gamesOf("tables") },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-3 lg:gap-4">
      {blocks.map((b) =>
        b.games.length ? (
          <SideRow key={b.title} className="min-w-0 space-y-3" head={(a) => <RollettoHead icon={b.icon} title={b.title} to={b.to} a={a} />} trackClass="lg:grid lg:grid-flow-col lg:grid-rows-2 lg:auto-cols-[calc((100%-8px)/2)]">
            {b.games.map((game) => (
              <GameTile key={game.id} game={game} name="below" className="w-[calc((100%-8px)/2.3)] md:w-[calc((100%-24px)/4.3)] lg:w-auto" boxClass="rounded-[5px] lg:aspect-square" nameClass="font-display text-base" />
            ))}
          </SideRow>
        ) : null,
      )}
    </div>
  );
}

function RollettoEvents() {
  const sports = useHomeSports();
  const matches = useTopMatches(sports.fixtures, 10);
  if (!sports.isAuthenticated || sports.off || !matches.length) return null;
  return (
    <SideRow className="space-y-3" head={(a) => <RollettoHead icon={Trophy} title="Top Events" to="/sports" a={a} big />} trackClass="gap-3">
      {matches.map((f) => (
        <article key={f.id} className="relative w-[300px] shrink-0 snap-start rounded-[5px] bg-sk-panel p-3">
          <p className="flex items-center gap-2 text-sm text-sk-ink">
            <SportIcon code={f.sport} className="size-4" />
            <span className="truncate">{sportLine(f)}</span>
          </p>
          <Link to={`/sports/${f.id}`} className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm font-bold text-foreground after:absolute after:inset-0">
            <span className="truncate">{f.home}</span>
            <span className="text-center text-xs font-bold text-sk-ink">
              VS
              <span className="block font-normal text-sk-sub">{f.inPlay ? "Live" : startText(f.startTime)}</span>
            </span>
            <span className="truncate text-right">{f.away}</span>
          </Link>
          <MatchPrices fixture={f} box="h-9 flex-row justify-between gap-2 rounded-[5px] bg-sk-cell px-3" price="order-2 text-sm font-bold text-foreground" label="order-1 text-sm font-bold text-foreground" />
        </article>
      ))}
    </SideRow>
  );
}

function RollettoPromos() {
  const isAuthenticated = useIsAuthenticated();
  const auth = (to) => (guestTo(to, isAuthenticated));
  const cards = [
    ["Weekend Cashback", "20% back on the weekend's sports bets.", auth("/promotion")],
    ["Slot Race", "Climb the board and share the prize pool.", auth("/promotion")],
    ["Refer a friend", "Bring a friend and both get a bonus.", auth("/promotion")],
  ];
  return (
    <SideRow className="space-y-3" head={(a) => <RollettoHead icon={Gift} title="Promotions" to={auth("/promotion")} a={a} big />} trackClass="gap-3">
      {cards.map(([title, line, to]) => (
        <article key={title} className="w-[300px] shrink-0 snap-start overflow-hidden rounded-[5px] bg-sk-panel">
          <div className="flex h-[120px] items-center bg-[radial-gradient(80%_120%_at_80%_50%,#0f6f6a,#012033)] px-5 text-xl font-black uppercase italic leading-tight text-primary">{title}</div>
          <div className="space-y-3 p-4">
            <h3 className="font-display truncate text-lg font-medium text-foreground">{title}</h3>
            <p className="rounded-[5px] border border-primary/70 px-3 py-2 text-sm text-foreground">{line}</p>
            <Link to={to} className="inline-flex rounded-[5px] border border-primary/70 px-4 py-2 text-sm font-bold text-foreground hover:bg-primary/10">
              Read More
            </Link>
          </div>
        </article>
      ))}
    </SideRow>
  );
}

function RollettoRow({ c }) {
  return (
    <SideRow className="space-y-3" head={(a) => <RollettoHead icon={c.icon ?? Gamepad2} title={c.title} to={`/casino-list?cat=${c.id}`} a={a} />}>
      {c.games.map((game) => (
        <GameTile key={game.id} game={game} name="below" className="w-[calc((100%-8px)/2.3)] sm:w-[calc((100%-40px)/6)]" boxClass="rounded-[5px]" nameClass="font-display text-base" />
      ))}
    </SideRow>
  );
}

function RollettoHome() {
  return (
    <div className="space-y-8">
      <BannerSlot className="rounded-[5px] h-[140px] sm:h-[200px] md:h-[260px]">
        <RollettoBanners />
      </BannerSlot>
      <RollettoTriple />
      <RollettoEvents />
      <RollettoPromos />
      {gameCategories
        .filter((c) => c.games.length > 0 && !["crash", "tables"].includes(c.id))
        .map((c) => (
          <RollettoRow key={c.id} c={c} />
        ))}
    </div>
  );
}

export default function TopNavHome() {
  const skin = useSkin();
  if (skin === "goldenbt") return <GoldenHome />;
  if (skin === "rolletto") return <RollettoHome />;
  return <JetsetHome />;
}
