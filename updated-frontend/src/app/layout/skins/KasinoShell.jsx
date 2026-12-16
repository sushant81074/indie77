import { Clock, Flame, Gamepad2, Menu, Percent, Radio, Spade, Ticket, Volleyball } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, ColumnsFooter, DrawerMenu, GameBack, MenuLink, MenuSheet, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

// The kasino layout (brand layout "kasino"). After the reference casino: a full-width top bar
// (menu button, logo; an outlined Log In and the brand-colour Sign Up with a small tag), and on the
// inner pages a slim icon rail on the left: a framed Casino / Sports pair on top, then square icon
// buttons (Live in red, the hot games, virtual, starting soon, lottery with a NEW tag, promotions)
// and the mode at its foot. The welcome page (home) has no rail, as on the reference. The menu
// button opens the full menu as a drawer.

/** The full menu (the drawer), with labels. */
const MENU = [
  { label: "Casino", to: "/casino-list", icon: Spade },
  { label: "Sports", to: "/sports", auth: true, icon: Volleyball },
  { label: "Live Sports", to: "/sports?view=inplay", auth: true, icon: Radio },
  { label: "Popular Games", to: "/game-list/crash", icon: Flame },
  { label: "Virtual", to: "/sports?sport=VCRICKET", auth: true, icon: Gamepad2 },
  { label: "Starting Soon", to: "/sports?view=upcoming&h=6", auth: true, icon: Clock },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket, badge: "New" },
  { label: "Promotions", to: "/promotion", auth: true, icon: Percent },
];

/** The rail's buttons under the Casino / Sports pair. */
const RAIL = [
  { label: "Live Sports", to: "/sports?view=inplay", auth: true, icon: Radio, live: true },
  { label: "Popular Games", to: "/game-list/crash", icon: Flame },
  { label: "Virtual", to: "/sports?sport=VCRICKET", auth: true, icon: Gamepad2 },
  { label: "Starting Soon", to: "/sports?view=upcoming&h=6", auth: true, icon: Clock },
  { label: "Lottery", to: "/game-list/lottery", icon: Ticket, tag: "New" },
  { label: "Promotions", to: "/promotion", auth: true, icon: Percent },
];

const SQUARE = "relative flex size-10 items-center justify-center rounded-lg bg-sk-btn text-foreground transition-[filter] hover:brightness-125";

function Rail() {
  const { pathname } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  const sports = pathname.startsWith("/sports");
  const pair = (open) => cn("flex size-8 items-center justify-center rounded-md transition-colors", open ? "bg-sk-btn text-sk-ink" : "text-sk-sub hover:text-foreground");
  return (
    <aside className="sticky top-[var(--shell-topbar-height)] hidden h-[calc(100vh-var(--shell-topbar-height))] w-[62px] shrink-0 flex-col items-center gap-2.5 bg-sk-bar py-3 lg:flex">
      <div className="flex flex-col gap-1 rounded-[10px] border border-sk-btn p-1">
        <Link to="/casino-list" aria-label="Casino" title="Casino" className={pair(!sports)}>
          <Spade className="size-[18px]" />
        </Link>
        <Link to={guestTo("/sports", isAuthenticated)} aria-label="Sports" title="Sports" className={pair(sports)}>
          <Volleyball className="size-[18px]" />
        </Link>
      </div>
      {RAIL.map((link) => (
        <MenuLink key={link.label} link={link} className={SQUARE} activeClass="ring-1 ring-inset ring-primary" iconClass={cn("size-[18px]", link.live && "text-[#e3292f]")}>
          <span className="sr-only">{link.label}</span>
          {link.tag && <span className="absolute -right-2 -top-1.5 rounded bg-sk-blue px-1 text-[8px] font-extrabold uppercase leading-3 text-sk-blue-fg">{link.tag}</span>}
        </MenuLink>
      ))}
      <ModeSwitch className={cn(SQUARE, "mt-auto")} />
    </aside>
  );
}

function Header({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  const button = "inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-[filter] hover:brightness-110 md:h-11";
  return (
    <header className="sticky top-0 z-30 bg-sk-bar">
      <div className="flex h-16 items-center gap-2 px-3 md:px-4">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-10 items-center justify-center text-sk-sub hover:text-foreground">
          <Menu className="size-5" />
        </button>
        <GameBack className="rounded-lg bg-sk-btn text-foreground" />
        <Link to="/" className="flex shrink-0 items-center lg:ml-20">
          <LogoMark size="md" className="h-7 max-w-[140px] md:h-8 md:max-w-[170px]" />
        </Link>
        <div className="ml-auto flex items-center gap-2 lg:mr-20">
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass="h-10 rounded-lg bg-sk-btn px-4 text-sm font-bold text-foreground md:h-11" depositClass={cn(button, "bg-primary text-primary-foreground")} />
              <AccountMenu className="size-10 rounded-lg bg-sk-btn text-foreground hover:brightness-125 md:size-11" contentClassName="rounded-xl" itemClassName="rounded-lg" />
            </>
          ) : (
            <AuthButtons loginClass={cn(button, "border border-sk-edge text-foreground")} signupClass={cn(button, "relative bg-primary text-primary-foreground")} loginLabel="Log In" signupLabel="Sign Up" />
          )}
        </div>
      </div>
    </header>
  );
}

export function KasinoShell() {
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  const { pathname } = useLocation();
  const rail = !game && pathname !== "/";
  return (
    <div className="min-h-screen bg-sk-frame text-sk-text">
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="bg-sk-bar">
        <div className="flex h-16 items-center px-4">
          <LogoMark size="md" className="h-8 max-w-[170px]" />
        </div>
        <DrawerMenu
          links={MENU}
          rowClass="flex h-11 w-full items-center gap-3 px-4 text-sm font-semibold text-sk-text hover:bg-sk-btn [&_svg]:text-sk-ink"
          activeClass="bg-sk-btn text-foreground"
          headClass="px-4 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-sk-sub"
          onNavigate={() => setNavOpen(false)}
          onRules={() => setRules(true)}
        />
      </MenuSheet>
      <Header onOpenNav={() => setNavOpen(true)} />
      <div className="flex">
        {rail && <Rail />}
        <div className="min-w-0 flex-1">
          <CasinoOutlet framed={framed} title={title} game={game} className={cn("mx-auto max-w-[1440px] pb-8 md:px-6", pathname === "/" ? "px-0 pt-0 md:px-0" : "px-3 pt-4")} titleClass="text-xl font-extrabold uppercase" boxClass="rounded-xl" />
          {!game && <ColumnsFooter onRules={() => setRules(true)} pills headClass="text-sk-ink" />}
        </div>
      </div>
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
