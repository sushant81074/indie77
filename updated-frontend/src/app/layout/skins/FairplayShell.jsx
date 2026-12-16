import { useState } from "react";
import { ArrowLeft, Loader2, Menu, RefreshCw } from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { UpdateButton } from "@/app/AppUpdate";
import { AppVersion } from "@/app/AppVersion";
import { ExchangeUserMenu } from "@/app/layout/exchange/ExchangeUserMenu";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { money, useFunds, useSportCounts } from "@/app/layout/skins/parts";
import { fairplayTabs, hrefOf, isOpen } from "@/app/layout/skins/skin-links";
import { useShell } from "@/app/layout/use-shell";
import { useBrand } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { exchangeTitle, sidebarSports } from "@/config/exchange-nav";
import { useSignupOpen } from "@/config/site";
import { GameMusic } from "@/features/games/music/GameMusic";
import { NativeBack } from "@/features/games/shared/NativeBack";
import { isGameRoute, isGameScreen } from "@/features/games/shared/exit-guard";
import { GameDownNotice } from "@/features/games/shared/game-switch";
import { useLeaveGame } from "@/features/games/shared/use-leave-game";
import { GameSearch } from "@/features/home/GameSearch";
import { NoticePopup } from "@/features/notice/SiteNotice";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { SportIcon } from "@/features/sports/HomeSports";
import { useLobby } from "@/features/sports/use-sports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";
import { guestTo } from "@/app/routes/open-paths";

// The Fairplay layout (brand layout "fairplay"), after the reference exchange: a black bar of
// round pills (Refresh and Rules; search, Open Bets, Deposit, the balance and Profile), a strip
// of marked tabs, then the "All Sports" panel with its orange edge on the left (a drawer under
// 1024px) beside the page on a dark rounded panel. Light mode turns the black to white and grey.

const PILL = "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold uppercase tracking-wide transition-colors";

