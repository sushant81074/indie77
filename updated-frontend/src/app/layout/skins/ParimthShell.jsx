import { useState } from "react";
import { ChevronDown, CircleUserRound, Flame, Gift, HelpCircle, House, Menu, Search, Smartphone, Spade, Trophy, Volleyball } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { AccountMenu, AuthButtons, BalanceDeposit, CasinoOutlet, DrawerMenu, GameBack, MenuLink, MenuSheet, PhoneTabBar, SupportLink, useCasinoFrame } from "@/app/layout/skins/casino-parts";
import { ModeSwitch } from "@/app/layout/skins/ModeSwitch";
import { parimthNav } from "@/app/layout/skins/skin-links";
import { useMode } from "@/config/brand";
import { gameCategories } from "@/config/catalog";
import { sidebarSports } from "@/config/exchange-nav";
import { GameSearch } from "@/features/home/GameSearch";
import { CasinoSlip } from "@/features/sports/casino/book-parts";
import { RulesDialog } from "@/features/sports/RulesDialog";
import { SportIcon } from "@/features/sports/HomeSports";
import { cn } from "@/lib/utils";
import { useIsAuthenticated } from "@/stores/session-store";
import { LogoMark } from "@/ui/logo-mark";
import { guestTo } from "@/app/routes/open-paths";

// The parimth layout (brand layout "parimth"), after the reference sportsbook the client named:
// a dark top bar (logo, links with small outline icons, search, Log in in grey and Sign up in
// yellow), a left column of rounded panels (promotions and live, the account, search, the casino
// and sports menus that open in place, two banner cards and the settings panel), the page in the
// middle, the bet slip in a column on the right, and on phones a bar of six at the foot.

const BTN = "inline-flex h-8 items-center justify-center rounded-[2px] px-3 text-base transition-[filter] hover:brightness-110";
/** A panel of the left column. */
const PANEL = "rounded-md bg-sk-panel p-1";
const ROW = "flex h-12 w-full items-center gap-4 rounded px-4 text-base text-sk-text transition-colors hover:bg-sk-head hover:text-foreground";

