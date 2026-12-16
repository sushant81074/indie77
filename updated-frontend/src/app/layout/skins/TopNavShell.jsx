import { Banknote, Headset, Menu, Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, ColumnsFooter, DrawerMenu, GameBack, InlineLogin, MenuLink, MenuSheet, PhoneTabBar, RegisterLink, SupportLink, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { casinoLink, goldenNav, homeLink, jetsetNav, liveCasinoLink, miniGamesLink, rollettoNav, sportsLink } from "@/app/layout/skins/skin-links";
import { useBrand, useSkin } from "@/config/brand";
import { GameSearch } from "@/features/home/GameSearch";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";

// The casino skins whose menu runs along the top (brand layouts "jetsetspn", "goldenbt", "rolletto"),
// each after its reference casino:
//   jetsetspn  the logo on the left with LOG IN in gold and SIGN UP in deep red on the right, a
//              centred row of capitals under them, the page full width, a maroon footer with the
//              logo in the middle; on phones a bar of five with a raised gold cashier in the middle.
//   goldenbt   one bar: the logo, the capitals, a gold Sign Up pill and a dark Log In pill; a band of
//              link columns at the foot; on phones a gold support button in the corner.
//   rolletto   the logo with the sign-in fields, Log in and a mint Sign Up in the top row, the menu
//              in the row under it; on phones a bar of five with a mint Deposit in the middle.
// Every colour is a theme token, so light mode follows.

const DRAWER = {
  rowClass: "flex h-11 w-full items-center gap-3 px-4 text-sm font-semibold text-sk-text transition-colors hover:bg-sk-head hover:text-foreground",
  activeClass: "bg-sk-head text-sk-ink",
  headClass: "px-4 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-sk-sub",
};

const MENUS = { jetsetspn: jetsetNav, goldenbt: goldenNav, rolletto: rollettoNav };

function SignedIn({ deposit, box, account }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="hidden sm:block">
        <BalanceDeposit boxClass={box} depositClass={deposit} />
      </span>
      <span className="sm:hidden">
        <BalanceDeposit boxClass={box} depositClass={deposit} compact />
      </span>
      <AccountMenu className={account} />
    </div>
  );
}

