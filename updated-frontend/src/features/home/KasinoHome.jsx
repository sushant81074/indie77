import { Check, ChevronLeft, ChevronRight, Dices, Gamepad2, Gift, Percent, Radio, ShieldCheck, Spade, Ticket, Trophy, Wallet, Zap } from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router-dom";

import { RegisterLink } from "@/app/layout/skins/casino-parts";
import { useRegisterTarget } from "@/features/auth/FairplayAuth";
import { gameCategories } from "@/config/catalog";
import { useGameArt } from "@/config/game-art";
import { GameTile, MatchPrices, startText, useTopGames, useTopMatches } from "@/features/home/casino-home-parts";
import { SportIcon, useHomeSports } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { BannerSlot } from "@/features/home/SiteBanners";

// The kasino layout's home (the reference's welcome page), in its order: a full-width offer hero
// (a huge brand-colour figure, a see-through cashback bar with a Claim button, game art on both
// sides), the most popular games in two rows with TOP tags, three perk banners, the top matches as
// cards (signed in), the categories as cards of four tiles, "why players choose us" with perk
// cards, and a closing sign-up card. Left out: the wins ticker (no wins feed), payment and
// provider logos (not ours). Words and art are our own.

const H2 = "text-xl font-black uppercase text-foreground md:text-2xl";
const CARD = "rounded-xl bg-sk-panel";
const SQUARE = "flex size-9 items-center justify-center rounded-lg bg-sk-btn text-foreground transition-[filter] hover:brightness-125";
const YELLOW = "inline-flex h-11 items-center justify-center whitespace-nowrap rounded-lg bg-primary px-6 text-sm font-bold text-primary-foreground transition-[filter] hover:brightness-110";

/** Sign Up when the brand takes sign-ups (its form or WhatsApp), else Log In: never a dead button. */
function Join({ label, className }) {
  const register = useRegisterTarget();
  if (register) return <RegisterLink label={label} className={className} />;
  return (
    <Link to="/login" className={className}>
      {label === "Sign Up" ? "Log In" : label}
    </Link>
  );
}

function Hero() {
  const isAuthenticated = useIsAuthenticated();
  const art = useGameArt();
  const [left, right] = useTopGames(2);
  const side = "pointer-events-none absolute bottom-0 hidden w-[230px] rounded-t-2xl object-cover opacity-90 shadow-[0_0_60px_rgba(0,0,0,.6)] md:block xl:w-[290px]";
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(60%_90%_at_50%_30%,hsl(var(--primary)/.22),transparent_70%),linear-gradient(hsl(var(--sk-bar)),hsl(var(--sk-frame)))]">
      {left && <img src={art(left)} alt="" className={cn(side, "left-[6%] h-[88%] -rotate-6 xl:left-[12%]")} />}
      {right && <img src={art(right)} alt="" className={cn(side, "right-[6%] h-[88%] rotate-6 xl:right-[12%]")} />}
      <div className="relative mx-auto flex max-w-xl flex-col items-center px-4 py-12 text-center md:py-16">
        <p className="text-base font-bold uppercase text-foreground md:text-lg">Welcome package</p>
        <p className="text-7xl font-black leading-none text-sk-ink md:text-[110px]">100%</p>
        <p className="mt-1 text-2xl font-black text-foreground md:text-4xl">+ WEEKLY CASHBACK!</p>
        <div className="mt-6 flex w-full flex-col items-center gap-4 rounded-xl border border-white/10 bg-white/[.04] p-3 backdrop-blur sm:flex-row sm:text-left">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Percent className="size-5" strokeWidth={3} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-foreground">On your first deposit</span>
            <span className="flex flex-wrap justify-center gap-x-3 text-sm text-sk-text sm:justify-start">
              <span className="flex items-center gap-1"><Check className="size-4 text-sk-alt" /> Casino or sports</span>
              <span className="flex items-center gap-1"><Check className="size-4 text-sk-alt" /> Paid every week</span>
            </span>
          </span>
          {isAuthenticated ? (
            <Link to="/promotion" className={YELLOW}>
              Claim Your Bonus
            </Link>
          ) : (
            <Join label="Claim Your Bonus" className={YELLOW} />
          )}
        </div>
      </div>
    </section>
  );
}

