import { useState } from "react";
import { ArrowLeft, Flame, Gift, Loader2, Menu, Radio, Star, Trophy, Wallet } from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { ExchangeUserMenu } from "@/app/layout/exchange/ExchangeUserMenu";
import { Notice } from "@/app/layout/exchange/ExchangeTopbar";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { Clock, SkinTile, SlipTabs, money, useFunds, useSportCounts } from "@/app/layout/skins/parts";
import { hrefOf, isOpen, onexMenu } from "@/app/layout/skins/skin-links";
import { useShell } from "@/app/layout/use-shell";
import { useBrand } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { exchangeTitle, sidebarSports } from "@/config/exchange-nav";
import { useSignupOpen } from "@/config/site";
import { GameMusic } from "@/features/games/music/GameMusic";
import { NativeBack } from "@/features/games/shared/NativeBack";
import { isGameRoute, isGameScreen } from "@/features/games/shared/exit-guard";
import { GameDownNotice } from "@/features/games/shared/game-switch";
import { usePopularGames } from "@/features/games/shared/popular";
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

// The 1xbt layout (brand layout "onex"), after the reference sportsbook: a deep-blue page with
// a top row (logo, time; sign-in or funds) and a rounded menu bar, then three columns on wide
// screens: the sports menu (249px), the page, and the bet slip (249px). Under 1280px the sports
// menu folds to a column of marks; under 1024px to a drawer, and the slip column goes.

const BTN = "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium uppercase tracking-wide transition-[filter] hover:brightness-110";
const PANEL = "overflow-hidden rounded-lg bg-sk-panel";

/** The top row and the menu bar. */
function OnexHeader({ onOpenNav }) {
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
      <div className="flex h-12 items-center gap-2 px-2 sm:px-4">
        {inGame ? (
          <button type="button" onClick={leave} disabled={leaving} aria-label="Back to the lobby" className="flex size-8 items-center justify-center rounded-lg bg-white/10 disabled:opacity-60">
            {leaving ? <Loader2 className="size-4 animate-spin" /> : <ArrowLeft className="size-5" />}
          </button>
        ) : (
          <button type="button" onClick={onOpenNav} aria-label="Open navigation" className="flex size-8 items-center justify-center rounded-lg bg-white/10 lg:hidden">
            <Menu className="size-5" />
          </button>
        )}
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="sm" className="h-[27px] max-w-[122px] text-[22px]" />
        </Link>
        <Clock className="ml-3 hidden text-sm opacity-80 md:block" />
        <button type="button" onClick={() => setRules(true)} className="ml-3 hidden text-sm opacity-80 hover:opacity-100 md:block">
          Rules
        </button>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden lg:block">
            <GameSearch />
          </span>
          <span className="lg:hidden">
            <GameSearch mode="icon" />
          </span>
          <ModeSwitch className="hidden size-8 rounded-lg bg-white/10 hover:bg-white/20 sm:flex" />
          {isAuthenticated ? (
            <>
              <Link to="/wallet" className="hidden h-8 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm sm:flex">
                <Wallet className="size-4 opacity-80" />
                <b className="tabular-nums">{money(balance)}</b>
              </Link>
              <Link to="/wallet/fund-req" className={cn(BTN, "bg-sk-go text-sk-go-fg")}>
                Deposit
              </Link>
              <span className="rounded-lg bg-white/10 px-2 py-1 text-sm">
                <ExchangeUserMenu compact />
              </span>
            </>
          ) : (
            <>
              {signupOpen && (
                <button type="button" onClick={() => navigate("/register")} className={cn(BTN, "bg-sk-go text-sk-go-fg max-sm:px-2 max-sm:text-xs")}>
                  Registration
                </button>
              )}
              <button type="button" onClick={() => navigate("/login")} className={cn(BTN, "bg-sk-blue text-sk-blue-fg max-sm:px-2 max-sm:text-xs")}>
                Log in
              </button>
            </>
          )}
        </div>
      </div>

      {!gameScreen && (
        <div className="px-2 pb-1">
          <nav aria-label="Menu" className="flex h-10 items-center gap-0.5 overflow-x-auto rounded-lg bg-sk-bar p-1 scrollbar-thin">
            {onexMenu.map((link) => (
              <MenuItem key={link.label} link={link} isAuthenticated={isAuthenticated} />
            ))}
            <Notice className="ml-2 hidden min-w-[200px] flex-1 font-sans text-xs font-normal opacity-80 2xl:block" />
          </nav>
        </div>
      )}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </header>
  );
}

function MenuItem({ link, isAuthenticated }) {
  const { pathname, search } = useLocation();
  const Icon = link.icon;
  return (
    <NavLink
      to={hrefOf(link, isAuthenticated)}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium text-sk-bar-fg/90 hover:bg-white/10 hover:text-sk-bar-fg",
        isOpen(link, pathname, search) && "bg-white/15 text-sk-bar-fg"
      )}
    >
      {Icon && <Icon className="size-4" />}
      {link.label}
    </NavLink>
  );
}

