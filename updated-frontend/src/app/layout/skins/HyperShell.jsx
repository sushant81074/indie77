import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronLeft, CircleUserRound, Spade, Flame, Headset, House, Loader2, Menu, Radio, ReceiptText, ScrollText, Volleyball, Wallet } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";

import { ExchangeUserMenu } from "@/app/layout/exchange/ExchangeUserMenu";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { usePhoneBar } from "@/app/layout/skins/phone-bar";
import { money, useFunds, useSportCounts } from "@/app/layout/skins/parts";
import { hyperGames } from "@/app/layout/skins/skin-links";
import { useShell } from "@/app/layout/use-shell";
import { useBrand } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { exchangeTitle, sidebarSports } from "@/config/exchange-nav";
import { useSignupOpen, useWhatsApp } from "@/config/site";
import { waLink } from "@/features/auth/FairplayAuth";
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
import { notifyInfo } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/ui/sheet";
import { guestTo } from "@/app/routes/open-paths";

// The Hyper.EX.69 layout (brand layout "hyper"), after the reference casino: a rail on the left made of
// floating rounded panels (the Home / Casino / Sports switch on top, the menu under it; it folds to
// icons), a plain top bar (logo; Sign In and Register, or the balance with a blue Wallet button and
// the account icons), the page in a 1200px column, the footer's columns of links, and on phones
// a floating bar of two pills at the foot instead of the rail. Every colour is a theme token, so
// light mode follows.

const RAIL_KEY = "hyper-rail:v1";
const BTN = "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold transition-[filter,background-color] hover:brightness-110";
/** A panel of the rail: the page's panel colour with a lighter top edge. */
const PANEL = "border-t border-sk-edge bg-sk-panel shadow-card";

/** Which area of the site a path is in: the casino, sports, or the rest (home). */
const areaOf = (pathname) => (/^\/(casino-list|game-list)(\/|$)/.test(pathname) ? "casino" : /^\/sports(\/|$)/.test(pathname) ? "sports" : "home");

const NO_SUPPORT = "Live support isn't set up for this site yet. Ask your agent.";

const AREAS = [
  { key: "home", label: "Home", to: "/", icon: House },
  { key: "casino", label: "Casino", to: "/casino-list", icon: Spade },
  { key: "sports", label: "Sports", to: "/sports", icon: Volleyball, auth: true },
];

/** The round icon buttons for the three areas (the rail's top panel and the phone bar). */
function AreaButtons({ vertical = false, onNavigate }) {
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const area = areaOf(pathname);
  return (
    <div className={cn("flex gap-1", vertical && "flex-col")}>
      {AREAS.map(({ key, label, to, icon: Icon, auth }) => (
        <Link
          key={key}
          to={auth ? guestTo(to, isAuthenticated) : to}
          onClick={onNavigate}
          aria-label={label}
          title={label}
          className={cn("flex size-10 items-center justify-center rounded-full text-sk-panel-fg transition-colors hover:bg-sk-btn", area === key && "bg-sk-btn")}
        >
          <Icon className="size-5" />
        </Link>
      ))}
    </div>
  );
}

/** One row of the menu: an icon and a name (just the icon when the rail is folded), a count or a chevron. */
function Row({ to, href, onClick, icon, label, count, chevron, open, active, folded, onNavigate }) {
  const body = (
    <>
      <span className="flex size-5 shrink-0 items-center justify-center [&_svg]:size-[18px]">{icon}</span>
      {!folded && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
      {!folded && count != null && <span className="rounded-full bg-primary px-2 text-xs font-semibold leading-4 text-primary-foreground">{count}</span>}
      {!folded && chevron && <ChevronDown className={cn("size-4 shrink-0 -rotate-90 transition-transform", open && "rotate-0")} />}
    </>
  );
  const cls = cn(
    "flex h-10 w-full items-center gap-3 rounded-full text-base font-semibold text-sk-panel-fg transition-colors hover:bg-sk-head",
    folded ? "w-10 justify-center" : "px-3",
    active && "bg-sk-head"
  );
  if (to)
    return (
      <Link to={to} onClick={onNavigate} title={folded ? label : undefined} className={cls}>
        {body}
      </Link>
    );
  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" onClick={onNavigate} title={folded ? label : undefined} className={cls}>
        {body}
      </a>
    );
  return (
    <button type="button" onClick={onClick} title={folded ? label : undefined} aria-expanded={chevron ? open : undefined} className={cls}>
      {body}
    </button>
  );
}