function FairplayHeader({ onOpenNav }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const signupOpen = useSignupOpen();
  const inGame = isGameRoute(pathname);
  const gameScreen = isGameScreen(pathname);
  const { leave, leaving } = useLeaveGame();
  const { balance } = useFunds();
  const [rules, setRules] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-sk-frame text-sk-bar-fg">
      <div className="flex h-14 items-center gap-2 px-2 sm:px-3 md:h-16">
        {inGame ? (
          <button type="button" onClick={leave} disabled={leaving} aria-label="Back to the lobby" className="flex size-9 items-center justify-center disabled:opacity-60">
            {leaving ? <Loader2 className="size-5 animate-spin" /> : <ArrowLeft className="size-6" />}
          </button>
        ) : (
          <button type="button" onClick={onOpenNav} aria-label="Open navigation" className="flex size-9 items-center justify-center lg:hidden">
            <Menu className="size-6" />
          </button>
        )}
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-7 max-w-[112px] text-[18px] sm:h-9 sm:max-w-[150px] md:h-11" />
        </Link>
        <div className="ml-3 hidden items-center gap-2 md:flex">
          <button type="button" onClick={() => window.location.reload()} className={cn(PILL, "border-primary hover:bg-primary/15")}>
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
          <button type="button" onClick={() => setRules(true)} className={cn(PILL, "border-primary hover:bg-primary/15")}>
            Rules
          </button>
        </div>

        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
          <UpdateButton />
          <span className="hidden xl:block">
            <GameSearch placeholder="Search events & games" />
          </span>
          <span className="xl:hidden">
            <GameSearch mode="icon" />
          </span>
          <ModeSwitch className="hidden size-8 rounded-full border border-sk-bar-fg/30 hover:border-primary sm:flex" />
          {isAuthenticated ? (
            <>
              <Link to="/sports?tab=bets" className={cn(PILL, "hidden border-sk-bar-fg/40 hover:border-primary lg:inline-flex")}>
                Open bets
              </Link>
              <Link to="/wallet/fund-req" className={cn(PILL, "hidden border-sk-go text-sk-go hover:bg-sk-go/15 sm:inline-flex")}>
                Deposit
              </Link>
              <Link to="/wallet" className={cn(PILL, "border-sk-bar-fg/40 normal-case text-primary")}>
                <span className="tabular-nums">{money(balance)}</span>
              </Link>
              <span className={cn(PILL, "rounded-[28px] border-sk-bar-fg/70 normal-case text-primary [&_svg]:fill-none")}>
                <ExchangeUserMenu compact />
              </span>
            </>
          ) : (
            <>
              <button type="button" onClick={() => navigate("/login")} className="h-9 rounded-[30px] bg-primary px-4 text-sm font-bold uppercase text-primary-foreground hover:brightness-110 md:h-10 md:px-6">
                Login
              </button>
              {signupOpen && (
                <button type="button" onClick={() => navigate("/register")} className="h-9 rounded-[20px] bg-sk-go px-4 text-sm font-bold uppercase text-sk-go-fg hover:brightness-110 md:h-10 md:px-6">
                  Register
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {!gameScreen && <TabStrip isAuthenticated={isAuthenticated} />}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </header>
  );
}

/** The marked tabs: a mark over each name; the open one in orange. */
function TabStrip({ isAuthenticated }) {
  const { pathname, search } = useLocation();
  return (
    <nav aria-label="Menu" className="flex h-12 items-stretch overflow-x-auto bg-gradient-to-b from-sk-tab to-sk-frame scrollbar-thin md:h-[60px] lg:justify-center">
      {fairplayTabs.map((link) => {
        const Icon = link.icon;
        const open = isOpen(link, pathname, search);
        return (
          <NavLink
            key={link.label}
            to={hrefOf(link, isAuthenticated)}
            className={cn(
              "flex min-w-[78px] shrink-0 flex-col items-center justify-center gap-1 border-b-2 border-transparent px-3 text-[10px] font-bold uppercase tracking-wide text-sk-tab-fg/85 hover:text-primary md:min-w-[96px] md:text-[11px]",
              open && "border-primary text-primary"
            )}
          >
            <Icon className="size-4 md:size-5" />
            <span className="whitespace-nowrap">{link.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

/** A row of the left panel: a mark, the name and a green count. */
function SideRow({ to, icon, label, count, onNavigate }) {
  const { pathname, search } = useLocation();
  const active = to.includes("?") ? `${pathname}${search}` === to : pathname === to;
  return (
    <Link to={to} onClick={onNavigate} className={cn("flex h-10 items-center gap-2.5 px-3 text-sm text-sk-side-fg hover:text-primary", active && "font-bold text-primary")}>
      <span className="flex size-5 shrink-0 items-center justify-center">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count != null && <span className="flex h-[25px] min-w-[27px] items-center justify-center rounded-full bg-sk-count px-1.5 text-[11px] font-semibold text-sk-count-fg">{count}</span>}
    </Link>
  );
}

const Title = ({ children }) => (
  <h2 className="mx-3 mb-1 mt-3 w-fit border-b-2 border-primary pb-1 text-[15px] font-bold text-sk-side-fg">{children}</h2>
);

/** The left panel: All Sports with their counts, then the casino's genres. */
function FairplaySidePanel({ onNavigate }) {
  const isAuthenticated = useIsAuthenticated();
  const { fixtures } = useLobby(isAuthenticated);
  const counts = useSportCounts(fixtures);
  const auth = (to) => (guestTo(to, isAuthenticated));
  const sports = isAuthenticated && fixtures ? sidebarSports.filter((link) => counts[link.sport]) : sidebarSports.slice(0, 12);
  return (
    <nav aria-label="Sports" className="overflow-hidden rounded-[15px] border-[1.5px] border-primary bg-sk-side pb-2">
      <Title>All Sports</Title>
      {sports.length === 0 && <p className="px-3 py-3 text-xs text-sk-muted">No matches right now.</p>}
      {sports.map((link) => (
        <SideRow key={link.sport} to={auth(link.to)} icon={<SportIcon code={link.sport} className="size-[18px]" />} label={link.label} count={isAuthenticated && fixtures ? counts[link.sport] : null} onNavigate={onNavigate} />
      ))}
      <Title>Casino</Title>
      {gameCategories
        .filter((c) => c.games.length > 0)
        .map((c) => {
          const Icon = c.icon;
          return <SideRow key={c.id} to={`/casino-list?cat=${c.id}`} icon={<Icon className="size-4" />} label={c.title} count={c.games.length} onNavigate={onNavigate} />;
        })}
    </nav>
  );
}

function FairplayFooter() {
  const { domain, name } = useBrand();
  return (
    <footer className="mt-3 border-t border-sk-line/20 bg-sk-frame px-4 py-5 text-sk-bar-fg">
      <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="font-bold uppercase text-primary">{name}</span>
        <span className="opacity-80">Terms and conditions</span>
        <span className="opacity-80">Responsible gaming</span>
        <span className="opacity-80">24×7 support</span>
        <span className="ml-auto rounded-full border border-current px-2 text-xs font-bold">18+</span>
        <span className="w-full text-xs opacity-60 sm:w-auto">
          © {new Date().getFullYear()} {domain || window.location.hostname}
        </span>
      </div>
    </footer>
  );
}

export function FairplayShell() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useShell();
  const title = exchangeTitle(pathname);
  const game = isGameScreen(pathname);
  const bare = /^\/(casino-list|game-list)(\/|$)/.test(pathname) || pathname === "/sports";
  const framed = pathname !== "/" && !bare && !game && !/^\/sports\/[^/]+/.test(pathname) && Boolean(title);

  return (
    <div className="flex min-h-screen flex-col bg-sk-frame">
      <FairplayHeader onOpenNav={() => setNavOpen(true)} />
      <NoticePopup />
      <GameMusic />
      <NativeBack />

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[260px] overflow-y-auto border-r-0 bg-sk-frame p-2 pt-12" onOpenAutoFocus={(event) => event.preventDefault()}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Sports and the casino</SheetDescription>
          <ModeSwitch label className="mb-2 h-9 w-full rounded-full border border-primary text-sm font-bold text-sk-bar-fg" />
          <FairplaySidePanel onNavigate={() => setNavOpen(false)} />
          <AppVersion className="text-sk-bar-fg" />
        </SheetContent>
      </Sheet>

      <div className={cn("mx-auto flex w-full max-w-[1500px] flex-1 items-start gap-3 p-2 sm:p-3", game && "max-w-none p-0 sm:p-0")}>
        {!game && (
          <aside className="sticky top-[calc(var(--shell-topbar-height)+12px)] hidden max-h-[calc(100vh-var(--shell-topbar-height)-24px)] w-[218px] shrink-0 overflow-y-auto scrollbar-thin lg:block">
            <FairplaySidePanel />
          </aside>
        )}
        <main className={cn("min-w-0 flex-1 rounded-[10px] bg-sk-panel p-2 text-foreground sm:p-3", game && "rounded-none bg-transparent p-0 sm:p-0")}>
          {framed ? (
            <section className="overflow-hidden rounded-[10px] bg-card text-card-foreground">
              <h1 className="flex h-11 items-center bg-primary px-4 text-base font-bold uppercase text-primary-foreground">{title}</h1>
              <div className="p-2 sm:p-3">
                <Outlet />
              </div>
            </section>
          ) : (
            <Outlet />
          )}
          <GameDownNotice />
        </main>
      </div>
      {!game && <FairplayFooter />}
    </div>
  );
}