/** A row of the sports menu: a mark, the name, a count on the right. */
function SideRow({ to, icon, label, count, onNavigate, compact = false }) {
  const { pathname, search } = useLocation();
  const active = to.includes("?") ? `${pathname}${search}` === to : pathname === to;
  return (
    <Link
      to={to}
      onClick={onNavigate}
      title={label}
      className={cn(
        "flex h-10 items-center gap-2.5 border-b border-sk-line bg-sk-side px-3 text-sm text-sk-side-fg last:border-b-0 hover:bg-sk-head/60",
        active && "font-bold text-sk-panel-fg",
        compact && "justify-center px-0"
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center text-sk-panel-fg">{icon}</span>
      {!compact && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!compact && count != null && <span className="rounded bg-sk-count px-1.5 text-xs font-medium leading-5 text-sk-count-fg">{count}</span>}
    </Link>
  );
}

const sportMark = (code) => <SportIcon code={code} className="size-[18px]" />;

/** The sports menu: quick rows, top games, then LIVE / SPORTS with each sport's count, then the casino. */
function OnexSideMenu({ onNavigate, compact = false }) {
  const isAuthenticated = useIsAuthenticated();
  const [tab, setTab] = useState("live");
  const { fixtures } = useLobby(isAuthenticated);
  const counts = useSportCounts(fixtures, tab === "live");
  const popular = usePopularGames(4);
  const auth = (to) => (guestTo(to, isAuthenticated));
  // Signed in: the sports that have matches (in play, on the LIVE tab). A visitor sees the main ones.
  const sports = isAuthenticated && fixtures ? sidebarSports.filter((link) => counts[link.sport]) : sidebarSports.slice(0, 12);

  return (
    <nav aria-label="Sports" className={cn("space-y-2", compact && "space-y-1")}>
      <div className={PANEL}>
        <SideRow to={auth("/sports?view=inplay")} icon={<Star className="size-4" />} label="Live now" onNavigate={onNavigate} compact={compact} />
        <SideRow to={auth("/sports?sport=VCRICKET")} icon={<Flame className="size-4" />} label="Virtual Cricket" onNavigate={onNavigate} compact={compact} />
        <SideRow to={auth("/fantasy")} icon={<Trophy className="size-4" />} label="Fantasy contests" onNavigate={onNavigate} compact={compact} />
      </div>

      {!compact && popular.length > 0 && (
        <div className={PANEL}>
          <p className="px-3 pb-1.5 pt-2.5 text-xs font-bold uppercase tracking-wide text-sk-panel-fg">Top games</p>
          <div className="grid grid-cols-2 gap-1.5 px-2 pb-2">
            {popular.map(({ game }) => (
              <SkinTile key={game.id} game={game} className="aspect-[190/126] rounded-md bg-sk-bar" />
            ))}
          </div>
        </div>
      )}

      <div className={PANEL}>
        {!compact && (
          <div className="grid grid-cols-2 gap-1 p-1">
            {[
              ["live", "Live"],
              ["sports", "Sports"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn("flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-bold uppercase", tab === key ? "bg-sk-blue text-sk-blue-fg" : "text-sk-panel-fg hover:bg-sk-head/60")}
              >
                {key === "live" && <Radio className="size-3.5" />}
                {label}
              </button>
            ))}
          </div>
        )}
        {sports.length === 0 && !compact && <p className="px-3 py-4 text-center text-xs text-sk-muted">No {tab === "live" ? "live " : ""}matches right now.</p>}
        {sports.map((link) => (
          <SideRow
            key={link.sport}
            to={auth(tab === "live" ? `/sports?sport=${link.sport}&view=inplay` : link.to)}
            icon={sportMark(link.sport)}
            label={link.label}
            count={isAuthenticated && fixtures ? (counts[link.sport] ?? 0) : null}
            onNavigate={onNavigate}
            compact={compact}
          />
        ))}
      </div>

      <div className={PANEL}>
        {!compact && <p className="px-3 pb-1.5 pt-2.5 text-xs font-bold uppercase tracking-wide text-sk-panel-fg">Casino</p>}
        {gameCategories
          .filter((c) => c.games.length > 0)
          .map((c) => {
            const Icon = c.icon;
            return <SideRow key={c.id} to={`/casino-list?cat=${c.id}`} icon={<Icon className="size-4" />} label={c.title} count={c.games.length} onNavigate={onNavigate} compact={compact} />;
          })}
      </div>
    </nav>
  );
}

/** The right column: the way in (or the player's funds), the welcome offer, then the bet slip. */
function OnexSlipColumn() {
  const isAuthenticated = useIsAuthenticated();
  const signupOpen = useSignupOpen();
  const { balance, exposure, name } = useFunds();
  const { name: brandName } = useBrand();

  return (
    <div className="space-y-2">
      <div className={cn(PANEL, "p-3 text-sk-row-fg")}>
        {isAuthenticated ? (
          <>
            <p className="truncate text-sm font-bold">{name}</p>
            <dl className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
              <div className="rounded-md bg-sk-row px-2 py-1.5">
                <dt className="text-sk-muted">Balance</dt>
                <dd className="font-bold tabular-nums">{money(balance)}</dd>
              </div>
              <div className="rounded-md bg-sk-row px-2 py-1.5">
                <dt className="text-sk-muted">Exposure</dt>
                <dd className="font-bold tabular-nums">{money(exposure)}</dd>
              </div>
            </dl>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <Link to="/wallet/fund-req" className={cn(BTN, "bg-sk-go text-sk-go-fg")}>
                Deposit
              </Link>
              <Link to="/wallet/withdraw-req" className={cn(BTN, "bg-sk-blue text-sk-blue-fg")}>
                Withdraw
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm font-bold uppercase text-sk-panel-fg">{signupOpen ? "Registration" : "Welcome"}</p>
            <p className="mt-1 text-xs text-sk-muted">{signupOpen ? `Open your ${brandName} account in a minute and start playing.` : `Log in with the account your agent gave you.`}</p>
            <div className="mt-3 grid gap-1.5">
              {signupOpen && (
                <Link to="/register" className={cn(BTN, "w-full bg-sk-go text-sk-go-fg")}>
                  Registration
                </Link>
              )}
              <Link to="/login" className={cn(BTN, "w-full bg-sk-blue text-sk-blue-fg")}>
                Log in
              </Link>
            </div>
          </>
        )}
      </div>

      <div className={cn(PANEL, "flex items-center gap-3 bg-sk-bar p-3 text-sk-bar-fg")}>
        <Gift className="size-8 shrink-0 text-sk-go" />
        <p className="text-xs font-bold uppercase leading-snug">
          Bonus on your first deposit
          <span className="block font-normal normal-case opacity-80">Ask your agent for this week&apos;s offer.</span>
        </p>
      </div>

      <div className={PANEL}>
        <SlipTabs
          tabClassName="h-10 border-b-2 border-transparent text-sm font-medium text-sk-muted"
          activeClassName="border-sk-blue text-sk-panel-fg"
          bodyClassName="bg-sk-row text-sk-row-fg"
          emptyClassName="text-sk-muted"
        />
      </div>
    </div>
  );
}

function OnexFooter() {
  const { name, domain } = useBrand();
  return (
    <footer className="mt-2 bg-sk-frame px-4 py-5 text-sk-bar-fg">
      <div className="mx-auto flex max-w-[1424px] flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-sk-bar px-4 py-3 text-sm">
        <span className="font-bold uppercase">{name}</span>
        <span className="opacity-80">Terms and conditions</span>
        <span className="opacity-80">Responsible gaming</span>
        <span className="opacity-80">24×7 support</span>
        <span className="ml-auto rounded border border-white/40 px-1.5 text-xs font-bold">18+</span>
        <span className="w-full text-xs opacity-70 sm:w-auto">
          © {new Date().getFullYear()} {domain || window.location.hostname}
        </span>
      </div>
    </footer>
  );
}

export function OnexShell() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useShell();
  const title = exchangeTitle(pathname);
  const game = isGameScreen(pathname);
  const bare = /^\/(casino-list|game-list)(\/|$)/.test(pathname) || pathname === "/sports";
  const framed = pathname !== "/" && !bare && !game && !/^\/sports\/[^/]+/.test(pathname) && Boolean(title);
  const column = "sticky top-[calc(var(--shell-topbar-height)+4px)] max-h-[calc(100vh-var(--shell-topbar-height)-8px)] shrink-0 overflow-y-auto scrollbar-thin";

  return (
    <div className="flex min-h-screen flex-col bg-sk-frame">
      <OnexHeader onOpenNav={() => setNavOpen(true)} />
      <NoticePopup />
      <GameMusic />
      <NativeBack />

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[280px] overflow-y-auto border-r-0 bg-sk-frame p-2 pt-12" onOpenAutoFocus={(event) => event.preventDefault()}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Sports, games and the casino</SheetDescription>
          <ModeSwitch label className="mb-2 h-9 w-full rounded-lg bg-sk-bar text-sm font-medium text-sk-bar-fg" />
          <OnexSideMenu onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className={cn("mx-auto flex w-full max-w-[1440px] flex-1 items-start gap-2 px-2 pb-2 pt-1", game && "max-w-none p-0")}>
        {!game && (
          <>
            <aside className={cn(column, "hidden w-[249px] xl:block")}>
              <OnexSideMenu />
            </aside>
            <aside className={cn(column, "hidden w-10 lg:block xl:hidden")}>
              <OnexSideMenu compact />
            </aside>
          </>
        )}
        <main className="min-w-0 flex-1">
          {framed ? (
            <section className="overflow-hidden rounded-lg bg-card text-card-foreground">
              <h1 className="flex h-11 items-center bg-sk-bar px-4 text-base font-medium uppercase text-sk-bar-fg">{title}</h1>
              <div className="p-2 sm:p-3">
                <Outlet />
              </div>
            </section>
          ) : (
            <Outlet />
          )}
          <GameDownNotice />
        </main>
        {!game && (
          <aside className={cn(column, "hidden w-[249px] lg:block")}>
            <OnexSlipColumn />
          </aside>
        )}
      </div>
      {!game && <OnexFooter />}
    </div>
  );
}
