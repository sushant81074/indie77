import { useState } from "react";
import { ArrowLeft, Landmark, Loader2, Menu } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { ExchangeUserMenu } from "@/app/layout/exchange/ExchangeUserMenu";
import { useBrand } from "@/config/brand";
import { useSignupOpen } from "@/config/site";
import { menuLinks, stripLinks } from "@/config/exchange-nav";
import { useProfile } from "@/features/account/profile-query";
import { isGameRoute, isGameScreen } from "@/features/games/shared/exit-guard";
import { useLeaveGame } from "@/features/games/shared/use-leave-game";
import { GameSearch } from "@/features/home/GameSearch";
import { LatestEvents } from "@/features/sports/LatestEvents";
import { useNoticePage, useTickerNotice } from "@/features/notice/SiteNotice";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { useExposure, useLobby } from "@/features/sports/use-sports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

const amount = (value) => (value == null ? "–" : Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const plain = (value) => (value == null ? "–" : Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 }));

/** Wide screens: "Balance: 0.00" over an underlined "Exposure: 0". */
function Funds() {
  const { data } = useProfile();
  const exposure = useExposure();
  return (
    <div className="ml-[15px] flex flex-col text-base leading-[15px]">
      <Link to="/wallet" className="whitespace-nowrap">
        Balance: <b className="tabular-nums">{amount(data?.user?.wallet_balance)}</b>
      </Link>
      <Link to="/sports?tab=bets" className="mt-0.5 whitespace-nowrap underline">
        Exposure: <b className="tabular-nums">{plain(exposure)}</b>
      </Link>
    </div>
  );
}

/** Phones: the bank mark and the balance, then "Exp: 0" and the player's name (the account menu). */
function PhoneFunds() {
  const { data } = useProfile();
  const exposure = useExposure();
  return (
    <div className="flex flex-col items-end gap-0.5 text-sm leading-tight">
      <Link to="/wallet" className="flex items-center gap-1">
        <Landmark className="size-4" />
        <b className="tabular-nums">{amount(data?.user?.wallet_balance)}</b>
      </Link>
      <div className="flex items-center gap-1">
        <Link to="/sports?tab=bets" className="underline">
          Exp: {plain(exposure)}
        </Link>
        <ExchangeUserMenu compact />
      </div>
    </div>
  );
}

/** A solid house with a door, the exchange's home mark on phones. */
const HomeMark = () => (
  <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
    <path fill="currentColor" fillRule="evenodd" d="M12 2.5 1.5 11.2l1.3 1.5L4 11.7V21h6.2v-5.6h3.6V21H20v-9.3l1.2 1 1.3-1.5-3.3-2.8V4h-2.6v3.2z" />
  </svg>
);

const isActive = (link, pathname, search) =>
  link.to === "/" ? pathname === "/" && !search : `${pathname}${search}` === link.to || (link.to.indexOf("?") < 0 && pathname.startsWith(link.to) && link.to !== "/");

/** A menu link, sent to the login page when it needs a signed-in player. */
export function MenuLink({ link, className, isAuthenticated, children }) {
  const { pathname, search } = useLocation();
  const to = link.auth ? guestTo(link.to, isAuthenticated) : link.to;
  return (
    <NavLink to={to} className={cn(className, isActive(link, pathname, search) && "is-active")}>
      {children ?? link.label}
    </NavLink>
  );
}

/**
 * The panel's notice line, scrolling right to left (the admin's notice, the brand's own, or a
 * welcome). Only on the home and sports pages: elsewhere (games above all) the line stays empty.
 */
export function Notice({ className }) {
  const brand = useBrand();
  const notice = useTickerNotice();
  const here = useNoticePage();
  if (!here) return <div className={className} aria-hidden="true" />;
  const name = String(brand.name || "").toUpperCase();
  const text = notice?.text || brand.notice || `🏆 CRICKET, FOOTBALL & TENNIS MARKETS ARE LIVE 🏏 FANTASY 11 & VIRTUAL CRICKET NOW AVAILABLE ON ${name} 🏆 PLAY BIG, WIN BIG 🏆`;
  return (
    <div className={cn("overflow-hidden whitespace-nowrap font-['Georgia',serif] text-[13px] font-bold text-white", className)}>
      <span className="exch-marquee">{text}</span>
    </div>
  );
}

/**
 * The top of every page in the exchange layout, laid out like the reference exchange.
 * Tablets and wider (768px up, as the reference): the saffron bar (logo; search, Rules, funds, the account menu and the
 * notice line) and the lighter menu bar under it, kept at the top. Phones: the bar (home,
 * logo, funds), the search disc and the notice line, the current matches (home page)
 * and the tab bar. Inside a game only the bar itself shows (home, logo, funds), so the game gets the
 * screen; home there settles open bets first, as back does.
 */