const Label = ({ children, folded }) => (folded ? <hr className="mx-auto my-2 h-px w-10 border-0 bg-sk-edge" /> : <p className="px-3 pb-1 pt-3 text-xs font-semibold text-sk-sub">{children}</p>);

/** The menu panel: what is in it follows the area (the casino's genres, the sports, or the home menu). */
function RailMenu({ folded, onNavigate, onRules }) {
  const { pathname, search } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const { name } = useBrand();
  const whatsapp = useWhatsApp();
  const { fixtures } = useLobby(isAuthenticated);
  const counts = useSportCounts(fixtures);
  const live = useSportCounts(fixtures, true);
  const liveCount = Object.values(live).reduce((a, b) => a + b, 0);
  const [casinoOpen, setCasinoOpen] = useState(false);
  const [sportsOpen, setSportsOpen] = useState(false);
  const here = `${pathname}${search}`;
  const auth = (to) => (guestTo(to, isAuthenticated));
  const area = areaOf(pathname);
  const genres = gameCategories.filter((c) => c.games.length > 0);
  const sports = isAuthenticated && fixtures ? sidebarSports.filter((link) => counts[link.sport]) : sidebarSports.slice(0, 10);
  const common = { folded, onNavigate };

  const genreRows = genres.map((c) => {
    const Icon = c.icon;
    return <Row key={c.id} {...common} to={`/casino-list?cat=${c.id}`} icon={<Icon />} label={c.title} active={here === `/casino-list?cat=${c.id}`} />;
  });
  const sportRows = sports.map((link) => <Row key={link.sport} {...common} to={auth(link.to)} icon={<SportIcon code={link.sport} />} label={link.label} active={here === link.to} />);
  const back = (label) => !folded && (
    <Link to="/" onClick={onNavigate} className="flex h-10 items-center gap-2 px-2 text-base font-semibold text-sk-panel-fg hover:opacity-80">
      <ChevronLeft className="size-5" /> {label}
    </Link>
  );

  let body;
  if (area === "casino") {
    body = (
      <>
        {back("Casino")}
        <Label folded={folded}>My Casino</Label>
        <Row {...common} to="/casino-list" icon={<Spade />} label="Casino Home" active={here === "/casino-list"} />
        <Row {...common} to={auth("/game-history")} icon={<ScrollText />} label="My Bets" active={pathname === "/game-history"} />
        <Label folded={folded}>Games</Label>
        {genreRows}
      </>
    );
  } else if (area === "sports") {
    body = (
      <>
        {back("Sports")}
        <Label folded={folded}>My Sports</Label>
        <Row {...common} to={auth("/sports")} icon={<Volleyball />} label="Sports Home" active={here === "/sports"} />
        <Row {...common} to={auth("/sports?view=inplay")} icon={<Radio />} label="Live Events" count={isAuthenticated && fixtures ? liveCount : null} active={here === "/sports?view=inplay"} />
        <Row {...common} to={auth("/sports?tab=bets")} icon={<ScrollText />} label="My Bets" active={here === "/sports?tab=bets"} />
        <Label folded={folded}>Top Sports</Label>
        {sportRows}
      </>
    );
  } else {
    body = (
      <>
        <Row {...common} icon={<Spade />} label="Casino" chevron open={casinoOpen} onClick={() => (folded ? null : setCasinoOpen((v) => !v))} />
        {casinoOpen && !folded && <div className="pl-2">{genreRows}</div>}
        <Row {...common} icon={<Volleyball />} label="Sports" chevron open={sportsOpen} onClick={() => (folded ? null : setSportsOpen((v) => !v))} />
        {sportsOpen && !folded && <div className="pl-2">{sportRows}</div>}
        <Label folded={folded}>Games</Label>
        {hyperGames.map((link) => {
          const Icon = link.icon;
          return <Row key={link.label} {...common} to={link.auth ? auth(link.to) : link.to} icon={<Icon />} label={link.label} active={here === link.to} />;
        })}
        {isAuthenticated && (
          <>
            <Label folded={folded}>My Account</Label>
            <Row {...common} to="/wallet" icon={<Wallet />} label="Wallet" active={pathname === "/wallet"} />
            <Row {...common} to="/transactions" icon={<ReceiptText />} label="Statement" active={pathname === "/transactions"} />
            <Row {...common} to="/sports?tab=bets" icon={<ScrollText />} label="My Bets" active={here === "/sports?tab=bets"} />
            <Row {...common} to="/promotion" icon={<Flame />} label="Promotions" active={pathname === "/promotion"} />
          </>
        )}
        <Label folded={folded}>Inside {name}</Label>
        <Row {...common} onClick={onRules} icon={<ScrollText />} label="Rules" />
        <Row {...common} icon={<Headset />} label="Live Support" href={whatsapp ? waLink(whatsapp) : undefined} onClick={() => notifyInfo(NO_SUPPORT)} />
      </>
    );
  }

  return (
    <nav aria-label="Menu" className={cn("flex flex-col gap-0.5 p-2", folded && "items-center")}>
      {body}
    </nav>
  );
}

