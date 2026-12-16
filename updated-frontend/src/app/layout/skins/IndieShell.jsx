import { useEffect, useState } from "react";
import { CircleUserRound, Crown, Dices, Download, Gift, Headset, House, LayoutGrid, LogIn, Rocket, Spade, Ticket, Trophy, Tv, UserRoundPlus, Wallet, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, ColumnsFooter, DrawerMenu, GameBack, MenuLink, MenuSheet, PhoneTabBar, SupportLink, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { IndieMenu } from "@/app/layout/skins/indie-menu";
import { ViewSwitch } from "@/app/view/ViewSwitch";
import { tellFrame } from "@/app/view/phone-view";
import { useBrand } from "@/config/brand";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { settleBeforeLeaving } from "@/features/games/shared/exit-guard";
import { GameSearch } from "@/features/home/GameSearch";
import { useTrackRecent } from "@/features/home/my-games";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";

// The indie layout: a phone-first casino in black and gold. Phones (and phone view, see
// app/view/phone-view.js) have a slim top bar and a five-button bar at the foot with the raised
// Promo button; wide screens have one top bar with the menu in it. The categories are the home
// page's own column (features/home/IndieHome.jsx).

const NAV = [
  { label: "Home", to: "/", icon: House },
  { label: "Sports", to: "/sports", icon: Trophy },
  { label: "Virtual Cricket", to: "/sports?sport=VCRICKET", icon: Dices },
  { label: "Casino", to: "/casino-list", icon: LayoutGrid },
  { label: "Live Casino", to: "/game-list/live", icon: Tv },
  { label: "Crash", to: "/game-list/crash", icon: Rocket },
  { label: "Slots", to: "/game-list/slots", icon: Spade },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket },
  { label: "Fantasy", to: "/fantasy", auth: true, icon: Crown },
  { label: "Promotions", to: "/promotion", auth: true, icon: Gift },
];

const GOLD = "bg-[linear-gradient(180deg,hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground";
const BUTTON = "h-9 rounded-[5px] px-4 text-sm font-bold transition-[filter] hover:brightness-110";

/** The Android app, when the brand has a place to download it (brand `app_url`). Never inside the app. */
function AppStrip() {
  const url = useBrand((brand) => brand.app_url);
  const { name, favicon_url: icon } = useBrand();
  const [closed, setClosed] = useState(() => sessionStorage.getItem("app-strip") === "closed");
  if (!url || closed || window.Capacitor?.isNativePlatform?.()) return null;
  const close = () => {
    sessionStorage.setItem("app-strip", "closed");
    setClosed(true);
  };
  return (
    <div className="flex h-14 items-center gap-3 bg-sk-head px-3 md:hidden">
      <button type="button" onClick={close} aria-label="Close" className="flex size-8 items-center justify-center text-sk-sub">
        <X className="size-4" />
      </button>
      <img src={icon} alt="" className="size-9 rounded-lg" />
      <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-foreground">Get the {name} app</span>
      <a href={url} className={cn(BUTTON, GOLD, "flex items-center gap-1.5")}>
        <Download className="size-4" /> Download
      </a>
    </div>
  );
}