export function ExchangeTopbar({ onOpenNav }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const inGame = isGameRoute(pathname);
  const gameScreen = isGameScreen(pathname);
  const [rules, setRules] = useState(false);
  // In a game, back goes to the lobby after settling open bets (cancel a bet
  // whose round hasn't started, cash out a crash bet in the air).
  const { leave, leaving } = useLeaveGame();
  const onHome = pathname === "/";
  const { fixtures } = useLobby(isAuthenticated && onHome);
  // Players get their accounts from the admin unless the panel opens sign-up.
  const signupOpen = useSignupOpen();

  const signIn = (
    <>
      <button type="button" onClick={() => navigate("/login")} className="h-8 bg-white px-3 text-sm font-bold text-primary hover:bg-white/90">
        Login
      </button>
      {signupOpen && (
        <button type="button" onClick={() => navigate("/register")} className="hidden h-8 border border-current px-3 text-sm font-bold hover:bg-white/10 sm:block">
          Register
        </button>
      )}
    </>
  );

  return (
    <header className="z-30 bg-primary text-primary-foreground md:sticky md:top-0">
      {/* Wide screens: the saffron bar. */}
      <div className="relative hidden h-[80px] items-start px-[15px] pt-[10px] md:flex">
        {/* Below the width where the menu column shows: the button that opens it. */}
        <button type="button" onClick={onOpenNav} aria-label="Open navigation" className="mr-2 mt-[18px] flex size-8 shrink-0 items-center justify-center lg:hidden">
          <Menu className="size-7" />
        </button>
        {inGame && (
          <button type="button" onClick={leave} disabled={leaving} aria-label="Back to the lobby" title="Back to the lobby" className="mr-2 mt-4 flex size-8 shrink-0 items-center justify-center disabled:opacity-60">
            {leaving ? <Loader2 className="size-5 animate-spin" /> : <ArrowLeft className="size-6" />}
          </button>
        )}
        <Link to="/" className="shrink-0">
          <LogoMark size="xl" className="h-[65px] max-w-[215px] text-[32px]" />
        </Link>
        <div className="ml-auto flex items-center pt-[14px]">
          <span className="mr-5">
            <GameSearch mode="icon" look="plus" />
          </span>
          <button type="button" onClick={() => setRules(true)} className="mr-[5px] text-base font-bold hover:underline">
            Rules
          </button>
          {isAuthenticated ? (
            <>
              <Funds />
              <span className="ml-[15px]">
                <ExchangeUserMenu />
              </span>
            </>
          ) : (
            <span className="ml-4 flex gap-2">{signIn}</span>
          )}
        </div>
        <Notice className="absolute bottom-[3px] left-[285px] right-0 lg:left-[max(245px,20%)]" />
      </div>

      {/* Phones and tablets: home, logo and funds; then the search disc and the notice line. */}
      <div className="flex h-[50px] items-center gap-1.5 px-2.5 md:hidden">
        {inGame ? (
          <button type="button" onClick={leave} disabled={leaving} aria-label="Home" title="Home" className="flex shrink-0 items-center disabled:opacity-60">
            {leaving ? <Loader2 className="size-5 animate-spin" /> : <HomeMark />}
          </button>
        ) : (
          <Link to="/" aria-label="Home" className="flex shrink-0 items-center">
            <HomeMark />
          </Link>
        )}
        <Link to="/" className="min-w-0 shrink overflow-hidden">
          <LogoMark size="md" className="h-9 max-w-[120px] text-[17px]" />
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-2">{isAuthenticated ? <PhoneFunds /> : signIn}</div>
      </div>
      {!gameScreen && (
        <div className="flex items-center gap-2.5 px-2.5 pb-1.5 md:hidden">
          <GameSearch mode="icon" look="round" />
          <Notice className="min-w-0 flex-1" />
        </div>
      )}
      {onHome && (
        <div className="md:hidden">
          <LatestEvents fixtures={fixtures} strip />
        </div>
      )}

      {/* Wide screens: the menu bar; the "new" items blink. */}
      <nav aria-label="Menu" className={cn("hidden h-[39px] items-center overflow-x-auto bg-exch-slate scrollbar-thin md:flex", gameScreen && "md:hidden")}>
        {menuLinks.map((link) => (
          <MenuLink
            key={link.label}
            link={link}
            isAuthenticated={isAuthenticated}
            className={cn("exch-menu-link relative shrink-0 whitespace-nowrap px-[15px] py-[3px] text-sm font-bold uppercase leading-[15px] text-white", link.tag && "exch-tag")}
          />
        ))}
      </nav>

      {/* Phones and tablets: the tab bar. */}
      <nav aria-label="Categories" className={cn("flex h-[44px] items-stretch overflow-x-auto md:hidden", gameScreen && "hidden")}>
        {stripLinks.map((link, i) => {
          const label = <span className={cn("px-0.5", link.tag && "exch-tag")}>{link.label}</span>;
          const cls = cn("flex shrink-0 items-center whitespace-nowrap px-[9px] text-sm font-bold uppercase text-white [&.is-active]:shadow-[inset_0_2px_0_#fff]", i > 0 && "relative before:absolute before:left-0 before:top-1/2 before:h-6 before:-translate-y-1/2 before:border-l before:border-white/80");
          return link.drawer ? (
            <button key={link.label} type="button" onClick={onOpenNav} className={cls}>
              {label}
            </button>
          ) : (
            <MenuLink key={link.label} link={link} isAuthenticated={isAuthenticated} className={cls}>
              {label}
            </MenuLink>
          );
        })}
      </nav>
      <RulesDialog open={rules} onOpenChange={setRules} />
    </header>
  );
}