/** The rail: the area switch on top, the menu under it; `folded` shows icons only. */
function Rail({ folded, onFold, onRules, onNavigate, drawer = false }) {
  return (
    <div className={cn("flex h-full flex-col gap-3", folded ? "w-16" : "w-full")}>
      {folded ? (
        <div className={cn(PANEL, "flex shrink-0 flex-col items-center gap-1 rounded-full p-3")}>
          <button type="button" onClick={onFold} aria-label="Expand menu" title="Expand menu" className="flex size-10 items-center justify-center rounded-full text-sk-panel-fg hover:bg-sk-btn">
            <Menu className="size-5" />
          </button>
          <AreaButtons vertical />
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-2">
          {!drawer && (
            <button type="button" onClick={onFold} aria-label="Collapse menu" title="Collapse menu" className={cn(PANEL, "flex size-14 shrink-0 items-center justify-center rounded-full text-sk-panel-fg hover:bg-sk-btn")}>
              <Menu className="size-5" />
            </button>
          )}
          <div className={cn(PANEL, "flex flex-1 items-center justify-center rounded-full p-2")}>
            <AreaButtons onNavigate={onNavigate} />
          </div>
        </div>
      )}
      <div className={cn(PANEL, "min-h-0 flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin", folded ? "rounded-full" : "rounded-2xl")}>
        <RailMenu folded={folded} onNavigate={onNavigate} onRules={onRules} />
        {!folded && <ModeSwitch label className="mx-2 mb-2 h-10 w-[calc(100%-16px)] justify-start gap-3 rounded-full px-3 text-base font-semibold text-sk-panel-fg hover:bg-sk-head" />}
      </div>
    </div>
  );
}

/** The balance in a dark box with the blue Wallet button against it (the reference's centre piece). */
function Balance({ compact = false }) {
  const { balance } = useFunds();
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl shadow-card">
      <Link to="/wallet" className={cn("flex items-center gap-1.5 bg-black/30 px-3 text-base font-semibold tabular-nums text-sk-bar-fg [:root[data-mode=light]_&]:bg-sk-head", compact ? "h-10 text-sm" : "h-11")}>
        <span className="text-sk-text">₹</span>
        {money(balance)}
      </Link>
      <Link to="/wallet/fund-req" className={cn("flex items-center bg-primary px-4 text-base font-semibold text-primary-foreground hover:brightness-110", compact ? "h-10 px-3 text-sm" : "h-11")}>
        {compact ? <Wallet className="size-5" aria-label="Wallet" /> : "Wallet"}
      </Link>
    </div>
  );
}