function PopularGames() {
  const games = useTopGames(16);
  return (
    <section className="space-y-4">
      <h2 className={H2}>Most popular games</h2>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
        {games.map((game, i) => (
          <div key={game.id} className="relative">
            <GameTile game={game} name="none" boxClass="rounded-lg" />
            {i < 8 && <span className="pointer-events-none absolute left-1.5 top-1.5 rounded bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground">TOP</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

function Perks() {
  const art = useGameArt();
  const games = useTopGames(3);
  const perks = [
    ["One wallet", "Casino and sports from the same balance."],
    ["Live odds", "Back cricket, football and tennis in play."],
    ["Our own games", "Crash, slots and tables made for us."],
  ];
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {perks.map(([title, line], i) => (
        <div key={title} className={cn(CARD, "flex items-center gap-4 overflow-hidden pr-4")}>
          {games[i] && <img src={art(games[i])} alt="" loading="lazy" className="h-24 w-20 shrink-0 object-cover" />}
          <span>
            <span className="block text-lg font-black uppercase text-sk-ink">{title}</span>
            <span className="text-sm text-sk-text">{line}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function TopMatches() {
  const sports = useHomeSports();
  const matches = useTopMatches(sports.fixtures, 9);
  const track = useRef(null);
  const step = (dir) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: "smooth" });
  if (!sports.isAuthenticated || sports.off || !matches.length) return null;
  const crest = (name) => (
    <span className="flex flex-col items-center gap-2">
      <span className="flex size-12 items-center justify-center rounded-full bg-sk-btn text-base font-black text-foreground">{name.slice(0, 1).toUpperCase()}</span>
      <span className="w-full truncate text-center text-sm font-bold text-foreground">{name}</span>
    </span>
  );
  return (
    <section className="space-y-4">
      <header className="flex items-center gap-2">
        <h2 className={H2}>Top matches</h2>
        <span className="ml-auto flex items-center gap-1.5">
          <button type="button" aria-label="Back" onClick={() => step(-1)} className={SQUARE}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="More" onClick={() => step(1)} className={SQUARE}>
            <ChevronRight className="size-4" />
          </button>
          <Link to="/sports" className="ml-1 inline-flex h-9 items-center rounded-full border border-sk-edge px-4 text-sm font-semibold text-foreground hover:bg-sk-btn">
            See All
          </Link>
        </span>
      </header>
      <div ref={track} className="flex snap-x gap-3 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {matches.map((f) => (
          <article key={f.id} className={cn(CARD, "relative w-[88%] shrink-0 snap-start p-4 sm:w-[calc((100%-12px)/2)] lg:w-[calc((100%-24px)/3)]")}>
            <p className="flex items-center gap-1.5 text-xs text-sk-sub">
              <SportIcon code={f.sport} className="size-3.5 shrink-0" /> <span className="truncate">{f.competition}</span>
            </p>
            <Link to={`/sports/${f.id}`} className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 after:absolute after:inset-0">
              {crest(f.home)}
              <span className="flex flex-col items-center">
                <span className="text-xl font-black text-sk-ink">VS</span>
                <span className="whitespace-nowrap text-[11px] text-sk-sub">{f.inPlay ? "Live" : startText(f.startTime)}</span>
              </span>
              {crest(f.away)}
            </Link>
            <MatchPrices fixture={f} className="relative gap-2" box="h-10 rounded-lg bg-sk-cell" price="text-sm font-bold text-foreground" label="text-xs" />
          </article>
        ))}
      </div>
    </section>
  );
}

const CATEGORY_ICONS = { crash: Zap, slots: Dices, tables: Spade, lottery: Ticket, instant: Gamepad2, roulette: Trophy };

function Categories() {
  const art = useGameArt();
  const picks = ["crash", "slots", "tables", "lottery"].map((id) => gameCategories.find((c) => c.id === id)).filter(Boolean);
  return (
    <section className="space-y-4">
      <h2 className={H2}>Looking for something special?</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {picks.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.id] ?? Gamepad2;
          const games = cat.games.filter((g) => !g.comingSoon);
          return (
            <article key={cat.id} className={cn(CARD, "space-y-3 p-4")}>
              <header className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-lg bg-sk-btn text-sk-ink">
                  <Icon className="size-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-bold text-foreground">{cat.title}</span>
                  <span className="text-xs text-sk-sub">({games.length} games)</span>
                </span>
              </header>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-2">
                {games.slice(0, 4).map((game) => (
                  <img key={game.id} src={art(game)} alt={game.name} loading="lazy" className="aspect-[3/4] w-full rounded-lg object-cover" />
                ))}
              </div>
              <Link to={`/game-list/${cat.id}`} className={cn(YELLOW, "h-10 w-full")}>
                Play {cat.title}
              </Link>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function WhyUs() {
  const isAuthenticated = useIsAuthenticated();
  const count = gameCategories.flatMap((c) => c.games).filter((g) => !g.comingSoon).length;
  const perks = [
    [Wallet, "One balance", "Deposit once and play the casino and the sportsbook from it."],
    [Radio, "In-play betting", "Prices move with the match; back your side at any moment."],
    [Zap, "Instant games", "Crash, mines and quick rounds that settle in seconds."],
    [Gift, "Weekly offers", "Cashback and races every week, for casino and sports."],
    [ShieldCheck, "Safe and private", "Your account is protected and your details stay yours."],
    [Trophy, "Tournaments", "Climb the board on our own games and share the pool."],
  ];
  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <div className="space-y-1">
          <p className="text-sm font-bold text-sk-ink">Why are we the ultimate choice?</p>
          <h2 className={H2}>Here&apos;s why players choose us</h2>
        </div>
        <div className="flex items-center gap-6 md:ml-auto">
          <span>
            <span className="block text-2xl font-black text-sk-ink">{count}+</span>
            <span className="text-xs text-sk-sub">Games</span>
          </span>
          <span>
            <span className="block text-2xl font-black text-sk-ink">24/7</span>
            <span className="text-xs text-sk-sub">Betting</span>
          </span>
          {!isAuthenticated && <Join label="Sign Up" className={YELLOW} />}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {perks.map(([Icon, title, line]) => (
          <div key={title} className={cn(CARD, "flex gap-3 p-4")}>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sk-ink">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block font-bold text-foreground">{title}</span>
              <span className="text-sm text-sk-text">{line}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SignUpCard() {
  const isAuthenticated = useIsAuthenticated();
  if (isAuthenticated) return null;
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl bg-sk-bar px-4 py-8 text-center">
      <p className="text-lg font-black uppercase text-foreground">Get up to</p>
      <p className="text-3xl font-black uppercase text-sk-ink md:text-4xl">100% + weekly cashback!</p>
      <div className="flex gap-2">
        <Join label="Sign Up" className={YELLOW} />
      </div>
    </section>
  );
}

export default function KasinoHome() {
  return (
    <div className="pb-4">
      <BannerSlot className="h-[140px] sm:h-[200px] md:h-[260px]">
        <Hero />
      </BannerSlot>
      <div className="mx-auto max-w-[1340px] space-y-10 px-3 pt-8 md:px-6">
        <PopularGames />
        <Perks />
        <TopMatches />
        <Categories />
        <WhyUs />
        <SignUpCard />
      </div>
    </div>
  );
}