function Header({ onOpenNav }) {
  const isAuthenticated = useIsAuthenticated();
  return (
    <header className="sticky top-0 z-30 border-b border-black/40 bg-sk-bar text-sk-bar-fg">
      <div className="flex h-14 items-center gap-2 px-3 lg:px-4">
        <button type="button" onClick={onOpenNav} aria-label="Open menu" className="flex size-9 items-center justify-center rounded text-sk-bar-fg hover:bg-sk-btn lg:hidden">
          <Menu className="size-5" />
        </button>
        <GameBack className="rounded text-sk-bar-fg hover:bg-sk-btn" />
        <Link to="/" className="flex min-w-0 shrink items-center">
          <LogoMark size="md" className="h-6 max-w-[120px] sm:h-7 sm:max-w-[150px] md:h-8 md:max-w-[200px]" />
        </Link>
        <nav aria-label="Main" className="ml-6 hidden min-w-0 items-center gap-1 overflow-hidden xl:flex">
          {parimthNav.map((link) => (
            <MenuLink key={link.label} link={link} className="flex h-10 shrink-0 items-center gap-2 rounded px-3 text-sm text-sk-bar-fg/90 transition-colors hover:text-sk-ink" activeClass="text-sk-ink" iconClass="size-[18px]" />
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="hidden text-sk-bar-fg sm:block">
            <GameSearch mode="icon" look="hyper" />
          </span>
          <ModeSwitch className="hidden size-9 rounded text-sk-bar-fg hover:bg-sk-btn md:flex" />
          {isAuthenticated ? (
            <>
              <BalanceDeposit boxClass="h-8 rounded-[2px] bg-sk-btn px-3 text-sm font-medium text-sk-btn-fg" depositClass={cn(BTN, "bg-primary text-sm font-medium text-primary-foreground")} compact={false} />
              <AccountMenu className="size-9 rounded text-sk-bar-fg hover:bg-sk-btn" contentClassName="rounded-md" itemClassName="rounded" />
            </>
          ) : (
            <AuthButtons loginClass={cn(BTN, "bg-sk-btn text-sk-btn-fg")} signupClass={cn(BTN, "bg-[#e1f038] text-black [:root[data-mode=light]_&]:bg-primary")} />
          )}
        </div>
      </div>
    </header>
  );
}

/** A row that opens a list in place (Casino, Sport). */
function Fold({ icon: Icon, label, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={PANEL}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={cn(ROW, "font-medium")}>
        <Icon className="size-5 shrink-0" />
        <span className="flex-1 text-left">{label}</span>
        <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="pb-1">{children}</div>}
    </div>
  );
}

/** A banner card of the left column: a word in two lines on the left, a yellow button on the right. */
function BannerCard({ to, top, bottom, art, button = "More" }) {
  return (
    <Link to={to} className="relative flex h-16 items-center overflow-hidden rounded-md bg-[linear-gradient(110deg,#2a2c08_0%,#5d6510_55%,#151515_100%)] px-4 transition-[filter] hover:brightness-110">
      <span className="relative z-10 flex flex-col text-[19px] font-black uppercase italic leading-[0.95] text-white">
        <span>{top}</span>
        <span>{bottom}</span>
      </span>
      <span aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[#f8ff13]/80">
        {art}
      </span>
      <span className="relative z-10 ml-auto rounded-[2px] bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">{button}</span>
    </Link>
  );
}

function LeftColumn({ onRules, onNavigate }) {
  const navigate = useNavigate();
  const isAuthenticated = useIsAuthenticated();
  const auth = (to) => (guestTo(to, isAuthenticated));
  const mode = useMode();
  const genres = gameCategories.filter((c) => c.games.length > 0);
  return (
    <div className="space-y-3">
      <div className={PANEL}>
        <MenuLink link={{ label: "Promo", to: "/promotion", auth: true, icon: Gift }} className={ROW} activeClass="text-foreground" iconClass="size-5 text-sk-ink" onNavigate={onNavigate} />
        <MenuLink link={{ label: "All Live", to: "/sports?view=inplay", auth: true, icon: Flame }} className={ROW} activeClass="text-foreground" iconClass="size-5 text-sk-alt" onNavigate={onNavigate} />
      </div>
      <div className={PANEL}>
        <MenuLink link={{ label: "My Account", to: guestTo("/profile", isAuthenticated), icon: CircleUserRound }} className={ROW} activeClass="text-foreground" iconClass="size-5" onNavigate={onNavigate} />
      </div>
      <div className={PANEL}>
        <button type="button" onClick={() => navigate("/casino-list")} className={ROW}>
          <Search className="size-5" /> Search
        </button>
      </div>
      <Fold icon={Spade} label="Casino">
        {genres.map((c) => {
          const Icon = c.icon;
          return (
            <MenuLink key={c.id} link={{ label: c.title, to: `/casino-list?cat=${c.id}`, icon: Icon }} className={cn(ROW, "h-10 pl-8 text-sm")} activeClass="text-sk-ink" onNavigate={onNavigate} />
          );
        })}
      </Fold>
      <Fold icon={Volleyball} label="Sport">
        {sidebarSports.slice(0, 12).map((link) => (
          <Link key={link.sport} to={auth(link.to)} onClick={onNavigate} className={cn(ROW, "h-10 pl-8 text-sm")}>
            <SportIcon code={link.sport} className="size-4" /> {link.label}
          </Link>
        ))}
      </Fold>
      <div className={PANEL}>
        <MenuLink link={{ label: "VIP Club", to: "/promotion", auth: true, icon: Trophy }} className={ROW} activeClass="text-foreground" iconClass="size-5 text-sk-ink" onNavigate={onNavigate} />
      </div>
      <BannerCard to="/promotion" top="Install" bottom="App" art={<Smartphone className="size-12" />} />
      <BannerCard to="/promotion" top="Loyalty" bottom="Hub" art={<Trophy className="size-12" />} />
      <div className={cn(PANEL, "space-y-1 px-4 py-3 text-sm text-sk-sub")}>
        <button type="button" onClick={onRules} className="flex h-10 w-full items-center justify-between hover:text-foreground">
          Rules and FAQ <HelpCircle className="size-[18px]" />
        </button>
        <SupportLink className="flex h-10 w-full items-center justify-between hover:text-foreground">Live support</SupportLink>
        <div className="flex h-10 items-center justify-between">
          Odds Format <span className="text-sk-text">Decimal</span>
        </div>
        {mode && (
          <ModeSwitch label className="mt-1 h-14 w-full justify-start gap-3 rounded bg-sk-head px-4 text-base text-foreground hover:brightness-110" />
        )}
      </div>
    </div>
  );
}

/** The bet slip column (wide screens): the shared slip, as the reference's "Betslip" column. */
function SlipColumn() {
  return (
    <aside className="sticky top-14 hidden h-[calc(100vh-56px)] w-[320px] shrink-0 overflow-y-auto bg-sk-panel xl:block">
      <CasinoSlip
        className="bg-transparent"
        headClass="h-14 justify-center border-b border-sk-line text-lg font-medium text-foreground [&_svg:first-child]:hidden"
        emptyText="Your betslip is empty"
        emptyNote="Click on odds to add a bet to the betslip"
      />
    </aside>
  );
}

export function ParimthShell() {
  const { navOpen, setNavOpen, rules, setRules, game, title, framed } = useCasinoFrame();
  const isAuthenticated = useIsAuthenticated();
  const tabs = [
    { label: "Main", to: "/", icon: House },
    { label: "Sports", to: "/sports", auth: true, icon: Volleyball },
    { label: "Casino", to: "/casino-list", icon: Spade },
    { label: "Search", to: "/casino-list", icon: Search },
    isAuthenticated ? { label: "Account", to: "/profile", icon: CircleUserRound } : { label: "Log in", to: "/login", icon: CircleUserRound },
    { label: "Menu", icon: Menu, onClick: () => setNavOpen(true) },
  ];
  return (
    <div className="min-h-screen bg-sk-frame text-sk-text">
      <Header onOpenNav={() => setNavOpen(true)} />
      <MenuSheet open={navOpen} onOpenChange={setNavOpen} className="bg-sk-frame p-3 pt-12">
        <LeftColumn onRules={() => setRules(true)} onNavigate={() => setNavOpen(false)} />
        <div className={cn(PANEL, "mt-3")}>
          <DrawerMenu links={parimthNav} rowClass={cn(ROW, "h-11 text-sm")} activeClass="text-sk-ink" headClass="px-4 pb-1 pt-3 text-xs uppercase text-sk-sub" onNavigate={() => setNavOpen(false)} onRules={() => setRules(true)} />
        </div>
      </MenuSheet>
      <div className="flex">
        {!game && (
          <aside className="sticky top-14 hidden h-[calc(100vh-56px)] w-[320px] shrink-0 overflow-y-auto p-3 scrollbar-thin lg:block">
            <LeftColumn onRules={() => setRules(true)} />
          </aside>
        )}
        <CasinoOutlet
          framed={framed}
          title={title}
          game={game}
          className="min-w-0 px-3 pb-24 pt-3 md:px-5 md:pb-8 lg:pt-3"
          titleClass="font-medium"
          boxClass="rounded-md"
        />
        {!game && <SlipColumn />}
      </div>
      {!game && (
        <PhoneTabBar
          items={tabs}
          className="h-[58px] border-t border-black/40 bg-sk-bar"
          itemClass="h-[58px] text-sk-bar-fg/80"
          activeClass="text-sk-ink [&_svg]:fill-primary/20"
        />
      )}
      <RulesDialog open={rules} onOpenChange={setRules} />
    </div>
  );
}