function HyperHeader({ onOpenNav }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const signupOpen = useSignupOpen();
  const inGame = isGameRoute(pathname);
  const { leave, leaving } = useLeaveGame();

  return (
    <header className="sticky top-0 z-30 bg-sk-frame text-sk-bar-fg shadow-[0_4px_10px_-6px_rgba(0,0,0,.35)]">
      <div className="mx-auto flex h-16 w-full max-w-[1248px] items-center gap-2 px-3 md:h-[72px] md:px-6">
        {inGame && (
          <button type="button" onClick={leave} disabled={leaving} aria-label="Back to the lobby" className="flex size-10 items-center justify-center rounded-full hover:bg-sk-btn disabled:opacity-60">
            {leaving ? <Loader2 className="size-5 animate-spin" /> : <ArrowLeft className="size-5" />}
          </button>
        )}
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-10 max-w-[160px] md:h-12 md:max-w-[190px]" />
        </Link>

        {isAuthenticated ? (
          <>
            <div className="mx-auto hidden md:block">
              <Balance />
            </div>
            <div className="ml-auto flex items-center gap-1 md:ml-0">
              <span className="md:hidden">
                <Balance compact />
              </span>
              <span className="hidden md:block">
                <GameSearch mode="icon" look="hyper" />
              </span>
              <ModeSwitch className="hidden size-10 rounded-full hover:bg-sk-btn md:flex" />
              <ExchangeUserMenu
                trigger={
                  <button type="button" aria-label="Account" className="flex size-10 items-center justify-center rounded-full hover:bg-sk-btn">
                    <CircleUserRound className="size-5" />
                  </button>
                }
                contentClassName="mt-1 w-52 rounded-xl border-sk-line bg-popover p-1.5"
                itemClassName="rounded-lg px-3 py-2 font-semibold"
              />
              <Link to="/sports?tab=bets" aria-label="My bets" title="My bets" className="hidden size-10 items-center justify-center rounded-full hover:bg-sk-btn md:flex">
                <ScrollText className="size-5" />
              </Link>
              <button type="button" onClick={onOpenNav} aria-label="Open menu" className="hidden size-10 items-center justify-center rounded-full hover:bg-sk-btn md:flex lg:hidden">
                <Menu className="size-5" />
              </button>
            </div>
          </>
        ) : (
          <div className="ml-auto flex items-center gap-2">
            <ModeSwitch className="hidden size-10 rounded-full hover:bg-sk-btn md:flex" />
            <button type="button" onClick={() => navigate("/login")} className={cn(BTN, "bg-sk-btn text-sk-btn-fg")}>
              Sign In
            </button>
            {signupOpen && (
              <button type="button" onClick={() => navigate("/register")} className={cn(BTN, "bg-primary text-primary-foreground")}>
                Register
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

/** Phones: the floating bar of two pills at the foot (the areas; then promotions, support, search and the menu). */
function PhoneBar({ onOpenNav }) {
  const whatsapp = useWhatsApp();
  const isAuthenticated = useIsAuthenticated();
  const icon = "flex size-10 items-center justify-center rounded-full text-sk-panel-fg hover:bg-sk-btn";
  // It floats 8px above the edge: the bet slips sit above it (--phone-bar).
  const bar = useRef(null);
  usePhoneBar(bar, 8);
  return (
    <div ref={bar} className="fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-2 md:hidden">
      <div className={cn(PANEL, "rounded-full p-1.5 shadow-[0_8px_24px_rgba(0,0,0,.45)]")}>
        <AreaButtons />
      </div>
      <div className={cn(PANEL, "flex items-center gap-1 rounded-full p-1.5 shadow-[0_8px_24px_rgba(0,0,0,.45)]")}>
        <Link to={guestTo("/promotion", isAuthenticated)} aria-label="Promotions" className={icon}>
          <Flame className="size-5" />
        </Link>
        {whatsapp ? (
          <a href={waLink(whatsapp)} target="_blank" rel="noreferrer" aria-label="Live support" className={icon}>
            <Headset className="size-5" />
          </a>
        ) : (
          <button type="button" onClick={() => notifyInfo(NO_SUPPORT)} aria-label="Live support" className={icon}>
            <Headset className="size-5" />
          </button>
        )}
        <span className="text-sk-panel-fg">
          <GameSearch mode="icon" look="hyper" />
        </span>
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className={icon}>
          <Menu className="size-5" />
        </button>
      </div>
    </div>
  );
}

function HyperFooter({ onRules }) {
  const { domain, name } = useBrand();
  const isAuthenticated = useIsAuthenticated();
  const auth = (to) => (guestTo(to, isAuthenticated));
  const cols = [
    ["Casino", [["Casino Games", "/casino-list"], ["Slots", "/game-list/slots"], ["Live Casino", "/game-list/live"], ["Crash Games", "/game-list/crash"], ["Lottery", "/game-list/lottery"]]],
    ["Sports", [["Sportsbook", auth("/sports")], ["Live Sports", auth("/sports?view=inplay")], ["Cricket", auth("/sports?sport=CRICKET")], ["Football", auth("/sports?sport=FOOTBALL")], ["Tennis", auth("/sports?sport=TENNIS")]]],
    ["Support", [["Rules", null], ["Responsible Gaming", null], ["18+ only", null]]],
    ["My Account", [["Wallet", auth("/wallet")], ["Deposit", auth("/wallet/fund-req")], ["Withdraw", auth("/wallet/withdraw-req")], ["Statement", auth("/transactions")], ["Promotions", auth("/promotion")]]],
  ];
  return (
    <footer className="mx-auto w-full max-w-[1248px] px-3 pb-24 pt-10 md:px-6 md:pb-10">
      <hr className="mb-8 border-sk-line" />
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4">
        {cols.map(([title, links]) => (
          <div key={title}>
            <h3 className="mb-3 text-base font-bold text-foreground">{title}</h3>
            <ul className="space-y-2.5">
              {links.map(([label, to]) => (
                <li key={label}>
                  {to ? (
                    <Link to={to} className="text-sm font-semibold text-sk-text hover:text-foreground">
                      {label}
                    </Link>
                  ) : label === "Rules" ? (
                    <button type="button" onClick={onRules} className="text-sm font-semibold text-sk-text hover:text-foreground">
                      {label}
                    </button>
                  ) : (
                    <span className="text-sm font-semibold text-sk-text">{label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <hr className="my-8 border-sk-line" />
      <div className="space-y-3 text-center text-sm text-sk-text">
        <p>
          © {new Date().getFullYear()} {domain || window.location.hostname} | All Rights Reserved.
        </p>
        <p>{name} is committed to responsible gaming. Play for fun and within your limits. Players must be 18 or over.</p>
        <span className="mx-auto mt-2 flex w-fit items-center justify-center rounded-full border border-sk-edge px-2.5 py-0.5 text-xs font-bold">18+</span>
        <div className="flex justify-center pt-4">
          <LogoMark size="md" className="h-9 max-w-[140px] opacity-90" />
        </div>
      </div>
    </footer>
  );
}

export function HyperShell() {
  const { pathname } = useLocation();
  const [navOpen, setNavOpen] = useShell();
  const [rules, setRules] = useState(false);
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem(RAIL_KEY) === "folded";
    } catch {
      return false;
    }
  });
  // The phone drawer closes whenever the page changes (a link, the back button, a game).
  useEffect(() => setNavOpen(false), [pathname, setNavOpen]);
  useEffect(() => {
    try {
      localStorage.setItem(RAIL_KEY, folded ? "folded" : "open");
    } catch {
      // Private mode: it holds for this visit.
    }
  }, [folded]);
  const title = exchangeTitle(pathname);
  const game = isGameScreen(pathname);
  const bare = /^\/(casino-list|game-list)(\/|$)/.test(pathname) || pathname === "/sports";
  const framed = pathname !== "/" && !bare && !game && !/^\/sports\/[^/]+/.test(pathname) && Boolean(title);

  return (
    <div className="flex min-h-screen bg-sk-frame text-sk-text">
      {!game && (
        <aside className={cn("sticky top-0 hidden h-screen shrink-0 p-3 pr-0 lg:block", folded ? "w-[76px]" : "w-[252px]")}>
          <Rail folded={folded} onFold={() => setFolded((v) => !v)} onRules={() => setRules(true)} />
        </aside>
      )}

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="w-[272px] overflow-y-auto border-r-0 bg-sk-frame p-3 pt-12" onOpenAutoFocus={(event) => event.preventDefault()}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Casino, sports and your account</SheetDescription>
          <Rail drawer onRules={() => setRules(true)} onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <HyperHeader onOpenNav={() => setNavOpen(true)} />
        <NoticePopup />
        <GameMusic />
        <NativeBack />
        <main className={cn("mx-auto w-full max-w-[1248px] flex-1 px-3 pb-24 pt-3 md:px-6 md:pb-6 md:pt-4", game && "max-w-none p-0 md:p-0")}>
          {framed ? (
            <section className="space-y-3">
              <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">{title}</h1>
              <div className="rounded-xl bg-sk-panel p-2 text-foreground sm:p-4">
                <Outlet />
              </div>
            </section>
          ) : (
            <Outlet />
          )}
          <GameDownNotice />
        </main>
        {!game && <HyperFooter onRules={() => setRules(true)} />}
      </div>
      {!game && <PhoneBar onOpenNav={() => setNavOpen(true)} />}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
