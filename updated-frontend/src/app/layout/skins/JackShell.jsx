import { useState } from "react";
import { CalendarClock, ChevronsLeft, ChevronsRight, Headset, HelpCircle, Menu, Radio, ScrollText, Spade, Trophy, Volleyball } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, ColumnsFooter, GameBack, MenuLink, MenuSheet, SupportLink, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { hrefOf, isOpen, jackNav } from "@/app/layout/skins/skin-links";
import { useBrand } from "@/config/brand";
import { sidebarSports, sportTabCodes } from "@/config/exchange-nav";
import { GameSearch } from "@/features/home/GameSearch";
import { SportIcon } from "@/features/sports/HomeSports";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

// The jackofalltrades layout (brand layout "jackofalltrades"). After the reference casino: a
// floating, rounded menu panel on the left (10px from the edges) with the logo, a Casino | Sports
// switch, the menu in sections split by thin lines (the casino's, or the sportsbook's when Sports
// is open), and Live Support / mode / rules / Collapse Menu at its foot; the page beside it with a
// see-through top bar (round search button, Log In and Register pills). Collapsed, the panel keeps
// only the icons. On phones the panel opens as a drawer from the menu button.

/** The sports in the home tabs' order (cricket, football, tennis first). */
const rank = (code) => sportTabCodes.indexOf(code) + 1 || 999;
const SPORTS = [...sidebarSports].sort((a, b) => rank(a.sport) - rank(b.sport));

const ROW = "flex h-[41px] w-full items-center gap-3 rounded-full px-4 text-[13px] font-semibold text-sk-sub transition-colors hover:bg-sk-btn hover:text-foreground";
const ACTIVE = "bg-sk-btn text-foreground [&_svg]:text-sk-ink";
const ROUND = "flex items-center justify-center rounded-full bg-sk-btn/60 text-foreground transition-colors hover:bg-sk-btn";

/** The sportsbook's menu (the panel in Sports mode), as the reference's. */
const SPORTS_MENU = [
  [
    { label: "Top Events", to: "/sports", auth: true, icon: Trophy },
    { label: "Live", to: "/sports?view=inplay", auth: true, icon: Radio },
    { label: "Starting Soon", to: "/sports?view=upcoming&h=6", auth: true, icon: CalendarClock },
  ],
  "sports",
  [{ label: "My Bets", to: "/sports?tab=bets", auth: true, icon: ScrollText }],
];

/** Casino | Sports: which menu the panel shows, and the way to each. */
function Switch({ sports, collapsed, onNavigate }) {
  const isAuthenticated = useIsAuthenticated();
  const item = (open) => cn("flex h-9 flex-1 items-center justify-center gap-2 rounded-full text-[13px] font-bold transition-colors", open ? "bg-sk-btn text-foreground [&_svg]:text-sk-ink" : "text-sk-sub hover:text-foreground");
  if (collapsed)
    return (
      <Link to={sports ? "/" : guestTo("/sports", isAuthenticated)} onClick={onNavigate} aria-label={sports ? "Casino" : "Sports"} className={cn(ROUND, "mx-auto size-11")}>
        {sports ? <Spade className="size-5" /> : <Volleyball className="size-5" />}
      </Link>
    );
  return (
    <div className="flex rounded-full bg-sk-frame/60 p-1">
      <Link to="/" onClick={onNavigate} className={item(!sports)}>
        <Spade className="size-4" /> Casino
      </Link>
      <Link to={guestTo("/sports", isAuthenticated)} onClick={onNavigate} className={item(sports)}>
        <Volleyball className="size-4" /> Sports
      </Link>
    </div>
  );
}

/** The sports rows in Sports mode (icon by sport code). */
function SportRows({ collapsed, onNavigate }) {
  const { pathname, search } = useLocation();
  const isAuthenticated = useIsAuthenticated();
  return SPORTS.slice(0, 8).map((link) => (
    <Link key={link.sport} to={hrefOf(link, isAuthenticated)} onClick={onNavigate} title={collapsed ? link.label : undefined} className={cn(ROW, collapsed && "justify-center px-0", isOpen(link, pathname, search) && ACTIVE)}>
      <SportIcon code={link.sport} className="size-4 shrink-0" />
      {!collapsed && <span className="truncate">{link.label}</span>}
    </Link>
  ));
}

