import { Headset, Menu } from "lucide-react";
import { Link } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, ColumnsFooter, DrawerMenu, GameBack, InlineLogin, MenuLink, MenuSheet, RegisterLink, SupportLink, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { inlineNav } from "@/app/layout/skins/skin-links";
import { useSkin } from "@/config/brand";
import { GameSearch } from "@/features/home/GameSearch";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";

// The "inline" header platform that mystake.bet and donbet.com share (layouts "mystakebt" and
// "donbt"): the sign-in fields right in the top bar (user, password, Log in, Register), and a
// row of links under it. MyStake adds a thin utility row on top and shows its links without
// icons, with New / Hot tags; Donbet shows gold icons on a darker bar. On phones the fields
// become Log in / Register buttons, the links scroll sideways, and the menu opens as a drawer.

function Utility({ onRules }) {
  const link = "flex h-full items-center px-3 text-xs font-medium text-sk-sub transition-colors hover:text-foreground";
  return (
    <div className="hidden h-9 border-b border-sk-line bg-sk-panel lg:block">
      <div className="mx-auto flex h-full max-w-[1400px] items-center px-6">
        <Link to="/promotion" className={link}>
          Promotions
        </Link>
        <SupportLink className={link}>
          <Headset className="mr-1.5 size-3.5" /> Live Chat
        </SupportLink>
        <button type="button" onClick={onRules} className={link}>
          Rules
        </button>
        <ModeSwitch label className="ml-auto h-7 gap-1.5 rounded-md px-3 text-xs font-medium text-sk-sub hover:text-foreground" />
      </div>
    </div>
  );
}

function TopRow({ don, onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  const button = "inline-flex h-10 items-center justify-center whitespace-nowrap px-4 text-sm font-bold transition-[filter] hover:brightness-110";
  const login = cn(button, don ? "rounded-full bg-[linear-gradient(90deg,hsl(var(--saffron-light)),hsl(var(--primary)))] text-primary-foreground" : "rounded-md bg-primary text-primary-foreground");
  const register = cn(button, "rounded-full bg-sk-alt text-sk-alt-fg", !don && "rounded-md");
  const field = cn("h-10 w-[170px] border border-sk-edge bg-sk-panel px-3 text-sm text-foreground outline-none placeholder:text-sk-sub focus:border-primary xl:w-[200px]", don ? "rounded-full bg-white/5" : "rounded-md");
  return (
    <div className="bg-sk-frame">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-3 lg:h-[70px] lg:px-6">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-10 items-center justify-center rounded-md text-foreground hover:bg-sk-btn lg:hidden">
          <Menu className="size-5" />
        </button>
        <GameBack className="rounded-md bg-sk-btn text-foreground" />
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-7 max-w-[130px] lg:h-9 lg:max-w-[180px]" />
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <div className="text-foreground max-[479px]:hidden">
            <GameSearch mode="icon" look="hyper" placeholder="Search games" />
          </div>
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass={cn("h-10 bg-sk-panel px-4 text-sm font-bold text-foreground", don ? "rounded-full" : "rounded-md")} depositClass={login} />
              <AccountMenu className={cn("size-10 bg-sk-panel text-foreground hover:bg-sk-btn", don ? "rounded-full" : "rounded-md")} contentClassName="rounded-xl" itemClassName="rounded-lg" />
            </>
          ) : (
            <>
              <div className="hidden items-center gap-2 lg:flex">
                <Link to="/login" className="px-1 text-xs text-sk-sub hover:text-foreground">
                  Forgot Password?
                </Link>
                <InlineLogin inputClass={field} buttonClass={login} buttonLabel="Log in" />
                <RegisterLink label="Register" className={register} />
              </div>
              <AuthButtons loginClass={login} signupClass={register} loginLabel="Log in" signupLabel="Register" className="lg:hidden" />
            </>
          )}
          {don && <ModeSwitch className="hidden size-10 items-center justify-center rounded-full bg-sk-panel text-foreground hover:bg-sk-btn lg:flex" />}
        </div>
      </div>
    </div>
  );
}

function NavRow({ don }) {
  const row = cn(
    "relative flex h-full shrink-0 items-center gap-2 whitespace-nowrap px-3 text-sm transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-transparent hover:text-foreground lg:px-4",
    don ? "font-medium text-foreground/90" : "font-bold text-foreground/85"
  );
  return (
    <nav aria-label="Sections" className={cn("border-y border-sk-line", don ? "bg-sk-bar" : "bg-sk-frame")}>
      <div className="mx-auto flex h-11 max-w-[1400px] items-stretch overflow-x-auto px-1 [scrollbar-width:none] lg:h-12 lg:justify-center lg:px-6 [&::-webkit-scrollbar]:hidden">
        {inlineNav.map((link) => (
          <MenuLink key={link.label} link={link} className={row} activeClass="text-sk-ink after:bg-primary" iconClass={don ? "size-4 text-primary" : "hidden"} />
        ))}
      </div>
    </nav>
  );
}

export function InlineShell() {
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  const don = useSkin() === "donbt";
  return (
    <div className="min-h-screen bg-sk-frame text-sk-text">
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="bg-sk-panel">
        <div className="flex h-16 items-center px-4">
          <LogoMark size="md" className="h-8 max-w-[170px]" />
        </div>
        <DrawerMenu
          links={inlineNav}
          rowClass="flex h-11 w-full items-center gap-3 px-4 text-sm font-medium text-sk-text hover:bg-sk-btn [&_svg]:text-sk-ink"
          activeClass="bg-sk-btn text-foreground"
          headClass="px-4 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-sk-sub"
          onNavigate={() => setNavOpen(false)}
          onRules={() => setRules(true)}
        />
      </MenuSheet>
      <header className="sticky top-0 z-30">
        {!don && !game && <Utility onRules={() => setRules(true)} />}
        <TopRow don={don} onOpenNav={() => setNavOpen(true)} />
        {!game && <NavRow don={don} />}
      </header>
      <CasinoOutlet framed={framed} title={title} game={game} className="mx-auto max-w-[1400px] px-3 pb-8 pt-4 md:px-6" titleClass="text-xl font-bold" boxClass={don ? "rounded-3xl" : "rounded-lg"} />
      {!game && <ColumnsFooter onRules={() => setRules(true)} pills headClass={don ? "text-sk-ink" : "text-foreground"} />}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