function JetsetHeader({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  const gold = "bg-[linear-gradient(#bf9a58,#e0c26e)] text-white";
  const red = "bg-[linear-gradient(#500e0e,#7b1010)] text-white";
  const btn = "inline-flex h-[42px] items-center justify-center px-5 text-base font-semibold uppercase transition-[filter] hover:brightness-110 max-sm:h-9 max-sm:px-3 max-sm:text-sm";
  return (
    <header className="sticky top-0 z-30 bg-sk-bar text-sk-bar-fg lg:static">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-3 sm:px-6 lg:h-[84px] lg:px-16">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-10 items-center justify-center text-sk-ink lg:hidden">
          <Menu className="size-7" strokeWidth={2.5} />
        </button>
        <GameBack className="text-sk-ink" />
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-10 max-w-[160px] lg:h-[60px] lg:max-w-[240px]" />
        </Link>
        <div className="ml-auto flex items-center gap-2.5">
          <ModeSwitch className="hidden size-10 text-sk-ink hover:brightness-125 md:flex" />
          {isAuthenticated ? (
            <SignedIn box="h-[42px] border border-sk-edge px-3 text-sm font-semibold max-sm:h-9" deposit={cn(btn, red, "text-sm")} account="size-10 text-sk-ink" />
          ) : (
            <AuthButtons loginLabel="Log in" signupLabel="Sign up" loginClass={cn(btn, gold)} signupClass={cn(btn, red)} />
          )}
        </div>
      </div>
      <nav aria-label="Main" className="hidden h-12 items-start justify-center gap-14 lg:flex">
        {jetsetNav.map((link) => (
          <MenuLink key={link.label} link={link} className="text-xl font-bold uppercase text-sk-bar-fg transition-colors hover:text-sk-ink" activeClass="text-sk-ink" />
        ))}
      </nav>
    </header>
  );
}

function GoldenHeader({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  const pill = "inline-flex h-8 items-center justify-center rounded-full px-4 text-xs font-bold transition-[filter] hover:brightness-110";
  return (
    <header className="sticky top-0 z-30 bg-sk-bar text-sk-bar-fg">
      <div className="flex h-[60px] items-center gap-3 px-3 lg:h-[68px] lg:px-6">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-9 items-center justify-center text-sk-ink xl:hidden">
          <Menu className="size-7" strokeWidth={2.5} />
        </button>
        <GameBack className="text-sk-ink" />
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-8 max-w-[150px] lg:h-10 lg:max-w-[180px]" />
        </Link>
        <nav aria-label="Main" className="ml-8 hidden items-center gap-7 xl:flex">
          {goldenNav.map((link) => (
            <MenuLink key={link.label} link={{ ...link, icon: undefined, badge: undefined }} className="relative text-sm font-bold uppercase text-sk-text transition-colors hover:text-foreground" activeClass="text-sk-ink">
              {link.label}
              {link.badge && <span className="absolute -right-2 -top-3.5 rounded-sm bg-sk-alt px-1 text-[9px] font-bold uppercase leading-[14px] text-sk-alt-fg">{link.badge}</span>}
            </MenuLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ModeSwitch className="hidden size-9 rounded-full text-sk-ink hover:bg-sk-head md:flex" />
          {isAuthenticated ? (
            <SignedIn box="h-8 rounded-full bg-sk-btn px-3 text-xs font-bold text-sk-btn-fg" deposit={cn(pill, "bg-primary text-primary-foreground")} account="size-9 rounded-full text-sk-ink hover:bg-sk-head" />
          ) : (
            <AuthButtons
              loginLabel="Log In"
              signupLabel="Sign Up"
              className="flex-row-reverse"
              loginClass={cn(pill, "bg-sk-btn text-sk-btn-fg max-xl:border max-xl:border-primary max-xl:bg-transparent max-xl:uppercase max-xl:text-sk-ink")}
              signupClass={cn(pill, "bg-primary text-primary-foreground")}
            />
          )}
        </div>
      </div>
    </header>
  );
}

function RollettoHeader() {
  const isAuthenticated = useIsAuthenticated();
  const btn = "inline-flex h-9 items-center justify-center rounded-[5px] px-5 text-sm font-bold transition-[filter] hover:brightness-110";
  const outline = "border border-primary/20 bg-sk-panel text-foreground";
  return (
    <header className="sticky top-0 z-30 bg-sk-bar text-sk-bar-fg">
      <div className="mx-auto flex h-14 max-w-[1300px] items-center gap-3 px-3 lg:px-6">
        <GameBack className="text-sk-ink" />
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-8 max-w-[140px] lg:h-9 lg:max-w-[170px]" />
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {isAuthenticated ? (
            <SignedIn box={cn("h-9 rounded-[5px] px-3 text-sm font-bold", outline)} deposit={cn(btn, "bg-primary text-primary-foreground")} account="size-9 rounded-[5px] text-sk-ink hover:bg-sk-panel" />
          ) : (
            <>
              <InlineLogin
                className="hidden lg:flex"
                inputClass="h-9 w-[150px] rounded-[5px] border border-primary/20 bg-sk-panel px-3 text-sm text-foreground outline-none placeholder:text-sk-sub focus:border-primary/60"
                buttonClass={cn(btn, outline, "w-[100px]")}
              />
              <AuthButtons
                loginLabel="Login"
                signupLabel="Sign Up"
                className="flex-row-reverse lg:hidden"
                loginClass={cn(btn, "border border-primary bg-transparent text-foreground")}
                signupClass={cn(btn, "bg-primary text-primary-foreground")}
              />
              <RegisterLink label="Sign Up" className={cn(btn, "hidden w-[100px] bg-primary text-primary-foreground lg:flex")} />
            </>
          )}
          <ModeSwitch className="size-9 rounded-full bg-sk-panel text-foreground hover:brightness-125" />
        </div>
      </div>
      <div className="hidden border-t border-sk-line bg-sk-cell lg:block">
        <nav aria-label="Main" className="mx-auto flex h-11 max-w-[1300px] items-center gap-7 overflow-x-auto px-6 [scrollbar-width:none]">
          {rollettoNav.map((link) => (
            <MenuLink key={link.label} link={{ ...link, icon: undefined }} className="relative flex shrink-0 items-center text-sm font-semibold text-foreground transition-colors hover:text-sk-ink" activeClass="text-sk-ink" />
          ))}
        </nav>
      </div>
    </header>
  );
}

function JetsetFooter({ onRules }) {
  const { domain, name } = useBrand();
  const links = [
    ["Promotions", "/promotion"],
    ["Casino", "/casino-list"],
    ["Sports", "/sports"],
    ["Wallet", "/wallet"],
    ["Statement", "/transactions"],
  ];
  return (
    <footer className="mt-12 bg-sk-head pb-24 pt-10 text-center md:pb-10">
      <LogoMark size="md" className="mx-auto h-14 max-w-[220px]" />
      <nav className="mx-auto mt-6 flex max-w-3xl flex-wrap justify-center gap-x-4 gap-y-2 px-4 text-sm text-sk-text">
        {links.map(([label, to]) => (
          <Link key={label} to={to} className="hover:text-sk-ink">
            {label}
          </Link>
        ))}
        <button type="button" onClick={onRules} className="hover:text-sk-ink">
          Rules
        </button>
        <SupportLink className="hover:text-sk-ink">Contact Us</SupportLink>
      </nav>
      <span className="mx-auto mt-8 flex size-9 items-center justify-center rounded-full border-2 border-sk-text text-xs font-bold text-sk-text">18+</span>
      <p className="mt-6 px-4 text-xs font-semibold text-sk-text">
        {name} | {domain || window.location.hostname} | All rights reserved
      </p>
    </footer>
  );
}

export function TopNavShell() {
  const skin = useSkin();
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  const openNav = () => setNavOpen(true);
  const Header = skin === "goldenbt" ? GoldenHeader : skin === "rolletto" ? RollettoHeader : JetsetHeader;
  const tabs =
    skin === "rolletto"
      ? [{ label: "Menu", icon: Menu, onClick: openNav }, sportsLink, { label: "Deposit", to: "/wallet/fund-req", auth: true, icon: Plus, center: true }, casinoLink, liveCasinoLink]
      : skin === "jetsetspn"
        ? [homeLink, { ...sportsLink, label: "Sport" }, { label: "Cashier", to: "/wallet/fund-req", auth: true, icon: Banknote, center: true }, casinoLink, miniGamesLink]
        : null;
  const outlet = {
    jetsetspn: "mx-auto max-w-[1440px] px-3 pb-6 pt-3 sm:px-4",
    goldenbt: "mx-auto max-w-[1100px] px-3 pb-6 pt-4 lg:px-0",
    rolletto: "mx-auto max-w-[1300px] px-3 pb-6 pt-3 lg:px-6",
  }[skin];

  return (
    <div className="flex min-h-screen flex-col bg-sk-frame text-sk-text">
      <Header onOpenNav={openNav} />
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="bg-sk-frame pt-12">
        <div className="px-4 pb-3">
          <LogoMark size="md" className="h-9 max-w-[180px]" />
        </div>
        <span className="block px-3 pb-3 text-foreground">
          <GameSearch mode="field" look="hyper" placeholder="Search your game..." />
        </span>
        <DrawerMenu links={MENUS[skin] ?? jetsetNav} {...DRAWER} onNavigate={() => setNavOpen(false)} onRules={() => setRules(true)} />
      </MenuSheet>
      <CasinoOutlet framed={framed} title={title} game={game} className={cn(outlet, tabs && "max-md:pb-24")} titleClass={skin === "jetsetspn" ? "font-display uppercase" : skin === "goldenbt" ? "font-normal uppercase" : undefined} boxClass="rounded-lg" />
      {!game && (skin === "jetsetspn" ? <JetsetFooter onRules={() => setRules(true)} /> : <ColumnsFooter onRules={() => setRules(true)} pills={skin === "rolletto"} />)}
      {!game && tabs && (
        <PhoneTabBar
          items={tabs}
          className={skin === "rolletto" ? "h-[62px] bg-sk-bar shadow-[0_-4px_12px_rgba(0,0,0,.35)]" : "h-[62px] bg-black [:root[data-mode=light]_&]:bg-sk-bar"}
          itemClass={cn("h-[62px] font-semibold", skin === "rolletto" ? "text-foreground [&_svg]:text-sk-ink" : "text-white [:root[data-mode=light]_&]:text-sk-bar-fg")}
          activeClass={skin === "jetsetspn" ? "text-sk-ink" : "text-sk-ink"}
          centerClass={
            skin === "rolletto"
              ? "[&_svg]:size-9 [&_svg]:rounded-full [&_svg]:bg-primary [&_svg]:p-1.5 [&_svg]:!text-primary-foreground"
              : "-mt-7 h-[86px] [&_svg]:size-[68px] [&_svg]:rounded-full [&_svg]:bg-[linear-gradient(#bf9a58,#e0c26e)] [&_svg]:p-4 [&_svg]:text-[#2a1a10] [&_svg]:shadow-[0_0_0_4px_#0a0a0a] [&>span]:sr-only"
          }
        />
      )}
      {!game && skin === "goldenbt" && (
        <SupportLink className="hide-under-slip fixed bottom-5 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_18px_rgba(0,0,0,.45)] md:bottom-8 md:right-8">
          <Headset className="size-6" />
        </SupportLink>
      )}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
