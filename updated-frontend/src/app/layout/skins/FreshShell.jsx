import { Crown, Menu, Percent } from "lucide-react";
import { Link } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, ColumnsFooter, DrawerMenu, GameBack, MenuLink, MenuSheet, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { freshNav } from "@/app/layout/skins/skin-links";
import { GameSearch } from "@/features/home/GameSearch";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

// The frestbt layout (brand layout "frestbt"), after the reference casino: the page in a centred
// 1270px column on a dark page, under a floating rounded bar (logo, Rakeback and VIP badges, the
// links in grey with Promotions in the brand colour, search, Log in in the brand colour and Sign
// up in grey). On phones the links move to a drawer from the menu button.

const BTN = "inline-flex h-10 items-center justify-center rounded-md px-5 text-sm font-bold transition-[filter] hover:brightness-110";

function Badge({ icon: Icon, label, to }) {
  const isAuthenticated = useIsAuthenticated();
  return (
    <Link to={guestTo(to, isAuthenticated)} className="hidden items-center gap-1.5 rounded-md border border-sk-edge bg-sk-btn px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-foreground hover:brightness-125 2xl:flex">
      <Icon className="size-3.5 text-sk-ink" /> {label}
    </Link>
  );
}

function Header({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  return (
    <header className="sticky top-0 z-30 px-2 pt-2 md:px-4 md:pt-3">
      <div className="mx-auto flex h-[60px] max-w-[1270px] items-center gap-2 rounded-xl bg-sk-bar px-3 text-sk-bar-fg shadow-[0_8px_24px_rgba(0,0,0,.35)] md:h-[72px] md:px-5">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-9 items-center justify-center rounded-md bg-sk-btn text-sk-btn-fg xl:hidden">
          <Menu className="size-5" />
        </button>
        <GameBack className="rounded-md bg-sk-btn text-sk-btn-fg" />
        <Link to="/" className="flex shrink-0 items-center">
          <LogoMark size="md" className="h-7 max-w-[130px] md:h-9 md:max-w-[170px]" />
        </Link>
        <span className="ml-2 flex gap-1.5">
          <Badge icon={Percent} label="Rakeback" to="/promotion" />
          <Badge icon={Crown} label="VIP" to="/promotion" />
        </span>
        <nav aria-label="Main" className="ml-3 hidden min-w-0 items-center gap-0.5 xl:flex">
          {freshNav.map((link) => (
            <MenuLink
              key={link.label}
              link={link}
              className={cn("flex h-10 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-[13.5px] font-medium transition-colors hover:text-foreground", link.hot ? "text-sk-ink" : "text-sk-sub")}
              activeClass="text-foreground"
            />
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-sk-bar-fg sm:block">
            <GameSearch mode="icon" look="hyper" />
          </span>
          <ModeSwitch className="hidden size-10 rounded-md bg-sk-btn text-sk-btn-fg md:flex" />
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass="h-10 rounded-md bg-sk-btn px-3 text-sm font-bold text-sk-btn-fg" depositClass={cn(BTN, "bg-primary text-primary-foreground")} compact />
              <AccountMenu className="size-10 rounded-md bg-sk-btn text-sk-btn-fg" contentClassName="rounded-lg" itemClassName="rounded-md" />
            </>
          ) : (
            <AuthButtons loginClass={cn(BTN, "bg-primary px-4 text-primary-foreground md:px-6")} signupClass={cn(BTN, "bg-sk-btn px-4 text-sk-btn-fg md:px-6")} />
          )}
        </div>
      </div>
    </header>
  );
}

export function FreshShell() {
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  return (
    <div className="flex min-h-screen flex-col bg-sk-frame bg-[radial-gradient(120%_60%_at_50%_0%,hsl(var(--sk-head)/.6),transparent_60%)] text-sk-text">
      <Header onOpenNav={() => setNavOpen(true)} />
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="bg-sk-bar pt-12">
        <div className="px-4 pb-3">
          <LogoMark size="md" className="h-9 max-w-[180px]" />
        </div>
        <span className="block px-3 pb-3 text-foreground">
          <GameSearch mode="field" look="hyper" placeholder="Search games" />
        </span>
        <DrawerMenu
          links={freshNav}
          rowClass="mx-2 flex h-11 items-center gap-3 rounded-md px-3 text-sm font-semibold text-sk-text transition-colors hover:bg-sk-btn hover:text-foreground"
          activeClass="bg-sk-btn text-sk-ink"
          headClass="px-5 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-sk-sub"
          onNavigate={() => setNavOpen(false)}
          onRules={() => setRules(true)}
        />
      </MenuSheet>
      <CasinoOutlet framed={framed} title={title} game={game} className="mx-auto max-w-[1270px] px-3 pb-8 pt-4 md:px-4" titleClass="font-display font-normal" boxClass="rounded-2xl" />
      {!game && <ColumnsFooter onRules={() => setRules(true)} headClass="text-sk-ink" className="pb-10" />}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