/** The panel (and the phone drawer's body). */
function Panel({ collapsed = false, onCollapse, onNavigate, onRules }) {
  const { pathname } = useLocation();
  const sports = pathname.startsWith("/sports");
  const sections = sports ? SPORTS_MENU : jackNav;
  const { name, favicon_url: icon } = useBrand();
  const row = cn(ROW, collapsed && "justify-center px-0 [&>span]:sr-only");
  const foot = cn(ROW, "bg-sk-frame/40", collapsed && "justify-center px-0");
  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="flex h-[72px] shrink-0 items-center justify-center px-4">
        {collapsed && icon ? <img src={icon} alt={name} className="size-10 rounded-xl" /> : <LogoMark size="md" className="h-8 max-w-[190px]" />}
      </Link>
      <div className="px-3">
        <Switch sports={sports} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
      <nav aria-label="Menu" className="mt-3 flex-1 space-y-0 overflow-y-auto px-3 scrollbar-thin">
        {sections.map((section, i) => (
          <div key={i} className={cn("space-y-1 py-2", i > 0 && "border-t border-sk-line")}>
            {section === "sports" ? (
              <SportRows collapsed={collapsed} onNavigate={onNavigate} />
            ) : (
              section.map((link) => (
                <MenuLink key={link.label} link={link} className={row} activeClass={ACTIVE} iconClass="size-4" onNavigate={onNavigate}>
                  <span className="truncate">{link.label}</span>
                </MenuLink>
              ))
            )}
          </div>
        ))}
      </nav>
      <div className="shrink-0 space-y-1 border-t border-sk-line p-3">
        <SupportLink className={foot} onNavigate={onNavigate}>
          <Headset className="size-4 shrink-0" />
          {!collapsed && "Live Support"}
        </SupportLink>
        {!collapsed && <ModeSwitch label className={cn(foot, "justify-start")} />}
        <button type="button" onClick={onRules} className={foot}>
          <HelpCircle className="size-4 shrink-0" />
          {!collapsed && "Rules"}
        </button>
        {onCollapse && (
          <button type="button" onClick={onCollapse} className={foot}>
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            {!collapsed && "Collapse Menu"}
          </button>
        )}
      </div>
    </div>
  );
}

function Header({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  const pill = "inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full px-5 text-sm font-bold md:px-6 transition-[filter,background-color] md:h-12 md:min-w-[120px] md:text-base";
  return (
    <header className="sticky top-0 z-30 bg-sk-frame/85 backdrop-blur-md">
      <div className="flex h-[72px] items-center gap-2 px-3 md:px-6">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className={cn(ROUND, "size-11 lg:hidden")}>
          <Menu className="size-5" />
        </button>
        <GameBack className={cn(ROUND, "size-11")} />
        <Link to="/" className="flex shrink-0 items-center lg:hidden">
          <LogoMark size="md" className="h-7 max-w-[130px]" />
        </Link>
        <div className="text-foreground max-[479px]:hidden [&>div>button]:size-12 [&>div>button]:rounded-full [&>div>button]:bg-sk-btn/60 [&>div>button]:hover:bg-sk-btn">
          <GameSearch mode="icon" look="hyper" placeholder="Search games" />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass="h-11 rounded-full bg-sk-btn/60 px-5 text-sm font-bold text-foreground" depositClass={cn(pill, "bg-primary text-primary-foreground hover:brightness-110")} />
              <AccountMenu className={cn(ROUND, "size-11")} contentClassName="rounded-2xl" itemClassName="rounded-xl" />
            </>
          ) : (
            <AuthButtons loginClass={cn(pill, "bg-sk-btn/60 text-sk-text hover:bg-sk-btn")} signupClass={cn(pill, "bg-primary text-primary-foreground hover:brightness-110")} loginLabel="Log In" signupLabel="Register" />
          )}
        </div>
      </div>
    </header>
  );
}

export function JackShell() {
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="min-h-screen bg-sk-frame text-sk-text">
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="w-[260px] bg-sk-panel">
        <Panel onNavigate={() => setNavOpen(false)} onRules={() => setRules(true)} />
      </MenuSheet>
      <div className="flex">
        {!game && (
          <div className={cn("sticky top-0 hidden h-screen shrink-0 p-2.5 transition-[width] lg:block", collapsed ? "w-[96px]" : "w-[250px]")}>
            <aside className="h-full overflow-hidden rounded-[20px] bg-sk-panel">
              <Panel collapsed={collapsed} onCollapse={() => setCollapsed((v) => !v)} onRules={() => setRules(true)} />
            </aside>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Header onOpenNav={() => setNavOpen(true)} />
          <CasinoOutlet framed={framed} title={title} game={game} className="mx-auto max-w-[1340px] px-3 pb-6 pt-2 md:px-6" titleClass="text-xl font-bold" boxClass="rounded-[20px]" />
          {!game && (
            <div className="mx-auto max-w-[1340px] px-3 pb-6 md:px-6">
              <ColumnsFooter onRules={() => setRules(true)} pills headClass="text-foreground" className="rounded-[20px] bg-sk-cell" />
            </div>
          )}
        </div>
      </div>
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