function Header() {
  const isAuthenticated = useIsAuthenticated();
  return (
    <header className="sticky top-0 z-30 border-b border-sk-line bg-sk-bar">
      <div className="mx-auto flex h-[55px] max-w-[1440px] items-center gap-2 px-3 md:h-[63px] md:px-5">
        <GameBack className="-ml-1 size-9 rounded-[5px] bg-sk-btn text-foreground" />
        <Link to="/" aria-label="Home" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-7 max-w-[120px] md:h-9 md:max-w-[150px]" />
        </Link>
        <nav aria-label="Main" className="ml-4 hidden h-full min-w-0 flex-1 items-stretch overflow-hidden lg:flex">
          {NAV.slice(1).map((link, i) => (
            <MenuLink
              key={link.label}
              link={{ ...link, icon: null }}
              className={cn("flex shrink-0 items-center border-b-2 border-transparent px-2.5 text-[13px] font-semibold text-sk-text transition-colors hover:text-foreground xl:px-3 xl:text-sm", i > 5 && "hidden xl:flex", i > 7 && "xl:hidden 2xl:flex")}
              activeClass="border-primary text-sk-ink hover:text-sk-ink"
            />
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 md:gap-2">
          <GameSearch mode="icon" />
          <ViewSwitch className="hidden h-9 rounded-[5px] border border-sk-edge px-2.5 text-[13px] font-semibold text-foreground hover:border-primary hover:text-sk-ink md:flex" labelClass="hidden xl:inline" />
          <ModeSwitch className="hidden size-9 rounded-[5px] border border-sk-edge text-sk-text hover:border-primary hover:text-sk-ink md:flex" />
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass="h-9 rounded-[5px] border border-sk-edge bg-sk-cell px-3 text-sm font-bold text-foreground" depositClass={cn(BUTTON, GOLD)} />
              <AccountMenu className="hidden size-9 rounded-[5px] border border-sk-edge text-foreground hover:border-primary md:flex" contentClassName="rounded-lg" itemClassName="rounded" />
            </>
          ) : (
            <AuthButtons className="hidden md:flex" loginClass={cn(BUTTON, "border border-primary text-sk-ink")} signupClass={cn(BUTTON, GOLD)} loginLabel="Login" signupLabel="Register" />
          )}
        </div>
      </div>
    </header>
  );
}

/** True once the home page is scrolled down a screen: its button then goes back to the top. */
function useFarDown() {
  const { pathname } = useLocation();
  const [far, setFar] = useState(false);
  useEffect(() => {
    const read = () => setFar(pathname === "/" && window.scrollY > 600);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [pathname]);
  return far;
}

function FootBar() {
  const isAuthenticated = useIsAuthenticated();
  const far = useFarDown();
  const home = far ? { label: "Top", icon: Rocket, onClick: () => window.scrollTo({ top: 0, behavior: "smooth" }) } : { label: "Home", to: "/", icon: House };
  const promo = { label: "Promo", to: "/promotion", auth: true, icon: Gift, center: true };
  const items = isAuthenticated
    ? [home, promo, { label: "Sports", to: "/sports", icon: Trophy }, { label: "Deposit", to: "/wallet/fund-req", auth: true, icon: Wallet }, { label: "Profile", to: "/profile", auth: true, icon: CircleUserRound }]
    : [home, promo, { label: "Login", to: "/login", icon: LogIn }, { label: "Register", to: "/register", icon: UserRoundPlus }, { label: "Sports", to: "/sports", icon: Trophy }];
  return (
    <PhoneTabBar
      items={items}
      className="border-t border-sk-line bg-[#0a0a0a] [:root[data-mode=light]_&]:bg-sk-panel"
      itemClass="h-[62px] font-semibold text-sk-sub transition-colors active:text-sk-ink"
      activeClass="text-sk-ink"
      centerClass="relative justify-end pb-[9px] text-sk-ink [&>svg]:absolute [&>svg]:-top-4 [&>svg]:size-[46px] [&>svg]:rounded-full [&>svg]:bg-[linear-gradient(180deg,hsl(var(--saffron-light)),hsl(var(--primary)))] [&>svg]:p-[11px] [&>svg]:text-primary-foreground [&>svg]:shadow-[0_0_0_4px_#0a0a0a,0_4px_18px_hsl(var(--primary)/.5)]"
    />
  );
}

export function IndieShell() {
  const { pathname, search } = useLocation();
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  useTrackRecent();
  useEffect(() => tellFrame(`${pathname}${search}`, settleBeforeLeaving), [pathname, search]);
  const home = pathname === "/";

  return (
    <IndieMenu.Provider value={() => setNavOpen(true)}>
      <div className="min-h-screen bg-sk-frame text-sk-text">
        <MenuSheet open={navOpen} onOpenChange={setNavOpen} side="right" className="bg-sk-bar">
          <div className="flex h-14 items-center border-b border-sk-line px-4">
            <LogoMark size="md" className="h-7 max-w-[130px]" />
          </div>
          <ViewSwitch className="m-4 mb-1 h-10 w-[calc(100%-2rem)] justify-center rounded-[5px] border border-primary text-sm font-bold text-sk-ink" />
          <DrawerMenu
            links={NAV}
            rowClass="flex h-11 w-full items-center gap-3 px-4 text-sm font-semibold text-sk-text hover:bg-sk-btn hover:text-foreground [&_svg]:text-sk-ink"
            activeClass="bg-sk-btn text-foreground"
            headClass="px-4 pb-1 pt-4 text-xs font-bold text-sk-sub"
            onNavigate={() => setNavOpen(false)}
            onRules={() => setRules(true)}
          />
        </MenuSheet>
        {home && <AppStrip />}
        <Header />
        <CasinoOutlet
          framed={framed}
          title={title}
          game={game}
          className={cn("mx-auto max-w-[1440px] px-2.5 pt-3 md:px-5 md:pt-4", !home && "min-h-[60vh] pb-6")}
          titleClass="border-l-[3px] border-primary pl-2.5 text-lg font-bold"
          boxClass="rounded-[10px] border border-sk-line"
        />
        {!game && <ColumnsFooter onRules={() => setRules(true)} className="mt-8 max-md:pb-28" headClass="text-sk-ink" />}
        {!game && <FootBar />}
        {/* On the home page only: elsewhere it would sit on prices and buttons (More has support too). */}
        {home && (
          <SupportLink className="hide-under-slip fixed bottom-[calc(var(--phone-bar,0px)+16px)] right-3 z-30 flex size-12 items-center justify-center rounded-full border border-primary/60 bg-sk-panel text-sk-ink shadow-[0_6px_20px_rgba(0,0,0,.45)] transition-transform hover:scale-105 md:right-5">
            <Headset className="size-6" aria-label="Live support" />
          </SupportLink>
        )}
        <RulesDialog open={rules} onOpenChange={setRules} />
      </div>
    </IndieMenu.Provider>
  );
}
