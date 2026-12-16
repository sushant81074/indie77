import { Gift, Headset, HelpCircle, Menu, Play } from "lucide-react";
import { Link } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, GameBack, MenuLink, MenuSheet, SupportLink, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { winstlerNav } from "@/app/layout/skins/skin-links";
import { useGameArt } from "@/config/game-art";
import { usePopularGames } from "@/features/games/shared/popular";
import { GameSearch } from "@/features/home/GameSearch";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { pill } from "@/app/layout/skins/winstler-style";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

// The winstler layout (brand layout "winstler"), shared by every client on it (winstler,
// spintime, gxmble, trixino, slottio: the same structure, each in its own colours). After the
// reference casino: a 300px menu column on the left (logo, the welcome-offer card, the menu, a
// short list of popular games with round play buttons, and the language / help row at its foot),
// a see-through top bar over the page (search pill, Log in and Sign up pills), and the page.
// On phones the column opens as a drawer from the menu button; there is no bar at the foot.

const ROW = "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-base font-medium text-sk-text transition-colors hover:bg-sk-btn/60 hover:text-foreground";
const ACTIVE = "bg-sk-btn text-foreground ring-1 ring-inset ring-sk-edge [&_svg]:text-sk-ink";

function OfferCard({ onNavigate }) {
  const isAuthenticated = useIsAuthenticated();
  return (
    <Link
      to={guestTo("/promotion", isAuthenticated)}
      onClick={onNavigate}
      className="flex h-[60px] items-center gap-3 rounded-xl border border-sk-alt/50 bg-[linear-gradient(100deg,hsl(var(--sk-alt)/.35),hsl(var(--sk-panel))_85%)] px-3 transition-[filter] hover:brightness-110"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[linear-gradient(hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground shadow-[0_0_18px_hsl(var(--primary)/.4)]">
        <Gift className="size-5" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-xs font-semibold text-sk-alt">Welcome package</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
          <span className="rounded-md bg-black/25 px-1.5 text-xs">100%</span> on your first deposit
        </span>
      </span>
    </Link>
  );
}

function PopularGames({ onNavigate }) {
  const isAuthenticated = useIsAuthenticated();
  const art = useGameArt();
  const games = usePopularGames(3).map(({ game }) => game);
  if (!games.length) return null;
  return (
    <div className="space-y-2">
      <h3 className="ps-3 text-xs font-semibold text-sk-sub">Popular games</h3>
      {games.map((game) => (
        <Link key={game.id} to={guestTo(game.path, isAuthenticated)} onClick={onNavigate} className="flex h-14 items-center gap-3 rounded-xl border border-white/5 bg-sk-btn px-2 transition-[filter] hover:brightness-110">
          <img src={art(game)} alt="" loading="lazy" className="size-9 rounded-md object-cover" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-xs font-semibold text-foreground">{game.name}</span>
            <span className="block truncate text-xs text-sk-sub">Original</span>
          </span>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground">
            <Play className="ml-0.5 size-3 fill-current" />
          </span>
        </Link>
      ))}
    </div>
  );
}

/** The menu column (and the phone drawer's body). */
function Column({ onNavigate, onRules }) {
  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="flex h-16 shrink-0 items-center justify-center">
        <LogoMark size="md" className="h-9 max-w-[170px]" />
      </Link>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4 scrollbar-thin">
        <OfferCard onNavigate={onNavigate} />
        <nav aria-label="Menu" className="space-y-1">
          {winstlerNav.map((link) => (
            <MenuLink key={link.label} link={link} className={ROW} activeClass={ACTIVE} iconClass="size-5 text-sk-sub" onNavigate={onNavigate} />
          ))}
        </nav>
        <PopularGames onNavigate={onNavigate} />
      </div>
      <div className="flex shrink-0 items-center gap-2 bg-[linear-gradient(transparent,hsl(var(--sk-panel))_40%)] px-4 pb-4 pt-3">
        <ModeSwitch label className="h-10 flex-1 justify-start gap-2 rounded-xl bg-sk-btn px-3 text-sm font-bold text-foreground hover:brightness-110" />
        <SupportLink className="flex size-10 items-center justify-center rounded-xl bg-sk-btn text-foreground hover:brightness-125">
          <Headset className="size-4" />
          <span className="sr-only">Live support</span>
        </SupportLink>
        <button type="button" onClick={onRules} aria-label="Rules" className="flex size-10 items-center justify-center rounded-xl bg-sk-btn text-foreground hover:brightness-125">
          <HelpCircle className="size-4" />
        </button>
      </div>
    </div>
  );
}

function Header({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  return (
    <header className="sticky top-0 z-30 bg-sk-frame/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3 md:px-5">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-9 items-center justify-center rounded-full bg-sk-btn text-foreground lg:hidden">
          <Menu className="size-5" />
        </button>
        <GameBack className="rounded-full bg-sk-btn text-foreground" />
        <Link to="/" className="flex shrink-0 items-center lg:hidden">
          <LogoMark size="md" className="h-7 max-w-[120px]" />
        </Link>
        <div className="hidden w-[300px] text-foreground md:block [&_input]:h-9 [&_input]:rounded-full [&_input]:border-0 [&_input]:bg-sk-btn/70">
          <GameSearch mode="field" look="hyper" placeholder="Search for a game" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass="h-9 rounded-full bg-sk-btn px-4 text-sm font-bold text-foreground" depositClass={pill("go")} />
              <AccountMenu className="size-9 rounded-full bg-sk-btn text-foreground hover:brightness-125" contentClassName="rounded-xl" itemClassName="rounded-lg" />
            </>
          ) : (
            <AuthButtons
              loginClass={pill("plain")}
              signupClass={pill("go")}
              loginLabel="Log in"
              signupLabel="Sign up"
              className="[:root[data-theme=gxmble]_&]:flex-row-reverse"
            />
          )}
        </div>
      </div>
    </header>
  );
}

export function WinstlerShell() {
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  return (
    <div className="min-h-screen bg-sk-frame text-sk-text">
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="w-[300px] bg-sk-panel">
        <Column onNavigate={() => setNavOpen(false)} onRules={() => setRules(true)} />
      </MenuSheet>
      <div className="flex">
        {!game && (
          <aside className="sticky top-0 hidden h-screen w-[300px] shrink-0 bg-sk-panel lg:block">
            <Column onRules={() => setRules(true)} />
          </aside>
        )}
        <div className="min-w-0 flex-1">
          <Header onOpenNav={() => setNavOpen(true)} />
          <CasinoOutlet
            framed={framed}
            title={title}
            game={game}
            className="mx-auto max-w-[1100px] px-3 pb-10 pt-2 md:px-6"
            titleClass="text-xl font-extrabold"
            boxClass="rounded-2xl"
          />
        </div>
      </div>
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
